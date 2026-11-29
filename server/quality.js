'use strict';
/**
 * 自动质检：拿规则挑出「一眼假 / 一定崩」的页面，让流水线自己重写，而不是让你发现。
 *
 * 分两档：
 *   error —— 会让页面不可用或明显不专业，触发重写
 *   warn  —— 影响观感，记录但不阻塞
 */
const { isTruncated, visibleText } = require('./html');

// \p{Emoji_Presentation} 只抓「默认按 emoji 渲染」的字符：✅🔥📊 会命中，★ ✓ → 不会误伤
const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u;
const PLACEHOLDER = /(Lorem ipsum|待补充|TODO|占位|示例数据|xxx)/i;

function checkScreen(html, spec, screen) {
  const issues = [];
  const add = (level, code, msg, fix) => issues.push({ level, code, msg, fix });

  const text = visibleText(html);
  const screens = (spec && spec.screens) || [];

  if (!html || !html.trim()) {
    add('error', 'empty', '页面是空的', '重新输出这一页');
    return { issues, score: 0 };
  }
  if (isTruncated(html)) add('error', 'truncated', 'HTML 被截断了（标签没闭合）', '压到 160 行以内再输出');

  if (!/data-ai-run/.test(html)) {
    add('error', 'no-ai', '没有 AI 交互按钮（data-ai-run）', '至少放一处「AI 生成」按钮 + data-ai-out + template');
  } else {
    if (!/data-ai-out/.test(html)) add('error', 'no-ai-out', '有 AI 按钮但没有 data-ai-out 输出区', '补一个 data-ai-out 容器');
    if (!/<template[^>]*data-ai-result/i.test(html)) {
      add('error', 'no-ai-result', '缺少 <template data-ai-result> 预置结果', '补上 80～200 字的模拟 AI 输出');
    }
  }

  if (EMOJI.test(text)) add('error', 'emoji', '正文里出现了 emoji', '换成内联 SVG 图标');
  if (/<img[^>]+src=["']https?:/i.test(html)) add('error', 'remote-image', '引用了外部图片', '去掉，用渐变块或内联 SVG 代替');
  if (/<script/i.test(html)) add('error', 'script', '出现了 <script>', '删掉，交互用 data-* 声明');
  if (PLACEHOLDER.test(text)) add('warn', 'placeholder', '有「示例 / 待补充」这类占位文案', '替换成具体业务文案');

  // 以下三条来自 idea-to-launch-kit 的强制底线（AGENTS.md 第 2 节）
  if (/Traceback \(most recent call last\)|stack trace|at [\w$.]+ \(.+:\d+:\d+\)/i.test(text)) {
    add('error', 'stack-leak', '页面上出现了技术堆栈', '换成用户能看懂的失败提示，不要暴露实现');
  }
  if (/sk-[A-Za-z0-9_-]{10,}|Bearer\s+[A-Za-z0-9._-]{10,}/.test(text)) {
    add('error', 'secret-leak', '页面里出现了疑似密钥 / 令牌', '删掉，密钥不进前端');
  }
  // 只看「短标签」按钮：列表行也是 button，标题里出现「退款」不算危险动作
  const dangerLabels = [...html.matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => visibleText(m[2]).trim())
    .filter((t) => t && t.length <= 16 && /^(删除|退款|支付|转账|群发|对外发送|清空)/.test(t));
  if (dangerLabels.length && !/data-open-modal/.test(html)) {
    add('warn', 'danger-no-confirm', `有危险操作按钮（${dangerLabels[0]}），但没有二次确认`, '加一个 data-open-modal 的确认弹窗');
  }

  // 固定宽度过大 → 一定横向滚动
  const widths = [...html.matchAll(/w-\[(\d{3,5})px\]/g)].map((m) => Number(m[1]));
  const maxW = widths.length ? Math.max(...widths) : 0;
  if (maxW >= 1400) add('error', 'overflow', `写死了 ${maxW}px 宽度，主体会横向溢出`, '改成 flex-1 或 max-w-*');
  else if (maxW >= 1100) add('warn', 'wide', `有 ${maxW}px 的固定宽度，窄屏会挤`, '改成百分比或 max-w');

  // iframe 里 h-screen / min-h-screen 会让高度算错
  if (/\b(min-)?h-screen\b/.test(html)) add('warn', 'h-screen', '用了 h-screen / min-h-screen', '外层已固定高度，用 h-full 或 flex-1');

  // 重复导航：内容区出现了 3 个以上导航项
  const navLabels = ((spec && spec.navigation && spec.navigation.items) || []).map((n) => n.label).filter(Boolean);
  const hit = navLabels.filter((l) => text.includes(l)).length;
  if (navLabels.length >= 3 && hit >= 3) {
    add('info', 'dup-nav', `内容区出现了 ${hit} 个导航名（可能只是页内按钮，酌情忽略）`, '如果是一整套页内导航，删掉');
  }

  // 跳转目标必须存在
  for (const m of html.matchAll(/data-nav="([^"]+)"/g)) {
    const target = m[1];
    if (screens.length && !screens.some((s) => s.id === target)) {
      add('warn', 'bad-nav', `data-nav="${target}" 指向不存在的页面`, '改成已存在的页面 id');
    }
  }

  // 内容密度
  if (text.length < 200) add('warn', 'thin', `页面文字只有 ${text.length} 字，太空`, '补足到能撑满一屏的内容');
  const shadowHeavy = (html.match(/shadow-(lg|xl|2xl)/g) || []).length;
  if (shadowHeavy >= 4) add('warn', 'shadow', `用了 ${shadowHeavy} 处重阴影`, '卡片用 shadow-sm 或直接描边');

  const errors = issues.filter((i) => i.level === 'error').length;
  const warns = issues.filter((i) => i.level === 'warn').length;
  const score = Math.max(0, 100 - 22 * errors - 7 * warns);
  return { issues, score };
}

/** 给重写用的「问题清单」文本 */
function issueNote(issues) {
  const list = issues.filter((i) => i.level === 'error');
  if (!list.length) return '';
  return (
    '上一版有以下硬伤，必须修正：\n' +
    list.map((i, n) => `${n + 1}. ${i.msg} → ${i.fix}`).join('\n')
  );
}

module.exports = { checkScreen, issueNote };
