'use strict';
/**
 * 生成 HTML 的清洗与结构判断（流水线和质检共用）。
 */

const VOID_TAGS = new Set([
  'br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'path', 'circle', 'rect',
  'line', 'polyline', 'polygon', 'use', 'stop', 'ellipse', 'area', 'col', 'embed',
]);

function sanitizeHtml(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^```(?:html|HTML)?\s*/i, '').replace(/```\s*$/, '');
  const body = s.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (body) s = body[1];
  s = s.replace(/<script[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<link\b[^>]*>/gi, '');
  s = s.replace(/<!doctype[^>]*>/gi, '');
  s = s.replace(/<\/(?:html|head|body)\s*>/gi, '').replace(/<(?:html|head|body)[^>]*>/gi, '');
  return s.trim();
}

function looksLikeHtml(s) {
  return typeof s === 'string' && s.length > 300 && /class=/.test(s) && /^</.test(s.trim());
}

/** 粗略判断是否被截断：结尾不是 >，或 div 开合不匹配 */
function isTruncated(html) {
  if (!html) return true;
  const text = html.trim();
  if (!/>$/.test(text)) return true;
  const opens = (text.match(/<div\b/gi) || []).length;
  const closes = (text.match(/<\/div>/gi) || []).length;
  return opens !== closes;
}

/** 兜底：把没闭合的标签补上，保证浏览器不会把后面的结构吞掉 */
function closeTags(html) {
  let out = String(html || '');
  if (!/>\s*$/.test(out)) {
    const cut = out.lastIndexOf('>');
    if (cut > 0) out = out.slice(0, cut + 1);
  }
  const stack = [];
  const re = /<(\/)?([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let m;
  while ((m = re.exec(out))) {
    const closing = !!m[1];
    const tag = m[2].toLowerCase();
    const selfClose = /\/>$/.test(m[0]) || VOID_TAGS.has(tag);
    if (closing) {
      const idx = stack.lastIndexOf(tag);
      if (idx >= 0) stack.length = idx;
    } else if (!selfClose) {
      stack.push(tag);
    }
  }
  let tail = '';
  while (stack.length) tail += `</${stack.pop()}>`;
  return out + tail;
}

/** 去掉标签后的可见文字（粗粒度，够质检用） */
function visibleText(html) {
  return String(html || '')
    .replace(/<template[\s\S]*?<\/template>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = { sanitizeHtml, looksLikeHtml, isTruncated, closeTags, visibleText };
