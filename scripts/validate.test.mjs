import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  extractMarkdownLinks,
  parseCliArgs,
  parseFrontmatter,
  stripFencedCodeBlocks,
  validateRepository,
} from './validate.mjs';

const VALIDATE_SCRIPT = fileURLToPath(new URL('./validate.mjs', import.meta.url));

function writeTree(rootDir, files) {
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }
}

function makeTempFixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-skills-validate-'));
  writeTree(dir, files);
  return dir;
}

const VALID_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128"/></svg>\n';

const VALID_MANIFEST = {
  name: 'project-skills',
  displayName: 'Project Skills',
  description: 'Reusable roadmap and review skills.',
  logo: 'assets/logo.svg',
  version: '1.0.0',
  author: {
    name: 'Chris Rowles',
    url: 'https://github.com/sentrychris',
  },
  repository: 'https://github.com/sentrychris/project-skills',
  suggestedPrompts: ['/plan @ROADMAP.md 1'],
};

const VALID_TEMPLATE_ROADMAP = `# Project Roadmap

This document tracks prioritised milestones for **<Project Name>**.

## Status Legend

- \`[ ]\` Planned
- \`[~]\` In Progress
- \`[x]\` Shipped

## 1. Foundation

- \`[ ]\` **Initial Deliverable One**
`;

const VALID_ROOT_ROADMAP = `# Project Roadmap

This document tracks prioritised milestones for **project-skills**.

## Status Legend

- \`[ ]\` Planned
- \`[~]\` In Progress
- \`[x]\` Shipped

## 1. CI Validation

- \`[ ]\` **Add validation workflow**
`;

function baseDistFiles(overrides = {}) {
  const files = {
    'plugin.json': JSON.stringify(VALID_MANIFEST, null, 2),
    LICENSE: 'MIT License\n',
    'README.md': '# Project Skills\n\nSee [template](./templates/ROADMAP.md).\n',
    'assets/logo.svg': VALID_SVG,
    'skills/sample-skill/SKILL.md': [
      '---',
      'name: sample-skill',
      'description: >-',
      '  A reusable multiline',
      '  skill description.',
      '---',
      '',
      '# Sample Skill',
      '',
      'See [ref](./references/doc.md).',
      '',
    ].join('\n'),
    'skills/sample-skill/references/doc.md': '# Reference\n',
    'templates/ROADMAP.md': VALID_TEMPLATE_ROADMAP,
    'templates/project-skills/config.md': '# Project Skills Configuration\n',
    'templates/project-skills/review.md': '# Project Review Overlay\n',
    'templates/project-skills/plan.md': '# Project Milestone Planning Overlay\n',
    'templates/project-skills/release.md': '# Project Release Overlay\n',
    ...overrides,
  };
  for (const [k, v] of Object.entries(files)) {
    if (v === undefined) delete files[k];
  }
  return files;
}

function baseMainFiles(overrides = {}) {
  const files = {
    ...baseDistFiles(),
    '.agents/skills.json': JSON.stringify({ entries: [{ path: 'skills' }] }, null, 2),
    'ROADMAP.md': VALID_ROOT_ROADMAP,
    ...overrides,
  };
  for (const [k, v] of Object.entries(files)) {
    if (v === undefined) delete files[k];
  }
  return files;
}

test('validateRepository passes for valid main and dist fixtures (including .git in dist)', (t) => {
  const mainDir = makeTempFixture(baseMainFiles());
  const distDir = makeTempFixture({
    ...baseDistFiles(),
    '.git/HEAD': 'ref: refs/heads/dist\n',
  });
  t.after(() => {
    fs.rmSync(mainDir, { recursive: true, force: true });
    fs.rmSync(distDir, { recursive: true, force: true });
  });

  const mainRes = validateRepository({ rootDir: mainDir, dist: false });
  assert.equal(mainRes.ok, true, mainRes.errors.join('\n'));
  assert.ok(mainRes.checks.some((c) => c.includes('1 entry')));
  assert.ok(
    mainRes.checks.some((c) => c.includes('templates/project-skills (4 templates)')),
  );

  const distRes = validateRepository({ rootDir: distDir, dist: true });
  assert.equal(distRes.ok, true, distRes.errors.join('\n'));
  assert.ok(
    distRes.checks.some((c) => c.includes('templates/project-skills (4 templates)')),
  );
});

test('validateManifest rejects unknown fields, invalid semver/author/repo/disabled, and non-square SVG', (t) => {
  const dir = makeTempFixture(
    baseMainFiles({
      'plugin.json': JSON.stringify({
        ...VALID_MANIFEST,
        name: 'Project_Skills',
        extraField: true,
        version: '01.0.0',
        author: { name: 'Chris', email: 'bad@example.com', url: 'http://no-https' },
        repository: { type: 'hg', url: 'http://insecure.example.com' },
        disabled: 'false',
        suggestedPrompts: ['a', 'b', 'c', 'd'],
        homepage: 'http://insecure.example.com',
      }),
      'assets/logo.svg':
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="64" viewBox="0 0 128 64"></svg>',
    }),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = validateRepository({ rootDir: dir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("unsupported top-level field 'extraField'")));
  assert.ok(res.errors.some((e) => e.includes('lowercase kebab-case')));
  assert.ok(res.errors.some((e) => e.includes('valid semantic version')));
  assert.ok(res.errors.some((e) => e.includes('"author" has unsupported fields')));
  assert.ok(res.errors.some((e) => e.includes('"author.url" must be an https:// URL')));
  assert.ok(res.errors.some((e) => e.includes('"repository.type" must be "git"')));
  assert.ok(res.errors.some((e) => e.includes('"disabled" must be a boolean')));
  assert.ok(res.errors.some((e) => e.includes('between 1 and 3 entries')));
  assert.ok(res.errors.some((e) => e.includes('homepage')));
  assert.ok(res.errors.some((e) => e.includes('must be square')));
  assert.ok(!res.errors.some((e) => e.includes('must define square width/height')));
});

test('validateManifest accepts SVG with stroke-width or viewBox-only and rejects bad logo paths/SVG attributes', (t) => {
  const validStrokeDir = makeTempFixture(
    baseMainFiles({
      'assets/logo.svg':
        '<svg xmlns="http://www.w3.org/2000/svg" stroke-width="2" viewBox="0 0 128 128"></svg>',
    }),
  );
  const badLogoDir = makeTempFixture(
    baseMainFiles({
      'plugin.json': JSON.stringify({
        ...VALID_MANIFEST,
        logo: 'assets\\logo.svg',
      }),
    }),
  );
  const badSvgAttrsDir = makeTempFixture(
    baseMainFiles({
      'assets/logo.svg':
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" viewBox=""></svg>',
    }),
  );
  const caseMismatchLogoDir = makeTempFixture(
    baseMainFiles({
      'plugin.json': JSON.stringify({
        ...VALID_MANIFEST,
        logo: 'assets/Logo.svg',
      }),
    }),
  );
  t.after(() => {
    for (const d of [validStrokeDir, badLogoDir, badSvgAttrsDir, caseMismatchLogoDir]) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  assert.equal(validateRepository({ rootDir: validStrokeDir }).ok, true);

  const badLogoRes = validateRepository({ rootDir: badLogoDir });
  assert.equal(badLogoRes.ok, false);
  assert.ok(badLogoRes.errors.some((e) => e.includes('forward slashes')));

  const badSvgRes = validateRepository({ rootDir: badSvgAttrsDir });
  assert.equal(badSvgRes.ok, false);
  assert.ok(badSvgRes.errors.some((e) => e.includes('both width and height')));
  assert.ok(badSvgRes.errors.some((e) => e.includes('invalid viewBox')));

  const caseRes = validateRepository({ rootDir: caseMismatchLogoDir });
  assert.equal(caseRes.ok, false);
  assert.ok(caseRes.errors.some((e) => e.includes('logo" asset does not exist')));
});

test('validateWorkspaceSkillsConfig rejects missing, invalid, empty, absolute, backslash, and escaping entries', (t) => {
  const missingDir = makeTempFixture(baseMainFiles({ '.agents/skills.json': undefined }));
  const badPathsDir = makeTempFixture(
    baseMainFiles({
      '.agents/skills.json': JSON.stringify({
        entries: [
          { path: 'skills\\sub' },
          { path: '/abs/skills' },
          { path: 'C:/abs/skills' },
          { path: '../outside' },
          { path: 'missing-dir' },
        ],
      }),
    }),
  );
  t.after(() => {
    fs.rmSync(missingDir, { recursive: true, force: true });
    fs.rmSync(badPathsDir, { recursive: true, force: true });
  });

  const missingRes = validateRepository({ rootDir: missingDir });
  assert.equal(missingRes.ok, false);
  assert.ok(missingRes.errors.some((e) => e.includes('.agents/skills.json: file is missing')));

  const badRes = validateRepository({ rootDir: badPathsDir });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.errors.some((e) => e.includes('forward slashes')));
  assert.ok(badRes.errors.some((e) => e.includes("repository-relative path ('/abs/skills')")));
  assert.ok(badRes.errors.some((e) => e.includes("repository-relative path ('C:/abs/skills')")));
  assert.ok(badRes.errors.some((e) => e.includes('escapes repository root')));
  assert.ok(badRes.errors.some((e) => e.includes("does not exist ('missing-dir')")));
});

test('parseFrontmatter enforces YAML rules, chomping, quotes, and comments', () => {
  const foldedStrip = parseFrontmatter(
    '---\nname: my-skill # inline comment\ndescription: >- # comment\n  First line\n  second line.\n---\nBody\n',
  );
  assert.equal(foldedStrip.ok, true);
  assert.equal(foldedStrip.fields.name, 'my-skill');
  assert.equal(foldedStrip.fields.description, 'First line second line.');

  const literalClip = parseFrontmatter(
    '---\nname: "quoted-skill"\ndescription: |\n  Line 1\n  Line 2\n---\n',
  );
  assert.equal(literalClip.ok, true);
  assert.equal(literalClip.fields.name, 'quoted-skill');
  assert.equal(literalClip.fields.description, 'Line 1\nLine 2\n');

  const literalKeep = parseFrontmatter(
    '---\nname: \'don\'\'t-break\'\ndescription: |+\n  Line 1\n\n---\n',
  );
  assert.equal(literalKeep.ok, true);
  assert.equal(literalKeep.fields.name, "don't-break");
  assert.equal(literalKeep.fields.description, 'Line 1\n\n');

  const commentOnly = parseFrontmatter(
    '---\nname: my-skill\ndescription: # TODO\n  # indented comment\n---\n',
  );
  assert.equal(commentOnly.ok, true);
  assert.equal(commentOnly.fields.description, '');

  assert.equal(parseFrontmatter('---\nname:no-space\n---\n').ok, false);
  assert.equal(parseFrontmatter('---\nname: my-skill\ndescription: "unclosed\n---\n').ok, false);
  assert.equal(parseFrontmatter("---\nname: my-skill\ndescription: 'don't'\n---\n").ok, false);
  assert.equal(parseFrontmatter('---\nname: my-skill\ndescription: foo: bar\n---\n').ok, false);
  assert.equal(parseFrontmatter('---\nname: a\nname: b\n---\n').ok, false);
  assert.equal(parseFrontmatter('no frontmatter\n').ok, false);
});

test('validateSkills catches mismatch, padded quoted name, empty description, non-kebab name, and stray files in skills/', (t) => {
  const dir = makeTempFixture(
    baseMainFiles({
      'skills/sample-skill/SKILL.md': '---\nname: wrong-name\ndescription: # TODO\n---\n',
      'skills/padded-skill/SKILL.md': '---\nname: " padded-skill "\ndescription: Valid text\n---\n',
      'skills/Bad_Dir/SKILL.md': '---\nname: Bad_Dir\ndescription: Valid text\n---\n',
      'skills/stray.txt': 'oops',
    }),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = validateRepository({ rootDir: dir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("does not match directory 'sample-skill'")));
  assert.ok(res.errors.some((e) => e.includes("padded-skill/SKILL.md: frontmatter name ' padded-skill '")));
  assert.ok(res.errors.some((e) => e.includes('missing non-empty "description"')));
  assert.ok(res.errors.some((e) => e.includes('Bad_Dir: skill directory name must be lowercase kebab-case')));
  assert.ok(res.errors.some((e) => e.includes('unexpected non-directory entry inside skills/')));
});

test('extractMarkdownLinks handles fences, nested backticks, escaped backticks, titles, apostrophes, and linked images', () => {
  const md = [
    'Real [link](./templates/ROADMAP.md#section "Title (with < and )") and [ref].',
    'Linked image: [![Logo](./assets/logo.svg)](./README.md).',
    "Apostrophe URL: [Murphy's](https://en.wikipedia.org/wiki/Murphy's_law) and [path](./it's-here.md) and it's fine).",
    'Inline triple backticks: ```code``` then [after-inline](./LICENSE).',
    'Escaped backtick \\` then [after-escape](./plugin.json) and `code`.',
    'Nested run ``a`b`` and [after-nested](./README.md) and `ok`.',
    '[Warning]: Do not treat prose colon lines as reference definitions.',
    'Inline code `[ignored](./missing.md)` should not be extracted.',
    '```markdown',
    '[also-ignored](./does-not-exist.md)',
    '```',
    '- List item:',
    '    ```sh',
    '    [indented-ignored](./nope-indented.md)',
    '    ```',
    '~~~md',
    '[tilde-ignored](./nope.md)',
    '~~~',
    '[ref]: <./LICENSE> "Optional title"',
  ].join('\n');

  const links = extractMarkdownLinks(md);
  assert.deepEqual(links, [
    './templates/ROADMAP.md#section',
    './assets/logo.svg',
    './README.md',
    "https://en.wikipedia.org/wiki/Murphy's_law",
    "./it's-here.md",
    './LICENSE',
    './plugin.json',
    './README.md',
    './LICENSE',
  ]);

  assert.deepEqual(
    extractMarkdownLinks('[wrapper ![img](./assets/logo.svg)](./unclosed'),
    ['./assets/logo.svg'],
  );

  const stripped = stripFencedCodeBlocks('- item\n    ```md\n    ## 99. Fake\n    ```\n## 1. Real\n');
  assert.ok(!stripped.includes('## 99. Fake'));
  assert.ok(stripped.includes('## 1. Real'));
});

test('validateMarkdownLinks catches broken, escaping, Windows, file:, backslash, malformed URI, and case-mismatched links', (t) => {
  const dir = makeTempFixture(
    baseMainFiles({
      'README.md': [
        'Broken [doc](./missing.md).',
        'Escaping [parent](../../outside.md).',
        'Absolute [abs](/etc/passwd).',
        'Windows [win](C:/Users/chris/file.md).',
        'File URI [uri](file:///C:/Users/chris/file.md).',
        'Backslash [bs](templates\\ROADMAP.md).',
        'Malformed [bad](%ZZ.md).',
        'Case mismatch [case](./license).',
      ].join('\n'),
    }),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = validateRepository({ rootDir: dir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("broken relative link './missing.md'")));
  assert.ok(res.errors.some((e) => e.includes('escapes repository root')));
  assert.ok(res.errors.some((e) => e.includes("absolute path link '/etc/passwd'")));
  assert.ok(res.errors.some((e) => e.includes('non-portable Windows path link')));
  assert.ok(res.errors.some((e) => e.includes('non-portable file: URI link')));
  assert.ok(res.errors.some((e) => e.includes('forward slashes')));
  assert.ok(res.errors.some((e) => e.includes('malformed URI encoding')));
  assert.ok(res.errors.some((e) => e.includes("broken relative link './license'")));
});

test('validateRoadmapFile rejects placeholders, non-sequential headings, missing legend, and empty milestones', (t) => {
  const dir = makeTempFixture(
    baseMainFiles({
      'ROADMAP.md': [
        '# Roadmap for <Project Name>',
        '## 2. Skipped Milestone One',
        '# Next Top-Level Section',
        '- [ ] Outside milestone 2',
      ].join('\n'),
    }),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = validateRepository({ rootDir: dir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('missing Status Legend markers')));
  assert.ok(res.errors.some((e) => e.includes('unfilled template placeholder')));
  assert.ok(res.errors.some((e) => e.includes("expected '## 1.'")));
  assert.ok(res.errors.some((e) => e.includes('Milestone 2 must contain at least one checkbox item')));
});

test('validateOverlayTemplates enforces required templates, exact casing, regular files, H1 heading, and rejects stray/junk entries', (t) => {
  const missingDir = makeTempFixture(
    baseMainFiles({
      'templates/project-skills/config.md': undefined,
      'templates/project-skills/review.md': undefined,
      'templates/project-skills/plan.md': undefined,
      'templates/project-skills/release.md': undefined,
    }),
  );

  const fileAsOverlayDir = makeTempFixture(
    baseMainFiles({
      'templates/project-skills/config.md': undefined,
      'templates/project-skills/review.md': undefined,
      'templates/project-skills/plan.md': undefined,
      'templates/project-skills/release.md': undefined,
      'templates/project-skills': 'not a directory\n',
    }),
  );

  const validBomCrlfDir = makeTempFixture(
    baseMainFiles({
      'templates/project-skills/config.md':
        '\uFEFF\r\n\r\n# Project Skills Configuration\r\n\r\nBody.\r\n',
    }),
  );

  const badHeadingsDir = makeTempFixture(
    baseMainFiles({
      'templates/project-skills/config.md': '## Level 2 Heading\n',
      'templates/project-skills/plan.md': '#NoSpaceHeading\n',
      'templates/project-skills/release.md': '#   \n',
      'templates/project-skills/review.md': 'Plain text\n',
    }),
  );

  const badTemplatesDir = makeTempFixture(
    baseMainFiles({
      'templates/project-skills/config.md': undefined,
      'templates/project-skills/Config.md': '# Wrong Case\n',
      'templates/project-skills/review.md': 'Missing leading heading\n',
      'templates/project-skills/release.md': undefined,
      'templates/project-skills/extra.md': '# Unexpected\n',
      'templates/project-skills/.DS_Store': 'junk',
      'templates/project-skills/scratch.tmp/nested.txt': 'junk-named-dir',
    }),
  );
  // Replace plan.md with a directory to verify regular-file enforcement
  fs.rmSync(path.join(badTemplatesDir, 'templates/project-skills/plan.md'));
  fs.mkdirSync(path.join(badTemplatesDir, 'templates/project-skills/plan.md'));

  const badDistDir = makeTempFixture(
    baseDistFiles({
      'templates/project-skills/review.md': '   \n',
      'templates/project-skills/extra.md': '# Unexpected\n',
      'templates/project-skills/.DS_Store': 'dist-junk',
      'templates/project-skills/scratch.tmp/nested.txt': 'dist-junk-named-dir',
    }),
  );

  t.after(() => {
    for (const d of [
      missingDir,
      fileAsOverlayDir,
      validBomCrlfDir,
      badHeadingsDir,
      badTemplatesDir,
      badDistDir,
    ]) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  const missingRes = validateRepository({ rootDir: missingDir, dist: false });
  assert.equal(missingRes.ok, false);
  assert.ok(
    missingRes.errors.some((e) =>
      e.includes('templates/project-skills/: directory is missing'),
    ),
  );

  const fileAsDirRes = validateRepository({
    rootDir: fileAsOverlayDir,
    dist: false,
  });
  assert.equal(fileAsDirRes.ok, false);
  assert.ok(
    fileAsDirRes.errors.some((e) =>
      e.includes(
        'templates/project-skills/: expected a directory inside the repository',
      ),
    ),
  );

  const validBomRes = validateRepository({
    rootDir: validBomCrlfDir,
    dist: false,
  });
  assert.equal(validBomRes.ok, true, validBomRes.errors.join('\n'));

  const badHeadingsRes = validateRepository({
    rootDir: badHeadingsDir,
    dist: false,
  });
  assert.equal(badHeadingsRes.ok, false);
  for (const name of ['config.md', 'plan.md', 'release.md', 'review.md']) {
    assert.ok(
      badHeadingsRes.errors.some((e) =>
        e.includes(
          `templates/project-skills/${name}: must be non-empty and start with a level-1 Markdown heading`,
        ),
      ),
    );
  }

  const badRes = validateRepository({ rootDir: badTemplatesDir, dist: false });
  assert.equal(badRes.ok, false);
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/config.md: file is missing'),
    ),
  );
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/Config.md: unexpected entry'),
    ),
  );
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/plan.md: expected a regular file'),
    ),
  );
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/review.md: must be non-empty and start with a level-1 Markdown heading'),
    ),
  );
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/release.md: file is missing'),
    ),
  );
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/extra.md: unexpected entry'),
    ),
  );
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/.DS_Store: junk file'),
    ),
  );
  assert.ok(
    badRes.errors.some((e) =>
      e.includes('templates/project-skills/scratch.tmp: unexpected entry'),
    ),
  );

  const distRes = validateRepository({ rootDir: badDistDir, dist: true });
  assert.equal(distRes.ok, false);
  assert.ok(
    distRes.errors.some((e) =>
      e.includes('templates/project-skills/review.md: must be non-empty and start with a level-1 Markdown heading'),
    ),
  );
  assert.ok(
    distRes.errors.some((e) =>
      e.includes('templates/project-skills/extra.md: unexpected entry'),
    ),
  );
  assert.ok(
    distRes.errors.some((e) =>
      e.includes('templates/project-skills/scratch.tmp: unexpected entry'),
    ),
  );
  const distJunkErrors = distRes.errors.filter((e) =>
    e.includes('templates/project-skills/.DS_Store'),
  );
  assert.equal(distJunkErrors.length, 1);
});

test('validateOverlayTemplates rejects escaping and dangling symlinks inside templates/project-skills/', (t) => {
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'project-skills-ovsym-'));
  const outsideFile = path.join(outer, 'outside.md');
  fs.writeFileSync(outsideFile, '# Outside\n', 'utf8');

  const repoDir = path.join(outer, 'repo');
  writeTree(repoDir, baseMainFiles());
  fs.rmSync(path.join(repoDir, 'templates/project-skills/config.md'));
  fs.rmSync(path.join(repoDir, 'templates/project-skills/review.md'));
  t.after(() => fs.rmSync(outer, { recursive: true, force: true }));

  try {
    fs.symlinkSync(
      outsideFile,
      path.join(repoDir, 'templates/project-skills/config.md'),
    );
    fs.symlinkSync(
      path.join(repoDir, 'does-not-exist.md'),
      path.join(repoDir, 'templates/project-skills/review.md'),
    );
  } catch (err) {
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      t.skip('symlinks require elevated privileges on this OS');
      return;
    }
    throw err;
  }

  const res = validateRepository({ rootDir: repoDir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(
    res.errors.some((e) =>
      e.includes(
        'templates/project-skills/config.md: expected a regular file inside the repository',
      ),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(
        'templates/project-skills/review.md: expected a regular file inside the repository',
      ),
    ),
  );
});

test('validateDistLayout enforces allowlist, entry types, single root-junk error, and broken dist links', (t) => {
  const dir = makeTempFixture(
    baseDistFiles({
      'README.md': 'See [AGENTS.md](./AGENTS.md).\n',
      'ROADMAP.md': VALID_ROOT_ROADMAP,
      '.DS_Store': 'root-junk',
      'assets/.DS_Store': 'nested-junk',
    }),
  );
  // Replace LICENSE file with a directory to verify entry-type enforcement
  fs.rmSync(path.join(dir, 'LICENSE'));
  fs.mkdirSync(path.join(dir, 'LICENSE'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = validateRepository({ rootDir: dir, dist: true });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("expected 'LICENSE' to be a regular file")));
  assert.ok(res.errors.some((e) => e.includes("unexpected non-consumer entry 'ROADMAP.md'")));
  assert.ok(res.errors.some((e) => e.includes("junk file 'assets/.DS_Store'")));
  assert.ok(res.errors.some((e) => e.includes("broken relative link './AGENTS.md'")));
  const rootJunkErrors = res.errors.filter((e) => e.includes("'.DS_Store'"));
  assert.equal(rootJunkErrors.length, 1);
});

test('validateRepository handles symlinks safely (rejects in dist, rejects broken/escaping in main)', (t) => {
  const distDir = makeTempFixture(baseDistFiles());
  const mainDir = makeTempFixture(baseMainFiles());
  t.after(() => {
    fs.rmSync(distDir, { recursive: true, force: true });
    fs.rmSync(mainDir, { recursive: true, force: true });
  });

  try {
    fs.symlinkSync(
      path.join(distDir, 'LICENSE'),
      path.join(distDir, 'assets', 'linked.txt'),
    );
    fs.symlinkSync(
      path.join(mainDir, 'does-not-exist.md'),
      path.join(mainDir, 'dangling.md'),
    );
  } catch (err) {
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      t.skip('symlinks require elevated privileges on this OS');
      return;
    }
    throw err;
  }

  const distRes = validateRepository({ rootDir: distDir, dist: true });
  assert.equal(distRes.ok, false);
  assert.ok(distRes.errors.some((e) => e.includes("symlink 'assets/linked.txt'")));

  const mainRes = validateRepository({ rootDir: mainDir, dist: false });
  assert.equal(mainRes.ok, false);
  assert.ok(mainRes.errors.some((e) => e.includes("broken symlink 'dangling.md'")));
});

test('parseCliArgs and CLI entrypoint handle flags, help, and error exit codes', (t) => {
  assert.deepEqual(parseCliArgs(['--root', 'foo', '--dist']), {
    rootDir: 'foo',
    dist: true,
    help: false,
  });
  assert.deepEqual(parseCliArgs(['--root=bar']), {
    rootDir: 'bar',
    dist: false,
    help: false,
  });
  assert.deepEqual(parseCliArgs(['--help']), {
    rootDir: process.cwd(),
    dist: false,
    help: true,
  });
  assert.throws(() => parseCliArgs(['--root']), /requires a directory path/);
  assert.throws(() => parseCliArgs(['--root', '--dist']), /requires a directory path/);
  assert.throws(() => parseCliArgs(['--root=']), /requires a directory path/);
  assert.throws(() => parseCliArgs(['--bogus']), /Unknown option/);

  const helpRun = spawnSync(process.execPath, [VALIDATE_SCRIPT, '--help'], {
    encoding: 'utf8',
  });
  assert.equal(helpRun.status, 0);
  assert.match(helpRun.stdout, /Usage: node scripts\/validate\.mjs/);

  const badRun = spawnSync(process.execPath, [VALIDATE_SCRIPT, '--bogus'], {
    encoding: 'utf8',
  });
  assert.equal(badRun.status, 1);
  assert.match(badRun.stderr, /Unknown option/);

  const fileAsRoot = makeTempFixture({ 'a.txt': 'hi' });
  t.after(() => fs.rmSync(fileAsRoot, { recursive: true, force: true }));
  const fileRun = spawnSync(
    process.execPath,
    [VALIDATE_SCRIPT, `--root=${path.join(fileAsRoot, 'a.txt')}`],
    { encoding: 'utf8' },
  );
  assert.equal(fileRun.status, 1);
  assert.match(fileRun.stderr, /root path is not an existing directory/);
});
