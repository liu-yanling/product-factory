'use strict';
/**
 * 生成流水线：需求 → 规划 → 并行生成每页 → 质检 → 组装。
 *
 * 三道保险：
 *   1. 截断检测（finish_reason / 标签不闭合）→ 重试压缩版 → 兜底补齐标签
 *   2. 质检不达标（缺 AI 交互、emoji、横向溢出…）→ 带问题清单重写
 *   3. 改一页时改动过大 → 再要一版「只改提到的地方」
 */
const llm = require('./llm');
const prompts = require('./prompts');
const shell = require('./shell');
const html = require('./html');
const { checkScreen, issueNote } = require('./quality');
const env = require('./env');

const MAX_SCREENS = 6;
const SCREEN_MAX_TOKENS = 8000;
const MAX_ATTEMPTS = 3;

const { sanitizeHtml, looksLikeHtml, isTruncated, closeTags } = html;

function normalizePlan(raw, requirement) {
  const plan = raw && typeof raw === 'object' ? raw : {};
  const product = plan.product || {};
  const screens = (Array.isArray(plan.screens) ? plan.screens : [])
    .filter((s) => s && s.title)
    .slice(0, MAX_SCREENS)
    .map((s, i) => ({
      id: String(s.id || `s${i + 1}`).replace(/[^\w-]/g, '') || `s${i + 1}`,
      title: String(s.title),
      role: String(s.role || ''),
      purpose: String(s.purpose || ''),
      layout: String(s.layout || ''),
      key_elements: Array.isArray(s.key_elements) ? s.key_elements.map(String) : [],
      ai_action: String(s.ai_action || ''),
    }));

  const seen = new Set();
  screens.forEach((s, i) => {
    let id = s.id;
    while (seen.has(id)) id = `s${i + 1}x`;
    s.id = id;
    seen.add(id);
  });

  let navType = String((plan.navigation && plan.navigation.type) || '左侧边栏');
  if (!/左侧|顶部|底部/.test(navType)) navType = '左侧边栏';
  if (/C端|App|小程序/.test(String(product.category || '')) && !/底部/.test(navType)) {
    navType = '底部Tab';
  }

  return {
    requirement,
    product: {
      name: String(product.name || '未命名产品').slice(0, 20),
      tagline: String(product.tagline || '先做出来，再想清楚'),
      category: String(product.category || 'B端工作台'),
    },
    audience: String(plan.audience || ''),
    design: plan.design && typeof plan.design === 'object' ? plan.design : {},
    dataset: plan.dataset && typeof plan.dataset === 'object' ? plan.dataset : {},
    navigation: {
      type: navType,
      items: Array.isArray(plan.navigation && plan.navigation.items)
        ? plan.navigation.items.filter((n) => n && n.screen).map((n) => ({ screen: String(n.screen), label: String(n.label || '') }))
        : [],
    },
    screens,
    flow: String(plan.flow || ''),
    risks: Array.isArray(plan.risks) ? plan.risks.map(String).slice(0, 4) : [],
  };
}

async function mapLimit(items, limit, fn) {
  let cursor = 0;
  const size = Math.max(1, Math.min(limit, items.length));
  const workers = Array.from({ length: size }, async () => {
    while (true) {
      const i = cursor++;
      if (i >= items.length) return;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

/** 取消：任何模型调用之间都检查一次 */
function assertLive(signal) {
  if (signal && signal.aborted) {
    const err = new Error('已取消');
    err.code = 'CANCELLED';
    throw err;
  }
}

function newUsage() {
  return { prompt: 0, completion: 0, total: 0, calls: 0, cost: 0 };
}

function addUsage(usage, u) {
  if (!u) return usage;
  const cfg = env.config;
  usage.prompt += u.prompt_tokens || 0;
  usage.completion += u.completion_tokens || 0;
  usage.total += u.total_tokens || (u.prompt_tokens || 0) + (u.completion_tokens || 0);
  usage.calls += 1;
  usage.cost =
    (usage.prompt / 1e6) * (cfg.priceIn || 0) + (usage.completion / 1e6) * (cfg.priceOut || 0);
  return usage;
}

const COMPRESS_NOTE =
  '上一版被截断了。这一版必须压到 160 行以内：砍掉次要模块，保留核心布局与 AI 交互，确认每个标签都闭合。';

/** 生成一页，带截断与质检重试 */
async function generateScreen(screen, ctx) {
  let best = { html: '', issues: [], score: 0 };
  let note = '';

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    assertLive(ctx.signal);
    let finish = '';
    const text = await llm.chat({
      messages: prompts.screenMessages(ctx, screen, note ? { note } : null),
      maxTokens: SCREEN_MAX_TOKENS,
      temperature: attempt === 0 ? 0.7 : 0.35,
      timeoutMs: 240000,
      onFinish: (f) => (finish = f),
      onUsage: ctx.track,
      signal: ctx.signal,
    });
    const candidate = sanitizeHtml(text);

    if (!looksLikeHtml(candidate)) {
      note = '上一版没有输出可用的 HTML 片段。直接从 <div 开始输出页面内容，不要任何解释。';
      continue;
    }

    const truncated = finish === 'length' || isTruncated(candidate);
    const check = checkScreen(candidate, ctx.plan, screen);
    const errors = check.issues.filter((i) => i.level === 'error');

    // 记录当前最好的一版（分数最高）
    if (check.score > best.score) best = { html: candidate, issues: check.issues, score: check.score };

    if (!truncated && !errors.length) {
      return { html: candidate, issues: check.issues, score: check.score };
    }

    const parts = [];
    if (truncated) parts.push(COMPRESS_NOTE);
    if (errors.length) parts.push(issueNote(check.issues));
    note = parts.join('\n\n');
    console.log(`[retry] ${screen.title} 第 ${attempt + 1} 版不合格：${truncated ? '截断 ' : ''}${errors.map((i) => i.code).join(',')}`);
  }

  if (!best.html) throw new Error(`「${screen.title}」生成失败，换个描述再试`);
  return {
    html: isTruncated(best.html) ? closeTags(best.html) : best.html,
    issues: best.issues,
    score: best.score,
  };
}

/**
 * @param {object} o
 * @param {string} o.requirement
 * @param {Array<{q:string,a:string}>} [o.answers]
 * @param {(ev:object)=>void} o.emit
 */
async function generate(o) {
  const requirement = String(o.requirement || '').trim();
  if (!requirement) throw new Error('先说一句要做什么');

  const usage = newUsage();
  const track = (u) => {
    addUsage(usage, u);
    o.emit({ type: 'usage', usage: Object.assign({}, usage) });
  };

  assertLive(o.signal);
  o.emit({ type: 'stage', key: 'plan', status: 'run', label: '拆解需求、规划页面' });
  const rawPlan = await llm.chatJson({
    messages: prompts.planMessages(requirement, o.answers, o.enrichment),
    maxTokens: 3200,
    temperature: 0.4,
    timeoutMs: 150000,
    onUsage: track,
    signal: o.signal,
  });
  const plan = normalizePlan(rawPlan, requirement);
  if (!plan.screens.length) throw new Error('模型没有规划出页面，换个说法再试一次');
  o.emit({ type: 'plan', plan });
  o.emit({ type: 'stage', key: 'plan', status: 'done', label: '页面规划完成' });

  const ctx = { plan, requirement, signal: o.signal, track };
  const results = new Array(plan.screens.length);

  plan.screens.forEach((s) =>
    o.emit({ type: 'stage', key: `screen:${s.id}`, status: 'wait', label: s.title, screenId: s.id })
  );

  await mapLimit(plan.screens, 2, async (screen, index) => {
    assertLive(o.signal);
    o.emit({ type: 'stage', key: `screen:${screen.id}`, status: 'run' });
    const out = await generateScreen(screen, ctx);
    results[index] = {
      id: screen.id,
      title: screen.title,
      role: screen.role,
      purpose: screen.purpose,
      layout: screen.layout,
      key_elements: screen.key_elements,
      ai_action: screen.ai_action,
      html: out.html,
      score: out.score,
      issues: out.issues,
    };
    o.emit({ type: 'check', screenId: screen.id, score: out.score, issues: out.issues });
    o.emit({ type: 'screen', screen: results[index] });
    o.emit({ type: 'stage', key: `screen:${screen.id}`, status: 'done' });
  });

  return {
    layout: 'content-only',
    requirement,
    enrichment: o.enrichmentInfo || null,
    product: plan.product,
    audience: plan.audience,
    design: plan.design,
    dataset: plan.dataset,
    navigation: plan.navigation,
    flow: plan.flow,
    risks: plan.risks,
    screens: results,
    usage,
    createdAt: new Date().toISOString(),
  };
}

/* ---------------- 改一页 ---------------- */

/**
 * token 级 Jaccard：比按行比对稳得多。
 * 行级会被「重排 class 顺序 / 换行」这类无意义改动放大成整页重写，token 级不会。
 */
function similarity(a, b) {
  const toks = (s) => new Set(String(s).split(/[\s<>"'=]+/).filter(Boolean));
  const A = toks(a);
  const B = toks(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

/** 应用补丁：每处 find 必须唯一命中，否则整包作废 */
function applyEdits(html, edits) {
  let out = html;
  for (let i = 0; i < edits.length; i++) {
    const e = edits[i] || {};
    const find = String(e.find || '');
    if (!find) return { ok: false, reason: `第 ${i + 1} 处补丁没有 find` };
    const count = out.split(find).length - 1;
    if (count === 0) return { ok: false, reason: `第 ${i + 1} 处补丁在原文里找不到` };
    if (count > 1) return { ok: false, reason: `第 ${i + 1} 处补丁匹配到 ${count} 次，不唯一` };
    out = out.replace(find, String(e.replace || ''));
  }
  return { ok: true, html: out };
}

/** 先试补丁（快、改动最小），不行再退回整页重写 */
async function reviseScreen(spec, screenId, instruction, opts) {
  opts = opts || {};
  const onUsage = typeof opts.onUsage === 'function' ? opts.onUsage : () => {};
  const target = (spec.screens || []).find((s) => s.id === screenId);
  if (!target) throw new Error('找不到这个页面');

  const plan = {
    product: spec.product,
    audience: spec.audience,
    design: spec.design,
    dataset: spec.dataset,
    navigation: spec.navigation,
    screens: spec.screens.map((s) => ({
      id: s.id, title: s.title, role: s.role,
      purpose: s.purpose || '', layout: s.layout || '',
      key_elements: s.key_elements || [], ai_action: s.ai_action || '',
    })),
  };
  const screen = {
    id: target.id,
    title: target.title,
    role: target.role || '',
    purpose: target.purpose || '按用户反馈调整这一页',
    layout: target.layout || '保持上一版布局，只改用户提出的部分',
    key_elements: target.key_elements || [],
    ai_action: target.ai_action || '保持上一版的 AI 交互',
  };
  const ctx = { plan, requirement: spec.requirement };

  // ---- 1. 补丁模式 ----
  try {
    const out = await llm.chatJson({
      messages: prompts.editMessages(ctx, screen, target.html, instruction),
      maxTokens: 3000,
      temperature: 0.2,
      timeoutMs: 120000,
      onUsage,
    });
    const edits = Array.isArray(out.edits) ? out.edits : [];
    if (edits.length) {
      const applied = applyEdits(target.html, edits);
      if (applied.ok) {
        const html = applied.html;
        const check = checkScreen(html, plan, screen);
        const errors = check.issues.filter((i) => i.level === 'error');
        if (!errors.length) {
          return Object.assign({}, target, { html, issues: check.issues, score: check.score, mode: 'patch' });
        }
        console.log('[edit] 补丁结果质检不过：', errors.map((i) => i.code).join(','));
      } else {
        console.log('[edit] 补丁没打上：', applied.reason);
      }
    }
  } catch (e) {
    console.log('[edit] 补丁模式失败，改走整页重写：', e.message);
  }

  // ---- 2. 整页重写（带质检与相似度门槛）----
  const notes = [];
  const shortAsk = String(instruction).length < 80;
  let html = '';
  let issues = [];
  let score = 0;

  for (let attempt = 0; attempt < 2; attempt++) {
    const note = notes.join('\n\n');
    const text = await llm.chat({
      messages: prompts.screenMessages(ctx, screen, {
        instruction,
        previous: target.html,
        note,
      }),
      maxTokens: SCREEN_MAX_TOKENS,
      temperature: 0.4,
      timeoutMs: 240000,
      onUsage,
    });
    html = sanitizeHtml(text);
    if (!looksLikeHtml(html)) {
      notes.push('上一版没有输出可用的 HTML，直接输出整页内容。');
      continue;
    }
    if (isTruncated(html)) html = closeTags(html);

    const check = checkScreen(html, plan, screen);
    issues = check.issues;
    score = check.score;
    const errors = issues.filter((i) => i.level === 'error');
    const sim = similarity(target.html, html);
    const tooDifferent = shortAsk && sim < 0.82;
    console.log(`[edit] 重写 attempt=${attempt + 1} sim=${sim.toFixed(2)} score=${score}`);

    if (errors.length) {
      notes.push(issueNote(issues));
      continue;
    }
    if (tooDifferent) {
      notes.push(
        '上一版改动过大。只改用户提到的那一处，其余部分逐字保留：不要改布局、不要改无关文案、不要调整 class 顺序、不要重排区块。'
      );
      continue;
    }
    return Object.assign({}, target, { html, issues, score, mode: 'rewrite' });
  }

  return Object.assign({}, target, { html, issues, score, mode: 'rewrite' });
}

module.exports = {
  generate,
  reviseScreen,
  newUsage,
  addUsage,
  normalizePlan,
  similarity,
  sanitizeHtml,
  closeTags,
  isTruncated,
  buildHtml: shell.buildHtml,
};
