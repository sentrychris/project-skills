/* ==========================================================================
   Project Skills — Onboarding Guide Interactivity
   Progressive enhancement: every section and command remains readable with JS off.
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     Helper: Live toast announcements & safe inline-code text rendering
     ------------------------------------------------------------------------ */
  const toastEl = document.querySelector('[data-toast]');
  let toastTimer = null;

  function announce(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.textContent = '';
    }, 3200);
  }

  /**
   * Renders plain text with `backtick` inline code and **bold** spans safely (no innerHTML).
   */
  function setRichText(element, text, leadStrong) {
    if (!element) return;
    element.textContent = '';

    if (leadStrong) {
      const strong = document.createElement('strong');
      strong.textContent = leadStrong;
      element.appendChild(strong);
      element.appendChild(document.createTextNode(' '));
    }

    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
    for (const part of parts) {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const code = document.createElement('code');
        code.textContent = part.slice(1, -1);
        element.appendChild(code);
      } else if (
        part.startsWith('**') &&
        part.endsWith('**') &&
        part.length > 4
      ) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        element.appendChild(strong);
      } else if (part) {
        element.appendChild(document.createTextNode(part));
      }
    }
  }

  /* ------------------------------------------------------------------------
     1. Hero Interactive Lifecycle Pipeline
     ------------------------------------------------------------------------ */
  const PIPELINE_STAGES = [
    {
      lead: 'Tell your agent to add Project Skills.',
      what: 'Paste one prompt from the README into your chat. Your agent reads the setup guide, installs Project Skills for your tool, and checks that everything works.',
      human:
        'Paste the prompt (copyable in Section 04) and confirm before your agent writes any files.',
      safety:
        'Checks your project first without changing anything, and never commits or pushes to Git unless you ask.',
    },
    {
      lead: "Teach Project Skills your project's own rules (optional).",
      what: 'Your agent can handle this for you — and often offers during integration. It inspects your repository, drafts short rule files (called overlays — explained in Section 03) for your tests and review checks, and tidies up any existing skills.',
      human:
        'Review the suggested rules and tell your agent what to keep or clean up before any files change.',
      safety:
        'Reads everything first without editing files, and never deletes or changes your existing skills silently.',
    },
    {
      lead: 'Turn your goals into a clear milestone list.',
      what: 'Run `/init-roadmap` and your agent either drafts a fresh `ROADMAP.md` from your goals or checks an existing one so milestones can be built step by step.',
      human:
        'Share what you want to build first, or confirm small formatting tweaks on an existing roadmap.',
      safety:
        'Never overwrites an existing roadmap or changes your priorities without asking first.',
    },
    {
      lead: 'Build one milestone in small, reviewed phases.',
      what: 'Run `/plan-roadmap-milestone <n>` with optional extra context. Your agent writes a step-by-step plan first, then builds one phase at a time and runs a separate code check after every phase.',
      human:
        'Read the phased plan and approve it before your agent touches a single line of code.',
      safety:
        'Every phase and the finished milestone are checked by a reviewer that cannot edit your files.',
    },
    {
      lead: 'Prepare release notes and checks from real work.',
      what: 'Run `/prepare-release` to turn completed milestones and Git history into draft release notes, updated version numbers, and a release checklist.',
      human:
        'Check the draft notes and version — or tell your agent to open a pull request and watch CI until everything passes.',
      safety:
        'Never commits, tags, publishes, opens a pull request, or pushes code unless you explicitly ask.',
    },
  ];

  const pipelineRoot = document.querySelector('[data-pipeline]');
  if (pipelineRoot) {
    const stageButtons = Array.from(
      pipelineRoot.querySelectorAll('[data-stage]'),
    );
    const traceLine = pipelineRoot.querySelector('[data-pipeline-trace]');
    const dotGroups = Array.from(
      pipelineRoot.querySelectorAll('[data-pipeline-dot]'),
    );
    const whatEl = pipelineRoot.querySelector('[data-detail-what]');
    const humanEl = pipelineRoot.querySelector('[data-detail-human]');
    const safetyEl = pipelineRoot.querySelector('[data-detail-safety]');

    const NODE_X = [100, 300, 500, 700, 900];

    function selectPipelineStage(index) {
      const clamped = Math.max(0, Math.min(PIPELINE_STAGES.length - 1, index));
      const stage = PIPELINE_STAGES[clamped];

      stageButtons.forEach((btn, idx) => {
        const active = idx === clamped;
        btn.setAttribute('aria-selected', String(active));
        btn.tabIndex = active ? 0 : -1;
      });

      if (traceLine) {
        traceLine.setAttribute('x2', String(NODE_X[clamped]));
      }

      dotGroups.forEach((group, idx) => {
        const circle = group.querySelector('circle');
        if (!circle) return;
        if (idx === clamped) {
          circle.setAttribute('r', '6.5');
          circle.setAttribute('fill', '#8ec5f0');
          circle.setAttribute('stroke', 'rgba(142, 197, 240, 0.35)');
          circle.setAttribute('stroke-width', '5');
        } else if (idx < clamped) {
          circle.setAttribute('r', '5.5');
          circle.setAttribute('fill', '#0e0e0e');
          circle.setAttribute('stroke', '#8ec5f0');
          circle.setAttribute('stroke-width', '2');
        } else {
          circle.setAttribute('r', '5.5');
          circle.setAttribute('fill', '#060606');
          circle.setAttribute('stroke', '#555555');
          circle.setAttribute('stroke-width', '2');
        }
      });

      setRichText(whatEl, stage.what, stage.lead);
      setRichText(humanEl, stage.human);
      setRichText(safetyEl, stage.safety);
    }

    stageButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => selectPipelineStage(idx));
      btn.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          const next = (idx + 1) % stageButtons.length;
          selectPipelineStage(next);
          stageButtons[next].focus();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          const prev = (idx - 1 + stageButtons.length) % stageButtons.length;
          selectPipelineStage(prev);
          stageButtons[prev].focus();
        }
      });
    });

    selectPipelineStage(0);
  }

  /* ------------------------------------------------------------------------
     2. Interactive 7-Skill Explorer
     ------------------------------------------------------------------------ */
  const SKILL_DATA = {
    'init-roadmap': {
      title: '/init-roadmap — Initialise or audit your roadmap',
      reads:
        'Your README, project manifests, top-level folders, Git tags, and any existing `ROADMAP.md`.',
      outputs:
        'A real-context draft roadmap without placeholders, or a read-only `PASS / NEEDS ALIGNMENT` audit report.',
      prompt: '`/init-roadmap` or `/init-roadmap @docs/ROADMAP.md`',
    },
    'configure-project-skills': {
      title: '/configure-project-skills — Set up your project rules',
      reads:
        'Your docs, CI checks, roadmap path, and any existing local skills across `.agents/`, `.claude/`, `.cursor/`, `.codex/`, `.gemini/`, and `.github/`.',
      outputs:
        'Optional rule files (called overlays, explained in Section 03) under `.agents/project-skills/` and a clean plan for any existing local skills. Your agent often offers to run this during setup.',
      prompt: '`/configure-project-skills` (or accept when your agent offers)',
    },
    'plan-roadmap-milestone': {
      title: '/plan-roadmap-milestone — Plan & build a milestone',
      reads:
        'Milestone `<n>` in your roadmap, `AGENTS.md`, `.agents/project-skills/` overlays, matching local skills, and relevant source files.',
      outputs:
        'A phased plan awaiting your sign-off, followed by verified code, tests, per-phase reviews, and a final milestone review.',
      prompt: '`/plan-roadmap-milestone 1` or `/plan @ROADMAP.md 1`',
    },
    'review-changes': {
      title: '/review-changes — Strictly read-only code review',
      reads:
        'Your uncommitted diff, branch range, or PR together with surrounding callers, tests, `review.md`, and matching local skills.',
      outputs:
        'An `APPROVE` or `CHANGES REQUESTED` verdict grouped into Blockers, Warnings, Suggestions, Nits, and Verification Gaps.',
      prompt: '`/review-changes` or `/review-changes main..HEAD`',
    },
    'content-formatting': {
      title: '/content-formatting — Human-readable docs & copy',
      reads:
        'Human-facing docs (`README.md`, `CHANGELOG.md`, user guides, release notes, or product pages) and repo spelling conventions.',
      outputs:
        'Scannable prose free of walls of text, stacked noun phrases, and leaked internal symbol names — or a read-only copy audit.',
      prompt: '`/content-formatting` (or wired into `review.md` & `release.md`)',
    },
    'prepare-release': {
      title: '/prepare-release — Grounded releases & changelogs',
      reads:
        'Git commit history since the previous tag, reachable tags, `ROADMAP.md`, release workflows, version files, and `release.md`.',
      outputs:
        'Copy-ready release notes, proposed version and roadmap edits, a pre-tag checklist, and a final read-only diff review.',
      prompt: '`/prepare-release` or `/prepare-release v1.5.0`',
    },
    'ship-milestones': {
      title: '/ship-milestones — Deliver milestones in sequence (explicit only)',
      reads:
        'Your roadmap, Git branch and remote state, `.agents/project-skills/` overlays, release baseline, and live CI workflow tooling.',
      outputs:
        'One upfront pre-flight Flight Plan, then reviewed milestone commits, release prep, pushes, bounded CI fixes, a Decision Log, or a resumable checkpoint on blockers.',
      prompt: '`/ship-milestones 25-28` or `/ship-milestones 25, 26, 28` (explicit only)',
    },
  };

  const skillExplorer = document.querySelector('[data-skill-explorer]');
  if (skillExplorer) {
    const skillButtons = Array.from(
      skillExplorer.querySelectorAll('[data-skill-key]'),
    );
    const titleEl = skillExplorer.querySelector('[data-skill-title]');
    const readsEl = skillExplorer.querySelector('[data-skill-reads]');
    const outputsEl = skillExplorer.querySelector('[data-skill-outputs]');
    const promptEl = skillExplorer.querySelector('[data-skill-prompt]');

    function selectSkill(key) {
      const info = SKILL_DATA[key];
      if (!info) return;

      skillButtons.forEach((btn) => {
        const active = btn.dataset.skillKey === key;
        btn.setAttribute('aria-selected', String(active));
        btn.tabIndex = active ? 0 : -1;
      });

      if (titleEl) titleEl.textContent = info.title;
      setRichText(readsEl, info.reads);
      setRichText(outputsEl, info.outputs);
      setRichText(promptEl, info.prompt);
    }

    skillButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => selectSkill(btn.dataset.skillKey));
      btn.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault();
          const next = (idx + 1) % skillButtons.length;
          selectSkill(skillButtons[next].dataset.skillKey);
          skillButtons[next].focus();
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault();
          const prev = (idx - 1 + skillButtons.length) % skillButtons.length;
          selectSkill(skillButtons[prev].dataset.skillKey);
          skillButtons[prev].focus();
        }
      });
    });

    selectSkill('init-roadmap');
  }

  /* ------------------------------------------------------------------------
     3. Reusable Accessible Tab Groups (Overlays & Client Installation)
     ------------------------------------------------------------------------ */
  for (const group of document.querySelectorAll('[data-tabs]')) {
    const tabs = Array.from(group.querySelectorAll('[data-tab]'));
    const panels = Array.from(group.querySelectorAll('[data-panel]'));

    function activateTab(tabName) {
      tabs.forEach((tab) => {
        const active = tab.dataset.tab === tabName;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.panel !== tabName;
      });
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activateTab(tab.dataset.tab));
      tab.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          const next = (idx + 1) % tabs.length;
          activateTab(tabs[next].dataset.tab);
          tabs[next].focus();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          const prev = (idx - 1 + tabs.length) % tabs.length;
          activateTab(tabs[prev].dataset.tab);
          tabs[prev].focus();
        }
      });
    });

    if (tabs[0]) activateTab(tabs[0].dataset.tab);
  }

  /* ------------------------------------------------------------------------
     4. Workflow Path Switcher (New Project vs Existing Project)
     ------------------------------------------------------------------------ */
  const WORKFLOW_MODES = {
    new: {
      1: {
        title: 'Tell your agent to integrate Project Skills',
        body: 'Paste the one-line prompt from the README into your agent chat. Your agent reads `AGENTS.md`, installs Project Skills for your tool, and verifies the setup.',
      },
      2: {
        title: "Add your project's own rules (optional)",
        pill: 'Agent can offer this',
        body: 'Your agent can set this up for you during integration, or anytime you run `/configure-project-skills`. Tell it any project-specific checks you want — such as Rust safety rules for `/review-changes` — and it drafts your overlay files for approval.',
      },
      3: {
        title: 'Draft your initial roadmap with /init-roadmap',
        pill: 'Approval gate',
        body: 'Run `/init-roadmap` and share your Milestone 1 goals. Your agent builds a clean `ROADMAP.md` from real folder paths and waits for your sign-off before writing it.',
      },
    },
    existing: {
      1: {
        title: 'Tell your agent to integrate Project Skills safely',
        body: 'Paste the same one-line prompt from the README into your agent chat. Your agent checks `git status` first so uncommitted work stays safe, then installs Project Skills and inspects local skills.',
      },
      2: {
        title: 'Let your agent sort existing local skills',
        pill: 'Agent-guided setup',
        body: 'Run `/configure-project-skills` (or accept when your agent offers during integration). It reads your existing local skills, moves overlapping workflow rules into clean overlays, wires specialist skills to run at the right stage, and leaves unrelated skills untouched.',
      },
      3: {
        title: 'Audit your existing roadmap with /init-roadmap',
        pill: 'Read-only audit first',
        body: 'Run `/init-roadmap` on your existing `ROADMAP.md` (or custom path in `config.md`). It reports `PASS` or `NEEDS ALIGNMENT` and asks before making minimal structural edits without touching scope.',
      },
    },
  };

  const switcherRoot = document.querySelector('[data-workflow-switcher]');
  if (switcherRoot) {
    const modeButtons = Array.from(
      switcherRoot.querySelectorAll('[data-path-mode]'),
    );

    function setWorkflowMode(mode) {
      const copy = WORKFLOW_MODES[mode];
      if (!copy) return;

      modeButtons.forEach((btn) => {
        const active = btn.dataset.pathMode === mode;
        btn.setAttribute('aria-selected', String(active));
        btn.tabIndex = active ? 0 : -1;
      });

      for (const [stepNum, content] of Object.entries(copy)) {
        const titleEl = switcherRoot.querySelector(
          `[data-step-title="${stepNum}"]`,
        );
        const bodyEl = switcherRoot.querySelector(
          `[data-step-body="${stepNum}"]`,
        );
        const pillEl = switcherRoot.querySelector(
          `[data-step-pill="${stepNum}"]`,
        );

        if (titleEl && content.title) titleEl.textContent = content.title;
        if (pillEl && content.pill) pillEl.textContent = content.pill;
        if (bodyEl && content.body) setRichText(bodyEl, content.body);
      }
    }

    modeButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => setWorkflowMode(btn.dataset.pathMode));
      btn.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const next = (idx + 1) % modeButtons.length;
          setWorkflowMode(modeButtons[next].dataset.pathMode);
          modeButtons[next].focus();
        }
      });
    });

    setWorkflowMode('new');
  }

  /* ------------------------------------------------------------------------
     5. Interactive Milestone Execution Loop Stepper
     ------------------------------------------------------------------------ */
  const LOOP_STEPS = [
    {
      title: '01 · Plan first, pause for your approval',
      desc: 'Your agent reads the milestone, project overlays, and relevant source files. It writes zero code until you inspect the phased plan and confirm you are happy to proceed.',
      why: 'Catching scope or architectural misunderstandings before any files change saves hours of rework later.',
    },
    {
      title: '02 · Implement & verify one phase at a time',
      desc: 'Once approved, your agent implements Phase 1 completely — including tests and matching docs — then runs your real format, lint, type-check, and test commands from `config.md` or CI.',
      why: 'Small, self-contained phases keep every diff focused and make bugs easy to isolate.',
    },
    {
      title: '03 · Hand off to a fresh read-only reviewer',
      desc: 'Your agent sends `/review-changes`, your `review.md` overlay (if created), matching local skills, and the phase changes to a reviewer that cannot edit files.',
      why: 'A fresh reviewer checks code without author bias and enforces project rules such as Rust safety checks.',
    },
    {
      title: '04 · Fix all findings and re-review until APPROVE',
      desc: 'If the reviewer reports Blockers, Warnings, Suggestions, or Nits, your agent fixes them, re-runs checks, and requests a fresh read-only re-review before moving on.',
      why: 'Issues never pile up across phases — every phase leaves the repository clean before the next begins.',
    },
    {
      title: '05 · Final full-milestone review & test suite',
      desc: 'After every phase is approved, your agent runs one final read-only review across the whole milestone, runs your full test suite plus any milestone-end checks, and hands back a clear summary.',
      why: 'Catches issues between phases, outdated roadmap checkboxes, and stray files before you release.',
    },
  ];

  const loopRoot = document.querySelector('[data-loop-stepper]');
  if (loopRoot) {
    const pills = Array.from(loopRoot.querySelectorAll('[data-loop-step]'));
    const svgNodes = Array.from(loopRoot.querySelectorAll('[data-loop-node]'));
    const prevBtn = loopRoot.querySelector('[data-loop-prev]');
    const nextBtn = loopRoot.querySelector('[data-loop-next]');
    const titleEl = loopRoot.querySelector('[data-loop-title]');
    const descEl = loopRoot.querySelector('[data-loop-desc]');
    const whyEl = loopRoot.querySelector('[data-loop-why]');

    let currentStep = 0;

    function selectLoopStep(index) {
      currentStep = (index + LOOP_STEPS.length) % LOOP_STEPS.length;
      const step = LOOP_STEPS[currentStep];

      pills.forEach((pill, idx) => {
        if (idx === currentStep) {
          pill.setAttribute('aria-current', 'step');
        } else {
          pill.removeAttribute('aria-current');
        }
      });

      svgNodes.forEach((node) => {
        const nodeIdx = Number(node.dataset.loopNode);
        node.classList.toggle('is-active', nodeIdx === currentStep);
        node.classList.toggle('is-dim', nodeIdx !== currentStep);
      });

      if (titleEl) titleEl.textContent = step.title;
      setRichText(descEl, step.desc);
      setRichText(whyEl, step.why);
    }

    pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        selectLoopStep(Number(pill.dataset.loopStep));
      });
    });

    svgNodes.forEach((node) => {
      node.addEventListener('click', () => {
        selectLoopStep(Number(node.dataset.loopNode));
      });
      node.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectLoopStep(Number(node.dataset.loopNode));
        }
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => selectLoopStep(currentStep - 1));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => selectLoopStep(currentStep + 1));
    }

    selectLoopStep(0);
  }

  /* ------------------------------------------------------------------------
     6. Copy-to-Clipboard Controls
     ------------------------------------------------------------------------ */
  for (const button of document.querySelectorAll('[data-copy-target]')) {
    button.addEventListener('click', async () => {
      const targetId = button.dataset.copyTarget;
      const target = targetId ? document.getElementById(targetId) : null;
      if (!target) return;

      let text = target.textContent.trim();
      if (target.tagName === 'BLOCKQUOTE') {
        text = text.replace(/\s+/g, ' ').replace(/^"|"$/g, '');
      }

      try {
        await navigator.clipboard.writeText(text);
        const original = button.textContent;
        button.textContent = 'Copied';
        announce('Copied snippet to clipboard');
        window.setTimeout(() => {
          button.textContent = original;
        }, 1800);
      } catch {
        announce('Could not copy automatically. Select the text to copy it.');
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Active Table-of-Contents & Top-Nav Highlighting
     ------------------------------------------------------------------------ */
  const tocSections = Array.from(document.querySelectorAll('main section[id]'));
  const navSections = Array.from(
    document.querySelectorAll('section#demo, main section[id]'),
  );
  const tocLinks = Array.from(document.querySelectorAll('.toc a[href^="#"]'));
  const navLinks = Array.from(
    document.querySelectorAll('.topnav a[href^="#"]'),
  );

  function setActiveSection(tocId, navId) {
    for (const link of tocLinks) {
      link.classList.toggle(
        'is-active',
        link.getAttribute('href') === `#${tocId}`,
      );
    }
    for (const link of navLinks) {
      if (link.getAttribute('href') === `#${navId}`) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  if (tocSections.length > 0) {
    let ticking = false;

    function updateActiveSection() {
      ticking = false;
      const offset = 160;
      let activeToc = tocSections[0].id;
      for (const sec of tocSections) {
        if (sec.getBoundingClientRect().top <= offset) {
          activeToc = sec.id;
        }
      }
      let activeNav = navSections[0] ? navSections[0].id : activeToc;
      for (const sec of navSections) {
        if (sec.getBoundingClientRect().top <= offset) {
          activeNav = sec.id;
        }
      }
      setActiveSection(activeToc, activeNav);
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateActiveSection);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateActiveSection();
  }

  /* ------------------------------------------------------------------------
     8. Interactive Chat & Harness Walkthrough Demo
     ------------------------------------------------------------------------ */
  const demoRoot = document.querySelector('[data-chat-demo]');
  if (demoRoot) {
    const stepButtons = Array.from(
      demoRoot.querySelectorAll('[data-demo-jump]'),
    );
    const stepBadges = Array.from(
      demoRoot.querySelectorAll('[data-step-badge]'),
    );
    const coachBox = demoRoot.querySelector('.demo-coach');
    const coachTag = demoRoot.querySelector('[data-coach-tag]');
    const coachTitle = demoRoot.querySelector('[data-coach-title]');
    const coachDesc = demoRoot.querySelector('[data-coach-desc]');
    const coachActionBtn = demoRoot.querySelector('[data-demo-action]');
    const autoplayBtn = demoRoot.querySelector('[data-demo-autoplay]');
    const resetBtn = demoRoot.querySelector('[data-demo-reset]');
    const statusPill = demoRoot.querySelector('[data-harness-status]');
    const statusText = demoRoot.querySelector('[data-harness-status-text]');
    const streamEl = demoRoot.querySelector('[data-demo-stream]');
    const composerPreview = demoRoot.querySelector('[data-demo-composer-text]');
    const sendBtn = demoRoot.querySelector('[data-demo-send]');
    const layerChips = {
      core: demoRoot.querySelector('[data-layer-chip="core"]'),
      overlay: demoRoot.querySelector('[data-layer-chip="overlay"]'),
      local: demoRoot.querySelector('[data-layer-chip="local"]'),
      reviewer: demoRoot.querySelector('[data-layer-chip="reviewer"]'),
    };

    const DEMO_BEATS = [
      {
        stepIndex: 0,
        coachTag: 'Step 1 of 6 · Your turn',
        coachTitle: 'Tell your agent to add Project Skills',
        coachDesc:
          'Paste the one-line prompt from the README. Watch the agent inspect your project read-only first, install from the clean dist branch, and notice your existing local skill.',
        actionLabel: 'Send setup prompt →',
        prompt:
          'Follow https://github.com/sentrychris/project-skills/blob/main/AGENTS.md to integrate project-skills into this repository.',
        runningStatus: 'Inspecting repo & installing…',
        doneStatus: 'Installed ✓',
        doneMode: 'ok',
        layers: { core: 'Core: setup guide' },
        events: [
          {
            type: 'trace',
            rows: [
              { verb: 'READ', target: 'git status', outcome: 'working tree clean' },
              {
                verb: 'READ',
                target: 'AGENTS.md (project-skills)',
                outcome: '5-step guide',
              },
              {
                verb: 'SCAN',
                target: '.agents/skills/',
                outcome: 'found site-sync',
              },
              {
                verb: 'RUN',
                target:
                  'git submodule add -b dist … .agents/plugins/project-skills',
                outcome: 'installed',
                ok: true,
              },
              {
                verb: 'VERIFY',
                target: 'plugin.json + 7 bundled skills',
                outcome: 'valid ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'Project Skills is installed from the clean `dist` branch with all seven skills verified.',
              'I noticed Rust checks in your CI and an existing local skill (`site-sync`). Would you like me to run `/configure-project-skills` to set up project rules and link `site-sync` cleanly?',
            ],
          },
        ],
      },
      {
        stepIndex: 1,
        coachTag: 'Step 2 of 6 · Agent offered to help',
        coachTitle: 'Set up optional project overlays',
        coachDesc:
          'Accept the agent’s offer so it creates short rule files under .agents/project-skills/ for your Rust review checks, test commands, and local skill trigger.',
        actionLabel: 'Run /configure-project-skills →',
        prompt:
          'Yes — run /configure-project-skills and add our Rust safety checks to review.md.',
        runningStatus: 'Configuring overlays…',
        doneStatus: 'Overlays verified ✓',
        doneMode: 'ok',
        layers: {
          core: 'Core: /configure',
          overlay: 'Overlay: config · review · release',
        },
        events: [
          {
            type: 'trace',
            rows: [
              {
                verb: 'SKILL',
                bright: true,
                target: 'configure-project-skills/SKILL.md',
                outcome: 'loaded',
              },
              {
                verb: 'READ',
                target: 'Cargo.toml, .github/workflows/ci.yml',
                outcome: 'cargo fmt/clippy/test',
              },
              {
                verb: 'CLASSIFY',
                target: '.agents/skills/site-sync/SKILL.md',
                outcome: 'keep standalone + link',
              },
              {
                verb: 'WRITE',
                target: '.agents/project-skills/{config,review,release}.md',
                outcome: 'approved ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'Created three optional overlay files in `.agents/project-skills/` after your confirmation:',
            ],
            bullets: [
              '`config.md` — records `cargo fmt --check`, `cargo clippy`, and `cargo test`.',
              '`review.md` — forbids `unwrap()` on network input and requires `// SAFETY:` comments on `unsafe`.',
              '`release.md` — reminds us to run your standalone `/site-sync` skill after publishing.',
            ],
          },
        ],
      },
      {
        stepIndex: 2,
        coachTag: 'Step 3 of 6 · Start your roadmap',
        coachTitle: 'Just run /init-roadmap',
        coachDesc:
          'You do not need a roadmap written yet. Run /init-roadmap — your agent inspects your repo folders and asks what you want to build so you can shape it together.',
        actionLabel: 'Send /init-roadmap →',
        prompt: '/init-roadmap',
        runningStatus: 'Inspecting repository…',
        doneStatus: 'Waiting for your goals',
        doneMode: 'gate',
        layers: {
          core: 'Core: /init-roadmap',
          overlay: 'Overlay: config.md',
        },
        events: [
          {
            type: 'trace',
            rows: [
              {
                verb: 'SKILL',
                bright: true,
                target: 'init-roadmap/SKILL.md',
                outcome: 'loaded',
              },
              {
                verb: 'READ',
                target: 'README.md, Cargo.toml, crates/',
                outcome: 'layers: net, cli',
              },
              {
                verb: 'CHECK',
                target: 'ROADMAP.md',
                outcome: 'not found (scaffold mode)',
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'I inspected your repository (`crates/net`, `crates/cli`) and found no `ROADMAP.md` yet.',
              '**What are your goals for the first few milestones?** Share a rough outline and we will turn it into a numbered roadmap before I save anything.',
            ],
          },
        ],
      },
      {
        stepIndex: 2,
        isGateStep: true,
        coachTag: 'Step 3 of 6 · Shape your roadmap',
        coachTitle: 'Share your goals to generate ROADMAP.md',
        coachDesc:
          'Reply in plain English with your priorities. Your agent uses the starter template in assets/ to draft a 3-milestone ROADMAP.md, shows it to you, and saves it once confirmed.',
        actionLabel: 'Share goals & create roadmap →',
        prompt:
          "Let's plan 3 milestones: 1) encrypted packet parser & CLI status, 2) auto-reconnect & session resume, 3) signed release binaries.",
        runningStatus: 'Drafting & verifying ROADMAP.md…',
        doneStatus: 'Roadmap PASS ✓',
        doneMode: 'ok',
        layers: {
          core: 'Core: /init-roadmap',
          overlay: 'Overlay: config.md',
        },
        events: [
          {
            type: 'trace',
            rows: [
              {
                verb: 'ASSET',
                target: 'init-roadmap/assets/ROADMAP.md',
                outcome: 'starter template',
              },
              {
                verb: 'DRAFT',
                target: '3 milestones · real crate layers',
                outcome: '0 placeholders',
              },
              {
                verb: 'WRITE',
                target: 'ROADMAP.md',
                outcome: 'confirmed & saved ✓',
                ok: true,
              },
              {
                verb: 'AUDIT',
                target: 'ROADMAP.md contract check',
                outcome: 'PASS ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'Generated and verified `ROADMAP.md` from our discussion:',
            ],
            roadmap: {
              file: 'ROADMAP.md · my-rust-app (v0.1.0)',
              status: 'PASS ✓',
              milestones: [
                {
                  heading: '1. Encrypted Transport & CLI Status',
                  tag: '(Next Up)',
                  items: [
                    'Encrypted packet parser & unit tests (crates/net)',
                    'CLI status command & docs (crates/cli)',
                  ],
                },
                {
                  heading: '2. Resilience & Session Resume',
                  tag: '(Planned)',
                  items: [
                    'Auto-reconnect with exponential backoff (crates/net)',
                    'Resume interrupted sessions cleanly (crates/net)',
                  ],
                },
                {
                  heading: '3. Packaging & Release Automation',
                  tag: '(Planned)',
                  items: [
                    'Signed release binaries & SHA-256 checksums (infra)',
                  ],
                },
              ],
            },
            closing:
              'Run `/plan-roadmap-milestone 1` whenever you are ready to plan Milestone 1.',
          },
        ],
      },
      {
        stepIndex: 3,
        coachTag: 'Step 4 of 6 · Plan first (read-only)',
        coachTitle: 'Ask your agent to plan Milestone 1',
        coachDesc:
          'Run /plan-roadmap-milestone 1. Watch the agent read your roadmap, overlays, and source code — then stop at a human approval gate before editing any files.',
        actionLabel: 'Send /plan-roadmap-milestone 1 →',
        prompt: '/plan-roadmap-milestone 1',
        runningStatus: 'Inspecting code & drafting plan…',
        doneStatus: 'Waiting for your approval',
        doneMode: 'gate',
        layers: {
          core: 'Core: /plan-milestone',
          overlay: 'Overlay: config.md',
        },
        events: [
          {
            type: 'trace',
            rows: [
              {
                verb: 'SKILL',
                bright: true,
                target: 'plan-roadmap-milestone/SKILL.md',
                outcome: 'loaded',
              },
              {
                verb: 'OVERLAY',
                target: '.agents/project-skills/config.md',
                outcome: 'verification commands',
              },
              {
                verb: 'READ',
                target: 'ROADMAP.md §1 + crates/net/src/',
                outcome: 'read-only',
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'Here is the proposed two-phase plan for **Milestone 1** (zero files edited yet):',
            ],
            bullets: [
              '**Phase 1:** Implement encrypted packet parser in `crates/net/src/packet.rs` + unit tests.',
              '**Phase 2:** Add `status` subcommand in `crates/cli/` and update docs.',
            ],
            gate: {
              text: 'Human approval gate: confirm when you are happy for me to start Phase 1.',
              btnLabel: 'Approve plan →',
            },
          },
        ],
      },
      {
        stepIndex: 3,
        isGateStep: true,
        coachTag: 'Step 4 of 6 · Human Approval Gate',
        coachTitle: 'Approve the plan & watch auto-review',
        coachDesc:
          'Approve the plan. Watch your agent build Phase 1, run cargo tests, automatically spawn a fresh read-only reviewer using your review.md Rust rules, fix a flagged unwrap(), and re-review until APPROVE.',
        actionLabel: 'Approve plan & build →',
        prompt: 'I confirm I am happy to proceed with the implementation plan.',
        runningStatus: 'Building & running read-only review…',
        doneStatus: 'Milestone 1 APPROVED ✓',
        doneMode: 'ok',
        layers: {
          core: 'Core: /plan-milestone',
          overlay: 'Overlay: review.md',
          reviewer: 'Reviewer: /review-changes',
        },
        events: [
          {
            type: 'trace',
            rows: [
              {
                verb: 'EDIT',
                target: 'crates/net/src/packet.rs + tests',
                outcome: 'Phase 1 built',
              },
              {
                verb: 'RUN',
                target: 'cargo clippy && cargo test',
                outcome: '14 passed ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'subagent',
            title: 'SUBAGENT · /review-changes (Phase 1)',
            badge: 'READ-ONLY SANDBOX',
            trace:
              'Loaded review.md (Rust rules) · Inspected git diff · Cannot edit files',
            verdict: 'CHANGES REQUESTED',
            detail:
              'Warning (`crates/net/src/packet.rs:42`): `header.decode().unwrap()` can panic on malformed network input. Return a typed `Result` error instead.',
          },
          {
            type: 'trace',
            rows: [
              {
                verb: 'EDIT',
                target: 'crates/net/src/packet.rs:42',
                outcome: 'replaced unwrap() with ?',
              },
              {
                verb: 'RUN',
                target: 'cargo clippy && cargo test',
                outcome: '16 passed ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'subagent',
            title: 'SUBAGENT · /review-changes (Re-review)',
            badge: 'READ-ONLY SANDBOX',
            trace: 'Re-checked updated diff + review.md rules',
            verdict: 'APPROVE',
            detail:
              '0 Blockers · 0 Warnings · 0 Suggestions · 0 Nits. Phase 1 is clean.',
          },
          {
            type: 'trace',
            rows: [
              {
                verb: 'PHASE 2',
                target: 'crates/cli/status.rs + read-only review',
                outcome: 'APPROVE ✓',
                ok: true,
              },
              {
                verb: 'FINAL',
                bright: true,
                target: 'Full milestone review + full CI suite',
                outcome: 'APPROVE ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'Milestone 1 is complete, verified (`24 tests passed`), and approved by a fresh read-only reviewer. Nothing has been committed yet — run `/prepare-release` when ready.',
            ],
          },
        ],
      },
      {
        stepIndex: 4,
        coachTag: 'Step 5 of 6 · Ship safely',
        coachTitle: 'Prepare release notes & checklists',
        coachDesc:
          'Run /prepare-release. Your agent reads real Git commits, uses /content-formatting to polish user-facing release notes, updates versions after approval, and hands back commit/PR steps without pushing unasked.',
        actionLabel: 'Send /prepare-release v0.2.0 →',
        prompt: '/prepare-release v0.2.0',
        runningStatus: 'Drafting release & reviewing diff…',
        doneStatus: 'Release ready (not pushed) ✓',
        doneMode: 'ok',
        layers: {
          core: 'Core: /prepare-release',
          overlay: 'Overlay: release.md',
          reviewer: 'Reviewer: /review-changes',
        },
        events: [
          {
            type: 'trace',
            rows: [
              {
                verb: 'SKILL',
                bright: true,
                target: 'prepare-release/SKILL.md',
                outcome: 'loaded',
              },
              {
                verb: 'OVERLAY',
                target: '.agents/project-skills/release.md',
                outcome: 'version files + hooks',
              },
              {
                verb: 'READ',
                target: 'git log v0.1.0..HEAD, Cargo.toml, ROADMAP.md',
                outcome: '4 commits',
              },
              {
                verb: 'SKILL',
                target: 'content-formatting (via release.md)',
                outcome: 'notes polished',
              },
              {
                verb: 'WRITE',
                target: 'Cargo.toml, CHANGELOG.md, ROADMAP.md [x]',
                outcome: 'approved ✓',
                ok: true,
              },
              {
                verb: 'SUBAGENT',
                bright: true,
                target: '/review-changes (release diff)',
                outcome: 'APPROVE ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'Release `v0.2.0` is prepared and verified locally (`Cargo.toml`, `CHANGELOG.md`, and `ROADMAP.md` updated). **I have not committed, tagged, or pushed.**',
              'Once you merge and publish `v0.2.0`, your `release.md` overlay reminds us to run your standalone `/site-sync` local skill.',
            ],
          },
        ],
      },
      {
        stepIndex: 5,
        coachTag: 'Step 6 of 6 · Standalone local skill',
        coachTitle: 'Run a project-specific local skill',
        coachDesc:
          'Invoke your own local skill (/site-sync v0.2.0) to update your product website links after publishing. Notice how the Local Skill chip lights up — separate from the seven core skills.',
        actionLabel: 'Send /site-sync v0.2.0 →',
        prompt: '/site-sync v0.2.0',
        runningStatus: 'Running local skill /site-sync…',
        doneStatus: 'Walkthrough complete ✓',
        doneMode: 'ok',
        layers: {
          local: 'Local: /site-sync',
        },
        events: [
          {
            type: 'trace',
            rows: [
              {
                verb: 'LOCAL',
                bright: true,
                target: '.agents/skills/site-sync/SKILL.md',
                outcome: 'standalone skill',
              },
              {
                verb: 'EDIT',
                target: 'website/downloads.json + version badge',
                outcome: 'set to v0.2.0',
              },
              {
                verb: 'RUN',
                target: 'npm run build (website)',
                outcome: 'clean build ✓',
                ok: true,
              },
            ],
          },
          {
            type: 'agent',
            paragraphs: [
              'Synced your product landing page to `v0.2.0` and verified the build. That is the complete Project Skills loop — core skills for shared delivery, overlays for project rules, and local skills for specialist tasks.',
            ],
          },
        ],
      },
    ];

    const reducedMotionQuery = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    );

    let nextBeatIndex = 0;
    let isRunning = false;
    let isAutoPlaying = false;
    let activeRunId = 0;

    function wait(ms) {
      if (reducedMotionQuery.matches || ms <= 0) {
        return Promise.resolve();
      }
      return new Promise((resolve) => window.setTimeout(resolve, ms));
    }

    function scrollStreamToBottom() {
      if (!streamEl) return;
      streamEl.scrollTop = streamEl.scrollHeight;
    }

    function setHarnessStatus(label, mode = 'idle') {
      if (statusText) statusText.textContent = label;
      if (statusPill) {
        statusPill.classList.toggle('is-busy', mode === 'busy');
        statusPill.classList.toggle('is-gate', mode === 'gate');
        statusPill.classList.toggle('is-ok', mode === 'ok');
      }
    }

    function setActiveLayers(layers = {}) {
      const defaults = {
        core: 'Core skill',
        overlay: 'Overlay',
        local: 'Local skill',
        reviewer: 'Read-only reviewer',
      };
      for (const [key, chip] of Object.entries(layerChips)) {
        if (!chip) continue;
        const activeLabel = layers[key];
        chip.textContent = activeLabel || defaults[key];
        chip.classList.toggle('is-lit', Boolean(activeLabel));
      }
    }

    function updateGuideUI() {
      const isComplete = nextBeatIndex >= DEMO_BEATS.length;
      const upcoming = isComplete
        ? DEMO_BEATS[DEMO_BEATS.length - 1]
        : DEMO_BEATS[nextBeatIndex];
      const activeStepIndex = isComplete ? 6 : upcoming.stepIndex;

      stepButtons.forEach((btn, idx) => {
        const isDone = idx < activeStepIndex;
        const isCurrent = !isComplete && idx === activeStepIndex;
        btn.classList.toggle('is-done', isDone);
        if (isCurrent) {
          btn.setAttribute('aria-current', 'step');
        } else {
          btn.removeAttribute('aria-current');
        }
        const badge = stepBadges[idx];
        if (badge) {
          badge.textContent = isDone ? '✓' : String(idx + 1);
        }
      });

      if (coachBox) {
        coachBox.classList.toggle('is-done', isComplete);
        coachBox.classList.toggle(
          'is-gate',
          !isComplete && Boolean(upcoming.isGateStep),
        );
      }

      if (isComplete) {
        if (coachTag) coachTag.textContent = 'Walkthrough complete';
        if (coachTitle) coachTitle.textContent = 'You saw the whole loop';
        if (coachDesc) {
          coachDesc.textContent =
            'Replay from the beginning, click any step on the left to inspect it again, or scroll down to Section 01 for the full visual breakdown.';
        }
        if (coachActionBtn) {
          coachActionBtn.textContent = 'Replay walkthrough ↺';
          coachActionBtn.disabled = false;
        }
        if (composerPreview) {
          composerPreview.textContent =
            '› Walkthrough complete — click Reset or any step on the left to replay.';
          composerPreview.classList.remove('is-ready');
        }
        if (sendBtn) {
          sendBtn.textContent = 'Replay ↺';
          sendBtn.disabled = false;
        }
      } else {
        if (coachTag) coachTag.textContent = upcoming.coachTag;
        if (coachTitle) coachTitle.textContent = upcoming.coachTitle;
        if (coachDesc) coachDesc.textContent = upcoming.coachDesc;
        if (coachActionBtn) {
          coachActionBtn.textContent = isRunning
            ? 'Running step…'
            : upcoming.actionLabel;
          coachActionBtn.disabled = isRunning;
        }
        if (composerPreview) {
          composerPreview.textContent = `› ${upcoming.prompt}`;
          composerPreview.classList.toggle('is-ready', !isRunning);
        }
        if (sendBtn) {
          sendBtn.textContent = isRunning ? 'Working…' : 'Send ↵';
          sendBtn.disabled = isRunning;
        }
      }

      if (autoplayBtn) {
        autoplayBtn.textContent = isAutoPlaying
          ? 'Stop auto-play'
          : 'Auto-play all';
      }
    }

    function clearEmptyPlaceholder() {
      const empty = streamEl?.querySelector('.demo-empty');
      if (empty) empty.remove();
    }

    function appendUserBubble(promptText) {
      clearEmptyPlaceholder();
      const entry = document.createElement('div');
      entry.className = 'chat-entry is-user';

      const sender = document.createElement('span');
      sender.className = 'chat-sender';
      sender.textContent = 'You';

      const bubble = document.createElement('div');
      bubble.className = 'chat-bubble';
      bubble.textContent = promptText;

      entry.append(sender, bubble);
      streamEl.appendChild(entry);
      scrollStreamToBottom();
    }

    async function appendTraceBlock(rows, runId, instant) {
      const log = document.createElement('div');
      log.className = 'harness-log';
      streamEl.appendChild(log);

      for (const row of rows) {
        if (!instant) {
          await wait(240);
          if (runId !== activeRunId) return;
        }
        const rowEl = document.createElement('div');
        rowEl.className = 'harness-row';

        const verb = document.createElement('span');
        let verbClass = 'harness-verb';
        if (row.verb === 'OVERLAY') {
          verbClass += ' is-overlay';
        } else if (row.verb === 'LOCAL') {
          verbClass += ' is-local';
        } else if (row.verb === 'SUBAGENT' || row.verb === 'FINAL') {
          verbClass += ' is-review';
        } else if (row.bright) {
          verbClass += ' is-bright';
        }
        verb.className = verbClass;
        verb.textContent = row.verb;

        const target = document.createElement('span');
        target.className = 'harness-target';
        target.textContent = row.target;

        const outcome = document.createElement('span');
        outcome.className = row.ok
          ? 'harness-outcome is-ok'
          : 'harness-outcome';
        outcome.textContent = row.outcome;

        rowEl.append(verb, target, outcome);
        log.appendChild(rowEl);
        scrollStreamToBottom();
      }
    }

    function appendSubagentBox(event) {
      const box = document.createElement('div');
      const isPass = event.verdict === 'APPROVE';
      box.className = isPass
        ? 'subagent-box is-pass'
        : 'subagent-box is-warn';

      const head = document.createElement('div');
      head.className = 'subagent-head';

      const title = document.createElement('strong');
      title.textContent = event.title;

      const badge = document.createElement('span');
      badge.className = 'subagent-badge';
      badge.textContent = event.badge;

      head.append(title, badge);

      const trace = document.createElement('div');
      trace.className = 'harness-outcome';
      trace.style.fontFamily = 'var(--font-mono)';
      trace.style.fontSize = '0.75rem';
      trace.textContent = event.trace;

      const body = document.createElement('p');
      body.className = 'subagent-body';
      setRichText(body, event.detail, `Verdict: ${event.verdict} —`);

      box.append(head, trace, body);
      streamEl.appendChild(box);
      scrollStreamToBottom();
    }

    function appendAgentReply(event) {
      const entry = document.createElement('div');
      entry.className = 'chat-entry is-agent';

      const sender = document.createElement('span');
      sender.className = 'chat-sender';
      sender.textContent = 'Agent';

      const bubble = document.createElement('div');
      bubble.className = 'chat-bubble';

      for (const text of event.paragraphs || []) {
        const p = document.createElement('p');
        setRichText(p, text);
        bubble.appendChild(p);
      }

      if (event.bullets && event.bullets.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'chat-list';
        for (const item of event.bullets) {
          const li = document.createElement('li');
          // Support leading **Bold:** prefix cleanly without innerHTML
          const boldMatch = /^\*\*([^*]+)\*\*\s*(.*)$/.exec(item);
          if (boldMatch) {
            setRichText(li, boldMatch[2], boldMatch[1]);
          } else {
            setRichText(li, item);
          }
          ul.appendChild(li);
        }
        bubble.appendChild(ul);
      }

      if (event.roadmap) {
        const preview = document.createElement('div');
        preview.className = 'roadmap-preview';

        const bar = document.createElement('div');
        bar.className = 'roadmap-preview-bar';
        const fileSpan = document.createElement('span');
        fileSpan.textContent = event.roadmap.file;
        const badgeSpan = document.createElement('span');
        badgeSpan.className = 'roadmap-preview-badge';
        badgeSpan.textContent = event.roadmap.status;
        bar.append(fileSpan, badgeSpan);

        const body = document.createElement('div');
        body.className = 'roadmap-preview-body';

        for (const ms of event.roadmap.milestones) {
          const group = document.createElement('div');
          const heading = document.createElement('div');
          heading.className = 'roadmap-ms-title';
          heading.textContent = `## ${ms.heading} `;
          const tag = document.createElement('span');
          tag.className = 'roadmap-ms-tag';
          tag.textContent = ms.tag;
          heading.appendChild(tag);
          group.appendChild(heading);

          const list = document.createElement('ul');
          list.className = 'roadmap-ms-items';
          for (const item of ms.items) {
            const li = document.createElement('li');
            const box = document.createElement('span');
            box.className = 'roadmap-check';
            box.textContent = '[ ]';
            const text = document.createElement('span');
            text.textContent = item;
            li.append(box, text);
            list.appendChild(li);
          }
          group.appendChild(list);
          body.appendChild(group);
        }

        preview.append(bar, body);
        bubble.appendChild(preview);
      }

      if (event.closing) {
        const p = document.createElement('p');
        p.style.marginTop = '0.6rem';
        setRichText(p, event.closing);
        bubble.appendChild(p);
      }

      if (event.gate) {
        const gateBox = document.createElement('div');
        gateBox.className = 'chat-gate';

        const gateText = document.createElement('span');
        gateText.className = 'chat-gate-text';
        gateText.textContent = event.gate.text;

        const gateBtn = document.createElement('button');
        gateBtn.type = 'button';
        gateBtn.className = 'btn btn-primary btn-sm';
        gateBtn.textContent = event.gate.btnLabel;
        gateBtn.addEventListener('click', () => {
          gateBtn.disabled = true;
          gateBtn.classList.add('btn-approved');
          gateBtn.textContent = 'Approved ✓';
          runNextBeat();
        });

        gateBox.append(gateText, gateBtn);
        bubble.appendChild(gateBox);
      }

      entry.append(sender, bubble);
      streamEl.appendChild(entry);
      scrollStreamToBottom();
    }

    async function renderBeat(beatIndex, { instant = false } = {}) {
      const beat = DEMO_BEATS[beatIndex];
      if (!beat) return;

      const runId = activeRunId;
      setActiveLayers(beat.layers);

      if (!instant) {
        isRunning = true;
        setHarnessStatus(beat.runningStatus, 'busy');
        updateGuideUI();
      }

      appendUserBubble(beat.prompt);

      for (const event of beat.events) {
        if (!instant) {
          await wait(260);
          if (runId !== activeRunId) return;
        }
        if (event.type === 'trace') {
          await appendTraceBlock(event.rows, runId, instant);
          if (runId !== activeRunId) return;
        } else if (event.type === 'subagent') {
          appendSubagentBox(event);
        } else if (event.type === 'agent') {
          appendAgentReply(event);
        }
      }

      if (runId !== activeRunId) return;
      nextBeatIndex = beatIndex + 1;
      isRunning = false;
      setHarnessStatus(beat.doneStatus, beat.doneMode);
      updateGuideUI();
    }

    function resetDemo() {
      activeRunId++;
      isRunning = false;
      isAutoPlaying = false;
      nextBeatIndex = 0;
      setActiveLayers({});
      setHarnessStatus('Ready', 'idle');

      if (streamEl) {
        streamEl.textContent = '';
        const empty = document.createElement('div');
        empty.className = 'demo-empty';
        const p1 = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = 'Ready to simulate a full delivery cycle.';
        p1.appendChild(strong);
        const p2 = document.createElement('p');
        p2.textContent =
          'Click Send setup prompt on the left — or hit Send below — to watch your agent integrate Project Skills, set up overlays, build Milestone 1 with automatic read-only reviews, prepare a release, and run a local skill.';
        empty.append(p1, p2);
        streamEl.appendChild(empty);
      }

      updateGuideUI();
    }

    async function runNextBeat() {
      if (isRunning) return;
      if (nextBeatIndex >= DEMO_BEATS.length) {
        resetDemo();
        return;
      }
      for (const gateBtn of streamEl.querySelectorAll(
        '.chat-gate button:not(:disabled)',
      )) {
        gateBtn.disabled = true;
        gateBtn.classList.add('btn-approved');
        gateBtn.textContent = 'Approved ✓';
      }
      await renderBeat(nextBeatIndex, { instant: false });
    }

    async function jumpToStep(targetStepIndex) {
      activeRunId++;
      isAutoPlaying = false;
      isRunning = false;

      const targetBeatIdx = DEMO_BEATS.findIndex(
        (b) => b.stepIndex === targetStepIndex,
      );
      if (targetBeatIdx === -1) return;

      streamEl.textContent = '';
      for (let i = 0; i < targetBeatIdx; i++) {
        await renderBeat(i, { instant: true });
      }
      // Mark any inline gate buttons from earlier instant beats as already approved
      for (const oldGateBtn of streamEl.querySelectorAll('.chat-gate button')) {
        oldGateBtn.disabled = true;
        oldGateBtn.classList.add('btn-approved');
        oldGateBtn.textContent = 'Approved ✓';
      }

      await renderBeat(targetBeatIdx, { instant: false });
    }

    async function toggleAutoplay() {
      if (isAutoPlaying) {
        isAutoPlaying = false;
        activeRunId++;
        isRunning = false;
        setHarnessStatus('Paused', 'idle');
        updateGuideUI();
        return;
      }

      if (nextBeatIndex >= DEMO_BEATS.length) {
        resetDemo();
      }

      isAutoPlaying = true;
      const playRunId = ++activeRunId;
      updateGuideUI();

      while (isAutoPlaying && nextBeatIndex < DEMO_BEATS.length) {
        // Mark any visible gate button as approved automatically before proceeding
        for (const gateBtn of streamEl.querySelectorAll(
          '.chat-gate button:not(:disabled)',
        )) {
          gateBtn.disabled = true;
          gateBtn.classList.add('btn-approved');
          gateBtn.textContent = 'Approved ✓';
        }
        await renderBeat(nextBeatIndex, { instant: false });
        if (playRunId !== activeRunId || !isAutoPlaying) return;
        if (nextBeatIndex < DEMO_BEATS.length) {
          await wait(900);
          if (playRunId !== activeRunId || !isAutoPlaying) return;
        }
      }

      isAutoPlaying = false;
      updateGuideUI();
    }

    if (coachActionBtn) {
      coachActionBtn.addEventListener('click', () => {
        isAutoPlaying = false;
        runNextBeat();
      });
    }
    if (sendBtn) {
      sendBtn.addEventListener('click', () => {
        isAutoPlaying = false;
        runNextBeat();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', resetDemo);
    }
    if (autoplayBtn) {
      autoplayBtn.addEventListener('click', toggleAutoplay);
    }

    stepButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        jumpToStep(Number(btn.dataset.demoJump));
      });
    });

    updateGuideUI();
  }
})();
