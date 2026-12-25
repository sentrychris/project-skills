#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

class CliUsageError extends Error {}

export const ALLOWED_MANIFEST_FIELDS = Object.freeze([
  'name',
  'displayName',
  'description',
  'logo',
  'suggestedPrompts',
  'version',
  'author',
  'homepage',
  'repository',
  'disabled',
]);

export const ALLOWED_LOGO_EXTENSIONS = Object.freeze([
  '.png',
  '.svg',
  '.jpg',
  '.jpeg',
  '.webp',
]);

export const DIST_ALLOWLIST_TYPES = Object.freeze({
  'plugin.json': 'file',
  LICENSE: 'file',
  'README.md': 'file',
  assets: 'dir',
  skills: 'dir',
  templates: 'dir',
});

export const DIST_ALLOWLIST = Object.freeze(Object.keys(DIST_ALLOWLIST_TYPES));

export const OVERLAY_TEMPLATE_FILES = Object.freeze([
  'config.md',
  'plan.md',
  'release.md',
  'review.md',
]);

export const JUNK_FILE_PATTERNS = Object.freeze([
  /^\.DS_Store$/,
  /^Thumbs\.db$/i,
  /\.tmp$/i,
  /\.bak$/i,
]);

export function isJunkFileName(fileName) {
  return JUNK_FILE_PATTERNS.some((re) => re.test(fileName));
}

const KEBAB_CASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEMVER_RE =
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const PLACEHOLDER_RE =
  /<Project Name>|Initial Deliverable One|Initial Deliverable Two|Follow-up Deliverable/;
const WINDOWS_DRIVE_RE = /^[A-Za-z]:(?:[\\/]|$)/;
const URI_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function normaliseNewlines(text) {
  return stripBom(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSubpath(rootDir, targetPath) {
  const rel = path.relative(rootDir, targetPath);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function isRealSubpath(realRootDir, targetPath) {
  try {
    const realTarget = fs.realpathSync(targetPath);
    return isSubpath(realRootDir, realTarget);
  } catch {
    return false;
  }
}

function toPosixRelative(rootDir, targetPath) {
  return path.relative(rootDir, targetPath).split(path.sep).join('/');
}

function isRegularFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function isDirectory(dirPath) {
  try {
    return fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Verifies that every segment of a relative path exists with exact case on
 * disk (preventing Windows/macOS case-insensitive blind spots vs. Linux CI).
 */
function createExactCaseChecker(rootDir) {
  const dirCache = new Map();

  function getDirEntries(dirPath) {
    if (dirCache.has(dirPath)) return dirCache.get(dirPath);
    try {
      const names = new Set(fs.readdirSync(dirPath));
      dirCache.set(dirPath, names);
      return names;
    } catch {
      dirCache.set(dirPath, null);
      return null;
    }
  }

  return function existsWithExactCase(targetPath) {
    if (!isSubpath(rootDir, targetPath)) return false;
    const rel = path.relative(rootDir, targetPath);
    if (rel === '') return isDirectory(rootDir);
    const segments = rel.split(path.sep);
    let current = rootDir;
    for (const seg of segments) {
      const names = getDirEntries(current);
      if (!names || !names.has(seg)) {
        return false;
      }
      current = path.join(current, seg);
    }
    return true;
  };
}

function parseSvgNumericAttr(rawValue) {
  const match = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/i.exec(rawValue);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function extractSvgAttr(attrsText, attrName) {
  const re = new RegExp(
    `(?:^|\\s)${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    'i',
  );
  const match = re.exec(attrsText);
  if (!match) return null;
  return match[1] !== undefined ? match[1] : match[2];
}

function validateSvgLogo(svgPath, errors) {
  const content = normaliseNewlines(fs.readFileSync(svgPath, 'utf8'));
  const openTagMatch = /<svg\b([^>]*)>/i.exec(content);
  if (!openTagMatch || !/<\/svg>\s*$/i.test(content.trim())) {
    errors.push(
      `plugin.json: logo SVG '${path.basename(svgPath)}' is missing a valid <svg>...</svg> root element`,
    );
    return;
  }

  const attrsText = openTagMatch[1];
  const widthRaw = extractSvgAttr(attrsText, 'width');
  const heightRaw = extractSvgAttr(attrsText, 'height');
  const viewBoxRaw = extractSvgAttr(attrsText, 'viewBox');

  if (widthRaw === null && heightRaw === null && viewBoxRaw === null) {
    errors.push(
      'plugin.json: logo SVG must define square width/height or a square viewBox',
    );
    return;
  }

  if (widthRaw !== null || heightRaw !== null) {
    if (widthRaw === null || heightRaw === null) {
      errors.push(
        'plugin.json: logo SVG must specify both width and height when either is set',
      );
    } else {
      const width = parseSvgNumericAttr(widthRaw);
      const height = parseSvgNumericAttr(heightRaw);
      if (width === null || height === null) {
        errors.push(
          'plugin.json: logo SVG width/height must be positive numbers',
        );
      } else if (width !== height) {
        errors.push(
          `plugin.json: logo SVG must be square (got ${width}x${height})`,
        );
      }
    }
  }

  if (viewBoxRaw !== null) {
    const tokens = viewBoxRaw.trim() === '' ? [] : viewBoxRaw.trim().split(/[\s,]+/);
    const parts = tokens.map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      errors.push(`plugin.json: logo SVG has invalid viewBox '${viewBoxRaw}'`);
    } else if (parts[2] <= 0 || parts[3] <= 0 || parts[2] !== parts[3]) {
      errors.push(
        `plugin.json: logo SVG viewBox must be square with positive dimensions (got ${parts[2]}x${parts[3]})`,
      );
    }
  }
}

export function validateManifest(rootDir, errors, checks, ctx = {}) {
  const realRootDir = ctx.realRootDir ?? fs.realpathSync(rootDir);
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);

  const manifestPath = path.join(rootDir, 'plugin.json');
  if (!existsWithExactCase(manifestPath) || !isRegularFile(manifestPath)) {
    errors.push('plugin.json: file is missing');
    return;
  }

  let manifest;
  try {
    manifest = JSON.parse(stripBom(fs.readFileSync(manifestPath, 'utf8')));
  } catch (err) {
    errors.push(`plugin.json: invalid JSON (${err.message})`);
    return;
  }

  if (!isPlainObject(manifest)) {
    errors.push('plugin.json: top-level value must be a JSON object');
    return;
  }

  const allowedSet = new Set(ALLOWED_MANIFEST_FIELDS);
  for (const key of Object.keys(manifest)) {
    if (!allowedSet.has(key)) {
      errors.push(`plugin.json: unsupported top-level field '${key}'`);
    }
  }

  if (!isNonEmptyString(manifest.name)) {
    errors.push('plugin.json: required field "name" must be a non-empty string');
  } else if (!KEBAB_CASE_RE.test(manifest.name)) {
    errors.push(
      `plugin.json: "name" must be lowercase kebab-case (got '${manifest.name}')`,
    );
  }

  if (
    manifest.displayName !== undefined &&
    !isNonEmptyString(manifest.displayName)
  ) {
    errors.push('plugin.json: "displayName" must be a non-empty string');
  }

  if (!isNonEmptyString(manifest.description)) {
    errors.push(
      'plugin.json: required field "description" must be a non-empty string',
    );
  }

  if (manifest.logo !== undefined) {
    if (!isNonEmptyString(manifest.logo)) {
      errors.push(
        'plugin.json: "logo" must be a non-empty relative path string',
      );
    } else {
      const logo = manifest.logo;
      const segments = logo.split('/');
      const ext = path.extname(logo).toLowerCase();
      if (logo.includes('\\')) {
        errors.push(
          `plugin.json: "logo" must use forward slashes '/' rather than backslashes (got '${logo}')`,
        );
      } else if (
        WINDOWS_DRIVE_RE.test(logo) ||
        URI_SCHEME_RE.test(logo) ||
        logo.startsWith('/') ||
        segments.includes('..')
      ) {
        errors.push(
          `plugin.json: "logo" must be a relative path inside the plugin (got '${logo}')`,
        );
      } else if (!ALLOWED_LOGO_EXTENSIONS.includes(ext)) {
        errors.push(
          `plugin.json: "logo" has unsupported extension '${ext}' (allowed: ${ALLOWED_LOGO_EXTENSIONS.join(', ')})`,
        );
      } else {
        const resolvedLogo = path.resolve(rootDir, logo);
        if (
          !isSubpath(rootDir, resolvedLogo) ||
          !existsWithExactCase(resolvedLogo) ||
          !isRegularFile(resolvedLogo) ||
          !isRealSubpath(realRootDir, resolvedLogo)
        ) {
          errors.push(`plugin.json: "logo" asset does not exist at '${logo}'`);
        } else if (ext === '.svg') {
          validateSvgLogo(resolvedLogo, errors);
        }
      }
    }
  }

  if (manifest.suggestedPrompts !== undefined) {
    if (!Array.isArray(manifest.suggestedPrompts)) {
      errors.push('plugin.json: "suggestedPrompts" must be an array of strings');
    } else {
      if (
        manifest.suggestedPrompts.length === 0 ||
        manifest.suggestedPrompts.length > 3
      ) {
        errors.push(
          `plugin.json: "suggestedPrompts" must contain between 1 and 3 entries (got ${manifest.suggestedPrompts.length})`,
        );
      }
      manifest.suggestedPrompts.forEach((prompt, idx) => {
        if (!isNonEmptyString(prompt)) {
          errors.push(
            `plugin.json: "suggestedPrompts[${idx}]" must be a non-empty string`,
          );
        }
      });
    }
  }

  if (manifest.version !== undefined) {
    if (
      typeof manifest.version !== 'string' ||
      !SEMVER_RE.test(manifest.version)
    ) {
      errors.push(
        `plugin.json: "version" must be a valid semantic version (got '${manifest.version}')`,
      );
    }
  }

  if (manifest.author !== undefined) {
    if (typeof manifest.author === 'string') {
      if (!isNonEmptyString(manifest.author)) {
        errors.push('plugin.json: "author" string must be non-empty');
      }
    } else if (isPlainObject(manifest.author)) {
      const unknownAuthorKeys = Object.keys(manifest.author).filter(
        (k) => k !== 'name' && k !== 'url',
      );
      if (unknownAuthorKeys.length > 0) {
        errors.push(
          `plugin.json: "author" has unsupported fields: ${unknownAuthorKeys.join(', ')}`,
        );
      }
      if (!isNonEmptyString(manifest.author.name)) {
        errors.push('plugin.json: "author.name" must be a non-empty string');
      }
      if (
        manifest.author.url !== undefined &&
        !isHttpsUrl(manifest.author.url)
      ) {
        errors.push(
          `plugin.json: "author.url" must be an https:// URL (got '${manifest.author.url}')`,
        );
      }
    } else {
      errors.push(
        'plugin.json: "author" must be a string or an object { name, url? }',
      );
    }
  }

  if (manifest.homepage !== undefined && !isHttpsUrl(manifest.homepage)) {
    errors.push(
      `plugin.json: "homepage" must be an https:// URL (got '${manifest.homepage}')`,
    );
  }

  if (manifest.repository !== undefined) {
    if (typeof manifest.repository === 'string') {
      if (!isHttpsUrl(manifest.repository)) {
        errors.push(
          `plugin.json: "repository" must be an https:// URL (got '${manifest.repository}')`,
        );
      }
    } else if (isPlainObject(manifest.repository)) {
      const unknownRepoKeys = Object.keys(manifest.repository).filter(
        (k) => k !== 'type' && k !== 'url',
      );
      if (unknownRepoKeys.length > 0) {
        errors.push(
          `plugin.json: "repository" has unsupported fields: ${unknownRepoKeys.join(', ')}`,
        );
      }
      if (manifest.repository.type !== 'git') {
        errors.push(
          `plugin.json: "repository.type" must be "git" (got '${manifest.repository.type}')`,
        );
      }
      if (!isHttpsUrl(manifest.repository.url)) {
        errors.push(
          `plugin.json: "repository.url" must be an https:// URL (got '${manifest.repository.url}')`,
        );
      }
    } else {
      errors.push(
        'plugin.json: "repository" must be an https:// URL or { type: "git", url }',
      );
    }
  }

  if (
    manifest.disabled !== undefined &&
    typeof manifest.disabled !== 'boolean'
  ) {
    errors.push('plugin.json: "disabled" must be a boolean');
  }

  checks.push(`plugin.json (${plural(Object.keys(manifest).length, 'field')})`);
}

export function validateWorkspaceSkillsConfig(
  rootDir,
  errors,
  checks,
  ctx = {},
) {
  const realRootDir = ctx.realRootDir ?? fs.realpathSync(rootDir);
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);

  const configPath = path.join(rootDir, '.agents', 'skills.json');
  if (!existsWithExactCase(configPath) || !isRegularFile(configPath)) {
    errors.push('.agents/skills.json: file is missing on main branch');
    return;
  }

  let cfg;
  try {
    cfg = JSON.parse(stripBom(fs.readFileSync(configPath, 'utf8')));
  } catch (err) {
    errors.push(`.agents/skills.json: invalid JSON (${err.message})`);
    return;
  }

  if (
    !isPlainObject(cfg) ||
    !Array.isArray(cfg.entries) ||
    cfg.entries.length === 0
  ) {
    errors.push(
      '.agents/skills.json: must contain a non-empty "entries" array',
    );
    return;
  }

  cfg.entries.forEach((entry, idx) => {
    if (!isPlainObject(entry) || !isNonEmptyString(entry.path)) {
      errors.push(
        `.agents/skills.json: entries[${idx}].path must be a non-empty string`,
      );
      return;
    }
    const entryPath = entry.path;
    if (entryPath.includes('\\')) {
      errors.push(
        `.agents/skills.json: entries[${idx}].path must use forward slashes '/' rather than backslashes ('${entryPath}')`,
      );
      return;
    }
    if (
      path.isAbsolute(entryPath) ||
      entryPath.startsWith('/') ||
      WINDOWS_DRIVE_RE.test(entryPath) ||
      entryPath.startsWith('~')
    ) {
      errors.push(
        `.agents/skills.json: entries[${idx}].path must be a portable repository-relative path ('${entryPath}')`,
      );
      return;
    }
    const resolved = path.resolve(rootDir, entryPath);
    if (!isSubpath(rootDir, resolved)) {
      errors.push(
        `.agents/skills.json: entries[${idx}].path escapes repository root ('${entryPath}')`,
      );
    } else if (
      !existsWithExactCase(resolved) ||
      !isDirectory(resolved) ||
      !isRealSubpath(realRootDir, resolved)
    ) {
      errors.push(
        `.agents/skills.json: entries[${idx}].path directory does not exist ('${entryPath}')`,
      );
    }
  });

  checks.push(
    `.agents/skills.json (${plural(cfg.entries.length, 'entry', 'entries')})`,
  );
}

function parseQuotedYamlScalar(rawValue, key) {
  const quote = rawValue[0];
  let i = 1;
  if (quote === '"') {
    while (i < rawValue.length) {
      if (rawValue[i] === '\\') {
        i += 2;
        continue;
      }
      if (rawValue[i] === '"') {
        const quotedSlice = rawValue.slice(0, i + 1);
        const remainder = rawValue.slice(i + 1).trim();
        if (remainder !== '' && !remainder.startsWith('#')) {
          return {
            ok: false,
            error: `unexpected trailing characters after double-quoted value for '${key}'`,
          };
        }
        try {
          return { ok: true, value: JSON.parse(quotedSlice) };
        } catch {
          return {
            ok: false,
            error: `invalid double-quoted string for '${key}'`,
          };
        }
      }
      i++;
    }
    return {
      ok: false,
      error: `unclosed double-quoted string for '${key}'`,
    };
  }

  // Single-quoted YAML scalar: '' represents a literal single quote
  let value = '';
  while (i < rawValue.length) {
    if (rawValue[i] === "'") {
      if (rawValue[i + 1] === "'") {
        value += "'";
        i += 2;
        continue;
      }
      const remainder = rawValue.slice(i + 1).trim();
      if (remainder !== '' && !remainder.startsWith('#')) {
        return {
          ok: false,
          error: `unexpected trailing characters after single-quoted value for '${key}'`,
        };
      }
      return { ok: true, value };
    }
    value += rawValue[i];
    i++;
  }
  return {
    ok: false,
    error: `unclosed single-quoted string for '${key}'`,
  };
}

function stripPlainYamlComment(rawValue) {
  if (rawValue.startsWith('#')) return '';
  const commentIdx = rawValue.search(/[ \t]+#/);
  return (commentIdx === -1 ? rawValue : rawValue.slice(0, commentIdx)).trim();
}

/**
 * Parses top-level YAML frontmatter scalars (plain, quoted, and block scalars
 * with clip/strip/keep chomping). Nested indented values under an empty key
 * are captured as raw indented text so future metadata blocks do not break
 * parsing of required top-level `name` / `description` fields.
 */
export function parseFrontmatter(content) {
  const normalised = normaliseNewlines(content);
  if (!normalised.startsWith('---\n')) {
    return {
      ok: false,
      error: 'missing opening YAML frontmatter delimiter (---)',
    };
  }

  const lines = normalised.split('\n');
  let endIndex = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === '---') {
      endIndex = i;
      break;
    }
  }

  if (endIndex === -1) {
    return {
      ok: false,
      error: 'missing closing YAML frontmatter delimiter (---)',
    };
  }

  const fmLines = lines.slice(1, endIndex);
  const fields = {};
  let i = 0;

  while (i < fmLines.length) {
    const line = fmLines[i];
    if (line.trim() === '' || /^\s*#/.test(line)) {
      i++;
      continue;
    }

    // YAML requires whitespace or end-of-line after the mapping ':'
    const keyMatch = /^([A-Za-z_][A-Za-z0-9_-]*):(?:([ \t]+.*)|)$/.exec(line);
    if (!keyMatch) {
      return {
        ok: false,
        error: `invalid YAML frontmatter line ${i + 2}: '${line}'`,
      };
    }

    const key = keyMatch[1];
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      return { ok: false, error: `duplicate YAML frontmatter key '${key}'` };
    }

    const rawValue = (keyMatch[2] ?? '').trim();

    // Block scalar header: >, >-, >+, |, |-, |+ (optionally followed by # comment)
    const blockMatch = /^([>|])([+-]?)(?:[ \t]+#.*)?$/.exec(rawValue);
    if (blockMatch) {
      const style = blockMatch[1];
      const chomp = blockMatch[2] || '';
      const blockLines = [];
      let blockIndent = null;
      i++;

      while (i < fmLines.length) {
        const nextLine = fmLines[i];
        if (nextLine.trim() === '') {
          blockLines.push('');
          i++;
          continue;
        }
        const indentMatch = /^( +)/.exec(nextLine);
        if (!indentMatch) {
          break;
        }
        const indent = indentMatch[1].length;
        if (blockIndent === null) {
          blockIndent = indent;
        }
        if (indent < blockIndent) {
          break;
        }
        blockLines.push(nextLine.slice(blockIndent));
        i++;
      }

      let trailingBlankCount = 0;
      while (
        blockLines.length > 0 &&
        blockLines[blockLines.length - 1] === ''
      ) {
        blockLines.pop();
        trailingBlankCount++;
      }

      let body;
      if (blockLines.length === 0) {
        body = '';
      } else if (style === '>') {
        const paragraphs = [];
        let current = [];
        for (const bl of blockLines) {
          if (bl === '') {
            if (current.length > 0) {
              paragraphs.push(current.join(' '));
              current = [];
            } else {
              paragraphs.push('');
            }
          } else {
            current.push(bl.trim());
          }
        }
        if (current.length > 0) {
          paragraphs.push(current.join(' '));
        }
        body = paragraphs.join('\n');
      } else {
        body = blockLines.join('\n');
      }

      if (chomp === '+') {
        fields[key] =
          body === ''
            ? '\n'.repeat(trailingBlankCount)
            : body + '\n' + '\n'.repeat(trailingBlankCount);
      } else if (chomp === '-') {
        fields[key] = body;
      } else {
        // Clip (default): single trailing newline if non-empty
        fields[key] = body === '' ? '' : `${body}\n`;
      }
      continue;
    }

    if (rawValue.startsWith('"') || rawValue.startsWith("'")) {
      const parsedQuoted = parseQuotedYamlScalar(rawValue, key);
      if (!parsedQuoted.ok) return parsedQuoted;
      fields[key] = parsedQuoted.value;
      i++;
      continue;
    }

    const plain = stripPlainYamlComment(rawValue);

    // Empty inline value: allow nested indented mapping/list continuation lines
    if (plain === '') {
      const nestedLines = [];
      i++;
      while (i < fmLines.length) {
        const nextLine = fmLines[i];
        if (nextLine.trim() === '' || /^ +/.test(nextLine)) {
          if (nextLine.trim() !== '' && !/^\s*#/.test(nextLine)) {
            nestedLines.push(nextLine);
          }
          i++;
        } else {
          break;
        }
      }
      fields[key] = nestedLines.length > 0 ? nestedLines.join('\n') : '';
      continue;
    }

    // Reject unquoted ': ' or trailing ':' inside plain YAML scalars
    if (/(?::[ \t]|:$)/.test(plain)) {
      return {
        ok: false,
        error: `unquoted colon in plain YAML scalar for '${key}' (quote the value or use a block scalar)`,
      };
    }

    fields[key] = plain;
    i++;
  }

  return { ok: true, fields };
}

export function validateSkills(rootDir, errors, checks, ctx = {}) {
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);

  const skillsDir = path.join(rootDir, 'skills');
  if (!existsWithExactCase(skillsDir) || !isDirectory(skillsDir)) {
    errors.push('skills/: directory is missing');
    return;
  }

  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  const skillDirs = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      skillDirs.push(entry.name);
    } else {
      errors.push(
        `skills/${entry.name}: unexpected non-directory entry inside skills/`,
      );
    }
  }

  if (skillDirs.length === 0) {
    errors.push('skills/: must contain at least one skill directory');
    return;
  }

  const seenNames = new Set();
  for (const dirName of skillDirs.sort()) {
    if (!KEBAB_CASE_RE.test(dirName)) {
      errors.push(
        `skills/${dirName}: skill directory name must be lowercase kebab-case`,
      );
    }

    const skillFile = path.join(skillsDir, dirName, 'SKILL.md');
    const relPath = `skills/${dirName}/SKILL.md`;
    if (!existsWithExactCase(skillFile) || !isRegularFile(skillFile)) {
      errors.push(`${relPath}: file is missing`);
      continue;
    }

    const parsed = parseFrontmatter(fs.readFileSync(skillFile, 'utf8'));
    if (!parsed.ok) {
      errors.push(`${relPath}: ${parsed.error}`);
      continue;
    }

    const { name, description } = parsed.fields;
    if (!isNonEmptyString(name)) {
      errors.push(`${relPath}: frontmatter missing required "name"`);
    } else {
      if (!KEBAB_CASE_RE.test(name)) {
        errors.push(
          `${relPath}: frontmatter name '${name}' must be lowercase kebab-case`,
        );
      }
      if (name !== dirName) {
        errors.push(
          `${relPath}: frontmatter name '${name}' does not match directory '${dirName}'`,
        );
      }
      if (seenNames.has(name)) {
        errors.push(`${relPath}: duplicate skill name '${name}'`);
      }
      seenNames.add(name);
    }

    if (!isNonEmptyString(description)) {
      errors.push(`${relPath}: frontmatter missing non-empty "description"`);
    }
  }

  checks.push(`skills (${plural(skillDirs.length, 'skill')} checked)`);
}

export function stripFencedCodeBlocks(markdown) {
  const lines = normaliseNewlines(markdown).split('\n');
  const out = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLength = 0;
  let fenceIndent = 0;

  for (const line of lines) {
    if (!inFence) {
      const openMatch = /^([ ]*)(`{3,}|~{3,})(.*)$/.exec(line);
      if (openMatch) {
        const indent = openMatch[1].length;
        const char = openMatch[2][0];
        const info = openMatch[3];
        // CommonMark: backtick fence info strings cannot contain backticks
        if (char === '`' && info.includes('`')) {
          out.push(line);
          continue;
        }
        inFence = true;
        fenceChar = char;
        fenceLength = openMatch[2].length;
        fenceIndent = indent;
        out.push('');
        continue;
      }
      out.push(line);
    } else {
      const closeRe = new RegExp(
        `^[ ]{0,${fenceIndent + 3}}${fenceChar}{${fenceLength},}[ \\t]*$`,
      );
      if (closeRe.test(line)) {
        inFence = false;
        fenceChar = '';
        fenceLength = 0;
        fenceIndent = 0;
      }
      out.push('');
    }
  }

  return out.join('\n');
}

function stripInlineCodeSpans(text) {
  let result = '';
  let i = 0;

  while (i < text.length) {
    if (text[i] === '\\' && i + 1 < text.length) {
      result += text[i] + text[i + 1];
      i += 2;
      continue;
    }

    if (text[i] === '`') {
      let tickCount = 0;
      while (i + tickCount < text.length && text[i + tickCount] === '`') {
        tickCount++;
      }

      // CommonMark: closing run must have exact tickCount (not preceded/followed by `)
      let j = i + tickCount;
      let closeIdx = -1;
      while (j < text.length) {
        if (text[j] === '`') {
          let runLen = 0;
          while (j + runLen < text.length && text[j + runLen] === '`') {
            runLen++;
          }
          if (runLen === tickCount) {
            closeIdx = j;
            break;
          }
          j += runLen;
          continue;
        }
        j++;
      }

      if (closeIdx !== -1) {
        // Mask code span while preserving newline boundaries
        const span = text.slice(i, closeIdx + tickCount);
        result += span.replace(/[^\n]/g, ' ');
        i = closeIdx + tickCount;
        continue;
      }

      result += '`'.repeat(tickCount);
      i += tickCount;
      continue;
    }

    result += text[i];
    i++;
  }

  return result;
}

function unescapeCommonMark(str) {
  return str.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, '$1');
}

function parseLinkDestination(rawDestination) {
  const trimmed = rawDestination.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('<')) {
    let i = 1;
    while (i < trimmed.length) {
      if (trimmed[i] === '\\' && i + 1 < trimmed.length) {
        i += 2;
        continue;
      }
      if (trimmed[i] === '>') {
        return unescapeCommonMark(trimmed.slice(1, i).trim());
      }
      i++;
    }
  }

  // Destination ends at first unescaped whitespace (separating optional title)
  let end = 0;
  while (end < trimmed.length) {
    if (trimmed[end] === '\\' && end + 1 < trimmed.length) {
      end += 2;
      continue;
    }
    if (/\s/.test(trimmed[end])) {
      break;
    }
    end++;
  }

  return unescapeCommonMark(trimmed.slice(0, end));
}

function scanInlineLinks(text, destinations) {
  let i = 0;
  while (i < text.length) {
    if (text[i] === '\\') {
      i += 2;
      continue;
    }

    if (text[i] === '[') {
      let j = i + 1;
      let bracketDepth = 1;
      while (j < text.length && bracketDepth > 0) {
        if (text[j] === '\\') {
          j += 2;
          continue;
        }
        if (text[j] === '[') bracketDepth++;
        else if (text[j] === ']') bracketDepth--;
        j++;
      }

      if (bracketDepth === 0 && text[j] === '(') {
        let k = j + 1;
        while (k < text.length && (text[k] === ' ' || text[k] === '\t')) {
          k++;
        }

        let parenDepth = 1;
        let inAngle = text[k] === '<';
        let seenDestChar = false;
        let inTitleArea = false;
        if (inAngle) k++;
        let quoteChar = '';

        while (k < text.length && parenDepth > 0) {
          if (text[k] === '\\' && k + 1 < text.length) {
            if (!inAngle && !inTitleArea) seenDestChar = true;
            k += 2;
            continue;
          }
          if (inAngle) {
            if (text[k] === '>') {
              inAngle = false;
              seenDestChar = true;
              inTitleArea = true;
            }
          } else if (quoteChar) {
            if (text[k] === quoteChar) {
              quoteChar = '';
            }
          } else {
            if (inTitleArea && (text[k] === '"' || text[k] === "'")) {
              quoteChar = text[k];
            } else if (text[k] === '(') {
              parenDepth++;
              if (!inTitleArea) seenDestChar = true;
            } else if (text[k] === ')') {
              parenDepth--;
            } else if (/\s/.test(text[k])) {
              if (seenDestChar) inTitleArea = true;
            } else if (!inTitleArea) {
              seenDestChar = true;
            }
          }
          k++;
        }

        if (parenDepth === 0) {
          // Scan interior label recursively so linked images [![alt](img)](url) are checked
          const labelInner = text.slice(i + 1, j - 1);
          if (labelInner.includes('[') && labelInner.includes('(')) {
            scanInlineLinks(labelInner, destinations);
          }

          const rawDest = text.slice(j + 1, k - 1);
          const dest = parseLinkDestination(rawDest);
          if (dest) destinations.push(dest);
          i = k;
          continue;
        }
      }
    }

    i++;
  }
}

export function extractMarkdownLinks(markdown) {
  const withoutFences = stripFencedCodeBlocks(markdown);
  const cleaned = stripInlineCodeSpans(withoutFences);
  const destinations = [];

  // 1. Scan inline links [label](dest) and images ![alt](dest) (including linked images)
  scanInlineLinks(cleaned, destinations);

  // 2. Scan CommonMark reference-style link definitions: [ref]: dest [optional quoted/paren title]
  const refDefRe =
    /^[ ]{0,3}\[([^\]]+)\]:[ \t]*(<[^>\n]+>|[^\s\n]+)(?:[ \t]+(?:"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\((?:\\.|[^)\\\n])*\)))?[ \t]*$/gm;
  let refMatch;
  while ((refMatch = refDefRe.exec(cleaned)) !== null) {
    const dest = parseLinkDestination(refMatch[2]);
    if (dest) destinations.push(dest);
  }

  return destinations;
}

function collectFiles(rootDir, { dist = false, errors = [], realRootDir }) {
  const files = [];
  const resolvedRealRoot = realRootDir ?? fs.realpathSync(rootDir);

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === '.git' || entry.name === 'node_modules') {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      const relPath = toPosixRelative(rootDir, fullPath);

      if (entry.isSymbolicLink()) {
        if (dist) {
          errors.push(
            `dist layout: symlink '${relPath}' must not be present in dist`,
          );
          continue;
        }
        try {
          const realTarget = fs.realpathSync(fullPath);
          if (!isSubpath(resolvedRealRoot, realTarget)) {
            errors.push(`symlink '${relPath}' escapes repository root`);
            continue;
          }
          const stat = fs.statSync(realTarget);
          if (stat.isFile()) {
            files.push(fullPath);
          }
        } catch {
          errors.push(`broken symlink '${relPath}'`);
        }
        continue;
      }

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return files.sort();
}

export function validateMarkdownLinks(rootDir, errors, checks, ctx = {}) {
  const realRootDir = ctx.realRootDir ?? fs.realpathSync(rootDir);
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);
  const allFiles =
    ctx.allFiles ?? collectFiles(rootDir, { dist: false, errors, realRootDir });

  const mdFiles = allFiles.filter((f) => f.toLowerCase().endsWith('.md'));
  let linkCount = 0;

  for (const mdFile of mdFiles) {
    const relSource = toPosixRelative(rootDir, mdFile);
    const content = fs.readFileSync(mdFile, 'utf8');
    const destinations = extractMarkdownLinks(content);

    for (const dest of destinations) {
      if (dest.startsWith('#')) {
        continue;
      }

      // Reject local Windows drive paths and file: URIs before skipping external schemes
      if (WINDOWS_DRIVE_RE.test(dest)) {
        errors.push(
          `${relSource}: non-portable Windows path link '${dest}'; use a relative link`,
        );
        continue;
      }
      if (/^file:/i.test(dest)) {
        errors.push(
          `${relSource}: non-portable file: URI link '${dest}'; use a relative link`,
        );
        continue;
      }
      if (URI_SCHEME_RE.test(dest)) {
        continue;
      }

      const withoutFragment = dest.split('#')[0].split('?')[0];
      if (!withoutFragment) {
        continue;
      }
      linkCount++;

      let decoded;
      try {
        decoded = decodeURIComponent(withoutFragment);
      } catch {
        errors.push(
          `${relSource}: malformed URI encoding in relative link '${dest}'`,
        );
        continue;
      }

      if (withoutFragment.includes('\\') || decoded.includes('\\')) {
        errors.push(
          `${relSource}: relative link '${dest}' must use forward slashes '/' rather than backslashes`,
        );
        continue;
      }

      if (decoded.startsWith('/')) {
        errors.push(
          `${relSource}: absolute path link '${dest}' is not portable; use a relative link`,
        );
        continue;
      }

      const resolved = path.resolve(path.dirname(mdFile), decoded);
      if (!isSubpath(rootDir, resolved)) {
        errors.push(
          `${relSource}: relative link '${dest}' escapes repository root`,
        );
      } else if (
        !existsWithExactCase(resolved) ||
        !isRealSubpath(realRootDir, resolved)
      ) {
        errors.push(`${relSource}: broken relative link '${dest}'`);
      }
    }
  }

  checks.push(
    `Markdown links (${plural(linkCount, 'relative link')} across ${plural(mdFiles.length, 'file')})`,
  );
}

export function validateRoadmapFile(
  rootDir,
  relPath,
  { requireNoPlaceholders },
  errors,
  checks,
  ctx = {},
) {
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);

  const filePath = path.join(rootDir, relPath);
  if (!existsWithExactCase(filePath) || !isRegularFile(filePath)) {
    errors.push(`${relPath}: file is missing`);
    return;
  }

  const content = stripFencedCodeBlocks(fs.readFileSync(filePath, 'utf8'));

  if (
    !content.includes('[ ]') ||
    !content.includes('[~]') ||
    !content.includes('[x]')
  ) {
    errors.push(`${relPath}: missing Status Legend markers ([ ], [~], [x])`);
  }

  if (requireNoPlaceholders) {
    const placeholderMatch = PLACEHOLDER_RE.exec(content);
    if (placeholderMatch) {
      errors.push(
        `${relPath}: contains unfilled template placeholder '${placeholderMatch[0]}'`,
      );
    }
  }

  const headingRe = /^##\s+(\d+)\.\s+(.+)$/gm;
  const milestones = [];
  let match;
  while ((match = headingRe.exec(content)) !== null) {
    milestones.push({
      number: Number(match[1]),
      title: match[2].trim(),
      start: match.index,
      bodyStart: match.index + match[0].length,
    });
  }

  if (milestones.length === 0) {
    errors.push(
      `${relPath}: missing numbered milestone headings (expected '## 1. ...')`,
    );
    return;
  }

  milestones.forEach((milestone, idx) => {
    const expectedNumber = idx + 1;
    if (milestone.number !== expectedNumber) {
      errors.push(
        `${relPath}: milestone headings must be sequential starting at 1 (expected '## ${expectedNumber}.', found '## ${milestone.number}.')`,
      );
    }

    const nextHeadingRe = /^#{1,2}\s+/gm;
    nextHeadingRe.lastIndex = milestone.bodyStart;
    const nextHeading = nextHeadingRe.exec(content);
    const sectionEnd = nextHeading ? nextHeading.index : content.length;
    const sectionBody = content.slice(milestone.bodyStart, sectionEnd);

    if (!/^[ \t]*-\s+(?:`\[[ ~x]\]`|\[[ ~x]\])\s+/m.test(sectionBody)) {
      errors.push(
        `${relPath}: Milestone ${milestone.number} must contain at least one checkbox item`,
      );
    }
  });

  checks.push(`${relPath} (${plural(milestones.length, 'milestone')})`);
}

export function validateOverlayTemplates(rootDir, errors, checks, ctx = {}) {
  const realRootDir = ctx.realRootDir ?? fs.realpathSync(rootDir);
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);

  const overlayDir = path.join(rootDir, 'templates', 'project-skills');
  if (!existsWithExactCase(overlayDir)) {
    errors.push('templates/project-skills/: directory is missing');
    return;
  }
  if (!isDirectory(overlayDir) || !isRealSubpath(realRootDir, overlayDir)) {
    errors.push(
      'templates/project-skills/: expected a directory inside the repository',
    );
    return;
  }

  const expectedSet = new Set(OVERLAY_TEMPLATE_FILES);
  const entries = fs
    .readdirSync(overlayDir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.isFile() && isJunkFileName(entry.name)) {
      if (!ctx.dist) {
        errors.push(
          `templates/project-skills/${entry.name}: junk file must not be present in templates/project-skills/`,
        );
      }
      continue;
    }
    if (!expectedSet.has(entry.name)) {
      errors.push(
        `templates/project-skills/${entry.name}: unexpected entry inside templates/project-skills/`,
      );
    }
  }

  for (const fileName of OVERLAY_TEMPLATE_FILES) {
    const filePath = path.join(overlayDir, fileName);
    const relPath = `templates/project-skills/${fileName}`;
    if (!existsWithExactCase(filePath)) {
      errors.push(`${relPath}: file is missing`);
      continue;
    }
    if (!isRegularFile(filePath) || !isRealSubpath(realRootDir, filePath)) {
      errors.push(`${relPath}: expected a regular file inside the repository`);
      continue;
    }

    const content = normaliseNewlines(fs.readFileSync(filePath, 'utf8'));
    const firstNonEmpty = content
      .split('\n')
      .find((line) => line.trim().length > 0);
    if (!firstNonEmpty || !/^#\s+\S/.test(firstNonEmpty)) {
      errors.push(
        `${relPath}: must be non-empty and start with a level-1 Markdown heading ('# ...')`,
      );
    }
  }

  checks.push(
    `templates/project-skills (${plural(OVERLAY_TEMPLATE_FILES.length, 'template')})`,
  );
}

export function validateDistLayout(rootDir, errors, checks, ctx = {}) {
  const allFiles =
    ctx.allFiles ??
    collectFiles(rootDir, {
      dist: true,
      errors,
      realRootDir: ctx.realRootDir ?? fs.realpathSync(rootDir),
    });

  const allowSet = new Set(DIST_ALLOWLIST);
  const topEntries = fs.readdirSync(rootDir, { withFileTypes: true });
  const topEntryMap = new Map(topEntries.map((e) => [e.name, e]));
  const flaggedRootEntries = new Set();

  for (const [required, expectedType] of Object.entries(DIST_ALLOWLIST_TYPES)) {
    const entry = topEntryMap.get(required);
    if (!entry) {
      errors.push(`dist layout: missing required consumer entry '${required}'`);
      continue;
    }
    if (expectedType === 'file' && !entry.isFile()) {
      errors.push(
        `dist layout: expected '${required}' to be a regular file`,
      );
    } else if (expectedType === 'dir' && !entry.isDirectory()) {
      errors.push(`dist layout: expected '${required}' to be a directory`);
    }
  }

  for (const entry of topEntries) {
    if (entry.name === '.git') {
      continue;
    }
    if (!allowSet.has(entry.name)) {
      flaggedRootEntries.add(entry.name);
      errors.push(
        `dist layout: unexpected non-consumer entry '${entry.name}' must not be present in dist`,
      );
    }
  }

  for (const fullPath of allFiles) {
    const relPath = toPosixRelative(rootDir, fullPath);
    if (!relPath.includes('/') && flaggedRootEntries.has(relPath)) {
      continue;
    }
    const baseName = path.basename(fullPath);
    if (isJunkFileName(baseName)) {
      errors.push(
        `dist layout: junk file '${relPath}' must not be present in dist`,
      );
    }
  }

  checks.push(
    `dist layout (${plural(DIST_ALLOWLIST.length, 'allowlisted entry', 'allowlisted entries')})`,
  );
}

export function validateRepository({ rootDir, dist = false }) {
  const resolvedRoot = path.resolve(rootDir);
  const errors = [];
  const checks = [];

  if (!isDirectory(resolvedRoot)) {
    return {
      ok: false,
      errors: [`root path is not an existing directory: ${resolvedRoot}`],
      checks,
    };
  }

  const realRootDir = fs.realpathSync(resolvedRoot);
  const existsWithExactCase = createExactCaseChecker(resolvedRoot);
  const allFiles = collectFiles(resolvedRoot, { dist, errors, realRootDir });
  const ctx = { realRootDir, existsWithExactCase, allFiles, dist };

  if (dist) {
    validateDistLayout(resolvedRoot, errors, checks, ctx);
  } else {
    validateWorkspaceSkillsConfig(resolvedRoot, errors, checks, ctx);
  }

  validateManifest(resolvedRoot, errors, checks, ctx);
  validateSkills(resolvedRoot, errors, checks, ctx);
  validateMarkdownLinks(resolvedRoot, errors, checks, ctx);
  validateRoadmapFile(
    resolvedRoot,
    'templates/ROADMAP.md',
    { requireNoPlaceholders: false },
    errors,
    checks,
    ctx,
  );
  validateOverlayTemplates(resolvedRoot, errors, checks, ctx);

  if (!dist) {
    validateRoadmapFile(
      resolvedRoot,
      'ROADMAP.md',
      { requireNoPlaceholders: true },
      errors,
      checks,
      ctx,
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    checks,
  };
}

export function parseCliArgs(argv) {
  let rootDir = process.cwd();
  let dist = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--dist') {
      dist = true;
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

  return { rootDir, dist, help };
}

function printUsage(stream = process.stdout) {
  stream.write(
    'Usage: node scripts/validate.mjs [--root <dir> | --root=<dir>] [--dist] [--help]\n',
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
    const { rootDir, dist, help } = parseCliArgs(process.argv.slice(2));
    if (help) {
      printUsage(process.stdout);
    } else {
      const result = validateRepository({ rootDir, dist });
      const mode = dist ? 'dist' : 'main';

      if (!result.ok) {
        console.error(
          `Validation failed (${mode} mode, ${plural(result.errors.length, 'error')}):`,
        );
        for (const err of result.errors) {
          console.error(`  - ${err}`);
        }
        process.exitCode = 1;
      } else {
        console.log(`Validation passed (${mode} mode):`);
        for (const check of result.checks) {
          console.log(`  - OK ${check}`);
        }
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
