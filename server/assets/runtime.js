/* 产品工厂 · 原型运行时 v1
 * 注入到每个生成的原型文档里，负责：页面切换、AI 流式打字、加载态、弹窗、Toast、Tab、折叠。
 * 生成的 HTML 片段只写 data-* 声明，交互全部由这里兜底，所以模型不需要写 JS。
 */
(function () {
  'use strict';

  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ---------- 页面切换 ---------- */
  var screens = $$('[data-screen]');
  var current = null;

  function applyActive(id) {
    $$('[data-nav]').forEach(function (el) {
      var cls = (el.getAttribute('data-active-class') || '').split(/\s+/).filter(Boolean);
      if (!cls.length) return;
      if (el.getAttribute('data-nav') === id) el.classList.add.apply(el.classList, cls);
      else el.classList.remove.apply(el.classList, cls);
    });
  }

  function show(id, opts) {
    var target = screens.filter(function (s) { return s.getAttribute('data-screen') === id; })[0];
    if (!target) return;
    screens.forEach(function (s) { s.classList.add('hidden'); s.classList.remove('pf-screen'); });
    target.classList.remove('hidden');
    target.classList.add('pf-screen');
    current = id;
    applyActive(id);
    if (!opts || !opts.keepScroll) {
      var scrollers = [target].concat($$( '[data-scroll]', target));
      scrollers.forEach(function (el) { if (el.scrollTop) el.scrollTop = 0; });
      try { history.replaceState(null, '', '#' + id); } catch (e) {}
    }
    var focusable = target.querySelector('input, textarea');
    if (focusable && !opts?.noFocus) {
      setTimeout(function () { try { focusable.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
    try { parent.postMessage({ type: 'pf-screen', screen: id }, '*'); } catch (e) {}
  }

  /* ---------- Toast ---------- */
  var toastRoot = document.getElementById('pf-toast');
  function toast(text) {
    if (!toastRoot || !text) return;
    var el = document.createElement('div');
    el.className = 'pf-toast';
    el.textContent = text;
    toastRoot.appendChild(el);
    setTimeout(function () {
      el.classList.add('pf-toast-out');
      setTimeout(function () { el.remove(); }, 260);
    }, 2200);
  }

  /* ---------- 弹窗 ---------- */
  function closeModals() {
    $$('[data-modal]').forEach(function (m) { m.classList.add('hidden'); });
    document.body.style.overflow = '';
  }
  function openModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  /* ---------- 打字机 ---------- */
  async function typeInto(el, text, speed) {
    speed = speed || 18;
    el.classList.add('pf-caret');
    el.textContent = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      el.textContent += ch;
      if (ch === '\n') await sleep(speed * 4);
      else if (ch === '。' || ch === '，' || ch === '、') await sleep(speed * 2.4);
      else await sleep(speed);
    }
    el.classList.remove('pf-caret');
  }

  /* ---------- AI 生成 ---------- */
  async function runAI(btn) {
    if (btn.dataset.pfBusy === '1') return;
    var panel = btn.closest('[data-ai-panel]') || btn.parentElement;
    if (!panel) return;
    var tpl = panel.querySelector('template[data-ai-result]');
    var out = panel.querySelector('[data-ai-out]');
    var loading = panel.querySelector('[data-ai-loading]');
    var label = btn.getAttribute('data-ai-label') || btn.textContent;
    if (!tpl || !out) return;

    btn.dataset.pfBusy = '1';
    btn.setAttribute('data-pf-label-backup', btn.textContent);
    btn.textContent = '生成中…';
    btn.classList.add('pf-busy');
    if (loading) loading.classList.remove('hidden');
    var empty = panel.querySelector('[data-ai-empty]');
    if (empty) empty.classList.add('hidden');

    await sleep(520 + Math.random() * 680);
    if (loading) loading.classList.add('hidden');

    var content = tpl.content;
    var hasNodes = content.querySelector('*') !== null;
    var append = panel.hasAttribute('data-ai-append');

    if (append) {
      var bubble = document.createElement('div');
      bubble.className = panel.getAttribute('data-ai-bubble-class') || 'text-sm leading-7 whitespace-pre-wrap';
      out.appendChild(bubble);
      out.scrollTop = out.scrollHeight;
    }

    var target = append ? out.lastElementChild : out;
    if (!append) { target.innerHTML = ''; }

    if (hasNodes) {
      target.innerHTML = '';
      var frag = content.cloneNode(true);
      target.appendChild(frag);
      target.classList.add('pf-fade');
      await sleep(120);
    } else {
      var text = content.textContent.replace(/^\n+|\n+$/g, '');
      var speed = text.length > 500 ? 6 : text.length > 200 ? 11 : 16;
      await typeInto(target, text, speed);
    }

    if (append) out.scrollTop = out.scrollHeight;
    btn.dataset.pfBusy = '0';
    btn.textContent = label;
    btn.classList.remove('pf-busy');
    btn.setAttribute('data-pf-done', '1');
  }

  /* ---------- Tab ---------- */
  function activateTab(tab) {
    var root = tab.closest('[data-tabs]');
    if (!root) return;
    var key = tab.getAttribute('data-tab');
    var cls = (tab.getAttribute('data-active-class') || '').split(/\s+/).filter(Boolean);
    $$('[data-tab]', root).forEach(function (b) {
      var c = (b.getAttribute('data-active-class') || '').split(/\s+/).filter(Boolean);
      if (b === tab) { if (c.length) b.classList.add.apply(b.classList, c); }
      else if (c.length) b.classList.remove.apply(b.classList, c);
    });
    $$('[data-tab-panel]', root).forEach(function (p) {
      if (p.getAttribute('data-tab-panel') === key) p.classList.remove('hidden');
      else p.classList.add('hidden');
    });
  }

  /* ---------- 事件委托 ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!(t instanceof Element)) return;

    var nav = t.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      closeModals();
      show(nav.getAttribute('data-nav'));
      return;
    }
    var back = t.closest('[data-nav-back]');
    if (back) {
      e.preventDefault();
      show(back.getAttribute('data-nav-back'));
      return;
    }
    var closer = t.closest('[data-modal-close]');
    if (closer) { e.preventDefault(); closeModals(); return; }

    var openTarget = t.closest('[data-open-modal]');
    if (openTarget) { e.preventDefault(); openModal(openTarget.getAttribute('data-open-modal')); return; }

    var toastEl = t.closest('[data-toast]');
    if (toastEl) { toast(toastEl.getAttribute('data-toast')); return; }

    var tab = t.closest('[data-tab]');
    if (tab) { e.preventDefault(); activateTab(tab); return; }

    var toggle = t.closest('[data-toggle]');
    if (toggle) {
      e.preventDefault();
      var sel = toggle.getAttribute('data-toggle-target') || toggle.getAttribute('data-toggle');
      var el = sel ? document.querySelector(sel) : null;
      if (el) {
        el.classList.toggle('hidden');
        toggle.setAttribute('aria-expanded', el.classList.contains('hidden') ? 'false' : 'true');
      }
      return;
    }

    var aiBtn = t.closest('[data-ai-run]');
    if (aiBtn) { e.preventDefault(); runAI(aiBtn); return; }
  });

  /* 点击遮罩关闭弹窗：元素上标 data-modal-backdrop */
  document.addEventListener('mousedown', function (e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-modal-backdrop')) closeModals();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModals();
  });

  /* 与工作台（父页面）通信：切页不刷新、回传当前页 */
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.type === 'pf-nav' && d.screen) show(d.screen);
  });

  /* 防止 #hash 直接滚动 */
  document.addEventListener('submit', function (e) { e.preventDefault(); }, false);

  /* ---------- 启动 ---------- */
  var initial = (location.hash || '').replace('#', '') ||
    (screens[0] && screens[0].getAttribute('data-screen'));
  screens.forEach(function (s) { s.classList.add('hidden'); });
  if (initial) show(initial, { noFocus: true });
  else if (screens[0]) show(screens[0].getAttribute('data-screen'), { noFocus: true });

  window.__pf = { show: show, toast: toast, screens: screens };
  try { parent.postMessage({ type: 'pf-ready' }, '*'); } catch (e) {}

  /* 自测钩子：?pf-autorun=1 时自动点一次第一个 AI 按钮，用来截图验证打字效果 */
  if (/[?&]pf-autorun=1/.test(location.search)) {
    setTimeout(function () {
      var b = document.querySelector('[data-ai-run]');
      if (b) b.click();
    }, 400);
  }
})();
