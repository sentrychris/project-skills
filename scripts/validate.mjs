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

export const ALLOWED_CLAUDE_MANIFEST_FIELDS = Object.freeze([
  'name',
  'displayName',
  'version',
  'description',
  'author',
  'homepage',
  'repository',
  'license',
  'keywords',
  'skills',
  'commands',
  'agents',
  'hooks',
  'mcpServers',
]);

export const ALLOWED_CLAUDE_MARKETPLACE_FIELDS = Object.freeze([
  '$schema',
  'name',
  'owner',
  'metadata',
  'plugins',
]);

export const ALLOWED_CLAUDE_MARKETPLACE_METADATA_FIELDS = Object.freeze([
  'description',
  'version',
  'pluginRoot',
]);

export const ALLOWED_CLAUDE_MARKETPLACE_PLUGIN_FIELDS = Object.freeze([
  'name',
  'source',
  'description',
  'version',
  'author',
  'homepage',
  'repository',
  'license',
  'keywords',
  'skills',
]);

export const ALLOWED_CURSOR_MANIFEST_FIELDS = Object.freeze([
  '$schema',
  'name',
  'displayName',
  'version',
  'description',
  'author',
  'publisher',
  'homepage',
  'repository',
  'license',
  'logo',
  'keywords',
  'skills',
  'rules',
  'agents',
  'commands',
  'hooks',
  'variables',
  'minClientVersions',
]);

export const ALLOWED_GEMINI_EXTENSION_FIELDS = Object.freeze([
  'name',
  'version',
  'description',
  'contextFileName',
  'mcpServers',
  'settings',
]);

export const ALLOWED_LOGO_EXTENSIONS = Object.freeze([
  '.png',
  '.svg',
  '.jpg',
  '.jpeg',
  '.webp',
]);

export const DIST_ALLOWLIST_TYPES = Object.freeze({
  '.claude-plugin': 'dir',
  '.cursor-plugin': 'dir',
  'gemini-extension.json': 'file',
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

export const SKILL_TEMPLATE_SYNC_PAIRS = Object.freeze([
  Object.freeze({
    canonical: 'templates/ROADMAP.md',
    bundled: 'skills/init-roadmap/assets/ROADMAP.md',
  }),
  ...OVERLAY_TEMPLATE_FILES.map((fileName) =>
    Object.freeze({
      canonical: `templates/project-skills/${fileName}`,
      bundled: `skills/configure-project-skills/assets/project-skills/${fileName}`,
    }),
  ),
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

function validateSvgLogo(manifestLabel, svgPath, errors) {
  const content = normaliseNewlines(fs.readFileSync(svgPath, 'utf8'));
  const openTagMatch = /<svg\b([^>]*)>/i.exec(content);
  if (!openTagMatch || !/<\/svg>\s*$/i.test(content.trim())) {
    errors.push(
      `${manifestLabel}: logo SVG '${path.basename(svgPath)}' is missing a valid <svg>...</svg> root element`,
    );
    return;
  }

  const attrsText = openTagMatch[1];
  const widthRaw = extractSvgAttr(attrsText, 'width');
  const heightRaw = extractSvgAttr(attrsText, 'height');
  const viewBoxRaw = extractSvgAttr(attrsText, 'viewBox');

  if (widthRaw === null && heightRaw === null && viewBoxRaw === null) {
    errors.push(
      `${manifestLabel}: logo SVG must define square width/height or a square viewBox`,
    );
    return;
  }

  if (widthRaw !== null || heightRaw !== null) {
    if (widthRaw === null || heightRaw === null) {
      errors.push(
        `${manifestLabel}: logo SVG must specify both width and height when either is set`,
      );
    } else {
      const width = parseSvgNumericAttr(widthRaw);
      const height = parseSvgNumericAttr(heightRaw);
      if (width === null || height === null) {
        errors.push(
          `${manifestLabel}: logo SVG width/height must be positive numbers`,
        );
      } else if (width !== height) {
        errors.push(
          `${manifestLabel}: logo SVG must be square (got ${width}x${height})`,
        );
      }
    }
  }

  if (viewBoxRaw !== null) {
    const tokens =
      viewBoxRaw.trim() === '' ? [] : viewBoxRaw.trim().split(/[\s,]+/);
    const parts = tokens.map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      errors.push(
        `${manifestLabel}: logo SVG has invalid viewBox '${viewBoxRaw}'`,
      );
    } else if (parts[2] <= 0 || parts[3] <= 0 || parts[2] !== parts[3]) {
      errors.push(
        `${manifestLabel}: logo SVG viewBox must be square with positive dimensions (got ${parts[2]}x${parts[3]})`,
      );
    }
  }
}

function validateLogoField(
  manifestLabel,
  logo,
  rootDir,
  realRootDir,
  existsWithExactCase,
  errors,
) {
  if (!isNonEmptyString(logo)) {
    errors.push(
      `${manifestLabel}: "logo" must be a non-empty relative path string`,
    );
    return;
  }
  const segments = logo.split('/');
  const ext = path.extname(logo).toLowerCase();
  if (logo.includes('\\')) {
    errors.push(
      `${manifestLabel}: "logo" must use forward slashes '/' rather than backslashes (got '${logo}')`,
    );
  } else if (
    WINDOWS_DRIVE_RE.test(logo) ||
    URI_SCHEME_RE.test(logo) ||
    logo.startsWith('/') ||
    segments.includes('..')
  ) {
    errors.push(
      `${manifestLabel}: "logo" must be a relative path inside the plugin (got '${logo}')`,
    );
  } else if (!ALLOWED_LOGO_EXTENSIONS.includes(ext)) {
    errors.push(
      `${manifestLabel}: "logo" has unsupported extension '${ext}' (allowed: ${ALLOWED_LOGO_EXTENSIONS.join(', ')})`,
    );
  } else {
    const resolvedLogo = path.resolve(rootDir, logo);
    if (
      !isSubpath(rootDir, resolvedLogo) ||
      !existsWithExactCase(resolvedLogo) ||
      !isRegularFile(resolvedLogo) ||
      !isRealSubpath(realRootDir, resolvedLogo)
    ) {
      errors.push(`${manifestLabel}: "logo" asset does not exist at '${logo}'`);
    } else if (ext === '.svg') {
      validateSvgLogo(manifestLabel, resolvedLogo, errors);
    }
  }
}

function validateAuthorField(
  manifestLabel,
  author,
  errors,
  { allowEmail = false, allowString = true, fieldName = 'author' } = {},
) {
  if (allowString && typeof author === 'string') {
    if (!isNonEmptyString(author)) {
      errors.push(`${manifestLabel}: "${fieldName}" string must be non-empty`);
    }
    return;
  }
  if (!isPlainObject(author)) {
    const shape = allowString
      ? allowEmail
        ? 'a string or an object { name, email?, url? }'
        : 'a string or an object { name, url? }'
      : allowEmail
        ? 'an object { name, email?, url? }'
        : 'an object { name, url? }';
    errors.push(`${manifestLabel}: "${fieldName}" must be ${shape}`);
    return;
  }
  const allowedKeys = allowEmail
    ? new Set(['name', 'email', 'url'])
    : new Set(['name', 'url']);
  const unknownKeys = Object.keys(author).filter((k) => !allowedKeys.has(k));
  if (unknownKeys.length > 0) {
    errors.push(
      `${manifestLabel}: "${fieldName}" has unsupported fields: ${unknownKeys.join(', ')}`,
    );
  }
  if (!isNonEmptyString(author.name)) {
    errors.push(`${manifestLabel}: "${fieldName}.name" must be a non-empty string`);
  }
  if (
    allowEmail &&
    author.email !== undefined &&
    !isNonEmptyString(author.email)
  ) {
    errors.push(
      `${manifestLabel}: "${fieldName}.email" must be a non-empty string`,
    );
  }
  if (author.url !== undefined && !isHttpsUrl(author.url)) {
    errors.push(
      `${manifestLabel}: "${fieldName}.url" must be an https:// URL (got '${author.url}')`,
    );
  }
}

function validateRepositoryField(
  manifestLabel,
  repository,
  errors,
  { allowObject = true } = {},
) {
  if (typeof repository === 'string') {
    if (!isHttpsUrl(repository)) {
      errors.push(
        `${manifestLabel}: "repository" must be an https:// URL (got '${repository}')`,
      );
    }
  } else if (allowObject && isPlainObject(repository)) {
    const unknownRepoKeys = Object.keys(repository).filter(
      (k) => k !== 'type' && k !== 'url',
    );
    if (unknownRepoKeys.length > 0) {
      errors.push(
        `${manifestLabel}: "repository" has unsupported fields: ${unknownRepoKeys.join(', ')}`,
      );
    }
    if (repository.type !== 'git') {
      errors.push(
        `${manifestLabel}: "repository.type" must be "git" (got '${repository.type}')`,
      );
    }
    if (!isHttpsUrl(repository.url)) {
      errors.push(
        `${manifestLabel}: "repository.url" must be an https:// URL (got '${repository.url}')`,
      );
    }
  } else {
    errors.push(
      allowObject
        ? `${manifestLabel}: "repository" must be an https:// URL or { type: "git", url }`
        : `${manifestLabel}: "repository" must be an https:// URL string`,
    );
  }
}

function validateKeywordsField(manifestLabel, keywords, errors) {
  if (!Array.isArray(keywords) || keywords.length === 0) {
    errors.push(
      `${manifestLabel}: "keywords" must be a non-empty array of strings`,
    );
    return false;
  }
  let ok = true;
  const seen = new Set();
  keywords.forEach((kw, idx) => {
    if (!isNonEmptyString(kw)) {
      errors.push(
        `${manifestLabel}: "keywords[${idx}]" must be a non-empty string`,
      );
      ok = false;
    } else if (seen.has(kw)) {
      errors.push(`${manifestLabel}: duplicate keyword '${kw}'`);
      ok = false;
    } else {
      seen.add(kw);
    }
  });
  return ok;
}

function checkSiblingManifestParity(siblingManifests, errors) {
  if (siblingManifests.length < 2) return;

  const refLicenseEntry = siblingManifests.find((item) =>
    isNonEmptyString(item.manifest.license),
  );
  if (refLicenseEntry) {
    const refLicense = refLicenseEntry.manifest.license;
    for (const item of siblingManifests) {
      if (item === refLicenseEntry) continue;
      if (item.manifest.license === undefined) {
        errors.push(
          `${item.label}: "license" is missing (must match ${refLicenseEntry.label} '${refLicense}')`,
        );
      } else if (
        isNonEmptyString(item.manifest.license) &&
        item.manifest.license !== refLicense
      ) {
        errors.push(
          `${item.label}: "license" ('${item.manifest.license}') must match ${refLicenseEntry.label} ('${refLicense}')`,
        );
      }
    }
  }

  const refKeywordsEntry = siblingManifests.find(
    (item) => item.manifest.keywords !== undefined && item.keywordsValid,
  );
  if (refKeywordsEntry) {
    const refKeywords = refKeywordsEntry.manifest.keywords;
    const refJson = JSON.stringify(refKeywords);
    for (const item of siblingManifests) {
      if (item === refKeywordsEntry) continue;
      if (item.manifest.keywords === undefined) {
        errors.push(
          `${item.label}: "keywords" is missing (must match ${refKeywordsEntry.label} ${refJson})`,
        );
      } else if (item.keywordsValid) {
        const candKeywords = item.manifest.keywords;
        const equal =
          candKeywords.length === refKeywords.length &&
          candKeywords.every((kw, idx) => kw === refKeywords[idx]);
        if (!equal) {
          errors.push(
            `${item.label}: "keywords" (${JSON.stringify(candKeywords)}) must match ${refKeywordsEntry.label} (${refJson})`,
          );
        }
      }
    }
  }
}

function extractAuthorName(author) {
  if (typeof author === 'string') return author.trim();
  if (isPlainObject(author) && typeof author.name === 'string') {
    return author.name.trim();
  }
  return null;
}

function extractAuthorUrl(author) {
  if (isPlainObject(author) && typeof author.url === 'string') {
    return author.url.trim();
  }
  return null;
}

function extractRepositoryUrl(repository) {
  if (typeof repository === 'string') return repository.trim();
  if (isPlainObject(repository) && typeof repository.url === 'string') {
    return repository.url.trim();
  }
  return null;
}

function readStrictJsonObject(
  relPath,
  rootDir,
  realRootDir,
  existsWithExactCase,
  errors,
) {
  const filePath = path.join(rootDir, relPath);
  if (!existsWithExactCase(filePath)) {
    errors.push(`${relPath}: file is missing`);
    return null;
  }
  if (!isRegularFile(filePath) || !isRealSubpath(realRootDir, filePath)) {
    errors.push(`${relPath}: expected a regular file inside the repository`);
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(stripBom(fs.readFileSync(filePath, 'utf8')));
  } catch (err) {
    errors.push(`${relPath}: invalid JSON (${err.message})`);
    return null;
  }

  if (!isPlainObject(parsed)) {
    errors.push(`${relPath}: top-level value must be a JSON object`);
    return null;
  }
  return parsed;
}

function validateStrictDirEntries(
  dirRelPath,
  expectedNames,
  rootDir,
  realRootDir,
  existsWithExactCase,
  dist,
  errors,
) {
  const dirPath = path.join(rootDir, dirRelPath);
  if (!existsWithExactCase(dirPath)) {
    errors.push(`${dirRelPath}/: directory is missing`);
    return false;
  }
  if (!isDirectory(dirPath) || !isRealSubpath(realRootDir, dirPath)) {
    errors.push(`${dirRelPath}/: expected a directory inside the repository`);
    return false;
  }

  const expectedSet = new Set(expectedNames);
  const entries = fs
    .readdirSync(dirPath, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.isFile() && isJunkFileName(entry.name)) {
      if (!dist) {
        errors.push(
          `${dirRelPath}/${entry.name}: junk file must not be present in ${dirRelPath}/`,
        );
      }
      continue;
    }
    if (!expectedSet.has(entry.name)) {
      errors.push(
        `${dirRelPath}/${entry.name}: unexpected entry inside ${dirRelPath}/`,
      );
    }
  }
  return true;
}

export function validateManifest(rootDir, errors, checks, ctx = {}) {
  const realRootDir = ctx.realRootDir ?? fs.realpathSync(rootDir);
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);

  const manifest = readStrictJsonObject(
    'plugin.json',
    rootDir,
    realRootDir,
    existsWithExactCase,
    errors,
  );
  if (!manifest) {
    return null;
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
    validateLogoField(
      'plugin.json',
      manifest.logo,
      rootDir,
      realRootDir,
      existsWithExactCase,
      errors,
    );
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
    validateAuthorField('plugin.json', manifest.author, errors, {
      allowEmail: false,
    });
  }

  if (manifest.homepage !== undefined && !isHttpsUrl(manifest.homepage)) {
    errors.push(
      `plugin.json: "homepage" must be an https:// URL (got '${manifest.homepage}')`,
    );
  }

  if (manifest.repository !== undefined) {
    validateRepositoryField('plugin.json', manifest.repository, errors);
  }

  if (
    manifest.disabled !== undefined &&
    typeof manifest.disabled !== 'boolean'
  ) {
    errors.push('plugin.json: "disabled" must be a boolean');
  }

  checks.push(`plugin.json (${plural(Object.keys(manifest).length, 'field')})`);
  return manifest;
}

function checkManifestParity(
  manifestLabel,
  candidate,
  rootManifest,
  errors,
  options = {},
) {
  if (!rootManifest) return;

  const {
    checkName = true,
    checkVersion = true,
    checkDescription = true,
    checkDisplayName = false,
    requireDisplayName = false,
    checkLogo = false,
    requireLogo = false,
    checkAuthor = false,
    checkRepository = false,
  } = options;

  if (
    checkName &&
    isNonEmptyString(rootManifest.name) &&
    isNonEmptyString(candidate.name) &&
    candidate.name !== rootManifest.name
  ) {
    errors.push(
      `${manifestLabel}: "name" ('${candidate.name}') must match plugin.json ('${rootManifest.name}')`,
    );
  }

  if (
    checkVersion &&
    isNonEmptyString(rootManifest.version) &&
    isNonEmptyString(candidate.version) &&
    candidate.version !== rootManifest.version
  ) {
    errors.push(
      `${manifestLabel}: "version" ('${candidate.version}') must match plugin.json ('${rootManifest.version}')`,
    );
  }

  if (
    checkDescription &&
    isNonEmptyString(rootManifest.description) &&
    isNonEmptyString(candidate.description) &&
    candidate.description !== rootManifest.description
  ) {
    errors.push(`${manifestLabel}: "description" must match plugin.json`);
  }

  if (checkDisplayName && isNonEmptyString(rootManifest.displayName)) {
    if (candidate.displayName === undefined) {
      if (requireDisplayName) {
        errors.push(
          `${manifestLabel}: "displayName" is missing (must match plugin.json '${rootManifest.displayName}')`,
        );
      }
    } else if (
      isNonEmptyString(candidate.displayName) &&
      candidate.displayName !== rootManifest.displayName
    ) {
      errors.push(
        `${manifestLabel}: "displayName" ('${candidate.displayName}') must match plugin.json ('${rootManifest.displayName}')`,
      );
    }
  }

  if (checkLogo && isNonEmptyString(rootManifest.logo)) {
    if (candidate.logo === undefined) {
      if (requireLogo) {
        errors.push(
          `${manifestLabel}: "logo" is missing (must match plugin.json '${rootManifest.logo}')`,
        );
      }
    } else if (
      isNonEmptyString(candidate.logo) &&
      candidate.logo !== rootManifest.logo
    ) {
      errors.push(
        `${manifestLabel}: "logo" ('${candidate.logo}') must match plugin.json ('${rootManifest.logo}')`,
      );
    }
  }

  if (checkAuthor && rootManifest.author !== undefined) {
    const rootAuthor = extractAuthorName(rootManifest.author);
    const rootAuthorUrl = extractAuthorUrl(rootManifest.author);
    if (candidate.author === undefined) {
      if (rootAuthor) {
        errors.push(
          `${manifestLabel}: "author" is missing (must match plugin.json '${rootAuthor}')`,
        );
      }
    } else {
      const candAuthor = extractAuthorName(candidate.author);
      const candAuthorUrl = extractAuthorUrl(candidate.author);
      if (rootAuthor && candAuthor && candAuthor !== rootAuthor) {
        errors.push(
          `${manifestLabel}: "author.name" ('${candAuthor}') must match plugin.json ('${rootAuthor}')`,
        );
      }
      if (
        isPlainObject(candidate.author) &&
        rootAuthorUrl &&
        candAuthorUrl !== rootAuthorUrl
      ) {
        errors.push(
          `${manifestLabel}: "author.url" (${candAuthorUrl ? `'${candAuthorUrl}'` : 'missing'}) must match plugin.json ('${rootAuthorUrl}')`,
        );
      }
    }
  }

  if (checkRepository && rootManifest.repository !== undefined) {
    const rootRepo = extractRepositoryUrl(rootManifest.repository);
    if (candidate.repository === undefined) {
      if (rootRepo) {
        errors.push(
          `${manifestLabel}: "repository" is missing (must match plugin.json '${rootRepo}')`,
        );
      }
    } else {
      const candRepo = extractRepositoryUrl(candidate.repository);
      if (rootRepo && candRepo && candRepo !== rootRepo) {
        errors.push(
          `${manifestLabel}: "repository" ('${candRepo}') must match plugin.json ('${rootRepo}')`,
        );
      }
    }
  }
}

export function validateProviderManifests(
  rootDir,
  rootManifest,
  errors,
  checks,
  ctx = {},
) {
  const realRootDir = ctx.realRootDir ?? fs.realpathSync(rootDir);
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);
  const dist = Boolean(ctx.dist);
  const checkedLabels = [];
  const siblingManifests = [];

  // 1. Claude Code plugin + marketplace manifests (.claude-plugin/)
  const claudeDirOk = validateStrictDirEntries(
    '.claude-plugin',
    ['marketplace.json', 'plugin.json'],
    rootDir,
    realRootDir,
    existsWithExactCase,
    dist,
    errors,
  );

  if (claudeDirOk) {
    const claudePlugin = readStrictJsonObject(
      '.claude-plugin/plugin.json',
      rootDir,
      realRootDir,
      existsWithExactCase,
      errors,
    );
    if (claudePlugin) {
      const allowed = new Set(ALLOWED_CLAUDE_MANIFEST_FIELDS);
      for (const key of Object.keys(claudePlugin)) {
        if (!allowed.has(key)) {
          errors.push(
            `.claude-plugin/plugin.json: unsupported top-level field '${key}'`,
          );
        }
      }
      if (!isNonEmptyString(claudePlugin.name)) {
        errors.push(
          '.claude-plugin/plugin.json: required field "name" must be a non-empty string',
        );
      } else if (!KEBAB_CASE_RE.test(claudePlugin.name)) {
        errors.push(
          `.claude-plugin/plugin.json: "name" must be lowercase kebab-case (got '${claudePlugin.name}')`,
        );
      }
      if (
        claudePlugin.displayName !== undefined &&
        !isNonEmptyString(claudePlugin.displayName)
      ) {
        errors.push(
          '.claude-plugin/plugin.json: "displayName" must be a non-empty string',
        );
      }
      if (
        typeof claudePlugin.version !== 'string' ||
        !SEMVER_RE.test(claudePlugin.version)
      ) {
        errors.push(
          `.claude-plugin/plugin.json: required field "version" must be a valid semantic version (got '${claudePlugin.version}')`,
        );
      }
      if (!isNonEmptyString(claudePlugin.description)) {
        errors.push(
          '.claude-plugin/plugin.json: required field "description" must be a non-empty string',
        );
      }
      if (claudePlugin.author !== undefined) {
        validateAuthorField(
          '.claude-plugin/plugin.json',
          claudePlugin.author,
          errors,
          { allowEmail: true, allowString: false },
        );
      }
      if (
        claudePlugin.homepage !== undefined &&
        !isHttpsUrl(claudePlugin.homepage)
      ) {
        errors.push(
          `.claude-plugin/plugin.json: "homepage" must be an https:// URL (got '${claudePlugin.homepage}')`,
        );
      }
      if (claudePlugin.repository !== undefined) {
        validateRepositoryField(
          '.claude-plugin/plugin.json',
          claudePlugin.repository,
          errors,
          { allowObject: false },
        );
      }
      if (
        claudePlugin.license !== undefined &&
        !isNonEmptyString(claudePlugin.license)
      ) {
        errors.push(
          '.claude-plugin/plugin.json: "license" must be a non-empty string',
        );
      }
      let claudeKeywordsValid = false;
      if (claudePlugin.keywords !== undefined) {
        claudeKeywordsValid = validateKeywordsField(
          '.claude-plugin/plugin.json',
          claudePlugin.keywords,
          errors,
        );
      }
      checkManifestParity(
        '.claude-plugin/plugin.json',
        claudePlugin,
        rootManifest,
        errors,
        {
          checkDisplayName: true,
          requireDisplayName: false,
          checkAuthor: true,
          checkRepository: true,
        },
      );
      siblingManifests.push({
        label: '.claude-plugin/plugin.json',
        manifest: claudePlugin,
        keywordsValid: claudeKeywordsValid,
      });
      checkedLabels.push('.claude-plugin/plugin.json');
    }

    const claudeMarketplace = readStrictJsonObject(
      '.claude-plugin/marketplace.json',
      rootDir,
      realRootDir,
      existsWithExactCase,
      errors,
    );
    if (claudeMarketplace) {
      const allowed = new Set(ALLOWED_CLAUDE_MARKETPLACE_FIELDS);
      for (const key of Object.keys(claudeMarketplace)) {
        if (!allowed.has(key)) {
          errors.push(
            `.claude-plugin/marketplace.json: unsupported top-level field '${key}'`,
          );
        }
      }
      if (
        claudeMarketplace.$schema !== undefined &&
        !isHttpsUrl(claudeMarketplace.$schema)
      ) {
        errors.push(
          `.claude-plugin/marketplace.json: "$schema" must be an https:// URL (got '${claudeMarketplace.$schema}')`,
        );
      }
      if (!isNonEmptyString(claudeMarketplace.name)) {
        errors.push(
          '.claude-plugin/marketplace.json: required field "name" must be a non-empty string',
        );
      } else if (!KEBAB_CASE_RE.test(claudeMarketplace.name)) {
        errors.push(
          `.claude-plugin/marketplace.json: "name" must be lowercase kebab-case (got '${claudeMarketplace.name}')`,
        );
      }
      checkManifestParity(
        '.claude-plugin/marketplace.json',
        claudeMarketplace,
        rootManifest,
        errors,
        { checkVersion: false, checkDescription: false },
      );

      if (claudeMarketplace.owner === undefined) {
        errors.push(
          '.claude-plugin/marketplace.json: required field "owner" is missing',
        );
      } else {
        validateAuthorField(
          '.claude-plugin/marketplace.json',
          claudeMarketplace.owner,
          errors,
          { allowEmail: true, allowString: false, fieldName: 'owner' },
        );
        const rootAuthor = extractAuthorName(rootManifest?.author);
        const rootAuthorUrl = extractAuthorUrl(rootManifest?.author);
        const ownerName = extractAuthorName(claudeMarketplace.owner);
        const ownerUrl = extractAuthorUrl(claudeMarketplace.owner);
        if (rootAuthor && ownerName && ownerName !== rootAuthor) {
          errors.push(
            `.claude-plugin/marketplace.json: "owner.name" ('${ownerName}') must match plugin.json ('${rootAuthor}')`,
          );
        }
        if (
          isPlainObject(claudeMarketplace.owner) &&
          rootAuthorUrl &&
          ownerUrl !== rootAuthorUrl
        ) {
          errors.push(
            `.claude-plugin/marketplace.json: "owner.url" (${ownerUrl ? `'${ownerUrl}'` : 'missing'}) must match plugin.json ('${rootAuthorUrl}')`,
          );
        }
      }

      if (!isPlainObject(claudeMarketplace.metadata)) {
        errors.push(
          '.claude-plugin/marketplace.json: required field "metadata" must be a JSON object',
        );
      } else {
        const meta = claudeMarketplace.metadata;
        const metaAllowed = new Set(ALLOWED_CLAUDE_MARKETPLACE_METADATA_FIELDS);
        for (const key of Object.keys(meta)) {
          if (!metaAllowed.has(key)) {
            errors.push(
              `.claude-plugin/marketplace.json: metadata has unsupported field '${key}'`,
            );
          }
        }
        if (!isNonEmptyString(meta.description)) {
          errors.push(
            '.claude-plugin/marketplace.json: metadata.description must be a non-empty string',
          );
        }
        if (typeof meta.version !== 'string' || !SEMVER_RE.test(meta.version)) {
          errors.push(
            `.claude-plugin/marketplace.json: metadata.version must be a valid semantic version (got '${meta.version}')`,
          );
        }
        if (meta.pluginRoot !== undefined) {
          if (
            !isNonEmptyString(meta.pluginRoot) ||
            meta.pluginRoot.includes('\\') ||
            !meta.pluginRoot.startsWith('./') ||
            meta.pluginRoot.split('/').includes('..')
          ) {
            errors.push(
              `.claude-plugin/marketplace.json: metadata.pluginRoot must be a safe './...' repository-relative path (got '${meta.pluginRoot}')`,
            );
          } else {
            const resolvedPluginRoot = path.resolve(rootDir, meta.pluginRoot);
            if (
              !isSubpath(rootDir, resolvedPluginRoot) ||
              !existsWithExactCase(resolvedPluginRoot) ||
              !isDirectory(resolvedPluginRoot) ||
              !isRealSubpath(realRootDir, resolvedPluginRoot)
            ) {
              errors.push(
                `.claude-plugin/marketplace.json: metadata.pluginRoot directory does not exist at '${meta.pluginRoot}'`,
              );
            }
          }
        }
        checkManifestParity(
          '.claude-plugin/marketplace.json (metadata)',
          meta,
          rootManifest,
          errors,
          { checkName: false },
        );
      }

      if (
        !Array.isArray(claudeMarketplace.plugins) ||
        claudeMarketplace.plugins.length === 0
      ) {
        errors.push(
          '.claude-plugin/marketplace.json: required field "plugins" must be a non-empty array',
        );
      } else {
        const pluginAllowed = new Set(ALLOWED_CLAUDE_MARKETPLACE_PLUGIN_FIELDS);
        const seenPluginNames = new Set();
        let matchedRootPlugin = false;
        claudeMarketplace.plugins.forEach((entry, idx) => {
          const entryLabel = `.claude-plugin/marketplace.json: plugins[${idx}]`;
          if (!isPlainObject(entry)) {
            errors.push(`${entryLabel} must be a JSON object`);
            return;
          }
          for (const key of Object.keys(entry)) {
            if (!pluginAllowed.has(key)) {
              errors.push(`${entryLabel}: unsupported field '${key}'`);
            }
          }
          if (!isNonEmptyString(entry.name)) {
            errors.push(
              `${entryLabel}: required field "name" must be a non-empty string`,
            );
          } else {
            if (!KEBAB_CASE_RE.test(entry.name)) {
              errors.push(
                `${entryLabel}: "name" must be lowercase kebab-case (got '${entry.name}')`,
              );
            }
            if (seenPluginNames.has(entry.name)) {
              errors.push(
                `${entryLabel}: duplicate plugin name '${entry.name}'`,
              );
            }
            seenPluginNames.add(entry.name);
          }
          if (!isNonEmptyString(entry.source)) {
            errors.push(
              `${entryLabel}: required field "source" must be a non-empty relative path`,
            );
          } else if (
            entry.source.includes('\\') ||
            !entry.source.startsWith('./') ||
            entry.source.split('/').includes('..')
          ) {
            errors.push(
              `${entryLabel}: "source" must be a safe './...' repository-relative path (got '${entry.source}')`,
            );
          } else {
            const resolvedSrc = path.resolve(rootDir, entry.source);
            if (
              !isSubpath(rootDir, resolvedSrc) ||
              !existsWithExactCase(resolvedSrc) ||
              !isDirectory(resolvedSrc) ||
              !isRealSubpath(realRootDir, resolvedSrc)
            ) {
              errors.push(
                `${entryLabel}: "source" directory does not exist at '${entry.source}'`,
              );
            }
          }
          if (
            typeof entry.version !== 'string' ||
            !SEMVER_RE.test(entry.version)
          ) {
            errors.push(
              `${entryLabel}: required field "version" must be a valid semantic version (got '${entry.version}')`,
            );
          }
          if (!isNonEmptyString(entry.description)) {
            errors.push(
              `${entryLabel}: required field "description" must be a non-empty string`,
            );
          }
          if (entry.author !== undefined) {
            validateAuthorField(entryLabel, entry.author, errors, {
              allowEmail: true,
              allowString: false,
            });
          }
          if (entry.homepage !== undefined && !isHttpsUrl(entry.homepage)) {
            errors.push(
              `${entryLabel}: "homepage" must be an https:// URL (got '${entry.homepage}')`,
            );
          }
          if (entry.repository !== undefined) {
            validateRepositoryField(entryLabel, entry.repository, errors, {
              allowObject: false,
            });
          }
          if (entry.license !== undefined && !isNonEmptyString(entry.license)) {
            errors.push(`${entryLabel}: "license" must be a non-empty string`);
          }
          let entryKeywordsValid = false;
          if (entry.keywords !== undefined) {
            entryKeywordsValid = validateKeywordsField(
              entryLabel,
              entry.keywords,
              errors,
            );
          }

          if (
            isNonEmptyString(rootManifest?.name) &&
            entry.name === rootManifest.name &&
            entry.source === './'
          ) {
            if (!matchedRootPlugin) {
              siblingManifests.push({
                label: entryLabel,
                manifest: entry,
                keywordsValid: entryKeywordsValid,
              });
            }
            matchedRootPlugin = true;
            checkManifestParity(entryLabel, entry, rootManifest, errors, {
              checkAuthor: true,
              checkRepository: true,
            });
          }
        });

        if (isNonEmptyString(rootManifest?.name) && !matchedRootPlugin) {
          errors.push(
            `.claude-plugin/marketplace.json: "plugins" must include an entry for '${rootManifest.name}' with "source": "./"`,
          );
        }
      }
      checkedLabels.push('.claude-plugin/marketplace.json');
    }
  }

  // 2. Gemini CLI extension manifest (gemini-extension.json)
  const geminiExt = readStrictJsonObject(
    'gemini-extension.json',
    rootDir,
    realRootDir,
    existsWithExactCase,
    errors,
  );
  if (geminiExt) {
    const allowed = new Set(ALLOWED_GEMINI_EXTENSION_FIELDS);
    for (const key of Object.keys(geminiExt)) {
      if (!allowed.has(key)) {
        errors.push(
          `gemini-extension.json: unsupported top-level field '${key}'`,
        );
      }
    }
    if (!isNonEmptyString(geminiExt.name)) {
      errors.push(
        'gemini-extension.json: required field "name" must be a non-empty string',
      );
    } else if (!KEBAB_CASE_RE.test(geminiExt.name)) {
      errors.push(
        `gemini-extension.json: "name" must be lowercase kebab-case (got '${geminiExt.name}')`,
      );
    }
    if (
      typeof geminiExt.version !== 'string' ||
      !SEMVER_RE.test(geminiExt.version)
    ) {
      errors.push(
        `gemini-extension.json: required field "version" must be a valid semantic version (got '${geminiExt.version}')`,
      );
    }
    if (!isNonEmptyString(geminiExt.description)) {
      errors.push(
        'gemini-extension.json: required field "description" must be a non-empty string',
      );
    }
    if (
      geminiExt.contextFileName !== undefined &&
      !isNonEmptyString(geminiExt.contextFileName)
    ) {
      errors.push(
        'gemini-extension.json: "contextFileName" must be a non-empty string',
      );
    }
    checkManifestParity(
      'gemini-extension.json',
      geminiExt,
      rootManifest,
      errors,
    );
    checkedLabels.push('gemini-extension.json');
  }

  // 3. Cursor plugin manifest (.cursor-plugin/plugin.json)
  const cursorDirOk = validateStrictDirEntries(
    '.cursor-plugin',
    ['plugin.json'],
    rootDir,
    realRootDir,
    existsWithExactCase,
    dist,
    errors,
  );

  if (cursorDirOk) {
    const cursorPlugin = readStrictJsonObject(
      '.cursor-plugin/plugin.json',
      rootDir,
      realRootDir,
      existsWithExactCase,
      errors,
    );
    if (cursorPlugin) {
      const allowed = new Set(ALLOWED_CURSOR_MANIFEST_FIELDS);
      for (const key of Object.keys(cursorPlugin)) {
        if (!allowed.has(key)) {
          errors.push(
            `.cursor-plugin/plugin.json: unsupported top-level field '${key}'`,
          );
        }
      }
      if (
        cursorPlugin.$schema !== undefined &&
        !isHttpsUrl(cursorPlugin.$schema)
      ) {
        errors.push(
          `.cursor-plugin/plugin.json: "$schema" must be an https:// URL (got '${cursorPlugin.$schema}')`,
        );
      }
      if (!isNonEmptyString(cursorPlugin.name)) {
        errors.push(
          '.cursor-plugin/plugin.json: required field "name" must be a non-empty string',
        );
      } else if (!KEBAB_CASE_RE.test(cursorPlugin.name)) {
        errors.push(
          `.cursor-plugin/plugin.json: "name" must be lowercase kebab-case (got '${cursorPlugin.name}')`,
        );
      }
      if (
        cursorPlugin.displayName !== undefined &&
        !isNonEmptyString(cursorPlugin.displayName)
      ) {
        errors.push(
          '.cursor-plugin/plugin.json: "displayName" must be a non-empty string',
        );
      }
      if (
        cursorPlugin.publisher !== undefined &&
        !isNonEmptyString(cursorPlugin.publisher)
      ) {
        errors.push(
          '.cursor-plugin/plugin.json: "publisher" must be a non-empty string',
        );
      }
      if (
        typeof cursorPlugin.version !== 'string' ||
        !SEMVER_RE.test(cursorPlugin.version)
      ) {
        errors.push(
          `.cursor-plugin/plugin.json: required field "version" must be a valid semantic version (got '${cursorPlugin.version}')`,
        );
      }
      if (!isNonEmptyString(cursorPlugin.description)) {
        errors.push(
          '.cursor-plugin/plugin.json: required field "description" must be a non-empty string',
        );
      }
      if (cursorPlugin.author !== undefined) {
        validateAuthorField(
          '.cursor-plugin/plugin.json',
          cursorPlugin.author,
          errors,
          { allowEmail: true, allowString: false },
        );
      }
      if (
        cursorPlugin.homepage !== undefined &&
        !isHttpsUrl(cursorPlugin.homepage)
      ) {
        errors.push(
          `.cursor-plugin/plugin.json: "homepage" must be an https:// URL (got '${cursorPlugin.homepage}')`,
        );
      }
      if (cursorPlugin.repository !== undefined) {
        validateRepositoryField(
          '.cursor-plugin/plugin.json',
          cursorPlugin.repository,
          errors,
          { allowObject: false },
        );
      }
      if (
        cursorPlugin.license !== undefined &&
        !isNonEmptyString(cursorPlugin.license)
      ) {
        errors.push(
          '.cursor-plugin/plugin.json: "license" must be a non-empty string',
        );
      }
      if (cursorPlugin.logo !== undefined) {
        validateLogoField(
          '.cursor-plugin/plugin.json',
          cursorPlugin.logo,
          rootDir,
          realRootDir,
          existsWithExactCase,
          errors,
        );
      }
      let cursorKeywordsValid = false;
      if (cursorPlugin.keywords !== undefined) {
        cursorKeywordsValid = validateKeywordsField(
          '.cursor-plugin/plugin.json',
          cursorPlugin.keywords,
          errors,
        );
      }
      checkManifestParity(
        '.cursor-plugin/plugin.json',
        cursorPlugin,
        rootManifest,
        errors,
        {
          checkDisplayName: true,
          requireDisplayName: true,
          checkLogo: true,
          requireLogo: true,
          checkAuthor: true,
          checkRepository: true,
        },
      );
      siblingManifests.push({
        label: '.cursor-plugin/plugin.json',
        manifest: cursorPlugin,
        keywordsValid: cursorKeywordsValid,
      });
      checkedLabels.push('.cursor-plugin/plugin.json');
    }
  }

  checkSiblingManifestParity(siblingManifests, errors);

  checks.push(
    `provider manifests (${plural(checkedLabels.length, 'manifest')} checked)`,
  );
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
  const skillsDir = path.join(rootDir, 'skills');
  const realSkillsDir = isDirectory(skillsDir) ? fs.realpathSync(skillsDir) : null;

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
      } else if (
        relSource.startsWith('skills/') &&
        (!isSubpath(skillsDir, resolved) ||
          (realSkillsDir !== null && !isRealSubpath(realSkillsDir, resolved)))
      ) {
        errors.push(
          `${relSource}: relative link '${dest}' escapes skills/; keep skill links inside skills/ for standalone portability`,
        );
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
  const dist = Boolean(ctx.dist);

  const overlayDirOk = validateStrictDirEntries(
    'templates/project-skills',
    OVERLAY_TEMPLATE_FILES,
    rootDir,
    realRootDir,
    existsWithExactCase,
    dist,
    errors,
  );
  if (!overlayDirOk) {
    return;
  }

  const overlayDir = path.join(rootDir, 'templates', 'project-skills');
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

export function validateSkillAssetTemplates(rootDir, errors, checks, ctx = {}) {
  const realRootDir = ctx.realRootDir ?? fs.realpathSync(rootDir);
  const existsWithExactCase =
    ctx.existsWithExactCase ?? createExactCaseChecker(rootDir);
  const dist = Boolean(ctx.dist);

  const initAssetsOk = validateStrictDirEntries(
    'skills/init-roadmap/assets',
    ['ROADMAP.md'],
    rootDir,
    realRootDir,
    existsWithExactCase,
    dist,
    errors,
  );

  const cfgAssetsOk = validateStrictDirEntries(
    'skills/configure-project-skills/assets',
    ['project-skills'],
    rootDir,
    realRootDir,
    existsWithExactCase,
    dist,
    errors,
  );

  const cfgOverlayAssetsOk = cfgAssetsOk
    ? validateStrictDirEntries(
        'skills/configure-project-skills/assets/project-skills',
        OVERLAY_TEMPLATE_FILES,
        rootDir,
        realRootDir,
        existsWithExactCase,
        dist,
        errors,
      )
    : false;

  for (const { canonical, bundled } of SKILL_TEMPLATE_SYNC_PAIRS) {
    if (bundled.startsWith('skills/init-roadmap/assets/') && !initAssetsOk) {
      continue;
    }
    if (
      bundled.startsWith('skills/configure-project-skills/assets/project-skills/') &&
      !cfgOverlayAssetsOk
    ) {
      continue;
    }

    const bundledPath = path.join(rootDir, bundled);
    if (!existsWithExactCase(bundledPath)) {
      errors.push(`${bundled}: file is missing`);
      continue;
    }
    if (!isRegularFile(bundledPath) || !isRealSubpath(realRootDir, bundledPath)) {
      errors.push(`${bundled}: expected a regular file inside the repository`);
      continue;
    }

    const canonicalPath = path.join(rootDir, canonical);
    if (
      existsWithExactCase(canonicalPath) &&
      isRegularFile(canonicalPath) &&
      isRealSubpath(realRootDir, canonicalPath)
    ) {
      const canonicalContent = normaliseNewlines(
        fs.readFileSync(canonicalPath, 'utf8'),
      );
      const bundledContent = normaliseNewlines(
        fs.readFileSync(bundledPath, 'utf8'),
      );
      if (canonicalContent !== bundledContent) {
        errors.push(
          `${bundled}: content does not match canonical template '${canonical}'`,
        );
      }
    }
  }

  checks.push(
    `skill asset templates (${plural(SKILL_TEMPLATE_SYNC_PAIRS.length, 'synced template')})`,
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

  const rootManifest = validateManifest(resolvedRoot, errors, checks, ctx);
  validateProviderManifests(resolvedRoot, rootManifest, errors, checks, ctx);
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
  validateSkillAssetTemplates(resolvedRoot, errors, checks, ctx);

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
