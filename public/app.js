'use strict';
/* 产品工厂 · 工作台前端（无框架） */

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

const state = {
  sid: null,
  spec: null,
  screen: null,
  generating: false,
  questions: [],
  answers: [],
  stages: new Map(),
  timer: null,
  startedAt: 0,
  pendingNav: null,
  status: { hasKey: false },
  jobId: null,
  usage: null,
  engine: null,
};

/* ---------------- 工具 ---------------- */
function toast(text, kind) {
  const el = document.createElement('div');
  el.className = 'toast' + (kind === 'err' ? ' err' : '');
  el.textContent = text;
  $('#toasts').appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s, transform .25s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
  return data;
}

function parseEvent(raw) {
  const data = raw
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => l.slice(5).trim())
    .join('');
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
}

async function readSSE(res, onEvent) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const ev = parseEvent(buf.slice(0, i));
      buf = buf.slice(i + 2);
      if (ev) onEvent(ev);
    }
  }
}

async function streamPost(url, body, onEvent) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'HTTP ' + res.status);
  }
  await readSSE(res, onEvent);
}

async function loadEngine() {
  try {
    const info = await fetch('/api/engine').then((r) => r.json());
    state.engine = info;
    renderEngine();
  } catch (e) {
    state.engine = null;
  }
}

function renderEngine() {
  const info = state.engine;
  const row = $('#engineRow');
  const toggle = $('#engineToggle');
  const hint = $('#engineHint');
  if (!info) {
    row.classList.add('hidden');
    return;
  }
  if (!info.enabled && !info.enginePath) {
    row.classList.add('hidden');
    return;
  }
  row.classList.remove('hidden');
  const usable = info.enabled && info.ok;
  toggle.disabled = !usable;
  row.classList.toggle('off', !usable);
  if (usable) {
    hint.textContent = '（多约 1–2 分钟 / ¥0.3）';
  } else if (!info.enabled) {
    hint.textContent = '（在设置里启用）';
  } else {
    hint.textContent = '（不可用：' + (info.reason || '未知原因') + '）';
  }
  $('#engineStatus').textContent = info.ok
    ? `可用 · Python ${info.version}`
    : info.reason || '不可用';
  $('#enginePathInput').value = info.enginePath || $('#enginePathInput').value;
  $('#engineEnable').checked = !!info.enabled;
}

function fmtTokens(n) {
  if (!n) return '0';
  if (n >= 10000) return (n / 1000).toFixed(1) + 'k';
  return String(n);
}

function usageLine(u) {
  if (!u || !u.total) return '';
  return `${fmtTokens(u.total)} tokens · 约 ¥${(u.cost || 0).toFixed(2)}`;
}

function renderUsage() {
  const u = state.usage;
  $('#progressUsage').textContent = u && u.total ? '已用 ' + usageLine(u) : '';
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------------- 状态 ---------------- */
async function refreshStatus() {
  try {
    const s = await fetch('/api/status').then((r) => r.json());
    state.status = s;
    const pill = $('#modelPill');
    pill.classList.remove('ok', 'warn');
    if (s.hasKey) {
      pill.classList.add('ok');
      $('#modelPillText').textContent = s.model;
      pill.title = '已配置 ' + s.keyMasked + ' · 点击修改';
    } else {
      pill.classList.add('warn');
      $('#modelPillText').textContent = '未配置 Key';
      pill.title = '点击配置 DeepSeek Key';
    }
    $('#modalModel').textContent = s.model;
    $('#modalBase').textContent = s.baseUrl.replace(/^https?:\/\//, '');
  } catch (e) {
    $('#modelPillText').textContent = '服务未连接';
  }
}

/* ---------------- 澄清 ---------------- */
function showClarify(questions) {
  state.questions = questions;
  state.answers = questions.map((q) => ({
    q: q.question,
    a: q.recommend || (q.options && q.options[0]) || '',
  }));
  const box = $('#clarifyList');
  box.innerHTML = questions
    .map(
      (q, qi) => `
      <div class="q-block" data-q="${qi}">
        <div class="q-title">${esc(q.question)}</div>
        <div class="q-opts">
          ${(q.options || [])
            .map(
              (o) =>
                `<button class="q-opt${(state.answers[qi].a === o) ? ' on' : ''}" data-qi="${qi}" data-val="${esc(o)}">${esc(o)}${
                  q.recommend === o ? '<span class="rec">推荐</span>' : ''
                }</button>`
            )
            .join('')}
        </div>
      </div>`
    )
    .join('');
  box.onclick = (e) => {
    const btn = e.target.closest('.q-opt');
    if (!btn) return;
    const qi = Number(btn.dataset.qi);
    state.answers[qi].a = btn.dataset.val;
    $$(`.q-opt[data-qi="${qi}"]`, box).forEach((b) => b.classList.toggle('on', b === btn));
  };
  $('#clarifyCard').classList.remove('hidden');
  $('#clarifyCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  toast('先回答几个问题更准，也可以直接跳过');
}

/* ---------------- 生成 ---------------- */
function resetStages() {
  state.stages.clear();
  $('#stages').innerHTML = '';
}

function renderStages() {
  const order = Array.from(state.stages.values());
  $('#stages').innerHTML = order
    .map(
      (s) => `
      <li class="${s.status}">
        <span class="st"></span>
        <span class="st-label">${esc(s.label)}</span>
        <span class="st-meta">${s.meta || ''}</span>
      </li>`
    )
    .join('');
}

function upsertStage(key, patch) {
  const cur = state.stages.get(key) || { key, label: '', status: 'wait', meta: '' };
  Object.assign(cur, patch);
  state.stages.set(key, cur);
  renderStages();
}

function startTimer() {
  state.startedAt = Date.now();
  clearInterval(state.timer);
  state.timer = setInterval(() => {
    const s = Math.round((Date.now() - state.startedAt) / 1000);
    $('#elapsed').textContent = s + 's';
  }, 500);
}

function stopTimer() {
  clearInterval(state.timer);
  state.timer = null;
}

function showProgress(on) {
  $('#progress').classList.toggle('hidden', !on);
  $('#empty').classList.toggle('hidden', on || !!state.spec);
}

function setGeneratingUI(on) {
  state.generating = on;
  $('#generate').disabled = on;
  $('#generate').innerHTML = on
    ? '生成中…'
    : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg> 生成原型';
}

function clearJob() {
  state.jobId = null;
  try {
    localStorage.removeItem('pf:job');
  } catch (e) {}
}

function finishReason(text) {
  stopTimer();
  showProgress(false);
  setGeneratingUI(false);
  clearJob();
}

function onGenEvent(ev) {
  if (!ev) return;
  switch (ev.type) {
    case 'job':
      state.jobId = ev.jobId;
      try {
        localStorage.setItem('pf:job', ev.jobId);
      } catch (e) {}
      break;
    case 'usage':
      state.usage = ev.usage;
      renderUsage();
      break;
    case 'stage': {
      const patch = { status: ev.status };
      if (ev.label) patch.label = ev.label;
      upsertStage(ev.key, patch);
      if (ev.status === 'run') {
        const cur = state.stages.get(ev.key);
        const label = ev.label || (cur && cur.label) || '';
        $('#progressSub').textContent =
          ev.key === 'plan' ? '拆解需求、规划页面…' : '正在写「' + label + '」的界面…';
      }
      break;
    }
    case 'plan':
      $('#progressSub').textContent = '已规划 ' + ev.plan.screens.length + ' 个页面，开始写界面…';
      ev.plan.screens.forEach((sc) => {
        if (!state.stages.has('screen:' + sc.id)) {
          upsertStage('screen:' + sc.id, { label: sc.title, status: 'wait', meta: sc.role || '' });
        }
      });
      break;
    case 'screen':
      upsertStage('screen:' + ev.screen.id, { status: 'done' });
      break;
    case 'done':
      finishReason();
      loadSpec(ev.spec, ev.sid);
      toast(
        `好了，用时 ${Math.round(ev.elapsed / 1000)} 秒` +
          (ev.spec.usage && ev.spec.usage.total ? ' · ' + usageLine(ev.spec.usage) : '')
      );
      break;
    case 'cancelled':
      finishReason();
      toast('已取消，没有扣剩下的调用');
      break;
    case 'warn':
      toast(ev.message || '提示', 'err');
      break;
    case 'error':
      finishReason();
      toast(ev.message || '生成失败', 'err');
      break;
    default:
      break;
  }
}

async function beginGenerate(answers) {
  if (state.generating) return;
  if (!state.status.hasKey) {
    toast('先配置 DeepSeek Key，或点「看示例」', 'err');
    openSettings();
    return;
  }
  state.questions = [];
  state.usage = null;
  state.stages.clear();
  setGeneratingUI(true);
  $('#generate').textContent = '生成中…';
  $('#clarifyCard').classList.add('hidden');
  resetStages();
  showProgress(true);
  $('#progressSub').textContent = '拆解需求、规划页面…';
  renderUsage();
  startTimer();
  upsertStage('plan', { label: '拆解需求、规划页面', status: 'wait' });

  try {
    const enrich = !!(
      state.engine &&
      state.engine.enabled &&
      state.engine.ok &&
      $('#engineToggle').checked
    );
    await streamPost(
      '/api/generate',
      { requirement: $('#requirement').value.trim(), answers, enrich },
      onGenEvent
    );
  } catch (e) {
    stopTimer();
    showProgress(false);
    setGeneratingUI(false);
    clearJob();
    toast(e.message || '生成失败', 'err');
  }
}

async function cancelGeneration() {
  if (!state.jobId) return;
  const btn = $('#cancelBtn');
  btn.disabled = true;
  btn.textContent = '取消中…';
  try {
    await postJSON('/api/jobs/' + state.jobId + '/cancel', {});
  } catch (e) {
    toast(e.message, 'err');
  } finally {
    setTimeout(() => {
      btn.disabled = false;
      btn.textContent = '取消';
    }, 1200);
  }
}

/** 页面刷新/重开：还有在跑的任务就续上，已经跑完的直接打开 */
async function resumeJob() {
  let jobId = '';
  try {
    jobId = localStorage.getItem('pf:job') || '';
  } catch (e) {}
  if (!jobId) return false;
  let info;
  try {
    const res = await fetch('/api/jobs/' + jobId);
    if (!res.ok) {
      clearJob();
      return false;
    }
    info = await res.json();
  } catch (e) {
    return false;
  }
  if (info.status === 'running') {
    state.jobId = jobId;
    state.usage = info.usage || null;
    setGeneratingUI(true);
    resetStages();
    showProgress(true);
    startTimer();
    upsertStage('plan', { label: '拆解需求、规划页面', status: 'run' });
    renderUsage();
    toast('接着上次的生成…');
    const res = await fetch('/api/jobs/' + jobId + '/stream');
    await readSSE(res, onGenEvent);
    return true;
  }
  clearJob();
  if (info.status === 'done' && info.sid) {
    try {
      const res = await fetch('/api/session/' + info.sid);
      if (res.ok) {
        const { spec } = await res.json();
        loadSpec(spec, info.sid);
        toast('上次的原型已经生成好了');
        return true;
      }
    } catch (e) {}
  }
  return false;
}

async function onGenerate(answers) {
  const req = $('#requirement').value.trim();
  if (!req) {
    toast('先写一句要做什么', 'err');
    $('#requirement').focus();
    return;
  }
  if (state.generating) return;
  if (!state.status.hasKey) {
    toast('先配置 DeepSeek Key，或点「看示例」', 'err');
    openSettings();
    return;
  }
  if (state.questions.length) {
    // 已经问过，直接生成
    beginGenerate(answers || state.answers);
    return;
  }
  const btn = $('#generate');
  btn.disabled = true;
  btn.textContent = '确认需求…';
  try {
    const out = await postJSON('/api/clarify', { requirement: req });
    btn.disabled = false;
    btn.innerHTML =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg> 生成原型';
    if (out.questions && out.questions.length) {
      showClarify(out.questions);
    } else {
      beginGenerate([]);
    }
  } catch (e) {
    btn.disabled = false;
    btn.textContent = '生成原型';
    toast(e.message, 'err');
  }
}

/* ---------------- 载入规格 ---------------- */
function loadSpec(spec, sid) {
  state.spec = spec;
  state.sid = sid;
  $('#left').classList.add('has-result');
  state.screen = (spec.screens[0] || {}).id;

  $('#empty').classList.add('hidden');
  $('#frameWrap').classList.remove('hidden');
  $('#exportBtn').classList.remove('hidden');
  $('#exportBtn').href = `/api/export/${sid}`;
  $('#exportBtn').setAttribute('download', `${spec.product.name}-原型.html`);
  $('#kitBtn').classList.remove('hidden');
  $('#handoffBtn').classList.remove('hidden');
  $('#handoffBtn').href = `/api/handoff/${sid}`;
  $('#handoffBtn').setAttribute('download', `${spec.product.name}-交接包.zip`);

  const isMobile = /C端|App|小程序/.test(spec.product.category || '');
  setDevice(isMobile ? 'phone' : 'fit');
  try { localStorage.setItem('pf:last', sid); } catch (e) {}

  // 产品信息
  $('#metaName').textContent = spec.product.name;
  $('#metaTag').textContent = spec.product.tagline;
  $('#metaCat').textContent = spec.product.category;
  $('#metaAudience').textContent = spec.audience || '';
  const scores = spec.screens.map((s) => s.score).filter((n) => typeof n === 'number');
  if (scores.length) {
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const pass = spec.screens.filter((s) => (s.score || 0) >= 80).length;
    $('#metaCheck').innerHTML = `自检 <b>${avg}</b> 分 · ${pass}/${spec.screens.length} 页通过（鼠标停在右侧分数上看原因）`;
  } else {
    $('#metaCheck').textContent = '';
  }
  $('#metaUsage').textContent = spec.usage && spec.usage.total ? '生成消耗 ' + usageLine(spec.usage) : '';
  const en = spec.enrichment;
  $('#metaEngine').textContent = !en
    ? ''
    : en.ok
    ? `方案来源：agent-workshop（${Math.round((en.chars || 0) / 1000)}k 字，引擎费用另计）`
    : 'agent-workshop 未跑成：' + (en.error || '');
  const risks = spec.risks || [];
  $('#metaRisks').innerHTML = risks.length
    ? `<div class="risks"><div class="risks-title">还没想清楚的，建议你补一句</div><ul>${risks
        .map((r) => `<li>${esc(r)}</li>`)
        .join('')}</ul></div>`
    : '';
  $('#metaCard').classList.remove('hidden');

  // 页面列表（带自检分）
  $('#pagesList').innerHTML = spec.screens
    .map((s, i) => {
      const score = typeof s.score === 'number' ? s.score : null;
      const bad = score !== null && score < 80;
      const badge =
        score === null
          ? ''
          : `<span class="p-score ${bad ? 'bad' : ''}" title="${esc((s.issues || []).map((x) => x.msg).join('\n') || '自检通过')}">${score}</span>`;
      return `
      <li data-screen="${esc(s.id)}" class="${s.id === state.screen ? 'on' : ''}">
        <span class="idx">${i + 1}</span>
        <div><div class="p-title">${esc(s.title)}</div><div class="p-role">${esc(s.role || '')}</div></div>
        ${badge}
        <span class="p-state">打开 →</span>
      </li>`;
    })
    .join('');
  $('#pagesCard').classList.remove('hidden');
  $('#pagesHint').textContent = spec.screens.length + ' 页 · 点一行跳到那一页';

  // 修改区
  $('#reviseTarget').innerHTML = spec.screens
    .map((s) => `<option value="${esc(s.id)}">${esc(s.title)}</option>`)
    .join('');
  $('#reviseTarget').value = state.screen;
  $('#reviseCard').classList.remove('hidden');

  // tabs
  renderTabs();
  // iframe
  const frame = $('#frame');
  frame.src = `/api/preview/${sid}?v=${Date.now()}`;
  requestAnimationFrame(applyFrameScale);
}

function renderTabs() {
  const spec = state.spec;
  if (!spec) return;
  $('#tabs').innerHTML = spec.screens
    .map(
      (s) =>
        `<button data-screen="${esc(s.id)}" class="${s.id === state.screen ? 'on' : ''}">${esc(s.title)}</button>`
    )
    .join('');
}

function goScreen(id) {
  if (!state.spec) return;
  state.screen = id;
  renderTabs();
  $$('#pagesList li').forEach((li) => li.classList.toggle('on', li.dataset.screen === id));
  const frame = $('#frame');
  try {
    frame.contentWindow.postMessage({ type: 'pf-nav', screen: id }, '*');
  } catch (e) {}
}

/* ---------------- 预览区事件 ---------------- */
window.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || !d.type) return;
  if (d.type === 'pf-ready') {
    if (state.pendingNav) {
      goScreen(state.pendingNav);
      state.pendingNav = null;
    }
  } else if (d.type === 'pf-screen' && state.spec) {
    state.screen = d.screen;
    renderTabs();
    $$('#pagesList li').forEach((li) => li.classList.toggle('on', li.dataset.screen === d.screen));
  }
});

/* ---------------- 修改 ---------------- */
async function onRevise() {
  if (!state.sid || !state.spec) return;
  const instruction = $('#reviseInput').value.trim();
  if (!instruction) {
    toast('先写一句哪里不对');
    return;
  }
  const screenId = $('#reviseTarget').value;
  const btn = $('#reviseBtn');
  btn.disabled = true;
  btn.textContent = '改中…';
  try {
    const out = await postJSON('/api/revise', { sid: state.sid, screenId, instruction });
    state.spec.screens = state.spec.screens.map((s) => (s.id === out.screen.id ? out.screen : s));
    $('#reviseInput').value = '';
    $('#frame').src = `/api/preview/${state.sid}?v=${Date.now()}&screen=${encodeURIComponent(screenId)}`;
    toast(out.screen.mode === 'patch' ? '改好了（只动了这一处）' : '改好了（重写了这一页）');
  } catch (e) {
    toast(e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = '让 AI 改';
  }
}

/* ---------------- 设置 ---------------- */
function openSettings() {
  $('#settingsModal').classList.remove('hidden');
  setTimeout(() => $('#keyInput').focus(), 50);
}
function closeSettings() {
  $('#settingsModal').classList.add('hidden');
}

async function onSaveKey() {
  const key = $('#keyInput').value.trim();
  if (!key) return;
  const btn = $('#saveKeyBtn');
  btn.disabled = true;
  btn.textContent = '测试中…';
  const box = $('#testResult');
  box.className = 'test-result hidden';
  try {
    const r = await postJSON('/api/key', { key });
    box.classList.remove('hidden');
    if (r.ok) {
      box.classList.add('ok');
      box.textContent = `连接成功，模型 ${r.model} 可用。`;
      $('#keyInput').value = '';
      await refreshStatus();
      setTimeout(closeSettings, 800);
    } else {
      box.classList.add('err');
      box.textContent = '连接失败：' + (r.error || '未知错误');
    }
  } catch (e) {
    box.classList.remove('hidden');
    box.classList.add('err');
    box.textContent = e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = '保存并测试';
  }
}

/* 预览按设计尺寸等比缩放：1440×900 是生成时的工作宽度，不让窗口大小改变版面 */
function applyFrameScale() {
  const wrap = $('#frameWrap');
  const frame = $('#frame');
  const device = wrap.dataset.device || 'fit';
  const isPhone = device === 'phone';
  const W = isPhone ? 390 : 1440;
  const H = isPhone ? 844 : 900;
  if (device === 'desktop') {
    frame.style.transform = 'none';
    return;
  }
  const availW = wrap.clientWidth - 24;
  const availH = wrap.clientHeight - 24;
  const scale = Math.max(0.2, Math.min(1, availW / W, availH / H));
  frame.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
}

function setDevice(device) {
  const wrap = $('#frameWrap');
  wrap.dataset.device = device;
  wrap.classList.toggle('phone', device === 'phone');
  $$('#deviceSeg button').forEach((x) => x.classList.toggle('on', x.dataset.device === device));
  applyFrameScale();
}

window.addEventListener('resize', applyFrameScale);

/* ---------------- 示例 ---------------- */
async function loadDemo(kind) {
  try {
    const out = await postJSON('/api/demo', { kind });
    state.questions = [];
    $('#clarifyCard').classList.add('hidden');
    loadSpec(out.spec, out.sid);
    toast(kind === 'mobile' ? '手机端示例，切到「手机」看更准' : '内置示例，可直接点');
  } catch (e) {
    toast(e.message, 'err');
  }
}

/* ---------------- 历史 ---------------- */
function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function closeHistory() {
  $('#historyModal').classList.add('hidden');
}

async function openHistory() {
  $('#historyModal').classList.remove('hidden');
  const box = $('#historyList');
  box.innerHTML = '<div class="history-empty">读取中…</div>';
  try {
    const data = await fetch('/api/sessions').then((r) => r.json());
    const list = data.sessions || [];
    if (!list.length) {
      box.innerHTML = '<div class="history-empty">还没有历史原型，先生成一版</div>';
      return;
    }
    const total = list.reduce(
      (acc, s) => {
        if (s.usage) {
          acc.tokens += s.usage.total || 0;
          acc.cost += s.usage.cost || 0;
        }
        return acc;
      },
      { tokens: 0, cost: 0 }
    );
    if (total.tokens) {
      $('#historyTotal').innerHTML = `共 <b>${list.length}</b> 版 · 合计 <b>${fmtTokens(total.tokens)}</b> tokens · 约 <b>¥${total.cost.toFixed(2)}</b>`;
    } else {
      $('#historyTotal').textContent = '';
    }
    box.innerHTML = list
      .map(
        (s) => `<div class="history-row" data-id="${esc(s.id)}">
          <div class="h-main">
            <div class="h-name">${esc(s.name)} <span class="tag" style="margin-left:6px">${esc(s.category || '')}</span></div>
            <div class="h-meta">${s.pages} 页 · ${fmtDate(s.createdAt)}${
              s.usage && s.usage.total ? ' · ' + usageLine(s.usage) : ''
            }</div>
            <div class="h-req">${esc(s.requirement || '')}</div>
          </div>
          <button class="h-del" data-del="${esc(s.id)}" title="删除">删除</button>
        </div>`
      )
      .join('');
  } catch (e) {
    box.innerHTML = '<div class="history-empty">读取失败：' + esc(e.message) + '</div>';
  }
}

async function openSession(sid) {
  try {
    const res = await fetch('/api/session/' + sid);
    if (!res.ok) throw new Error('这个原型已经不在了');
    const { spec } = await res.json();
    loadSpec(spec, sid);
    closeHistory();
    toast('已打开：' + spec.product.name);
  } catch (e) {
    toast(e.message, 'err');
  }
}

async function deleteSession(sid) {
  try {
    await fetch('/api/session/' + sid, { method: 'DELETE' });
    openHistory();
    toast('已删除');
  } catch (e) {
    toast(e.message, 'err');
  }
}

async function restoreLast() {
  let sid = '';
  try { sid = localStorage.getItem('pf:last') || ''; } catch (e) {}
  if (!sid) return;
  try {
    const res = await fetch('/api/session/' + sid);
    if (!res.ok) return;
    const { spec } = await res.json();
    loadSpec(spec, sid);
  } catch (e) {}
}

/* ---------------- 写入 idea-to-launch-kit ---------------- */
async function openKit() {
  if (!state.sid) return;
  $('#kitModal').classList.remove('hidden');
  $('#kitResult').className = 'test-result hidden';
  $('#kitOpenRow').classList.add('hidden');
  try {
    const info = await fetch('/api/kit').then((r) => r.json());
    if (info.path) $('#kitPathInput').value = info.path;
  } catch (e) {}
  setTimeout(() => $('#kitPathInput').focus(), 50);
}

function closeKit() {
  $('#kitModal').classList.add('hidden');
}

async function writeKit() {
  const btn = $('#kitWriteBtn');
  const box = $('#kitResult');
  const kitPath = $('#kitPathInput').value.trim();
  if (!kitPath) {
    box.className = 'test-result err';
    box.textContent = '先填 kit 文件夹路径';
    return;
  }
  btn.disabled = true;
  btn.textContent = '写入中…';
  try {
    const out = await postJSON('/api/kit/handoff', { sid: state.sid, path: kitPath });
    box.className = 'test-result ok';
    box.textContent = out.note;
    $('#kitOpenRow').classList.remove('hidden');
    $('#kitOpenBtn').dataset.path = out.projectDir;
    toast('已写入 kit：' + out.name);
  } catch (e) {
    box.className = 'test-result err';
    box.textContent = e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = '写入';
  }
}

/* ---------------- 事件绑定 ---------------- */
function bind() {
  $('#generate').onclick = () => onGenerate();
  $('#clarifyGo').onclick = () => beginGenerate(state.answers);
  $('#cancelBtn').onclick = cancelGeneration;
  $('#clarifySkip').onclick = () => beginGenerate([]);

  $('#demoBtn').onclick = () => loadDemo('b2b');
  $('#demoMobile').onclick = () => loadDemo('mobile');

  $('#samples').onclick = (e) => {
    const b = e.target.closest('[data-sample]');
    if (!b) return;
    $('#requirement').value = b.dataset.sample;
    $('#requirement').focus();
  };

  let lastReq = '';
  $('#requirement').addEventListener('input', () => {
    const cur = $('#requirement').value.trim();
    if (cur !== lastReq) {
      lastReq = cur;
      state.questions = [];
      state.answers = [];
      $('#clarifyCard').classList.add('hidden');
    }
  });

  $('#tabs').onclick = (e) => {
    const b = e.target.closest('button[data-screen]');
    if (b) goScreen(b.dataset.screen);
  };
  $('#pagesList').onclick = (e) => {
    const li = e.target.closest('li[data-screen]');
    if (li) goScreen(li.dataset.screen);
  };

  $('#deviceSeg').onclick = (e) => {
    const b = e.target.closest('button[data-device]');
    if (b) setDevice(b.dataset.device);
  };

  $('#reloadBtn').onclick = () => {
    if (!state.sid) return;
    $('#frame').src = `/api/preview/${state.sid}?v=${Date.now()}&screen=${encodeURIComponent(state.screen)}`;
  };

  $('#frame').addEventListener('load', applyFrameScale);
  $('#reviseBtn').onclick = onRevise;
  $('#reviseInput').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') onRevise();
  });

  $('#kitBtn').onclick = openKit;
  $('#kitWriteBtn').onclick = writeKit;
  $$('[data-close-kit]').forEach((el) => el.addEventListener('click', closeKit));
  $('#kitOpenBtn').onclick = async () => {
    const p = $('#kitOpenBtn').dataset.path;
    if (p) {
      try {
        await postJSON('/api/open', { path: p });
        toast('已在 Finder 打开');
      } catch (e) {
        toast(e.message, 'err');
      }
    }
  };

  $('#historyBtn').onclick = openHistory;
  $$('[data-close-history]').forEach((el) => el.addEventListener('click', closeHistory));
  $('#historyList').onclick = (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      deleteSession(del.getAttribute('data-del'));
      return;
    }
    const row = e.target.closest('.history-row');
    if (row) openSession(row.dataset.id);
  };

  $('#engineSaveBtn').onclick = async () => {
    const btn = $('#engineSaveBtn');
    const st = $('#engineStatus');
    btn.disabled = true;
    btn.textContent = '检测中…';
    st.textContent = '';
    try {
      const info = await postJSON('/api/engine', {
        path: $('#enginePathInput').value.trim(),
        enable: $('#engineEnable').checked,
      });
      state.engine = info;
      renderEngine();
      st.textContent = info.ok ? `可用 · Python ${info.version}` : info.reason || '不可用';
      if (info.ok && info.enabled) toast('引擎已启用');
      else if (info.ok) toast('检测通过，勾选「启用」后会生效');
      else toast(info.reason || '不可用', 'err');
    } catch (e) {
      st.textContent = e.message;
      toast(e.message, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = '保存并检测';
    }
  };

  $('#settingsBtn').onclick = openSettings;
  $('#modelPill').onclick = openSettings;
  $('#saveKeyBtn').onclick = onSaveKey;
  $('#keyInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') onSaveKey();
  });
  $$('[data-close-settings]').forEach((el) => el.addEventListener('click', closeSettings));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSettings();
      closeKit();
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!$('#clarifyCard').classList.contains('hidden')) return;
      onGenerate();
    }
  });
}

bind();
refreshStatus();
loadEngine();
resumeJob().then((resumed) => {
  if (!resumed) restoreLast();
});
