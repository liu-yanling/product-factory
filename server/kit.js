'use strict';
/**
 * 接 idea-to-launch-kit：把交接物直接写进它的项目目录。
 * 这不是复刻它那 6 个阶段，只是把「原型 → PRD + 设计参考」这一步自动做完，
 * 剩下交给它的 AGENTS.md 和 verify.sh。
 */
const fs = require('fs');
const path = require('path');
const shell = require('./shell');
const handoff = require('./handoff');

function inspect(kitPath) {
  const p = String(kitPath || '').trim();
  if (!p) return { path: '', valid: false, reason: '还没设置' };
  const abs = path.resolve(p);
  let stat = null;
  try {
    stat = fs.statSync(abs);
  } catch (e) {
    return { path: abs, valid: false, reason: '目录不存在' };
  }
  if (!stat.isDirectory()) return { path: abs, valid: false, reason: '不是目录' };
  const hasAgents = fs.existsSync(path.join(abs, 'AGENTS.md'));
  if (!hasAgents) {
    return { path: abs, valid: false, reason: '这个目录里没有 AGENTS.md，不像是 idea-to-launch-kit' };
  }
  return { path: abs, valid: true, reason: '' };
}

function safeName(name) {
  return String(name || '未命名产品').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 30) || '未命名产品';
}

/**
 * @param {object} kit {path}
 * @param {object} spec
 */
function writeIntoKit(kit, spec) {
  const info = inspect(kit.path);
  if (!info.valid) throw new Error(info.reason || 'kit 目录不可用');

  const name = safeName(spec.product.name);
  const projectDir = path.join(info.path, 'projects', name);
  const prdDir = path.join(projectDir, 'docs', 'PRD');
  const designDir = path.join(projectDir, 'docs', '设计参考');
  fs.mkdirSync(prdDir, { recursive: true });
  fs.mkdirSync(designDir, { recursive: true });

  const files = [
    {
      file: path.join(prdDir, '需求.md'),
      data: handoff.brief(spec),
    },
    {
      file: path.join(designDir, '原型.html'),
      data: shell.buildHtml(spec, {}),
    },
    {
      file: path.join(prdDir, '给编码AI的提示词.md'),
      data: handoff.promptForCoder(spec),
    },
  ];
  files.forEach((f) => fs.writeFileSync(f.file, f.data, 'utf8'));

  const startup = '请读取项目根目录的 AGENTS.md，按其中"启动流程"开始。';
  const note =
    `已写入 projects/${name}/：\n` +
    `· docs/PRD/需求.md\n` +
    `· docs/PRD/给编码AI的提示词.md\n` +
    `· docs/设计参考/原型.html\n\n` +
    `下一步：用 Claude Code / Codex 打开工具包文件夹，贴这句话：\n${startup}\n\n` +
    `阶段 0 体检时补一句：PRD 和设计参考里的原型已经存在，请逐页对照原型核对需求。`;

  return { projectDir, name, files: files.map((f) => path.relative(info.path, f.file)), startup, note };
}

module.exports = { inspect, writeIntoKit };
