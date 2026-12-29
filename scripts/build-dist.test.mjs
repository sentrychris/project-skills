import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildDist, parseCliArgs } from './build-dist.mjs';
import { DIST_ALLOWLIST, validateRepository } from './validate.mjs';

const BUILD_DIST_SCRIPT = fileURLToPath(
  new URL('./build-dist.mjs', import.meta.url),
);
const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

function writeTree(rootDir, files) {
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }
}

function makeTempDir(prefix = 'project-skills-dist-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createSampleMainRepo() {
  const dir = makeTempDir('project-skills-src-');
  const sampleRoadmapTemplate = [
    '# Project Roadmap',
    '- `[ ]` Planned',
    '- `[~]` In Progress',
    '- `[x]` Shipped',
    '## 1. Initial',
    '- `[ ]` **Initial Deliverable One**',
  ].join('\n');

  writeTree(dir, {
    'plugin.json': JSON.stringify(
      {
        name: 'project-skills',
        displayName: 'Project Skills',
        version: '1.0.0',
        description: 'Reusable roadmap and review skills.',
        logo: 'assets/logo.svg',
        author: {
          name: 'Chris Rowles',
          url: 'https://github.com/sentrychris',
        },
        repository: 'https://github.com/sentrychris/project-skills',
      },
      null,
      2,
    ),
    '.claude-plugin/plugin.json': JSON.stringify(
      {
        name: 'project-skills',
        version: '1.0.0',
        description: 'Reusable roadmap and review skills.',
        author: {
          name: 'Chris Rowles',
          url: 'https://github.com/sentrychris',
        },
        repository: 'https://github.com/sentrychris/project-skills',
        license: 'MIT',
        keywords: ['agent-skills'],
      },
      null,
      2,
    ),
    '.claude-plugin/marketplace.json': JSON.stringify(
      {
        name: 'project-skills',
        owner: {
          name: 'Chris Rowles',
          url: 'https://github.com/sentrychris',
        },
        metadata: {
          description: 'Reusable roadmap and review skills.',
          version: '1.0.0',
        },
        plugins: [
          {
            name: 'project-skills',
            source: './',
            description: 'Reusable roadmap and review skills.',
            version: '1.0.0',
            author: {
              name: 'Chris Rowles',
              url: 'https://github.com/sentrychris',
            },
            repository: 'https://github.com/sentrychris/project-skills',
            license: 'MIT',
            keywords: ['agent-skills'],
          },
        ],
      },
      null,
      2,
    ),
    'gemini-extension.json': JSON.stringify(
      {
        name: 'project-skills',
        version: '1.0.0',
        description: 'Reusable roadmap and review skills.',
      },
      null,
      2,
    ),
    '.cursor-plugin/plugin.json': JSON.stringify(
      {
        name: 'project-skills',
        displayName: 'Project Skills',
        version: '1.0.0',
        description: 'Reusable roadmap and review skills.',
        author: {
          name: 'Chris Rowles',
          url: 'https://github.com/sentrychris',
        },
        repository: 'https://github.com/sentrychris/project-skills',
        license: 'MIT',
        logo: 'assets/logo.svg',
        keywords: ['agent-skills'],
      },
      null,
      2,
    ),
    LICENSE: 'MIT License\n',
    'README.md': '# Project Skills\n\nSee [template](./templates/ROADMAP.md).\n',
    'AGENTS.md': '# Dev-only agents guide\n',
    'ROADMAP.md': '# Dev-only roadmap\n',
    '.gitignore': '*.tmp\n',
    '.agents/skills.json': '{"entries":[{"path":"skills"}]}\n',
    '.github/workflows/validate.yml': 'name: Validate\n',
    'scripts/validate.mjs': '// dev script\n',
    'assets/logo.svg':
      '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"></svg>\n',
    'assets/.DS_Store': 'macos-junk',
    'skills/demo-skill/SKILL.md':
      '---\nname: demo-skill\ndescription: Demo skill.\n---\n# Demo\n',
    'skills/demo-skill/Thumbs.db': 'windows-junk',
    'skills/demo-skill/scratch.tmp': 'temp-junk',
    'skills/init-roadmap/SKILL.md':
      '---\nname: init-roadmap\ndescription: Init roadmap.\n---\n# Init\n',
    'skills/init-roadmap/assets/ROADMAP.md': sampleRoadmapTemplate,
    'skills/configure-project-skills/SKILL.md':
      '---\nname: configure-project-skills\ndescription: Configure overlays.\n---\n# Configure\n',
    'skills/configure-project-skills/assets/project-skills/config.md':
      '# Project Skills Configuration\n',
    'skills/configure-project-skills/assets/project-skills/review.md':
      '# Project Review Overlay\n',
    'skills/configure-project-skills/assets/project-skills/plan.md':
      '# Project Milestone Planning Overlay\n',
    'skills/configure-project-skills/assets/project-skills/release.md':
      '# Project Release Overlay\n',
    'templates/ROADMAP.md': sampleRoadmapTemplate,
    'templates/project-skills/config.md': '# Project Skills Configuration\n',
    'templates/project-skills/review.md': '# Project Review Overlay\n',
    'templates/project-skills/plan.md': '# Project Milestone Planning Overlay\n',
    'templates/project-skills/release.md': '# Project Release Overlay\n',
  });
  return dir;
}

test('buildDist copies only allowlisted consumer files, skips OS junk, and passes dist validation', (t) => {
  const srcDir = createSampleMainRepo();
  const outParent = makeTempDir('project-skills-out-');
  const outDir = path.join(outParent, 'dist');
  t.after(() => {
    fs.rmSync(srcDir, { recursive: true, force: true });
    fs.rmSync(outParent, { recursive: true, force: true });
  });

  const result = buildDist({ rootDir: srcDir, outDir });
  assert.deepEqual(
    fs.readdirSync(outDir).sort(),
    [...DIST_ALLOWLIST].sort(),
  );
  assert.deepEqual(result.skippedFiles, [
    'assets/.DS_Store',
    'skills/demo-skill/Thumbs.db',
    'skills/demo-skill/scratch.tmp',
  ]);
  assert.equal(fs.existsSync(path.join(outDir, 'ROADMAP.md')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(outDir, '.agents')), false);
  assert.equal(fs.existsSync(path.join(outDir, '.github')), false);
  assert.equal(fs.existsSync(path.join(outDir, '.gitignore')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'scripts')), false);

  const validation = validateRepository({ rootDir: outDir, dist: true });
  assert.equal(validation.ok, true, validation.errors.join('\n'));

  // No leftover staging directories next to outDir
  const stageLeftovers = fs
    .readdirSync(outParent)
    .filter((name) => name.startsWith('.project-skills-dist-stage-'));
  assert.deepEqual(stageLeftovers, []);
});

test('buildDist cleanly replaces an existing --out directory and removes stale files', (t) => {
  const srcDir = createSampleMainRepo();
  const outParent = makeTempDir('project-skills-overwrite-');
  const outDir = path.join(outParent, 'dist');
  writeTree(outDir, {
    'stale-file.txt': 'should be removed',
    'assets/old.svg': '<svg/>',
  });
  t.after(() => {
    fs.rmSync(srcDir, { recursive: true, force: true });
    fs.rmSync(outParent, { recursive: true, force: true });
  });

  buildDist({ rootDir: srcDir, outDir });
  assert.equal(fs.existsSync(path.join(outDir, 'stale-file.txt')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'assets/old.svg')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'plugin.json')), true);

  const validation = validateRepository({ rootDir: outDir, dist: true });
  assert.equal(validation.ok, true, validation.errors.join('\n'));
  const stageLeftovers = fs
    .readdirSync(outParent)
    .filter((name) => name.startsWith('.project-skills-dist-stage-'));
  assert.deepEqual(stageLeftovers, []);
});

test('buildDist preserves existing --out and cleans up staging dir on mid-build failure', (t) => {
  const srcDir = createSampleMainRepo();
  const outParent = makeTempDir('project-skills-preserve-');
  const outDir = path.join(outParent, 'dist');
  writeTree(outDir, { 'sentinel.txt': 'keep-me' });
  t.after(() => {
    fs.rmSync(srcDir, { recursive: true, force: true });
    fs.rmSync(outParent, { recursive: true, force: true });
  });

  const dummyTarget = makeTempDir('project-skills-junc-target-');
  t.after(() => fs.rmSync(dummyTarget, { recursive: true, force: true }));

  try {
    fs.symlinkSync(
      dummyTarget,
      path.join(srcDir, 'assets', 'bad-link'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
  } catch (err) {
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      t.skip('symlinks require elevated privileges on this OS');
      return;
    }
    throw err;
  }

  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir }),
    /Refusing to include symlink 'assets\/bad-link'/,
  );
  assert.equal(
    fs.readFileSync(path.join(outDir, 'sentinel.txt'), 'utf8'),
    'keep-me',
  );
  const stageLeftovers = fs
    .readdirSync(outParent)
    .filter((name) => name.startsWith('.project-skills-dist-stage-'));
  assert.deepEqual(stageLeftovers, []);
});

test('buildDist assembles the live repository cleanly and passes --dist validation', (t) => {
  const outParent = makeTempDir('project-skills-live-out-');
  const outDir = path.join(outParent, 'dist');
  t.after(() => fs.rmSync(outParent, { recursive: true, force: true }));

  const result = buildDist({ rootDir: REPO_ROOT, outDir });
  assert.ok(result.copiedFiles.includes('plugin.json'));
  assert.ok(result.copiedFiles.includes('.claude-plugin/plugin.json'));
  assert.ok(result.copiedFiles.includes('.claude-plugin/marketplace.json'));
  assert.ok(result.copiedFiles.includes('gemini-extension.json'));
  assert.ok(result.copiedFiles.includes('.cursor-plugin/plugin.json'));
  assert.ok(result.copiedFiles.includes('assets/logo.svg'));
  assert.ok(result.copiedFiles.includes('skills/init-roadmap/SKILL.md'));
  assert.ok(
    result.copiedFiles.includes(
      'skills/init-roadmap/references/audit-checklist.md',
    ),
  );
  assert.ok(result.copiedFiles.includes('skills/init-roadmap/assets/ROADMAP.md'));
  assert.ok(
    result.copiedFiles.includes('skills/plan-roadmap-milestone/SKILL.md'),
  );
  assert.ok(
    result.copiedFiles.includes(
      'skills/plan-roadmap-milestone/references/roadmap-contract.md',
    ),
  );
  assert.ok(result.copiedFiles.includes('skills/review-changes/SKILL.md'));
  assert.ok(
    result.copiedFiles.includes(
      'skills/review-changes/references/review-rubric.md',
    ),
  );
  assert.ok(result.copiedFiles.includes('skills/content-formatting/SKILL.md'));
  assert.ok(
    result.copiedFiles.includes(
      'skills/content-formatting/references/clarity-and-rewrites.md',
    ),
  );
  assert.ok(result.copiedFiles.includes('skills/prepare-release/SKILL.md'));
  assert.ok(
    result.copiedFiles.includes(
      'skills/prepare-release/references/release-checklist.md',
    ),
  );
  assert.ok(
    result.copiedFiles.includes('skills/configure-project-skills/SKILL.md'),
  );
  assert.ok(
    result.copiedFiles.includes(
      'skills/configure-project-skills/references/overlay-contract.md',
    ),
  );
  assert.ok(
    result.copiedFiles.includes(
      'skills/configure-project-skills/assets/project-skills/config.md',
    ),
  );
  assert.ok(
    result.copiedFiles.includes(
      'skills/configure-project-skills/assets/project-skills/review.md',
    ),
  );
  assert.ok(
    result.copiedFiles.includes(
      'skills/configure-project-skills/assets/project-skills/plan.md',
    ),
  );
  assert.ok(
    result.copiedFiles.includes(
      'skills/configure-project-skills/assets/project-skills/release.md',
    ),
  );
  assert.ok(result.copiedFiles.includes('skills/ship-milestones/SKILL.md'));
  assert.ok(
    result.copiedFiles.includes(
      'skills/ship-milestones/references/orchestration-protocol.md',
    ),
  );
  assert.ok(result.copiedFiles.includes('templates/project-skills/config.md'));
  assert.ok(result.copiedFiles.includes('templates/project-skills/review.md'));
  assert.ok(result.copiedFiles.includes('templates/project-skills/plan.md'));
  assert.ok(result.copiedFiles.includes('templates/project-skills/release.md'));
  assert.equal(fs.existsSync(path.join(outDir, 'CHANGELOG.md')), false);
  assert.equal(
    fs.existsSync(path.join(REPO_ROOT, '.agents', 'project-skills')),
    true,
  );
  assert.equal(
    result.copiedFiles.some((f) => f.startsWith('.agents/')),
    false,
  );
  assert.equal(fs.existsSync(path.join(outDir, '.agents')), false);

  const validation = validateRepository({ rootDir: outDir, dist: true });
  assert.equal(validation.ok, true, validation.errors.join('\n'));
  assert.ok(validation.checks.includes('skills (7 skills checked)'));
});

test('buildDist fails loudly if an allowlisted entry is missing or has the wrong type', (t) => {
  const missingLicense = createSampleMainRepo();
  fs.rmSync(path.join(missingLicense, 'LICENSE'));

  const wrongType = createSampleMainRepo();
  fs.rmSync(path.join(wrongType, 'LICENSE'));
  fs.mkdirSync(path.join(wrongType, 'LICENSE'));

  const outParent = makeTempDir('project-skills-fail-out-');
  t.after(() => {
    fs.rmSync(missingLicense, { recursive: true, force: true });
    fs.rmSync(wrongType, { recursive: true, force: true });
    fs.rmSync(outParent, { recursive: true, force: true });
  });

  assert.throws(
    () =>
      buildDist({ rootDir: missingLicense, outDir: path.join(outParent, 'a') }),
    /Missing required allowlisted entry 'LICENSE'/,
  );
  assert.throws(
    () => buildDist({ rootDir: wrongType, outDir: path.join(outParent, 'b') }),
    /Expected 'LICENSE' to be a regular file/,
  );
});

test('buildDist refuses unsafe --out paths (root, fs root, nested, ancestor, .git dir/file, and regular file)', (t) => {
  const outer = makeTempDir('project-skills-guard-');
  const srcDir = path.join(outer, 'repo');
  fs.mkdirSync(srcDir, { recursive: true });
  writeTree(srcDir, { 'plugin.json': '{}' });

  const gitDirOut = path.join(outer, 'has-git-dir');
  writeTree(gitDirOut, { '.git/HEAD': 'ref: refs/heads/dist\n' });

  const gitFileOut = path.join(outer, 'has-git-file');
  writeTree(gitFileOut, { '.git': 'gitdir: ../repo/.git/worktrees/dist\n' });

  const fileOut = path.join(outer, 'existing-file.txt');
  fs.writeFileSync(fileOut, 'do-not-delete', 'utf8');

  const fsRoot = path.parse(outer).root;

  t.after(() => fs.rmSync(outer, { recursive: true, force: true }));

  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: fsRoot }),
    /filesystem root/,
  );
  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: srcDir }),
    /overwrite source repository root/,
  );
  assert.throws(
    () =>
      buildDist({ rootDir: srcDir, outDir: path.join(srcDir, 'nested-dist') }),
    /inside the source repository tree/,
  );
  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: outer }),
    /ancestor of the source repository/,
  );
  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: gitDirOut }),
    /containing \.git/,
  );
  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: gitFileOut }),
    /containing \.git/,
  );
  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: fileOut }),
    /non-directory --out path/,
  );
});

test('buildDist refuses symlink, dangling-symlink, and symlinked-parent --out targets', (t) => {
  const outer = makeTempDir('project-skills-sym-guard-');
  const srcDir = createSampleMainRepo();
  const realTargetDir = path.join(outer, 'real-dir');
  fs.mkdirSync(realTargetDir, { recursive: true });

  const symOut = path.join(outer, 'sym-out');
  const danglingOut = path.join(outer, 'dangling-out');
  const repoLink = path.join(outer, 'repo-link');

  t.after(() => {
    fs.rmSync(outer, { recursive: true, force: true });
    fs.rmSync(srcDir, { recursive: true, force: true });
  });

  const dirLinkType = process.platform === 'win32' ? 'junction' : 'dir';
  try {
    fs.symlinkSync(realTargetDir, symOut, dirLinkType);
    fs.symlinkSync(path.join(outer, 'nonexistent-target'), danglingOut, dirLinkType);
    fs.symlinkSync(srcDir, repoLink, dirLinkType);
  } catch (err) {
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      t.skip('symlinks require elevated privileges on this OS');
      return;
    }
    throw err;
  }

  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: symOut }),
    /non-directory --out path/,
  );
  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: danglingOut }),
    /non-directory --out path/,
  );
  assert.equal(fs.lstatSync(danglingOut).isSymbolicLink(), true);
  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir: path.join(repoLink, 'nested') }),
    /inside the source repository tree/,
  );
});

test('buildDist refuses symlinks inside allowlisted source directories', (t) => {
  const srcDir = createSampleMainRepo();
  const outParent = makeTempDir('project-skills-sym-out-');
  const outDir = path.join(outParent, 'dist');
  t.after(() => {
    fs.rmSync(srcDir, { recursive: true, force: true });
    fs.rmSync(outParent, { recursive: true, force: true });
  });

  try {
    fs.symlinkSync(
      path.join(srcDir, 'LICENSE'),
      path.join(srcDir, 'assets', 'linked-license.txt'),
    );
  } catch (err) {
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      t.skip('symlinks require elevated privileges on this OS');
      return;
    }
    throw err;
  }

  assert.throws(
    () => buildDist({ rootDir: srcDir, outDir }),
    /Refusing to include symlink 'assets\/linked-license\.txt'/,
  );
  assert.equal(fs.existsSync(outDir), false);
});

test('parseCliArgs and build-dist CLI handle flags, help, usage errors, and runtime errors', (t) => {
  assert.deepEqual(parseCliArgs(['--out', 'out-dir', '--root', 'src-dir']), {
    rootDir: 'src-dir',
    outDir: 'out-dir',
    help: false,
  });
  assert.deepEqual(parseCliArgs(['--out=out-dir', '--root=src-dir']), {
    rootDir: 'src-dir',
    outDir: 'out-dir',
    help: false,
  });
  assert.deepEqual(parseCliArgs(['--help']), {
    rootDir: process.cwd(),
    outDir: '',
    help: true,
  });
  assert.throws(() => parseCliArgs([]), /Required option --out/);
  assert.throws(() => parseCliArgs(['--out']), /requires a directory path/);
  assert.throws(() => parseCliArgs(['--out=']), /requires a directory path/);
  assert.throws(() => parseCliArgs(['--bogus']), /Unknown option/);

  const helpRun = spawnSync(process.execPath, [BUILD_DIST_SCRIPT, '--help'], {
    encoding: 'utf8',
  });
  assert.equal(helpRun.status, 0);
  assert.match(helpRun.stdout, /Usage: node scripts\/build-dist\.mjs/);

  const badCliRun = spawnSync(process.execPath, [BUILD_DIST_SCRIPT], {
    encoding: 'utf8',
  });
  assert.equal(badCliRun.status, 1);
  assert.match(badCliRun.stderr, /Required option --out/);
  assert.match(badCliRun.stderr, /Usage:/);

  const outParent = makeTempDir('project-skills-cli-out-');
  const outDir = path.join(outParent, 'dist');
  t.after(() => fs.rmSync(outParent, { recursive: true, force: true }));

  const runtimeErrRun = spawnSync(
    process.execPath,
    [BUILD_DIST_SCRIPT, `--root=${path.join(outParent, 'missing')}`, `--out=${outDir}`],
    { encoding: 'utf8' },
  );
  assert.equal(runtimeErrRun.status, 1);
  assert.match(runtimeErrRun.stderr, /Source root is not an existing directory/);
  assert.doesNotMatch(runtimeErrRun.stderr, /Usage:/);

  const okRun = spawnSync(
    process.execPath,
    [BUILD_DIST_SCRIPT, `--root=${REPO_ROOT}`, `--out=${outDir}`],
    { encoding: 'utf8' },
  );
  assert.equal(okRun.status, 0, okRun.stderr);
  assert.match(okRun.stdout, /Built clean dist payload/);
});
