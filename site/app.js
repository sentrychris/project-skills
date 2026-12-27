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
   * Renders plain text with `backtick` inline code spans safely (no innerHTML).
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

    const parts = text.split(/(`[^`]+`)/g);
    for (const part of parts) {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const code = document.createElement('code');
        code.textContent = part.slice(1, -1);
        element.appendChild(code);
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
          circle.setAttribute('fill', '#ececec');
          circle.setAttribute('stroke', '#f2f2f2');
        } else if (idx < clamped) {
          circle.setAttribute('r', '5.5');
          circle.setAttribute('fill', '#929292');
          circle.setAttribute('stroke', '#ececec');
        } else {
          circle.setAttribute('r', '5.5');
          circle.setAttribute('fill', '#060606');
          circle.setAttribute('stroke', '#7c7c7c');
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
     2. Interactive 6-Skill Explorer
     ------------------------------------------------------------------------ */
  const SKILL_DATA = {
    'init-roadmap': {
      title: '/init-roadmap — Initialise or audit your roadmap',
      safety: 'Never overwrites or rewrites scope silently',
      reads:
        'Your README, project manifests, top-level folders, Git tags, and any existing `ROADMAP.md`.',
      outputs:
        'A real-context draft roadmap without placeholders, or a read-only `PASS / NEEDS ALIGNMENT` audit report.',
      prompt: '`/init-roadmap` or `/init-roadmap @docs/ROADMAP.md`',
    },
    'configure-project-skills': {
      title: '/configure-project-skills — Set up your project rules',
      safety: 'Checks first; asks before creating or removing files',
      reads:
        'Your docs, CI checks, roadmap path, and any existing local skills across `.agents/`, `.claude/`, `.cursor/`, `.codex/`, `.gemini/`, and `.github/`.',
      outputs:
        'Optional rule files (called overlays, explained in Section 03) under `.agents/project-skills/` and a clean plan for any existing local skills. Your agent often offers to run this during setup.',
      prompt: '`/configure-project-skills` (or accept when your agent offers)',
    },
    'plan-roadmap-milestone': {
      title: '/plan-roadmap-milestone — Plan & build a milestone',
      safety: 'Approval gate + per-phase read-only reviews',
      reads:
        'Milestone `<n>` in your roadmap, `AGENTS.md`, `.agents/project-skills/` overlays, matching local skills, and relevant source files.',
      outputs:
        'A phased plan awaiting your sign-off, followed by verified code, tests, per-phase reviews, and a final holistic review.',
      prompt: '`/plan-roadmap-milestone 1` or `/plan @ROADMAP.md 1`',
    },
    'review-changes': {
      title: '/review-changes — Strictly read-only code review',
      safety: 'Zero file edits or mutating commands',
      reads:
        'Your uncommitted diff, branch range, or PR together with surrounding callers, tests, `review.md`, and triggered companion audit skills.',
      outputs:
        'An `APPROVE` or `CHANGES REQUESTED` verdict grouped into Blockers, Warnings, Suggestions, Nits, and Verification Gaps.',
      prompt: '`/review-changes` or `/review-changes main..HEAD`',
    },
    'content-formatting': {
      title: '/content-formatting — Human-readable docs & copy',
      safety: 'Protects agent specs & stays read-only on audits',
      reads:
        'Human-facing docs (`README.md`, `CHANGELOG.md`, user guides, release notes, or product pages) and repo spelling conventions.',
      outputs:
        'Scannable prose free of walls of text, stacked noun phrases, and leaked internal symbol names — or a read-only copy audit.',
      prompt: '`/content-formatting` (or wired into `review.md` & `release.md`)',
    },
    'prepare-release': {
      title: '/prepare-release — Grounded releases & changelogs',
      safety: 'Never commits, tags, publishes, or pushes unasked',
      reads:
        'Git commit history since the previous tag, reachable tags, `ROADMAP.md`, release workflows, version files, and `release.md`.',
      outputs:
        'Copy-ready release notes, proposed version and roadmap edits, a pre-tag checklist, and a final read-only diff review.',
      prompt: '`/prepare-release` or `/prepare-release v1.5.0`',
    },
  };

  const skillExplorer = document.querySelector('[data-skill-explorer]');
  if (skillExplorer) {
    const skillButtons = Array.from(
      skillExplorer.querySelectorAll('[data-skill-key]'),
    );
    const titleEl = skillExplorer.querySelector('[data-skill-title]');
    const safetyEl = skillExplorer.querySelector('[data-skill-safety]');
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
      if (safetyEl) safetyEl.textContent = info.safety;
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
      title: '03 · Delegate to a fresh read-only review subagent',
      desc: 'Your agent passes `review-changes`, `.agents/project-skills/review.md`, any path-triggered companion skills, and the phase diff to a read-only reviewer.',
      why: 'A fresh reviewer checks code without author bias and enforces domain invariants such as Rust safety rules.',
    },
    {
      title: '04 · Fix all findings and re-review until APPROVE',
      desc: 'If the reviewer reports Blockers, Warnings, Suggestions, or Nits, your agent fixes them, re-runs verification, and requests a fresh read-only re-review before moving to the next phase.',
      why: 'Issues never pile up across phases — every phase leaves the repository clean before the next begins.',
    },
    {
      title: '05 · Final holistic review & full verification suite',
      desc: 'After every phase is approved, your agent runs one final read-only review across the entire milestone diff, executes your full CI suite plus milestone-end QA hooks, and hands back a clean summary.',
      why: 'Catches cross-phase edge cases, stale roadmap checkboxes, and working-tree leftovers before release.',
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
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const tocLinks = Array.from(document.querySelectorAll('.toc a[href^="#"]'));
  const navLinks = Array.from(
    document.querySelectorAll('.topnav a[href^="#"]'),
  );

  function setActiveSection(id) {
    for (const link of tocLinks) {
      link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
    }
    for (const link of navLinks) {
      if (link.getAttribute('href') === `#${id}`) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  if ('IntersectionObserver' in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: 0 },
    );

    sections.forEach((sec) => observer.observe(sec));
    setActiveSection(sections[0].id);
  }
})();
