#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DIST_ALLOWLIST_TYPES,
  isJunkFileName,
  isSubpath,
} from './validate.mjs';

class CliUsageError extends Error {}

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function toPosixRelative(rootDir, targetPath) {
  return path.relative(rootDir, targetPath).split(path.sep).join('/');
}

function isFilesystemRoot(dirPath) {
  return path.parse(dirPath).root === dirPath;
}

function isSamePath(a, b) {
  return path.relative(a, b) === '';
}

function lstatOrNull(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch (err) {
    if (err.code === 'ENOENT') {
      return null;
    }
    throw err;
  }
}

/**
 * Resolves the canonical path for targetPath even when leaf segments do not yet
 * exist, by resolving the nearest existing ancestor via realpathSync.
 */
function resolveRealPathMaybeMissing(targetPath) {
  const missingSegments = [];
  let current = path.resolve(targetPath);

  while (true) {
    try {
      const realExisting = fs.realpathSync(current);
      return missingSegments.length === 0
        ? realExisting
        : path.join(realExisting, ...missingSegments.reverse());
    } catch (err) {
      if (err.code !== 'ENOENT') {
        throw err;
      }
      const parent = path.dirname(current);
      if (parent === current) {
        return path.resolve(targetPath);
      }
      missingSegments.push(path.basename(current));
      current = parent;
    }
  }
}

function assertSafePathPair(rootPath, outPath, rawOutLabel) {
  if (isFilesystemRoot(outPath)) {
    throw new Error(
      `Refusing to write dist into filesystem root: ${rawOutLabel}`,
    );
  }
  if (isSamePath(outPath, rootPath)) {
    throw new Error(
      `Refusing to overwrite source repository root: ${rawOutLabel}`,
    );
  }
  if (isSubpath(outPath, rootPath)) {
    throw new Error(
      `Refusing to use an ancestor of the source repository as --out: ${rawOutLabel}`,
    );
  }
  if (isSubpath(rootPath, outPath)) {
    throw new Error(
      `Refusing to write dist inside the source repository tree: ${rawOutLabel}`,
    );
  }
}

function assertSafeOutputDir(resolvedRoot, resolvedOut) {
  assertSafePathPair(resolvedRoot, resolvedOut, resolvedOut);

  const outLstat = lstatOrNull(resolvedOut);
  if (outLstat !== null) {
    if (outLstat.isSymbolicLink() || !outLstat.isDirectory()) {
      throw new Error(
        `Refusing to overwrite non-directory --out path: ${resolvedOut}`,
      );
    }

    if (lstatOrNull(path.join(resolvedOut, '.git')) !== null) {
      throw new Error(
        `Refusing to wipe a directory containing .git: ${resolvedOut}`,
      );
    }
  }

  const realRoot = fs.realpathSync(resolvedRoot);
  const realOut = resolveRealPathMaybeMissing(resolvedOut);
  assertSafePathPair(realRoot, realOut, resolvedOut);

  return outLstat !== null;
}

function copyTreeFiltered(srcDir, dstDir, rootDir, copiedFiles, skippedFiles) {
  fs.mkdirSync(dstDir, { recursive: true });
  const entries = fs
    .readdirSync(srcDir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    const relPath = toPosixRelative(rootDir, srcPath);

    if (entry.isSymbolicLink()) {
      throw new Error(
        `Refusing to include symlink '${relPath}' in consumer dist payload`,
      );
    }

    if (entry.isFile() && isJunkFileName(entry.name)) {
      skippedFiles.push(relPath);
      continue;
    }

    if (entry.isDirectory()) {
      copyTreeFiltered(srcPath, dstPath, rootDir, copiedFiles, skippedFiles);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
      copiedFiles.push(relPath);
    } else {
      throw new Error(
        `Unsupported filesystem entry '${relPath}' in consumer dist payload`,
      );
    }
  }
}

export function buildDist({ rootDir = process.cwd(), outDir }) {
  if (!outDir || typeof outDir !== 'string' || outDir.trim() === '') {
    throw new Error('Option --out requires a target directory path');
  }

  const resolvedRoot = path.resolve(rootDir);
  if (!fs.existsSync(resolvedRoot) || !fs.statSync(resolvedRoot).isDirectory()) {
    throw new Error(`Source root is not an existing directory: ${resolvedRoot}`);
  }

  const resolvedOut = path.resolve(outDir);
  const outExisted = assertSafeOutputDir(resolvedRoot, resolvedOut);

  // Verify every allowlisted entry exists with exact case and expected type before modifying outDir
  const topEntries = new Map(
    fs
      .readdirSync(resolvedRoot, { withFileTypes: true })
      .map((e) => [e.name, e]),
  );

  for (const [name, expectedType] of Object.entries(DIST_ALLOWLIST_TYPES)) {
    const entry = topEntries.get(name);
    if (!entry) {
      throw new Error(
        `Missing required allowlisted entry '${name}' in ${resolvedRoot}`,
      );
    }
    if (entry.isSymbolicLink()) {
      throw new Error(
        `Refusing to include symlink '${name}' in consumer dist payload`,
      );
    }
    if (expectedType === 'file' && !entry.isFile()) {
      throw new Error(`Expected '${name}' to be a regular file`);
    }
    if (expectedType === 'dir' && !entry.isDirectory()) {
      throw new Error(`Expected '${name}' to be a directory`);
    }
  }

  // Stage into a child directory inside a sibling temp dir so the resulting
  // outDir inherits standard umask permissions (not mkdtempSync's 0o700) and
  // an existing outDir can be swapped atomically with rollback on failure.
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  const stageRoot = fs.mkdtempSync(
    path.join(path.dirname(resolvedOut), '.project-skills-dist-stage-'),
  );
  const payloadDir = path.join(stageRoot, 'payload');
  const backupDir = path.join(stageRoot, 'prev');
  fs.mkdirSync(payloadDir);

  const copiedFiles = [];
  const skippedFiles = [];
  let movedExisting = false;

  try {
    for (const [name, expectedType] of Object.entries(DIST_ALLOWLIST_TYPES)) {
      const srcPath = path.join(resolvedRoot, name);
      const dstPath = path.join(payloadDir, name);
      if (expectedType === 'file') {
        fs.copyFileSync(srcPath, dstPath);
        copiedFiles.push(name);
      } else {
        copyTreeFiltered(
          srcPath,
          dstPath,
          resolvedRoot,
          copiedFiles,
          skippedFiles,
        );
      }
    }

    if (outExisted) {
      fs.renameSync(resolvedOut, backupDir);
      movedExisting = true;
    }

    fs.renameSync(payloadDir, resolvedOut);
  } catch (err) {
    if (
      movedExisting &&
      lstatOrNull(resolvedOut) === null &&
      lstatOrNull(backupDir) !== null
    ) {
      try {
        fs.renameSync(backupDir, resolvedOut);
      } catch {
        // Best-effort rollback; preserve original error
      }
    }
    throw err;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }

  return {
    rootDir: resolvedRoot,
    outDir: resolvedOut,
    copiedFiles: copiedFiles.sort(),
    skippedFiles: skippedFiles.sort(),
  };
}

export function parseCliArgs(argv) {
  let rootDir = process.cwd();
  let outDir = '';
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--out') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new CliUsageError('Option --out requires a directory path');
      }
      outDir = value;
      i++;
    } else if (arg.startsWith('--out=')) {
      const value = arg.slice('--out='.length);
      if (!value) {
        throw new CliUsageError('Option --out requires a directory path');
      }
      outDir = value;
    } else if (arg === '--root') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new CliUsageError('Option --root requires a directory path');
      }
      rootDir = value;
      i++;
    } else if (arg.startsWith('--root=')) {
      const value = arg.slice('--root='.length);
      if (!value) {
        throw new CliUsageError('Option --root requires a directory path');
      }
      rootDir = value;
    } else {
      throw new CliUsageError(`Unknown option: ${arg}`);
    }
  }

  if (!help && !outDir) {
    throw new CliUsageError('Required option --out <dir> was not provided');
  }

  return { rootDir, outDir, help };
}

function printUsage(stream = process.stdout) {
  stream.write(
    'Usage: node scripts/build-dist.mjs (--out <dir> | --out=<dir>) [--root <dir> | --root=<dir>] [--help]\n',
  );
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  try {
    return (
      fs.realpathSync(process.argv[1]) ===
      fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return (
      path.resolve(process.argv[1]) ===
      path.resolve(fileURLToPath(import.meta.url))
    );
  }
}

if (isDirectExecution()) {
  try {
    const { rootDir, outDir, help } = parseCliArgs(process.argv.slice(2));
    if (help) {
      printUsage(process.stdout);
    } else {
      const result = buildDist({ rootDir, outDir });
      console.log(
        `Built clean dist payload (${plural(result.copiedFiles.length, 'file')}) -> ${result.outDir}`,
      );
      if (result.skippedFiles.length > 0) {
        console.log(
          `Skipped ${plural(result.skippedFiles.length, 'junk file')}: ${result.skippedFiles.join(', ')}`,
        );
      }
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    if (err instanceof CliUsageError) {
      printUsage(process.stderr);
    }
    process.exitCode = 1;
  }
}
