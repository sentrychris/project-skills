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

const VALID_CLAUDE_MANIFEST = {
  name: 'project-skills',
  version: '1.0.0',
  description: 'Reusable roadmap and review skills.',
  author: {
    name: 'Chris Rowles',
    url: 'https://github.com/sentrychris',
  },
  repository: 'https://github.com/sentrychris/project-skills',
  license: 'MIT',
  keywords: ['agent-skills', 'roadmap'],
};

const VALID_CLAUDE_MARKETPLACE = {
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
      keywords: ['agent-skills', 'roadmap'],
    },
  ],
};

const VALID_GEMINI_EXTENSION = {
  name: 'project-skills',
  version: '1.0.0',
  description: 'Reusable roadmap and review skills.',
};

const VALID_CURSOR_MANIFEST = {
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
  keywords: ['agent-skills', 'roadmap'],
};

function baseDistFiles(overrides = {}) {
  const files = {
    'plugin.json': JSON.stringify(VALID_MANIFEST, null, 2),
    '.claude-plugin/plugin.json': JSON.stringify(VALID_CLAUDE_MANIFEST, null, 2),
    '.claude-plugin/marketplace.json': JSON.stringify(
      VALID_CLAUDE_MARKETPLACE,
      null,
      2,
    ),
    'gemini-extension.json': JSON.stringify(VALID_GEMINI_EXTENSION, null, 2),
    '.cursor-plugin/plugin.json': JSON.stringify(VALID_CURSOR_MANIFEST, null, 2),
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
      'See [ref](./references/doc.md) and [sibling](../init-roadmap/assets/ROADMAP.md).',
      '',
    ].join('\n'),
    'skills/sample-skill/references/doc.md': '# Reference\n',
    'skills/init-roadmap/SKILL.md':
      '---\nname: init-roadmap\ndescription: Init roadmap.\n---\n# Init\n',
    'skills/init-roadmap/assets/ROADMAP.md': VALID_TEMPLATE_ROADMAP,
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
    mainRes.checks.some((c) => c.includes('provider manifests (4 manifests checked)')),
  );
  assert.ok(
    mainRes.checks.some((c) => c.includes('templates/project-skills (4 templates)')),
  );
  assert.ok(
    mainRes.checks.some((c) => c.includes('skill asset templates (5 synced templates)')),
  );

  const distRes = validateRepository({ rootDir: distDir, dist: true });
  assert.equal(distRes.ok, true, distRes.errors.join('\n'));
  assert.ok(
    distRes.checks.some((c) => c.includes('provider manifests (4 manifests checked)')),
  );
  assert.ok(
    distRes.checks.some((c) => c.includes('templates/project-skills (4 templates)')),
  );
  assert.ok(
    distRes.checks.some((c) => c.includes('skill asset templates (5 synced templates)')),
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
      'skills/sample-skill/SKILL.md': [
        '---',
        'name: sample-skill',
        'description: Skill with link escaping skills/.',
        '---',
        '',
        'See [root template](../../templates/ROADMAP.md).',
      ].join('\n'),
      'skills/sample-skill/references/doc.md':
        '# Ref\n\nSee [root template](../../../templates/ROADMAP.md).\n',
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
  assert.ok(
    res.errors.some((e) =>
      e.includes("skills/sample-skill/SKILL.md: relative link '../../templates/ROADMAP.md' escapes skills/"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes("skills/sample-skill/references/doc.md: relative link '../../../templates/ROADMAP.md' escapes skills/"),
    ),
  );
});

test('validateMarkdownLinks rejects in-repo symlinks inside skills/ that resolve outside skills/', (t) => {
  const dir = makeTempFixture(
    baseMainFiles({
      'skills/sample-skill/SKILL.md': [
        '---',
        'name: sample-skill',
        'description: Skill linking to symlink resolving outside skills/.',
        '---',
        '',
        'See [linked](./linked-template.md).',
      ].join('\n'),
    }),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  try {
    fs.symlinkSync(
      path.join(dir, 'templates/ROADMAP.md'),
      path.join(dir, 'skills/sample-skill/linked-template.md'),
    );
  } catch (err) {
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      t.skip('symlinks require elevated privileges on this OS');
      return;
    }
    throw err;
  }

  const res = validateRepository({ rootDir: dir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(
    res.errors.some((e) =>
      e.includes("skills/sample-skill/SKILL.md: relative link './linked-template.md' escapes skills/"),
    ),
  );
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
      'skills/configure-project-skills/assets/project-skills/config.md':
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

test('validateProviderManifests rejects invalid fields, strict author/repository shapes, metadata/source errors, duplicates, stray files, and parity drift', (t) => {
  const dir = makeTempFixture(
    baseMainFiles({
      '.claude-plugin/plugin.json': JSON.stringify({
        ...VALID_CLAUDE_MANIFEST,
        displayName: 'Wrong Claude Display',
        version: '9.9.9',
        description: 'Drifted description.',
        author: 'Plain String Author',
        repository: { type: 'git', url: 'https://github.com/sentrychris/project-skills' },
        keywords: ['dup', 'dup'],
        unknownKey: true,
      }),
      '.claude-plugin/marketplace.json': JSON.stringify({
        ...VALID_CLAUDE_MARKETPLACE,
        description: 'Top-level description not allowed',
        owner: { name: 'Someone Else', url: 'http://bad-url' },
        metadata: {
          description: 'Drifted metadata description.',
          version: '2.0.0',
          pluginRoot: '../escape',
          extraMeta: true,
        },
        plugins: [
          {
            ...VALID_CLAUDE_MARKETPLACE.plugins[0],
            source: '../escape',
            version: '2.0.0',
          },
          {
            ...VALID_CLAUDE_MARKETPLACE.plugins[0],
            source: './',
            version: '2.0.0',
          },
        ],
      }),
      '.claude-plugin/extra.json': '{}\n',
      'gemini-extension.json': JSON.stringify({
        name: 'other-name',
        version: 'bad-ver',
        description: 'Wrong description.',
        contextFileName: '',
        extra: 1,
      }),
      '.cursor-plugin/plugin.json': JSON.stringify({
        ...VALID_CURSOR_MANIFEST,
        $schema: 'http://insecure.example.com/schema.json',
        publisher: '   ',
        displayName: 'Wrong Name',
        version: '1.0.1',
        author: 'String Author',
        repository: { type: 'git', url: 'https://github.com/sentrychris/project-skills' },
        logo: 'assets/missing.svg',
        bogus: true,
      }),
      '.cursor-plugin/stray.txt': 'oops\n',
    }),
  );

  const parityDir = makeTempFixture(
    baseMainFiles({
      '.claude-plugin/plugin.json': JSON.stringify({
        name: 'project-skills',
        version: '1.0.0',
        description: 'Reusable roadmap and review skills.',
        author: { name: 'Chris Rowles', url: 'https://github.com/other' },
      }),
      '.claude-plugin/marketplace.json': JSON.stringify({
        ...VALID_CLAUDE_MARKETPLACE,
        owner: { name: 'Chris Rowles' },
        plugins: [
          {
            ...VALID_CLAUDE_MARKETPLACE.plugins[0],
            description: 'Plugin entry drifted.',
            version: '1.0.2',
            author: { name: 'Chris Rowles', url: 'https://github.com/other' },
            repository: 'https://github.com/sentrychris/other-repo',
          },
        ],
      }),
      '.cursor-plugin/plugin.json': JSON.stringify({
        name: 'project-skills',
        version: '1.0.0',
        description: 'Reusable roadmap and review skills.',
      }),
    }),
  );

  const missingAndDistJunkDir = makeTempFixture(
    baseDistFiles({
      '.claude-plugin/plugin.json': undefined,
      '.claude-plugin/marketplace.json': undefined,
      '.cursor-plugin/plugin.json': undefined,
      'gemini-extension.json': undefined,
    }),
  );

  const distJunkDir = makeTempFixture(
    baseDistFiles({
      '.claude-plugin/.DS_Store': 'junk',
      '.cursor-plugin/.DS_Store': 'junk',
    }),
  );

  const missingRootPluginEntryDir = makeTempFixture(
    baseMainFiles({
      '.claude-plugin/marketplace.json': JSON.stringify({
        ...VALID_CLAUDE_MARKETPLACE,
        plugins: [
          {
            ...VALID_CLAUDE_MARKETPLACE.plugins[0],
            name: 'other-plugin',
          },
        ],
      }),
    }),
  );

  t.after(() => {
    for (const d of [
      dir,
      parityDir,
      missingAndDistJunkDir,
      distJunkDir,
      missingRootPluginEntryDir,
    ]) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  const res = validateRepository({ rootDir: dir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/plugin.json: unsupported top-level field 'unknownKey'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/plugin.json: \"displayName\" ('Wrong Claude Display') must match plugin.json"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.claude-plugin/plugin.json: "author" must be an object { name, email?, url? }'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.claude-plugin/plugin.json: "repository" must be an https:// URL string'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/plugin.json: duplicate keyword 'dup'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/plugin.json: \"version\" ('9.9.9') must match plugin.json ('1.0.0')"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.claude-plugin/plugin.json: "description" must match plugin.json'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.claude-plugin/extra.json: unexpected entry inside .claude-plugin/'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/marketplace.json: unsupported top-level field 'description'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: "owner.url" must be an https:// URL'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/marketplace.json: \"owner.name\" ('Someone Else') must match plugin.json"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/marketplace.json: metadata has unsupported field 'extraMeta'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: metadata.pluginRoot must be a safe'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/marketplace.json (metadata): \"version\" ('2.0.0') must match plugin.json ('1.0.0')"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json (metadata): "description" must match plugin.json'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/marketplace.json: plugins[0]: \"source\" must be a safe './...' repository-relative path"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/marketplace.json: plugins[1]: duplicate plugin name 'project-skills'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes("gemini-extension.json: unsupported top-level field 'extra'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('gemini-extension.json: "contextFileName" must be a non-empty string'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes("gemini-extension.json: \"name\" ('other-name') must match plugin.json ('project-skills')"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('gemini-extension.json: required field "version" must be a valid semantic version'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".cursor-plugin/plugin.json: unsupported top-level field 'bogus'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "$schema" must be an https:// URL'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "publisher" must be a non-empty string'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "author" must be an object { name, email?, url? }'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "repository" must be an https:// URL string'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".cursor-plugin/plugin.json: \"displayName\" ('Wrong Name') must match plugin.json ('Project Skills')"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".cursor-plugin/plugin.json: \"version\" ('1.0.1') must match plugin.json ('1.0.0')"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "logo" asset does not exist at \'assets/missing.svg\''),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.cursor-plugin/stray.txt: unexpected entry inside .cursor-plugin/'),
    ),
  );

  const parityRes = validateRepository({ rootDir: parityDir, dist: false });
  assert.equal(parityRes.ok, false);
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.claude-plugin/plugin.json: "author.url" (\'https://github.com/other\') must match plugin.json'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.claude-plugin/plugin.json: "repository" is missing'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: "owner.url" (missing) must match plugin.json'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: plugins[0]: "version" (\'1.0.2\') must match plugin.json'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: plugins[0]: "description" must match plugin.json'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: plugins[0]: "author.url" (\'https://github.com/other\') must match plugin.json'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: plugins[0]: "repository" (\'https://github.com/sentrychris/other-repo\') must match plugin.json'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "displayName" is missing'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "logo" is missing'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "author" is missing'),
    ),
  );
  assert.ok(
    parityRes.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "repository" is missing'),
    ),
  );

  const missingRes = validateRepository({
    rootDir: missingAndDistJunkDir,
    dist: true,
  });
  assert.equal(missingRes.ok, false);
  assert.ok(
    missingRes.errors.some((e) => e.includes('.claude-plugin/: directory is missing')),
  );
  assert.ok(
    missingRes.errors.some((e) => e.includes('.cursor-plugin/: directory is missing')),
  );
  assert.ok(
    missingRes.errors.some((e) => e.includes('gemini-extension.json: file is missing')),
  );

  const distJunkRes = validateRepository({ rootDir: distJunkDir, dist: true });
  assert.equal(distJunkRes.ok, false);
  assert.equal(
    distJunkRes.errors.filter((e) => e.includes('.claude-plugin/.DS_Store')).length,
    1,
  );
  assert.equal(
    distJunkRes.errors.filter((e) => e.includes('.cursor-plugin/.DS_Store')).length,
    1,
  );

  const missingRootPluginRes = validateRepository({
    rootDir: missingRootPluginEntryDir,
    dist: false,
  });
  assert.equal(missingRootPluginRes.ok, false);
  assert.ok(
    missingRootPluginRes.errors.some((e) =>
      e.includes('.claude-plugin/marketplace.json: "plugins" must include an entry for \'project-skills\' with "source": "./"'),
    ),
  );
});

test('validateProviderManifests rejects escaping/dangling symlinks in manifests and marketplace source', (t) => {
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'project-skills-prov-sym-'));
  const outsideDir = path.join(outer, 'outside-dir');
  fs.mkdirSync(outsideDir, { recursive: true });
  const outsideJson = path.join(outer, 'outside.json');
  fs.writeFileSync(
    outsideJson,
    JSON.stringify(VALID_GEMINI_EXTENSION, null, 2),
    'utf8',
  );

  const repoDir = path.join(outer, 'repo');
  writeTree(
    repoDir,
    baseMainFiles({
      '.claude-plugin/marketplace.json': JSON.stringify({
        ...VALID_CLAUDE_MARKETPLACE,
        plugins: [
          ...VALID_CLAUDE_MARKETPLACE.plugins,
          {
            ...VALID_CLAUDE_MARKETPLACE.plugins[0],
            name: 'linked-plugin',
            source: './linked-src',
          },
        ],
      }),
    }),
  );
  fs.rmSync(path.join(repoDir, 'gemini-extension.json'));
  fs.rmSync(path.join(repoDir, '.cursor-plugin/plugin.json'));
  t.after(() => fs.rmSync(outer, { recursive: true, force: true }));

  const dirLinkType = process.platform === 'win32' ? 'junction' : 'dir';
  try {
    fs.symlinkSync(outsideJson, path.join(repoDir, 'gemini-extension.json'));
    fs.symlinkSync(
      path.join(repoDir, 'missing.json'),
      path.join(repoDir, '.cursor-plugin/plugin.json'),
    );
    fs.symlinkSync(outsideDir, path.join(repoDir, 'linked-src'), dirLinkType);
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
      e.includes('gemini-extension.json: expected a regular file inside the repository'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: expected a regular file inside the repository'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(".claude-plugin/marketplace.json: plugins[1]: \"source\" directory does not exist at './linked-src'"),
    ),
  );
});

test('validateSkillAssetTemplates catches missing assets/dirs, case mismatches, non-regular files, content drift, stray files, and dist junk deduplication', (t) => {
  const driftDir = makeTempFixture(
    baseMainFiles({
      'skills/init-roadmap/assets/ROADMAP.md': '# Drifted Roadmap\n',
      'skills/init-roadmap/assets/extra.md': '# Stray\n',
      'skills/configure-project-skills/assets/project-skills/review.md':
        '# Drifted Review Overlay\n',
      'skills/configure-project-skills/assets/project-skills/release.md': undefined,
      'skills/configure-project-skills/assets/project-skills/Release.md':
        '# Wrong Case\n',
      'skills/configure-project-skills/assets/stray.txt': 'oops\n',
    }),
  );
  // Replace config.md with a directory to verify regular-file enforcement
  fs.rmSync(
    path.join(
      driftDir,
      'skills/configure-project-skills/assets/project-skills/config.md',
    ),
  );
  fs.mkdirSync(
    path.join(
      driftDir,
      'skills/configure-project-skills/assets/project-skills/config.md',
    ),
  );

  const missingAssetDirs = makeTempFixture(
    baseMainFiles({
      'skills/init-roadmap/assets/ROADMAP.md': undefined,
      'skills/configure-project-skills/assets/project-skills/config.md': undefined,
      'skills/configure-project-skills/assets/project-skills/review.md': undefined,
      'skills/configure-project-skills/assets/project-skills/plan.md': undefined,
      'skills/configure-project-skills/assets/project-skills/release.md': undefined,
    }),
  );

  const distJunkAssetsDir = makeTempFixture(
    baseDistFiles({
      'skills/init-roadmap/assets/.DS_Store': 'junk',
      'skills/configure-project-skills/assets/project-skills/.DS_Store': 'junk',
    }),
  );

  t.after(() => {
    for (const d of [driftDir, missingAssetDirs, distJunkAssetsDir]) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  const res = validateRepository({ rootDir: driftDir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(
    res.errors.some((e) =>
      e.includes("skills/init-roadmap/assets/ROADMAP.md: content does not match canonical template 'templates/ROADMAP.md'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('skills/init-roadmap/assets/extra.md: unexpected entry inside skills/init-roadmap/assets/'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('skills/configure-project-skills/assets/project-skills/config.md: expected a regular file inside the repository'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes("skills/configure-project-skills/assets/project-skills/review.md: content does not match canonical template 'templates/project-skills/review.md'"),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('skills/configure-project-skills/assets/project-skills/release.md: file is missing'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('skills/configure-project-skills/assets/project-skills/Release.md: unexpected entry'),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes('skills/configure-project-skills/assets/stray.txt: unexpected entry inside skills/configure-project-skills/assets/'),
    ),
  );

  const missingDirRes = validateRepository({
    rootDir: missingAssetDirs,
    dist: false,
  });
  assert.equal(missingDirRes.ok, false);
  assert.ok(
    missingDirRes.errors.some((e) =>
      e.includes('skills/init-roadmap/assets/: directory is missing'),
    ),
  );
  assert.ok(
    !missingDirRes.errors.some((e) =>
      e.includes('skills/init-roadmap/assets/ROADMAP.md: file is missing'),
    ),
  );
  assert.ok(
    missingDirRes.errors.some((e) =>
      e.includes('skills/configure-project-skills/assets/: directory is missing'),
    ),
  );
  assert.ok(
    !missingDirRes.errors.some((e) =>
      e.includes('skills/configure-project-skills/assets/project-skills/config.md: file is missing'),
    ),
  );

  const distJunkRes = validateRepository({
    rootDir: distJunkAssetsDir,
    dist: true,
  });
  assert.equal(distJunkRes.ok, false);
  assert.equal(
    distJunkRes.errors.filter((e) =>
      e.includes('skills/init-roadmap/assets/.DS_Store'),
    ).length,
    1,
  );
  assert.equal(
    distJunkRes.errors.filter((e) =>
      e.includes('skills/configure-project-skills/assets/project-skills/.DS_Store'),
    ).length,
    1,
  );
});

test('validateSkillAssetTemplates rejects escaping and dangling symlinks inside skill assets/', (t) => {
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'project-skills-assetsym-'));
  const outsideFile = path.join(outer, 'outside.md');
  fs.writeFileSync(outsideFile, VALID_TEMPLATE_ROADMAP, 'utf8');

  const repoDir = path.join(outer, 'repo');
  writeTree(repoDir, baseMainFiles());
  fs.rmSync(path.join(repoDir, 'skills/init-roadmap/assets/ROADMAP.md'));
  fs.rmSync(
    path.join(
      repoDir,
      'skills/configure-project-skills/assets/project-skills/config.md',
    ),
  );
  t.after(() => fs.rmSync(outer, { recursive: true, force: true }));

  try {
    fs.symlinkSync(
      outsideFile,
      path.join(repoDir, 'skills/init-roadmap/assets/ROADMAP.md'),
    );
    fs.symlinkSync(
      path.join(repoDir, 'does-not-exist.md'),
      path.join(
        repoDir,
        'skills/configure-project-skills/assets/project-skills/config.md',
      ),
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
        'skills/init-roadmap/assets/ROADMAP.md: expected a regular file inside the repository',
      ),
    ),
  );
  assert.ok(
    res.errors.some((e) =>
      e.includes(
        'skills/configure-project-skills/assets/project-skills/config.md: expected a regular file inside the repository',
      ),
    ),
  );
});

test('validateSkillAssetTemplates catches config.md content drift between templates/ and skill assets/', (t) => {
  const configDriftDir = makeTempFixture(
    baseMainFiles({
      'skills/configure-project-skills/assets/project-skills/config.md':
        '# Project Skills Configuration\n\n## CI Watch & Status Commands (Optional)\n- Drifted\n',
    }),
  );
  t.after(() => fs.rmSync(configDriftDir, { recursive: true, force: true }));

  const res = validateRepository({ rootDir: configDriftDir, dist: false });
  assert.equal(res.ok, false);
  assert.ok(
    res.errors.some((e) =>
      e.includes(
        "skills/configure-project-skills/assets/project-skills/config.md: content does not match canonical template 'templates/project-skills/config.md'",
      ),
    ),
  );
});

test('validateProviderManifests enforces cross-manifest keywords and license parity without double-reporting syntax errors', (t) => {
  const driftAndMissingDir = makeTempFixture(
    baseMainFiles({
      '.claude-plugin/marketplace.json': JSON.stringify({
        ...VALID_CLAUDE_MARKETPLACE,
        plugins: [
          {
            ...VALID_CLAUDE_MARKETPLACE.plugins[0],
            license: 'Apache-2.0',
            keywords: ['agent-skills', 'roadmap', 'extra'],
          },
        ],
      }),
      '.cursor-plugin/plugin.json': JSON.stringify({
        ...VALID_CURSOR_MANIFEST,
        license: undefined,
        keywords: undefined,
      }),
    }),
  );

  const invalidNoDoubleReportDir = makeTempFixture(
    baseMainFiles({
      '.claude-plugin/plugin.json': JSON.stringify({
        ...VALID_CLAUDE_MANIFEST,
        license: '',
        keywords: ['dup', 'dup'],
      }),
      '.cursor-plugin/plugin.json': JSON.stringify({
        ...VALID_CURSOR_MANIFEST,
        keywords: [],
      }),
    }),
  );

  const allOmittedDir = makeTempFixture(
    baseMainFiles({
      '.claude-plugin/plugin.json': JSON.stringify({
        ...VALID_CLAUDE_MANIFEST,
        license: undefined,
        keywords: undefined,
      }),
      '.claude-plugin/marketplace.json': JSON.stringify({
        ...VALID_CLAUDE_MARKETPLACE,
        plugins: [
          {
            ...VALID_CLAUDE_MARKETPLACE.plugins[0],
            license: undefined,
            keywords: undefined,
          },
        ],
      }),
      '.cursor-plugin/plugin.json': JSON.stringify({
        ...VALID_CURSOR_MANIFEST,
        license: undefined,
        keywords: undefined,
      }),
    }),
  );

  t.after(() => {
    for (const d of [driftAndMissingDir, invalidNoDoubleReportDir, allOmittedDir]) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  const driftRes = validateRepository({ rootDir: driftAndMissingDir, dist: false });
  assert.equal(driftRes.ok, false);
  assert.ok(
    driftRes.errors.some((e) =>
      e.includes(
        ".claude-plugin/marketplace.json: plugins[0]: \"license\" ('Apache-2.0') must match .claude-plugin/plugin.json ('MIT')",
      ),
    ),
  );
  assert.ok(
    driftRes.errors.some((e) =>
      e.includes(
        '.cursor-plugin/plugin.json: "license" is missing (must match .claude-plugin/plugin.json \'MIT\')',
      ),
    ),
  );
  assert.ok(
    driftRes.errors.some((e) =>
      e.includes(
        '.claude-plugin/marketplace.json: plugins[0]: "keywords" (["agent-skills","roadmap","extra"]) must match .claude-plugin/plugin.json (["agent-skills","roadmap"])',
      ),
    ),
  );
  assert.ok(
    driftRes.errors.some((e) =>
      e.includes(
        '.cursor-plugin/plugin.json: "keywords" is missing (must match .claude-plugin/plugin.json ["agent-skills","roadmap"])',
      ),
    ),
  );

  const invalidRes = validateRepository({
    rootDir: invalidNoDoubleReportDir,
    dist: false,
  });
  assert.equal(invalidRes.ok, false);
  assert.ok(
    invalidRes.errors.some((e) =>
      e.includes('.claude-plugin/plugin.json: "license" must be a non-empty string'),
    ),
  );
  assert.ok(
    invalidRes.errors.some((e) =>
      e.includes(".claude-plugin/plugin.json: duplicate keyword 'dup'"),
    ),
  );
  assert.ok(
    invalidRes.errors.some((e) =>
      e.includes('.cursor-plugin/plugin.json: "keywords" must be a non-empty array of strings'),
    ),
  );
  assert.equal(
    invalidRes.errors.some((e) => e.includes('must match .claude-plugin/marketplace.json')),
    false,
  );

  const omittedRes = validateRepository({ rootDir: allOmittedDir, dist: false });
  assert.equal(omittedRes.ok, true, omittedRes.errors.join('\n'));
});

test('validateRepository validates the live repository cleanly in main mode with all 7 skills', () => {
  const res = validateRepository({ rootDir: REPO_ROOT, dist: false });
  assert.equal(res.ok, true, res.errors.join('\n'));
  assert.ok(res.checks.includes('skills (7 skills checked)'));
  assert.ok(res.checks.includes('provider manifests (4 manifests checked)'));
  assert.ok(res.checks.includes('templates/project-skills (4 templates)'));
  assert.ok(res.checks.includes('skill asset templates (5 synced templates)'));
});
