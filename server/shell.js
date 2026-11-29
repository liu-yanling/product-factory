'use strict';
/**
 * 外壳渲染：导航、logo、用户区由代码生成，模型只写页面内容。
 *
 * 这样做的好处（都是踩过的坑）：
 * 1. 每页不会重复写一遍侧边栏 → 少 60 行输出，不容易被截断；
 * 2. 页面之间导航一定一致，不会出现某一页漏了一项；
 * 3. 外壳的布局是对的，模型只需要把内容区写对，散架概率大幅下降。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(__dirname, 'assets');

const tailwind = fs.readFileSync(path.join(ROOT, 'vendor', 'tailwind.js'), 'utf8');
const runtime = fs.readFileSync(path.join(ASSETS, 'runtime.js'), 'utf8');
const css = fs.readFileSync(path.join(ASSETS, 'prototype.css'), 'utf8');
const docTpl = fs.readFileSync(path.join(ASSETS, 'document.html'), 'utf8');

const FALLBACK = {
  primary: '#4f46e5',
  accent: '#0ea5e9',
  bg: '#f8fafc',
  surface: '#ffffff',
  text: '#0f172a',
  muted: '#64748b',
  radius: 'rounded-xl',
};

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildTailwindConfig(design) {
  const d = Object.assign({}, FALLBACK, design || {});
  return {
    theme: {
      extend: {
        colors: { brand: d.primary, accent: d.accent, canvas: d.bg, surface: d.surface, ink: d.text, muted: d.muted },
      },
    },
  };
}

function fill(tpl, map) {
  let out = tpl;
  for (const key of Object.keys(map)) out = out.split('{{' + key + '}}').join(map[key]);
  return out;
}

/* ---------------- 图标 ---------------- */
const ICON_PATHS = {
  grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.6.63 1.06 1.24 1.2H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
};

function iconFor(label, screenId) {
  const l = String(label || '');
  if (/数据|报表|分析|看板/.test(l)) return 'chart';
  if (/知识|文档|资料/.test(l)) return 'book';
  if (/设置|配置|管理/.test(l)) return 'settings';
  if (/简历|文件|合同/.test(l)) return 'file';
  if (/消息|对话|客服|聊天/.test(l)) return 'chat';
  if (/日历|排期|日程/.test(l)) return 'calendar';
  if (/搜索|发现/.test(l)) return 'search';
  if (/项目|资产|素材/.test(l)) return 'folder';
  if (/首页|工作台|概览|主页/.test(l)) return 'grid';
  const byId = { s1: 'grid', s2: 'chart', s3: 'file', s4: 'book', s5: 'settings' };
  return byId[screenId] || 'spark';
}

function icon(name) {
  const p = ICON_PATHS[name] || ICON_PATHS.spark;
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
}

/* ---------------- 外壳 ---------------- */
function design(spec) {
  return Object.assign({}, FALLBACK, spec.design || {});
}

function navItems(spec) {
  const items = (spec.navigation && spec.navigation.items) || [];
  const valid = items.filter((n) => (spec.screens || []).some((s) => s.id === n.screen));
  const fallback = (spec.screens || []).map((s) => ({ screen: s.id, label: s.title }));
  return (valid.length ? valid : fallback).slice(0, 6);
}

function navButton(spec, item, mode) {
  const d = design(spec);
  const active = {
    sidebar: `bg-[${d.primary}14] text-[${d.primary}] font-medium`,
    top: `text-[${d.primary}] font-medium`,
    mobile: `text-[${d.primary}]`,
  }[mode];
  const base = {
    sidebar:
      'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] text-left transition',
    top: 'h-8 px-3 rounded-lg text-[12.5px] transition',
    mobile: 'flex flex-col items-center gap-1 text-[10px] w-16',
  }[mode];
  const cls = `${base} text-[${d.muted}] hover:bg-[${d.text}08]`;
  return `<button data-nav="${esc(item.screen)}" data-active-class="${esc(active)}" class="${cls}">
    ${icon(iconFor(item.label, item.screen))}
    <span class="truncate">${esc(item.label)}</span>
  </button>`;
}

function userChip(spec) {
  const p = ((spec.dataset && spec.dataset.people) || [])[0];
  const d = design(spec);
  if (!p) return '';
  return `<div class="flex items-center gap-2 rounded-lg px-1.5 py-1.5">
    <span class="h-6 w-6 shrink-0 rounded-full grid place-items-center text-[10px] font-medium" style="background:${d.primary}1a;color:${d.primary}">${esc(p.avatar || String(p.name || '·')[0])}</span>
    <span class="min-w-0 leading-tight">
      <span class="block text-[11.5px] truncate text-[${d.text}]">${esc(p.name || '')}</span>
      <span class="block text-[10px] truncate text-[${d.muted}]">${esc(p.role || '')}</span>
    </span>
  </div>`;
}

function logo(spec, size) {
  const d = design(spec);
  const name = (spec.product && spec.product.name) || '';
  const tagline = (spec.product && spec.product.tagline) || '';
  const initial = name.slice(0, 1) || '·';
  if (size === 'sm') {
    return `<div class="flex items-center gap-2 min-w-0">
      <span class="h-7 w-7 shrink-0 rounded-[9px] grid place-items-center text-[13px] font-semibold text-white" style="background:${d.primary}">${esc(initial)}</span>
      <span class="text-[13px] font-semibold truncate">${esc(name)}</span>
    </div>`;
  }
  return `<div class="flex items-center gap-2.5 min-w-0">
    <span class="h-7 w-7 shrink-0 rounded-[9px] grid place-items-center text-[13px] font-semibold text-white" style="background:${d.primary}">${esc(initial)}</span>
    <span class="min-w-0 leading-tight">
      <span class="block text-[13px] font-semibold truncate">${esc(name)}</span>
      <span class="block text-[10px] truncate text-[${d.muted}]">${esc(tagline)}</span>
    </span>
  </div>`;
}

function wrapSidebar(spec, content) {
  const d = design(spec);
  const items = navItems(spec);
  return `<div class="h-full flex" style="background:${d.bg};color:${d.text}">
  <aside class="w-[224px] shrink-0 flex flex-col border-r border-[${d.text}]0f" style="background:${d.surface}">
    <div class="h-[54px] shrink-0 flex items-center px-4 border-b border-[${d.text}]0a">${logo(spec)}</div>
    <nav class="flex-1 min-h-0 overflow-y-auto p-2 space-y-0.5">${items.map((i) => navButton(spec, i, 'sidebar')).join('')}</nav>
    <div class="p-2 border-t border-[${d.text}]0a">${userChip(spec)}</div>
  </aside>
  <main class="flex-1 min-w-0 flex flex-col overflow-hidden">${content}</main>
</div>`;
}

function wrapTopnav(spec, content) {
  const d = design(spec);
  const items = navItems(spec);
  return `<div class="h-full flex flex-col" style="background:${d.bg};color:${d.text}">
  <header class="h-14 shrink-0 flex items-center gap-4 px-6 border-b border-[${d.text}]0f" style="background:${d.surface}">
    ${logo(spec, 'sm')}
    <nav class="flex items-center gap-0.5">${items.map((i) => navButton(spec, i, 'top')).join('')}</nav>
    <div class="ml-auto">${userChip(spec)}</div>
  </header>
  <main class="flex-1 min-h-0 overflow-y-auto">${content}</main>
</div>`;
}

function wrapMobile(spec, content) {
  const d = design(spec);
  const items = navItems(spec);
  return `<div class="h-full flex justify-center" style="background:#eef0f4">
  <div class="w-[390px] h-full flex flex-col relative overflow-hidden" style="background:${d.surface};color:${d.text};box-shadow:0 0 60px rgba(15,23,42,.14)">
    <div class="h-[44px] shrink-0 flex items-center justify-between px-6 pt-1 text-[12px] font-medium select-none" style="color:${d.text}">
      <span class="tracking-wide">9:41</span>
      <span class="flex items-center gap-1.5 opacity-80">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="14" width="3" height="6" rx="1"/><rect x="7" y="10" width="3" height="10" rx="1"/><rect x="12" y="6" width="3" height="14" rx="1"/><rect x="17" y="3" width="3" height="17" rx="1" opacity=".35"/></svg>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/></svg>
        <svg width="20" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="7" width="17" height="10" rx="2.5"/><rect x="4" y="9" width="12" height="6" rx="1" fill="currentColor" stroke="none"/><path d="M21 11v2" stroke-linecap="round"/></svg>
      </span>
    </div>
    <main class="flex-1 min-h-0 overflow-y-auto">${content}</main>
    <nav class="h-[58px] shrink-0 flex items-center justify-around border-t border-[${d.text}]0f" style="background:${d.surface}">
      ${items.map((i) => navButton(spec, i, 'mobile')).join('')}
    </nav>
  </div>
</div>`;
}

function shellFor(spec) {
  const t = String((spec.navigation && spec.navigation.type) || '');
  const cat = String((spec.product && spec.product.category) || '');
  if (/底部|tab|Tab|手机|移动/.test(t) || /C端|App|小程序/.test(cat)) return wrapMobile;
  if (/顶部|横向|上部/.test(t)) return wrapTopnav;
  return wrapSidebar;
}

function renderScreen(spec, screen, html) {
  const wrap = shellFor(spec);
  return wrap(spec, html);
}

/* ---------------- 文档 ---------------- */
function buildHtml(spec, opts) {
  opts = opts || {};
  const screens = (spec.screens || []).filter((s) => s && s.html);
  const active = opts.active || (screens[0] && screens[0].id);
  const legacy = spec.layout !== 'content-only';

  const sections = screens
    .map((s) => {
      const hidden = s.id === active ? '' : ' hidden';
      const inner = legacy ? s.html : renderScreen(spec, s, s.html);
      return `<section data-screen="${esc(s.id)}" data-title="${esc(s.title)}" class="h-full${hidden}">\n${inner}\n</section>`;
    })
    .join('\n');

  return fill(docTpl, {
    TITLE: esc((spec.product && spec.product.name) || '产品原型'),
    TAILWIND: tailwind,
    TWCONFIG: JSON.stringify(buildTailwindConfig(spec.design)),
    CSS: css,
    BODY: sections,
    RUNTIME: runtime,
  });
}

function exportFileName(spec) {
  const name = ((spec.product && spec.product.name) || '产品原型').replace(/[\\/:*?"<>|]/g, '');
  return `${name}-原型.html`;
}

module.exports = { buildHtml, exportFileName, esc };
