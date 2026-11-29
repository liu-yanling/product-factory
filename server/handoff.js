'use strict';
/**
 * 交接包：把「原型」变成「可以交给编码 AI 和产品开发流程的输入」。
 * 这是二期接 idea-to-launch-kit 的接口——不是重新实现它那 6 个阶段，而是把交接物准备好。
 */
const shell = require('./shell');
const { zip } = require('./zip');

function tableRow(cells) {
  return `| ${cells.map((c) => String(c == null ? '' : c).replace(/\|/g, '\\|')).join(' | ')} |`;
}

function brief(spec) {
  const lines = [];
  lines.push(`# ${spec.product.name} · 需求与页面`);
  lines.push('');
  lines.push(`> ${spec.product.tagline}`);
  lines.push('');
  lines.push(`- 原始需求：${spec.requirement}`);
  lines.push(`- 目标用户与场景：${spec.audience || '—'}`);
  lines.push(`- 品类 / 外壳：${spec.product.category} / ${(spec.navigation && spec.navigation.type) || '左侧边栏'}`);
  lines.push(`- 页面数：${spec.screens.length}`);
  lines.push(`- 生成时间：${spec.createdAt || ''}`);
  lines.push('');

  lines.push('## 页面结构');
  lines.push('');
  lines.push(tableRow(['#', '页面', '角色', '主区域布局', '关键元素', 'AI 交互']));
  lines.push(tableRow(['---', '---', '---', '---', '---', '---']));
  spec.screens.forEach((s, i) => {
    lines.push(
      tableRow([
        i + 1,
        `${s.title}（${s.id}）`,
        s.role || '',
        s.layout || '',
        (s.key_elements || []).join('、'),
        s.ai_action || '',
      ])
    );
  });
  lines.push('');

  lines.push('## 主流程');
  lines.push('');
  lines.push(spec.flow || '—');
  lines.push('');

  if (spec.risks && spec.risks.length) {
    lines.push('## 还没想清楚的地方');
    lines.push('');
    spec.risks.forEach((r) => lines.push(`- ${r}`));
    lines.push('');
  }

  const d = spec.design || {};
  lines.push('## 设计系统');
  lines.push('');
  lines.push('| 用途 | 值 |');
  lines.push('| --- | --- |');
  lines.push(tableRow(['主色', d.primary || '']));
  lines.push(tableRow(['AI 强调色', d.accent || '']));
  lines.push(tableRow(['页面底色', d.bg || '']));
  lines.push(tableRow(['卡片', d.surface || '']));
  lines.push(tableRow(['主文字', d.text || '']));
  lines.push(tableRow(['次要文字', d.muted || '']));
  lines.push(tableRow(['圆角', d.radius || '']));
  lines.push(tableRow(['气质', d.mood || '']));
  lines.push('');

  lines.push('## 假数据（原型里用的那套，接真接口前先对齐字段）');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(spec.dataset || {}, null, 2));
  lines.push('```');
  lines.push('');

  lines.push('## 原型说明');
  lines.push('');
  lines.push('- `原型.html` 是单文件原型，内联了 Tailwind，双击即可打开，不需要服务器。');
  lines.push('- 页面切换、AI 模拟输出、弹窗、Toast 都由内置运行时实现，标注方式见 `03-给编码AI的提示词.md`。');
  lines.push('- 这是**交互与视觉的参照**，不是可以直接上线的代码：没有后端、没有真实数据、AI 结果是预置文本。');
  lines.push('');
  return lines.join('\n');
}

function promptForCoder(spec) {
  const pages = spec.screens.map((s, i) => `${i + 1}. ${s.title}（${s.id}）`).join('\n');
  return [
    '# 给编码 AI 的提示词',
    '',
    '把附件里的原型 HTML 实现成能上线的真实产品。原型是交互和视觉的参照，不是代码基线。',
    '',
    '## 第一步：先读懂，别急着写',
    '1. 用浏览器打开「原型.html」，逐页点一遍，注意每页的 AI 交互按钮；',
    '2. 读「01-需求与页面.md」里的页面结构和待确认问题；',
    '3. 输出：技术选型、数据模型、接口清单、页面与组件的对应关系。等我确认后再写代码。',
    '',
    '## 产品',
    '- 名称：' + spec.product.name,
    '- 一句话：' + spec.product.tagline,
    '- 用户与场景：' + (spec.audience || ''),
    '- 原始需求：' + spec.requirement,
    '',
    '## 页面',
    pages,
    '',
    '## 交互约定（原型里现在的样子，实现时要换成真的）',
    '- 页面切换：原型里用 data-nav 切 section，实现时换成路由（建议 Next.js App Router 或 React Router）；',
    '- AI 输出：原型里是点击后逐字打出的预置文本（data-ai-run + template data-ai-result），实现时换成真实的流式接口（SSE 或 WebSocket），保留“生成中”状态和逐字效果；',
    '- 弹窗 / Toast / Tab：原型里是 data 属性驱动，实现时换成你们组件库的对应组件；',
    '- 所有列表里的假数据都要换成接口数据，字段名参考「01-需求与页面.md」里的 dataset。',
    '',
    '## 底线',
    '- 密钥不进前端、不进仓库；',
    '- AI 调用要有超时、重试和失败兜底文案；',
    '- 危险操作（删除、发送、支付）必须二次确认；',
    '- 先跑通一条主链路（首页 → AI 生成 → 结果保存），再补次要页面。',
    '',
  ].join('\n');
}

function promptForKit(spec) {
  const name = spec.product.name;
  return [
    '# 接到 idea-to-launch-kit（二期：原型 → 真产品）',
    '',
    '这一步是可选的。idea-to-launch-kit 是另一位作者 Hubo 的工具包：规则卡 + 三份手册 + 闸门脚本，',
    '让编码 AI（Claude Code / Codex / Pi）按 6 个阶段把一个想法做到腾讯云上线。',
    '',
    '## 为什么在原型之后才用它',
    '它的节奏是「每个阶段 1 小时」，适合“已经确定要做”的产品，不适合“1 分钟看个想法”。',
    '所以顺序是：先用产品工厂出原型确认方向，再用它把方向做成真产品。',
    '',
    '## 怎么用',
    '1. 下载解压 idea-to-launch-kit（https://github.com/hubooooooo/idea-to-launch-kit）；',
    '2. 把交接包里的文件放进它的产品目录：',
    '   - 01-需求与页面.md → projects/' + name + '/docs/PRD/需求.md',
    '   - 原型.html → projects/' + name + '/docs/设计参考/原型.html',
    '   - 02-给编码AI的提示词.md → 放在同目录，供你随时贴给 AI；',
    '3. 用 Claude Code / Codex 打开工具包文件夹，贴它 README 里的启动句：',
    '   请读取项目根目录的 AGENTS.md，按其中“启动流程”开始。',
    '4. 阶段 0「PRD 体检」时补一句：',
    '   PRD 和设计参考里的原型已经存在，请逐页对照原型核对需求，缺的字段补到 PRD 里。',
    '5. 阶段 1「技术适配」时，让它对照原型里的交互逐项说明：哪些能直接实现、哪些要换方案（例如流式输出、文件上传）。',
    '',
    '## 交接时要一起说清楚的三个决定',
    '- 页面结构以原型为准，还是以 PRD 为准？（建议原型为主，PRD 补字段和边界）',
    '- AI 交互是这一版必须做的，还是二期？（决定阶段 2 的范围）',
    '- 哪些假数据现在就必须接真接口？（决定阶段 2 的时间盒）',
    '',
    '## 注意',
    '- 该工具包默认 macOS + 腾讯云开发（CloudBase），Windows 需要 WSL；',
    '- 上线用的是腾讯云免费测试域名，第一次打开会有“页面访问提示”；',
    '- 它的 verify.sh 用脚本判定证据，不要只看 AI 说“完成了”。',
    '',
  ].join('\n');
}

/** 04-验收清单：来自 idea-to-launch-kit 的 verify.sh 六项，让外包/编码 AI 按证据交付 */
function acceptance(spec) {
  const pages = spec.screens
    .map((s) => `- [ ] ${s.title}（${s.id}）能打开、能点通、分数 ${typeof s.score === 'number' ? s.score : '—'}`)
    .join('\n');
  const risks = (spec.risks || []).map((r) => `- ${r}`).join('\n');
  return [
    '# 验收清单（交给编码 AI / 外包）',
    '',
    '每项都要给证据。没有证据就算没做——这条来自上游工具包的规则卡，我们用同一套标准。',
    '',
    '## 六项脚本判定',
    '- [ ] mock / 单元测试跑通，命令与输出贴在 `docs/evidence/`',
    '- [ ] 真实模型冒烟通过（不是 mock 冒充），附调用日志',
    '- [ ] 前端能构建，手机宽度能正常打开',
    '- [ ] 密钥不在仓库、不在前端、不在日志',
    '- [ ] 服务重启后重要数据还在',
    '- [ ] 文件齐全且位置正确（PRD / 设计参考 / 代码 / 证据）',
    '',
    '## 这一版原型自带的信息',
    '',
    `产品：${spec.product.name}（${spec.product.category}）`,
    `外壳：${(spec.navigation && spec.navigation.type) || '左侧边栏'}`,
    '',
    pages,
    '',
    '必须保留的交互协议：',
    '- 页面切换 `data-nav`',
    '- AI 输出 `data-ai-run` + `data-ai-out` + `<template data-ai-result>`',
    '- 弹窗 `data-open-modal` / `data-modal-close`',
    '- 提示 `data-toast`',
    '',
    '## 开发时要自己想清楚的问题',
    risks || '- 暂无',
    '',
    '> 原型里的数据全是假的、AI 回复是预置文本。接真接口前先对齐字段，别把假数据当需求。',
    '',
  ].join('\n');
}

/**
 * @param {object} spec
 * @returns {{zipName:string, buffer:Buffer}}
 */
function buildHandoff(spec) {
  const name = String(spec.product.name || '产品原型').replace(/[\\/:*?"<>|]/g, '');
  const html = shell.buildHtml(spec, {});
  const files = [
    { name: `${name}-原型.html`, data: html },
    { name: '01-需求与页面.md', data: brief(spec) },
    { name: '02-给编码AI的提示词.md', data: promptForCoder(spec) },
    { name: '03-接到idea-to-launch-kit.md', data: promptForKit(spec) },
    { name: '04-验收清单.md', data: acceptance(spec) },
  ];
  return {
    zipName: `${name}-交接包.zip`,
    buffer: zip(files),
  };
}

module.exports = { buildHandoff, brief, promptForCoder, promptForKit, acceptance };
