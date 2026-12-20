(function () {
  'use strict';

  const STORAGE_KEY = 'sustainability_exam_prep_v1';

  const DATA = window.EXAM_DATA;
  if (!DATA || !Array.isArray(DATA.questions)) {
    document.getElementById('mainContent').innerHTML =
      '<div class="empty-state"><h3>尚未載入題庫資料</h3><p>請確認 data.js 與 index.html 位於同一資料夾。</p></div>';
    return;
  }

  const QUESTIONS = DATA.questions;
  const QUESTION_MAP = new Map(QUESTIONS.map((q) => [q.id, q]));
  const SESSIONS = DATA.meta.sessions;
  const RATIO = DATA.meta.officialRatio; // { '易': { count, pct }, '中': ..., '難': ..., total }
  const TOPICS = DATA.meta.topics;
  const DIFFS = ['易', '中', '難'];
  const OPT_KEYS = ['A', 'B', 'C', 'D'];

  // Persistent user state
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) throw new Error('empty');
      const parsed = JSON.parse(raw);
      return {
        wrongIds: new Set(parsed.wrongIds || []),
        starredIds: new Set(parsed.starredIds || []),
        seenIds: new Set(parsed.seenIds || []),
        correctCount: parsed.correctCount || 0,
        attemptCount: parsed.attemptCount || 0,
        sessionBest: parsed.sessionBest || {},
      };
    } catch {
      return {
        wrongIds: new Set(),
        starredIds: new Set(),
        seenIds: new Set(),
        correctCount: 0,
        attemptCount: 0,
        sessionBest: {},
      };
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          wrongIds: Array.from(store.wrongIds),
          starredIds: Array.from(store.starredIds),
          seenIds: Array.from(store.seenIds),
          correctCount: store.correctCount,
          attemptCount: store.attemptCount,
          sessionBest: store.sessionBest,
        })
      );
    } catch {
      // Ignore storage quota / private mode errors
    }
    updateNavBadges();
  }

  const store = loadStore();

  // Ephemeral UI state
  const ui = {
    view: 'home', // 'home' | 'quiz' | 'summary' | 'browse' | 'wrong' | 'starred'
    showRatioTable: false,
    config: {
      count: 40,
      subject: 'all', // 'all' | '永續工程' | '永續管理'
      diffMode: 'ratio', // 'ratio' | '易' | '中' | '難'
    },
    browse: {
      search: '',
      examId: 'all',
      subject: 'all',
      difficulty: 'all',
      topic: 'all',
      showAnswers: true,
      revealedIds: new Set(),
    },
    summaryOnlyWrong: false,
    quiz: null, // { title, mode, sessionId, questions, index, answers: {}, startedAt, elapsedSec, timerId, lastConfig }
  };

  // DOM refs
  const mainEl = document.getElementById('mainContent');
  const navWrongEl = document.getElementById('navWrongCount');
  const navStarEl = document.getElementById('navStarCount');
  const drawerBackdrop = document.getElementById('navDrawerBackdrop');
  const drawerGrid = document.getElementById('drawerGrid');
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  // Helpers
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Prioritize unseen -> wrong -> seen, shuffled within each tier
  function prioritizedShuffle(pool) {
    const wrong = [];
    const unseen = [];
    const seen = [];
    for (const q of pool) {
      if (store.wrongIds.has(q.id)) wrong.push(q);
      else if (!store.seenIds.has(q.id)) unseen.push(q);
      else seen.push(q);
    }
    return [...shuffle(unseen), ...shuffle(wrong), ...shuffle(seen)];
  }

  function isAnswerCorrect(q, choice) {
    if (!choice) return false;
    if (q.answer === '送分') return true;
    return q.answer.toUpperCase().includes(choice.toUpperCase());
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2000);
  }

  function updateNavBadges() {
    navWrongEl.textContent = store.wrongIds.size;
    navStarEl.textContent = store.starredIds.size;
  }

  function updateNavActive() {
    document.querySelectorAll('.nav-pill').forEach((btn) => {
      const target = btn.dataset.nav;
      const active =
        ui.view === target ||
        ((ui.view === 'quiz' || ui.view === 'summary') && target === 'home');
      btn.classList.toggle('is-active', active);
    });
    mainEl.classList.toggle('is-narrow', ui.view === 'quiz' || ui.view === 'summary');
  }

  // Largest remainder method for integer quota allocation matching official ratio
  function allocateByRatio(total, weights) {
    const sumW = weights.reduce((a, b) => a + b, 0);
    if (sumW <= 0 || total <= 0) return weights.map(() => 0);
    const exact = weights.map((w) => (total * w) / sumW);
    const floored = exact.map((x) => Math.floor(x));
    let rem = total - floored.reduce((a, b) => a + b, 0);
    const order = exact
      .map((x, i) => ({ i, frac: x - floored[i] }))
      .sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < rem; k++) {
      floored[order[k].i] += 1;
    }
    return floored;
  }

  function getPoolBySubject(subject) {
    if (subject === 'all') return QUESTIONS;
    return QUESTIONS.filter((q) => q.subject === subject);
  }

  function computeDrawPlan(cfg) {
    const pool = getPoolBySubject(cfg.subject);
    if (cfg.diffMode !== 'ratio') {
      const filtered = pool.filter((q) => q.difficulty === cfg.diffMode);
      const take = Math.min(cfg.count, filtered.length);
      return {
        total: take,
        requested: cfg.count,
        available: filtered.length,
        counts: {
          '易': cfg.diffMode === '易' ? take : 0,
          '中': cfg.diffMode === '中' ? take : 0,
          '難': cfg.diffMode === '難' ? take : 0,
        },
      };
    }

    const take = Math.min(cfg.count, pool.length);
    const weights = DIFFS.map((d) => RATIO[d].count);
    const avail = DIFFS.map((d) => pool.filter((q) => q.difficulty === d).length);
    const alloc = allocateByRatio(take, weights);

    // Clamp to availability and redistribute shortfall
    let shortfall = 0;
    for (let i = 0; i < 3; i++) {
      if (alloc[i] > avail[i]) {
        shortfall += alloc[i] - avail[i];
        alloc[i] = avail[i];
      }
    }
    while (shortfall > 0) {
      let best = -1;
      let bestSlack = 0;
      for (let i = 0; i < 3; i++) {
        const slack = avail[i] - alloc[i];
        if (slack > bestSlack) {
          bestSlack = slack;
          best = i;
        }
      }
      if (best === -1) break;
      alloc[best] += 1;
      shortfall -= 1;
    }

    return {
      total: alloc[0] + alloc[1] + alloc[2],
      requested: cfg.count,
      available: pool.length,
      counts: { '易': alloc[0], '中': alloc[1], '難': alloc[2] },
    };
  }

  function drawQuestions(cfg) {
    const plan = computeDrawPlan(cfg);
    const pool = getPoolBySubject(cfg.subject);
    let chosen = [];

    if (cfg.subject === 'all' && cfg.diffMode === 'ratio' && plan.total >= 10) {
      // Balance 永續工程 and 永續管理 evenly while matching plan.counts EXACTLY
      const engPool = prioritizedShuffle(pool.filter((q) => q.subject === '永續工程'));
      const mgtPool = prioritizedShuffle(pool.filter((q) => q.subject === '永續管理'));
      const used = new Set();
      let engCount = 0;
      let mgtCount = 0;

      const pick = (src, diff, n) => {
        const out = [];
        for (const q of src) {
          if (out.length >= n) break;
          if (!used.has(q.id) && q.difficulty === diff) {
            used.add(q.id);
            out.push(q);
          }
        }
        return out;
      };

      for (const d of DIFFS) {
        const need = plan.counts[d];
        if (need <= 0) continue;
        const engFirst = engCount <= mgtCount;
        const wantEng = engFirst ? Math.ceil(need / 2) : Math.floor(need / 2);
        const wantMgt = need - wantEng;
        let gotEng = pick(engPool, d, wantEng);
        let gotMgt = pick(mgtPool, d, wantMgt);
        if (gotEng.length < wantEng) {
          gotMgt = gotMgt.concat(pick(mgtPool, d, wantEng - gotEng.length));
        } else if (gotMgt.length < wantMgt) {
          gotEng = gotEng.concat(pick(engPool, d, wantMgt - gotMgt.length));
        }
        engCount += gotEng.length;
        mgtCount += gotMgt.length;
        chosen = chosen.concat(gotEng, gotMgt);
      }

      if (chosen.length < plan.total) {
        const rest = prioritizedShuffle(pool).filter((q) => !used.has(q.id));
        chosen = chosen.concat(rest.slice(0, plan.total - chosen.length));
      }
      const engFinal = shuffle(chosen.filter((q) => q.subject === '永續工程'));
      const mgtFinal = shuffle(chosen.filter((q) => q.subject === '永續管理'));
      return [...engFinal, ...mgtFinal];
    }

    for (const d of DIFFS) {
      const need = plan.counts[d];
      if (need <= 0) continue;
      const bucket = prioritizedShuffle(pool.filter((q) => q.difficulty === d));
      chosen = chosen.concat(bucket.slice(0, need));
    }
    return shuffle(chosen);
  }

  // Navigation
  function stopTimer() {
    if (ui.quiz && ui.quiz.timerId) {
      clearInterval(ui.quiz.timerId);
      ui.quiz.timerId = null;
    }
  }

  function goTo(view) {
    if (view !== 'quiz') stopTimer();
    closeDrawer();
    ui.view = view;
    updateNavActive();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function startQuiz({ title, mode, sessionId = null, questions, lastConfig = null }) {
    if (!questions || questions.length === 0) {
      showToast('沒有符合條件的題目');
      return;
    }
    stopTimer();
    ui.quiz = {
      title,
      mode,
      sessionId,
      questions,
      index: 0,
      answers: {},
      startedAt: Date.now(),
      elapsedSec: 0,
      timerId: null,
      lastConfig,
    };
    ui.quiz.timerId = setInterval(() => {
      if (!ui.quiz) return;
      ui.quiz.elapsedSec = Math.floor((Date.now() - ui.quiz.startedAt) / 1000);
      const tEl = document.getElementById('quizTimer');
      if (tEl) tEl.textContent = formatTime(ui.quiz.elapsedSec);
    }, 1000);
    ui.view = 'quiz';
    updateNavActive();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function finishQuiz() {
    stopTimer();
    const quiz = ui.quiz;
    if (!quiz) return;
    if (quiz.sessionId) {
      const correct = quiz.questions.filter((q) =>
        isAnswerCorrect(q, quiz.answers[q.id])
      ).length;
      const pct = Math.round((correct / quiz.questions.length) * 100);
      const prev = store.sessionBest[quiz.sessionId];
      if (prev == null || pct > prev) {
        store.sessionBest[quiz.sessionId] = pct;
        saveStore();
      }
    }
    ui.summaryOnlyWrong = false;
    ui.view = 'summary';
    updateNavActive();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Drawer
  function openDrawer() {
    const quiz = ui.quiz;
    if (!quiz) return;
    drawerGrid.innerHTML = quiz.questions
      .map((q, i) => {
        const ans = quiz.answers[q.id];
        let cls = 'drawer-cell';
        if (i === quiz.index) cls += ' is-current';
        if (ans) cls += isAnswerCorrect(q, ans) ? ' is-correct' : ' is-wrong';
        return `<button class="${cls}" type="button" data-jump="${i}">${i + 1}</button>`;
      })
      .join('');
    drawerBackdrop.hidden = false;
  }

  function closeDrawer() {
    drawerBackdrop.hidden = true;
  }

  // Icons
  const ICON = {
    bulb: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`,
    check: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
    x: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
    star: (filled) =>
      `<svg width="15" height="15" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    arrowRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`,
    arrowLeft: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>`,
    grid: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`,
    book: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
    alert: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>`,
    eye: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
    eyeOff: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`,
    chart: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>`,
    trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  };

  // RENDERERS
  function render() {
    if (ui.view === 'home') renderHome();
    else if (ui.view === 'quiz') renderQuiz();
    else if (ui.view === 'summary') renderSummary();
    else renderBrowse(ui.view);
  }

  function renderHome() {
    const plan = computeDrawPlan(ui.config);
    const acc =
      store.attemptCount > 0
        ? `${Math.round((store.correctCount / store.attemptCount) * 100)}%`
        : '—';

    const rE = RATIO['易'];
    const rM = RATIO['中'];
    const rH = RATIO['難'];

    const sessionRows = SESSIONS.map((s) => {
      const best = store.sessionBest[s.examId];
      const bestHtml =
        best != null
          ? `<span class="session-score ${best >= 60 ? 'is-pass' : ''}">最高 ${best} 分</span>`
          : `<span class="session-score">開始練習</span>`;
      const engN = (s.subjectCounts && s.subjectCounts['永續工程']) || 0;
      const mgtN = (s.subjectCounts && s.subjectCounts['永續管理']) || 0;
      const subjTag =
        engN > 0 && mgtN > 0
          ? `全科 工程${engN}+管理${mgtN}`
          : engN > 0
            ? `永續工程 ${engN}題`
            : `永續管理 ${mgtN}題`;
      return `
        <button class="session-item" type="button" data-session="${s.examId}">
          <div>
            <div class="session-item-title">${esc(s.examLabel)}（${esc(s.examId)}）</div>
            <div class="session-item-meta">${esc(subjTag)} · <span style="white-space:nowrap">易${s.difficulty['易']} 中${s.difficulty['中']} 難${s.difficulty['難']}</span></div>
          </div>
          ${bestHtml}
        </button>`;
    }).join('');

    const ratioTableRows = SESSIONS.map(
      (s) => `
      <tr>
        <td>${esc(s.examLabel)}</td>
        <td class="num">${s.count}</td>
        <td class="num">${s.difficulty['易']} (${Math.round((s.difficulty['易'] / s.count) * 100)}%)</td>
        <td class="num">${s.difficulty['中']} (${Math.round((s.difficulty['中'] / s.count) * 100)}%)</td>
        <td class="num">${s.difficulty['難']} (${Math.round((s.difficulty['難'] / s.count) * 100)}%)</td>
      </tr>`
    ).join('');

    mainEl.innerHTML = `
      <section class="hero">
        <div>
          <span class="hero-eyebrow">中國工業工程學會 · 113–115 年官方考古題</span>
          <h1>依歷屆比例模擬，答完即記</h1>
          <p>收錄 ${SESSIONS.length} 屆共 ${QUESTIONS.length} 題官方試題與標準答案。每題附快速記憶口訣與核心解析，點選選項立刻展開，優先抽出未刷與錯題。</p>
        </div>
        <div class="hero-stats" aria-label="個人練習進度">
          <div class="hero-stat">
            <span class="hero-stat-val">${store.seenIds.size}<span style="font-size:.82rem;color:var(--ink-muted)">/${QUESTIONS.length}</span></span>
            <span class="hero-stat-label">已刷題數</span>
          </div>
          <div class="hero-stat-divider"></div>
          <div class="hero-stat">
            <span class="hero-stat-val">${acc}</span>
            <span class="hero-stat-label">累計正確率</span>
          </div>
          <div class="hero-stat-divider"></div>
          <div class="hero-stat">
            <span class="hero-stat-val">${store.wrongIds.size}</span>
            <span class="hero-stat-label">待複習錯題</span>
          </div>
          ${
            store.attemptCount > 0 || store.wrongIds.size > 0 || store.starredIds.size > 0
              ? `<div class="hero-stat-divider"></div>
                 <button class="icon-btn" type="button" id="btnResetProgress" title="清除全部練習紀錄" aria-label="清除全部練習紀錄">${ICON.trash}</button>`
              : ''
          }
        </div>
      </section>

      <section class="ratio-card" aria-label="歷屆官方難易度比例">
        <div class="ratio-header">
          <span class="ratio-title">${ICON.chart} 歷屆官方難易度比例</span>
          <span class="ratio-sub">依 ${SESSIONS.length} 屆官方標準答案表統計（共 ${RATIO.total} 題）</span>
        </div>
        <div class="ratio-bar" role="img" aria-label="易 ${rE.pct}%、中 ${rM.pct}%、難 ${rH.pct}%">
          <div class="ratio-seg-easy" style="width:${rE.pct}%"></div>
          <div class="ratio-seg-med" style="width:${rM.pct}%"></div>
          <div class="ratio-seg-hard" style="width:${rH.pct}%"></div>
        </div>
        <div class="ratio-legend">
          <div class="ratio-items">
            <span class="ratio-item"><i class="swatch ratio-seg-easy"></i>易 <strong>${rE.pct}%</strong>（${rE.count} 題）</span>
            <span class="ratio-item"><i class="swatch ratio-seg-med"></i>中 <strong>${rM.pct}%</strong>（${rM.count} 題）</span>
            <span class="ratio-item"><i class="swatch ratio-seg-hard"></i>難 <strong>${rH.pct}%</strong>（${rH.count} 題）</span>
          </div>
          <button class="link-btn" type="button" id="btnToggleRatioTable">
            ${ui.showRatioTable ? '收合各屆明細' : '查看各屆明細'}
          </button>
        </div>
        <div class="ratio-table-wrap" ${ui.showRatioTable ? '' : 'hidden'}>
          <table class="ratio-table">
            <thead>
              <tr>
                <th>屆別</th>
                <th class="num">總題數</th>
                <th class="num">易</th>
                <th class="num">中</th>
                <th class="num">難</th>
              </tr>
            </thead>
            <tbody>
              ${ratioTableRows}
              <tr style="font-weight:700;background:var(--bg)">
                <td>歷屆合計</td>
                <td class="num">${RATIO.total}</td>
                <td class="num">${rE.count} (${rE.pct}%)</td>
                <td class="num">${rM.count} (${rM.pct}%)</td>
                <td class="num">${rH.count} (${rH.pct}%)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div class="home-grid">
        <section class="card card-featured">
          <div class="card-head">
            <div>
              <h2 class="card-title">標準模擬考（即時速記）</h2>
              <p class="card-desc">自動按歷屆難易度比例配題，全科模式採 1:1 工程＋管理</p>
            </div>
            <span class="tag-featured">推薦</span>
          </div>

          <div class="config-group">
            <span class="config-label">測驗題數</span>
            <div class="seg-group">
              ${[
                { v: 40, l: '40 題 · 完整實戰' },
                { v: 20, l: '20 題 · 快速模擬' },
                { v: 10, l: '10 題 · 通勤速刷' },
              ]
                .map(
                  (o) =>
                    `<button class="seg-btn ${ui.config.count === o.v ? 'is-selected' : ''}" type="button" data-cfg-count="${o.v}">${o.l}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="config-group">
            <span class="config-label">考科範圍</span>
            <div class="seg-group">
              ${[
                { v: 'all', l: '全科（工程＋管理）' },
                { v: '永續工程', l: '永續工程' },
                { v: '永續管理', l: '永續管理' },
              ]
                .map(
                  (o) =>
                    `<button class="seg-btn ${ui.config.subject === o.v ? 'is-selected' : ''}" type="button" data-cfg-subject="${o.v}">${o.l}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="config-group">
            <span class="config-label">難易度配置</span>
            <div class="seg-group">
              ${[
                { v: 'ratio', l: '依歷屆官方比例' },
                { v: '易', l: '只練易' },
                { v: '中', l: '只練中' },
                { v: '難', l: '只練難' },
              ]
                .map(
                  (o) =>
                    `<button class="seg-btn ${ui.config.diffMode === o.v ? 'is-selected' : ''}" type="button" data-cfg-diff="${o.v}">${o.l}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="draw-preview">
            <span>本次預計抽出 <strong>${plan.total} 題</strong>${plan.total < plan.requested ? `（此條件題庫上限 ${plan.available} 題）` : ''}</span>
            <div class="draw-preview-pills">
              <span class="diff-badge diff-易">易 ${plan.counts['易']}</span>
              <span class="diff-badge diff-中">中 ${plan.counts['中']}</span>
              <span class="diff-badge diff-難">難 ${plan.counts['難']}</span>
            </div>
          </div>

          <button class="btn btn-primary btn-block" type="button" id="btnStartMock">
            開始模擬考 ${ICON.arrowRight}
          </button>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">歷屆原卷練習</h2>
              <p class="card-desc">依官方原始題序作答，紀錄各屆最高分</p>
            </div>
          </div>
          <div class="session-list">
            ${sessionRows}
          </div>
        </section>
      </div>

      <section class="quick-row" aria-label="快捷功能">
        <button class="quick-card" type="button" id="btnQuickWrong">
          <span class="quick-icon is-wrong">${ICON.alert}</span>
          <span>
            <span class="quick-title">錯題速記本</span>
            <span class="quick-sub">${store.wrongIds.size > 0 ? `目前 ${store.wrongIds.size} 題，立即重刷` : '答錯的題目會自動收錄'}</span>
          </span>
        </button>
        <button class="quick-card" type="button" id="btnQuickStar">
          <span class="quick-icon is-star">${ICON.star(true)}</span>
          <span>
            <span class="quick-title">我的收藏題</span>
            <span class="quick-sub">${store.starredIds.size > 0 ? `已收藏 ${store.starredIds.size} 題重點` : '作答時按 S 或星號收藏'}</span>
          </span>
        </button>
        <button class="quick-card" type="button" id="btnQuickBrowse">
          <span class="quick-icon is-book">${ICON.book}</span>
          <span>
            <span class="quick-title">考前速記題庫</span>
            <span class="quick-sub">依主題搜尋、一鍵展開所有口訣</span>
          </span>
        </button>
      </section>
    `;

    // Bind events
    document.getElementById('btnToggleRatioTable').addEventListener('click', () => {
      ui.showRatioTable = !ui.showRatioTable;
      renderHome();
    });

    mainEl.querySelectorAll('[data-cfg-count]').forEach((b) =>
      b.addEventListener('click', () => {
        ui.config.count = Number(b.dataset.cfgCount);
        renderHome();
      })
    );
    mainEl.querySelectorAll('[data-cfg-subject]').forEach((b) =>
      b.addEventListener('click', () => {
        ui.config.subject = b.dataset.cfgSubject;
        renderHome();
      })
    );
    mainEl.querySelectorAll('[data-cfg-diff]').forEach((b) =>
      b.addEventListener('click', () => {
        ui.config.diffMode = b.dataset.cfgDiff;
        renderHome();
      })
    );

    document.getElementById('btnStartMock').addEventListener('click', () => {
      const cfg = { ...ui.config };
      const qs = drawQuestions(cfg);
      const label =
        cfg.diffMode === 'ratio'
          ? `模擬考 · 歷屆比例（${qs.length} 題）`
          : `專攻練習 · 難度「${cfg.diffMode}」（${qs.length} 題）`;
      startQuiz({ title: label, mode: 'mock', questions: qs, lastConfig: cfg });
    });

    mainEl.querySelectorAll('[data-session]').forEach((b) =>
      b.addEventListener('click', () => {
        const sid = b.dataset.session;
        const s = SESSIONS.find((x) => x.examId === sid);
        const qs = QUESTIONS.filter((q) => q.examId === sid).sort((a, b) => a.number - b.number);
        startQuiz({ title: `${s.examLabel} 原卷`, mode: 'session', sessionId: sid, questions: qs });
      })
    );

    document.getElementById('btnQuickWrong').addEventListener('click', () => {
      if (store.wrongIds.size > 0) {
        const qs = shuffle(Array.from(store.wrongIds).map((id) => QUESTION_MAP.get(id)).filter(Boolean));
        startQuiz({ title: '錯題速記複習', mode: 'wrong', questions: qs });
      } else {
        goTo('wrong');
      }
    });
    document.getElementById('btnQuickStar').addEventListener('click', () => goTo('starred'));
    document.getElementById('btnQuickBrowse').addEventListener('click', () => goTo('browse'));

    const resetBtn = document.getElementById('btnResetProgress');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (!confirm('確定要清除所有已刷題數、錯題本、收藏與各屆最高分紀錄嗎？')) return;
        store.wrongIds.clear();
        store.starredIds.clear();
        store.seenIds.clear();
        store.correctCount = 0;
        store.attemptCount = 0;
        store.sessionBest = {};
        saveStore();
        showToast('已清除全部練習紀錄');
        renderHome();
      });
    }
  }

  function renderQuiz() {
    const quiz = ui.quiz;
    if (!quiz) return goTo('home');
    const q = quiz.questions[quiz.index];
    const chosen = quiz.answers[q.id] || null;
    const answered = Boolean(chosen);
    const correct = answered && isAnswerCorrect(q, chosen);
    const starred = store.starredIds.has(q.id);
    const inWrong = store.wrongIds.has(q.id);

    const answeredCount = Object.keys(quiz.answers).length;
    const correctCount = quiz.questions.filter((item) =>
      isAnswerCorrect(item, quiz.answers[item.id])
    ).length;
    const pct = Math.round(((quiz.index + (answered ? 1 : 0)) / quiz.questions.length) * 100);
    const ptsPerQ = +(100 / quiz.questions.length).toFixed(1);
    const isLast = quiz.index === quiz.questions.length - 1;

    const optionsHtml = OPT_KEYS.map((k) => {
      let cls = 'option-btn';
      if (answered) {
        const isRightOpt = q.answer === '送分' || q.answer.toUpperCase().includes(k);
        if (isRightOpt) cls += ' is-correct';
        else if (chosen === k) cls += ' is-wrong';
        else cls += ' is-dimmed';
      }
      return `
        <button class="${cls}" type="button" data-opt="${k}" ${answered ? 'disabled' : ''}>
          <span class="option-key">${k}</span>
          <span class="option-text">${esc(q.options[k])}</span>
        </button>`;
    }).join('');

    const keywordsHtml = (q.keywords || [])
      .map((kw) => `<span class="keyword-tag"># ${esc(kw)}</span>`)
      .join('');

    const verdictText =
      q.answer === '送分'
        ? '本題官方送分（皆給分）'
        : correct
          ? `答對了！正確答案 (${esc(q.answer)})`
          : `答錯了，正確答案為 (${esc(q.answer)})`;

    const feedbackHtml = answered
      ? `
        <div class="feedback-panel" id="feedbackPanel">
          <div class="verdict-row">
            <span class="verdict-pill ${correct ? 'is-correct' : 'is-wrong'}">
              ${correct ? ICON.check : ICON.x} ${verdictText}
            </span>
            <span class="verdict-points">${correct ? `+${ptsPerQ} 分` : '已收錄至錯題本'}</span>
          </div>

          <div class="memory-box">
            <div class="memory-label">${ICON.bulb} 快速記憶點</div>
            <p class="memory-text">${esc(q.memoryTip)}</p>
          </div>

          <div class="explain-box">
            <div class="explain-label">核心解析</div>
            <p class="explain-text">${esc(q.explanation)}</p>
          </div>

          ${keywordsHtml ? `<div class="keyword-row">${keywordsHtml}</div>` : ''}
        </div>`
      : '';

    mainEl.innerHTML = `
      <div class="quiz-bar">
        <div class="quiz-bar-left">
          <button class="icon-btn" type="button" id="btnQuitQuiz" aria-label="返回首頁">${ICON.arrowLeft}</button>
          <span class="quiz-mode-label">${esc(quiz.title)}</span>
        </div>
        <div class="quiz-bar-right">
          <span title="目前答對 / 已作答">${correctCount}/${answeredCount} 對</span>
          <span>·</span>
          <span>${quiz.index + 1} / ${quiz.questions.length}</span>
          <span>·</span>
          <span id="quizTimer">${formatTime(quiz.elapsedSec)}</span>
          <button class="icon-btn" type="button" id="btnOpenDrawer" aria-label="題號總覽" title="題號總覽 (G)">${ICON.grid}</button>
        </div>
      </div>

      <div class="progress-track">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>

      <article class="quiz-card">
        <div class="q-meta-row">
          <div class="q-meta-tags">
            <span class="diff-badge diff-${esc(q.difficulty)}">難度：${esc(q.difficulty)}</span>
            <span class="meta-chip">${esc(q.subject)}</span>
            <span class="meta-chip">${esc(q.topic)}</span>
            <span class="meta-chip" style="font-family:var(--font-mono)">${esc(q.examLabel)} #${String(q.number).padStart(2, '0')}</span>
          </div>
          <button class="star-btn ${starred ? 'is-starred' : ''}" type="button" id="btnToggleStar" title="收藏 (S)">
            ${ICON.star(starred)} ${starred ? '已收藏' : '收藏'}
          </button>
        </div>

        <h2 class="q-stem">${esc(q.question)}</h2>

        <div class="options-list">
          ${optionsHtml}
        </div>

        ${feedbackHtml}
      </article>

      <div class="quiz-footer">
        <button class="btn btn-ghost" type="button" id="btnPrevQ" ${quiz.index === 0 ? 'disabled' : ''}>
          ${ICON.arrowLeft} 上一題
        </button>
        <div class="quiz-footer-right">
          ${answered && correct && inWrong ? `<button class="btn btn-secondary" type="button" id="btnRemoveWrong">${ICON.check} 已熟記，移出錯題本</button>` : ''}
          ${answeredCount > 0 && !isLast ? `<button class="btn btn-ghost" type="button" id="btnEarlyFinish">交卷看分析</button>` : ''}
          ${
            answered
              ? `<button class="btn btn-primary" type="button" id="btnNextQ">${isLast ? '查看成績與分析' : '下一題'} ${ICON.arrowRight}</button>`
              : `<button class="btn btn-secondary" type="button" id="btnSkipQ">${isLast ? '查看成績' : '先跳過'} ${ICON.arrowRight}</button>`
          }
        </div>
      </div>

      <p class="shortcut-hint">
        快捷鍵：<span class="kbd">A</span>–<span class="kbd">D</span> 或 <span class="kbd">1</span>–<span class="kbd">4</span> 作答 ·
        <span class="kbd">Enter</span> / <span class="kbd">Space</span> 下一題 ·
        <span class="kbd">S</span> 收藏 ·
        <span class="kbd">G</span> 題號總覽
      </p>
    `;

    // Bindings
    document.getElementById('btnQuitQuiz').addEventListener('click', () => goTo('home'));
    document.getElementById('btnOpenDrawer').addEventListener('click', openDrawer);
    document.getElementById('btnToggleStar').addEventListener('click', () => toggleStar(q.id));

    mainEl.querySelectorAll('[data-opt]').forEach((btn) =>
      btn.addEventListener('click', () => submitAnswer(btn.dataset.opt))
    );

    document.getElementById('btnPrevQ').addEventListener('click', () => {
      if (quiz.index > 0) {
        quiz.index -= 1;
        renderQuiz();
      }
    });

    const nextBtn = document.getElementById('btnNextQ');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (isLast) finishQuiz();
        else {
          quiz.index += 1;
          renderQuiz();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }

    const skipBtn = document.getElementById('btnSkipQ');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        if (isLast) finishQuiz();
        else {
          quiz.index += 1;
          renderQuiz();
        }
      });
    }

    const earlyBtn = document.getElementById('btnEarlyFinish');
    if (earlyBtn) earlyBtn.addEventListener('click', finishQuiz);

    const rmWrongBtn = document.getElementById('btnRemoveWrong');
    if (rmWrongBtn) {
      rmWrongBtn.addEventListener('click', () => {
        store.wrongIds.delete(q.id);
        saveStore();
        showToast('已從錯題本移除');
        renderQuiz();
      });
    }
  }

  function submitAnswer(choice) {
    const quiz = ui.quiz;
    if (!quiz) return;
    const q = quiz.questions[quiz.index];
    if (quiz.answers[q.id]) return;

    quiz.answers[q.id] = choice;
    const ok = isAnswerCorrect(q, choice);
    store.seenIds.add(q.id);
    store.attemptCount += 1;
    if (ok) {
      store.correctCount += 1;
    } else {
      store.wrongIds.add(q.id);
    }
    saveStore();
    renderQuiz();

    // Gently ensure feedback panel is readable if below fold
    requestAnimationFrame(() => {
      const fb = document.getElementById('feedbackPanel');
      if (fb) {
        const rect = fb.getBoundingClientRect();
        if (rect.bottom > window.innerHeight - 20) {
          fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    });
  }

  function toggleStar(qid) {
    if (store.starredIds.has(qid)) {
      store.starredIds.delete(qid);
      showToast('已取消收藏');
    } else {
      store.starredIds.add(qid);
      showToast('已加入收藏');
    }
    saveStore();
    if (ui.view === 'quiz') renderQuiz();
    else render();
  }

  function renderSummary() {
    const quiz = ui.quiz;
    if (!quiz) return goTo('home');

    const total = quiz.questions.length;
    const answeredQs = quiz.questions.filter((q) => quiz.answers[q.id]);
    const correctQs = quiz.questions.filter((q) => isAnswerCorrect(q, quiz.answers[q.id]));
    const wrongQs = quiz.questions.filter(
      (q) => quiz.answers[q.id] && !isAnswerCorrect(q, quiz.answers[q.id])
    );
    const score = Math.round((correctQs.length / total) * 100);
    const acc =
      answeredQs.length > 0 ? Math.round((correctQs.length / answeredQs.length) * 100) : 0;

    let statusBadge = `<span class="verdict-pill is-wrong">繼續加油！錯題已自動收錄</span>`;
    if (score >= 80) statusBadge = `<span class="verdict-pill is-correct">${ICON.check} 表現優異 · 穩穩過關</span>`;
    else if (score >= 60) statusBadge = `<span class="verdict-pill is-correct">${ICON.check} 達及格線 · 再衝高分</span>`;

    // Difficulty breakdown
    const diffRows = DIFFS.map((d) => {
      const subset = quiz.questions.filter((q) => q.difficulty === d);
      if (subset.length === 0) return '';
      const ok = subset.filter((q) => isAnswerCorrect(q, quiz.answers[q.id])).length;
      const p = Math.round((ok / subset.length) * 100);
      return `
        <div class="stat-row">
          <span class="diff-badge diff-${d}">難度：${d}</span>
          <span>
            <span class="mini-bar"><span class="mini-bar-fill" style="width:${p}%"></span></span>
            <strong style="font-family:var(--font-mono)">${ok}/${subset.length}</strong> (${p}%)
          </span>
        </div>`;
    }).join('');

    // Topic breakdown (sorted weakest first)
    const topicMap = new Map();
    for (const q of quiz.questions) {
      if (!topicMap.has(q.topic)) topicMap.set(q.topic, { total: 0, ok: 0 });
      const t = topicMap.get(q.topic);
      t.total += 1;
      if (isAnswerCorrect(q, quiz.answers[q.id])) t.ok += 1;
    }
    const topicRows = Array.from(topicMap.entries())
      .map(([name, v]) => ({ name, ...v, p: Math.round((v.ok / v.total) * 100) }))
      .sort((a, b) => a.p - b.p)
      .slice(0, 8)
      .map(
        (t) => `
        <div class="stat-row">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:190px" title="${esc(t.name)}">${esc(t.name)}</span>
          <span style="white-space:nowrap">
            <span class="mini-bar" style="width:64px"><span class="mini-bar-fill" style="width:${t.p}%;background:${t.p < 60 ? '#c95248' : 'var(--accent)'}"></span></span>
            <strong style="font-family:var(--font-mono)">${t.ok}/${t.total}</strong>
          </span>
        </div>`
      )
      .join('');

    const reviewList = ui.summaryOnlyWrong ? wrongQs : quiz.questions;
    const reviewHtml = reviewList
      .map((q) => {
        const idx = quiz.questions.indexOf(q) + 1;
        const ans = quiz.answers[q.id];
        const ok = isAnswerCorrect(q, ans);
        const tag = !ans
          ? `<span class="meta-chip">未作答</span>`
          : ok
            ? `<span class="diff-badge diff-易">答對 (${esc(ans)})</span>`
            : `<span class="diff-badge diff-難">選 ${esc(ans)} · 正解 ${esc(q.answer)}</span>`;
        return `
          <div class="cram-card">
            <div class="q-meta-row" style="margin-bottom:.35rem">
              <div class="q-meta-tags">
                <span class="meta-chip" style="font-family:var(--font-mono)">#${idx}</span>
                ${tag}
                <span class="diff-badge diff-${esc(q.difficulty)}">${esc(q.difficulty)}</span>
                <span class="meta-chip">${esc(q.topic)}</span>
              </div>
            </div>
            <p class="cram-q">${esc(q.question)}</p>
            <div class="cram-answer-block">
              <strong>正解 (${esc(q.answer)})：</strong>${esc(q.options[q.answer] || '')}
              <div style="margin-top:.35rem"><strong>記憶點：</strong>${esc(q.memoryTip)}</div>
              <div class="cram-exp">${esc(q.explanation)}</div>
            </div>
          </div>`;
      })
      .join('');

    mainEl.innerHTML = `
      <section class="summary-hero">
        ${statusBadge}
        <div class="score-big">${score}<span style="font-size:1.3rem;color:var(--ink-muted)"> 分</span></div>
        <div class="score-sub">${esc(quiz.title)}</div>

        <div class="summary-metrics">
          <div class="metric-box">
            <div class="metric-val">${correctQs.length} / ${total}</div>
            <div class="metric-lbl">答對題數</div>
          </div>
          <div class="metric-box">
            <div class="metric-val">${acc}%</div>
            <div class="metric-lbl">已答正確率</div>
          </div>
          <div class="metric-box">
            <div class="metric-val">${formatTime(quiz.elapsedSec)}</div>
            <div class="metric-lbl">總耗時</div>
          </div>
        </div>

        <div class="summary-actions">
          ${wrongQs.length > 0 ? `<button class="btn btn-primary" type="button" id="btnRetryWrong">重練本次錯題（${wrongQs.length} 題）</button>` : ''}
          ${quiz.lastConfig ? `<button class="btn btn-secondary" type="button" id="btnAgainMock">再抽一份同比例模擬卷</button>` : ''}
          <button class="btn btn-ghost" type="button" id="btnBackHome">回模擬考場</button>
        </div>
      </section>

      <div class="summary-grid">
        <section class="card" style="padding:1.25rem">
          <h3 class="card-title" style="font-size:1rem;margin-bottom:.6rem">各難易度答對率</h3>
          ${diffRows}
        </section>
        <section class="card" style="padding:1.25rem">
          <h3 class="card-title" style="font-size:1rem;margin-bottom:.6rem">弱點主題排行</h3>
          ${topicRows}
        </section>
      </div>

      <div class="browse-meta-row" style="margin-bottom:.75rem">
        <strong>逐題記憶檢討（${reviewList.length} 題）</strong>
        ${
          wrongQs.length > 0
            ? `<button class="btn btn-secondary" type="button" id="btnToggleOnlyWrong" style="padding:.4rem .8rem;font-size:.82rem">
                ${ui.summaryOnlyWrong ? '顯示全部題目' : `只看錯題 (${wrongQs.length})`}
              </button>`
            : ''
        }
      </div>
      <div class="cram-list">${reviewHtml}</div>
    `;

    const retryBtn = document.getElementById('btnRetryWrong');
    if (retryBtn) {
      retryBtn.addEventListener('click', () =>
        startQuiz({ title: '本次錯題重練', mode: 'wrong', questions: shuffle(wrongQs) })
      );
    }
    const againBtn = document.getElementById('btnAgainMock');
    if (againBtn) {
      againBtn.addEventListener('click', () => {
        const qs = drawQuestions(quiz.lastConfig);
        startQuiz({ title: quiz.title, mode: 'mock', questions: qs, lastConfig: quiz.lastConfig });
      });
    }
    document.getElementById('btnBackHome').addEventListener('click', () => goTo('home'));
    const toggleWrongBtn = document.getElementById('btnToggleOnlyWrong');
    if (toggleWrongBtn) {
      toggleWrongBtn.addEventListener('click', () => {
        ui.summaryOnlyWrong = !ui.summaryOnlyWrong;
        renderSummary();
      });
    }
  }

  function renderBrowse(mode) {
    const b = ui.browse;
    let base = QUESTIONS;
    let heading = '考前速記題庫';
    let sub = '支援關鍵字、主題、難易度篩選，一鍵展開所有答案與記憶口訣。';

    if (mode === 'wrong') {
      base = QUESTIONS.filter((q) => store.wrongIds.has(q.id));
      heading = '錯題速記本';
      sub = '自動收錄作答錯誤的題目，考前集中重刷最有效率。';
    } else if (mode === 'starred') {
      base = QUESTIONS.filter((q) => store.starredIds.has(q.id));
      heading = '我的收藏題';
      sub = '作答或瀏覽時按下星號即可收藏重點題目。';
    }

    const kw = b.search.trim().toLowerCase();
    const filtered = base.filter((q) => {
      if (b.examId !== 'all' && q.examId !== b.examId) return false;
      if (b.subject !== 'all' && q.subject !== b.subject) return false;
      if (b.difficulty !== 'all' && q.difficulty !== b.difficulty) return false;
      if (b.topic !== 'all' && q.topic !== b.topic) return false;
      if (kw) {
        const hay = `${q.question} ${Object.values(q.options).join(' ')} ${q.topic} ${q.memoryTip} ${q.explanation} ${(q.keywords || []).join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    const listHtml =
      filtered.length === 0
        ? `<div class="empty-state">
            <h3>${mode === 'wrong' && base.length === 0 ? '目前沒有錯題' : mode === 'starred' && base.length === 0 ? '尚未收藏任何題目' : '找不到符合條件的題目'}</h3>
            <p>${mode === 'wrong' && base.length === 0 ? '開始做一份模擬考，答錯的題目會自動幫你存進這裡。' : '試著放寬篩選條件或清除搜尋關鍵字。'}</p>
            <button class="btn btn-primary" type="button" id="btnEmptyAction" style="margin-top:.75rem">回到模擬考場</button>
          </div>`
        : filtered
            .map((q) => {
              const show = b.showAnswers || b.revealedIds.has(q.id);
              const starred = store.starredIds.has(q.id);
              const optsHtml = OPT_KEYS.map((k) => {
                const isAns = show && (q.answer === '送分' || q.answer.includes(k));
                return `<div class="cram-opt ${isAns ? 'is-ans' : ''}">(${k}) ${esc(q.options[k])}</div>`;
              }).join('');
              return `
                <article class="cram-card">
                  <div class="q-meta-row" style="margin-bottom:.25rem">
                    <div class="q-meta-tags">
                      <span class="diff-badge diff-${esc(q.difficulty)}">${esc(q.difficulty)}</span>
                      <span class="meta-chip">${esc(q.subject)}</span>
                      <span class="meta-chip">${esc(q.topic)}</span>
                      <span class="meta-chip" style="font-family:var(--font-mono)">${esc(q.examLabel)} #${String(q.number).padStart(2, '0')}</span>
                    </div>
                    <div style="display:flex;gap:.35rem">
                      ${
                        mode === 'wrong'
                          ? `<button class="star-btn" type="button" data-rm-wrong="${q.id}">${ICON.trash} 移除</button>`
                          : ''
                      }
                      <button class="star-btn ${starred ? 'is-starred' : ''}" type="button" data-star="${q.id}">
                        ${ICON.star(starred)}
                      </button>
                    </div>
                  </div>
                  <p class="cram-q">${esc(q.question)}</p>
                  <div class="cram-opts">${optsHtml}</div>
                  ${
                    show
                      ? `<div class="cram-answer-block">
                          <strong>正解 (${esc(q.answer)})</strong> · ${esc(q.memoryTip)}
                          <div class="cram-exp">${esc(q.explanation)}</div>
                        </div>`
                      : `<button class="btn btn-secondary" type="button" data-reveal="${q.id}" style="padding:.38rem .75rem;font-size:.82rem">
                          ${ICON.eye} 顯示答案與記憶點
                        </button>`
                  }
                </article>`;
            })
            .join('');

    mainEl.innerHTML = `
      <div style="margin-bottom:1.1rem">
        <h1 style="margin:0;font-size:1.55rem;letter-spacing:-.02em">${heading}</h1>
        <p style="margin:.25rem 0 0;color:var(--ink-secondary);font-size:.9rem">${sub}</p>
      </div>

      <div class="browse-toolbar">
        <div class="filter-row">
          <input class="input-field" type="search" id="fSearch" placeholder="搜尋題目、關鍵字、記憶口訣..." value="${esc(b.search)}" />
          <select class="select-field" id="fExam" aria-label="篩選屆別">
            <option value="all">全部屆別</option>
            ${SESSIONS.map((s) => `<option value="${s.examId}" ${b.examId === s.examId ? 'selected' : ''}>${esc(s.examLabel)}</option>`).join('')}
          </select>
          <select class="select-field" id="fSubject" aria-label="篩選科目">
            <option value="all">全部科目</option>
            <option value="永續工程" ${b.subject === '永續工程' ? 'selected' : ''}>永續工程</option>
            <option value="永續管理" ${b.subject === '永續管理' ? 'selected' : ''}>永續管理</option>
          </select>
          <select class="select-field" id="fDiff" aria-label="篩選難易度">
            <option value="all">全部難度</option>
            ${DIFFS.map((d) => `<option value="${d}" ${b.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
          <select class="select-field" id="fTopic" aria-label="篩選主題" style="max-width:210px">
            <option value="all">全部主題（${TOPICS.length}）</option>
            ${TOPICS.map((t) => `<option value="${esc(t)}" ${b.topic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </div>

        <div class="browse-meta-row">
          <span>顯示 <strong>${filtered.length}</strong> / ${base.length} 題</span>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button class="btn btn-secondary" type="button" id="btnToggleShowAns" style="padding:.42rem .85rem;font-size:.83rem">
              ${b.showAnswers ? `${ICON.eyeOff} 隱藏答案（自測）` : `${ICON.eye} 展開全部答案與口訣`}
            </button>
            <button class="btn btn-primary" type="button" id="btnQuizFiltered" style="padding:.42rem .9rem;font-size:.83rem" ${filtered.length === 0 ? 'disabled' : ''}>
              以此 ${filtered.length} 題開始測驗 ${ICON.arrowRight}
            </button>
          </div>
        </div>
      </div>

      <div class="cram-list">${listHtml}</div>
    `;

    // Bindings
    const searchInput = document.getElementById('fSearch');
    searchInput.addEventListener('input', (e) => {
      b.search = e.target.value;
      const pos = e.target.selectionStart;
      renderBrowse(mode);
      const next = document.getElementById('fSearch');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
    document.getElementById('fExam').addEventListener('change', (e) => { b.examId = e.target.value; renderBrowse(mode); });
    document.getElementById('fSubject').addEventListener('change', (e) => { b.subject = e.target.value; renderBrowse(mode); });
    document.getElementById('fDiff').addEventListener('change', (e) => { b.difficulty = e.target.value; renderBrowse(mode); });
    document.getElementById('fTopic').addEventListener('change', (e) => { b.topic = e.target.value; renderBrowse(mode); });

    document.getElementById('btnToggleShowAns').addEventListener('click', () => {
      b.showAnswers = !b.showAnswers;
      b.revealedIds.clear();
      renderBrowse(mode);
    });

    document.getElementById('btnQuizFiltered').addEventListener('click', () => {
      startQuiz({ title: `${heading}測驗（${filtered.length} 題）`, mode, questions: shuffle(filtered) });
    });

    const emptyBtn = document.getElementById('btnEmptyAction');
    if (emptyBtn) emptyBtn.addEventListener('click', () => goTo('home'));

    mainEl.querySelectorAll('[data-reveal]').forEach((btn) =>
      btn.addEventListener('click', () => {
        b.revealedIds.add(btn.dataset.reveal);
        renderBrowse(mode);
      })
    );
    mainEl.querySelectorAll('[data-star]').forEach((btn) =>
      btn.addEventListener('click', () => toggleStar(btn.dataset.star))
    );
    mainEl.querySelectorAll('[data-rm-wrong]').forEach((btn) =>
      btn.addEventListener('click', () => {
        store.wrongIds.delete(btn.dataset.rmWrong);
        saveStore();
        showToast('已從錯題本移除');
        renderBrowse(mode);
      })
    );
  }

  // Global bindings
  document.getElementById('btnHomeLogo').addEventListener('click', () => goTo('home'));
  document.querySelectorAll('.nav-pill').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (btn.dataset.nav !== ui.view) {
        ui.browse.search = '';
        ui.browse.examId = 'all';
        ui.browse.subject = 'all';
        ui.browse.difficulty = 'all';
        ui.browse.topic = 'all';
        ui.browse.revealedIds.clear();
        goTo(btn.dataset.nav);
      }
    })
  );

  document.getElementById('btnCloseDrawer').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', (e) => {
    if (e.target === drawerBackdrop) closeDrawer();
  });
  drawerGrid.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-jump]');
    if (!cell || !ui.quiz) return;
    ui.quiz.index = Number(cell.dataset.jump);
    closeDrawer();
    renderQuiz();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea, select')) return;
    if (!drawerBackdrop.hidden && e.key === 'Escape') {
      closeDrawer();
      return;
    }
    if (ui.view !== 'quiz' || !ui.quiz) return;
    const quiz = ui.quiz;
    const q = quiz.questions[quiz.index];
    const answered = Boolean(quiz.answers[q.id]);
    const key = e.key.toUpperCase();

    if (!answered) {
      const map = { A: 'A', B: 'B', C: 'C', D: 'D', '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
      if (map[key]) {
        e.preventDefault();
        submitAnswer(map[key]);
        return;
      }
    }

    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') && answered) {
      e.preventDefault();
      if (quiz.index === quiz.questions.length - 1) finishQuiz();
      else {
        quiz.index += 1;
        renderQuiz();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (e.key === 'ArrowLeft' && quiz.index > 0) {
      e.preventDefault();
      quiz.index -= 1;
      renderQuiz();
    } else if (key === 'S') {
      e.preventDefault();
      toggleStar(q.id);
    } else if (key === 'G') {
      e.preventDefault();
      if (drawerBackdrop.hidden) openDrawer();
      else closeDrawer();
    }
  });

  // Init
  updateNavBadges();
  updateNavActive();
  render();
})();
