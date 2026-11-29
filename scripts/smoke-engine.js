'use strict';
/**
 * L3 集成测试：引擎可用就跑一次 --mock（不调模型），不可用就跳过。
 * 只验证「命令拼装 → 产物解析」这一段，不验证模型质量。
 */
const fs = require('fs');
const blueprint = require('../server/blueprint');

(async () => {
  const info = await blueprint.detect();
  if (!info.ok) {
    console.log(`跳过（引擎不可用：${info.reason}）`);
    process.exit(0);
  }
  console.log(`✓ 探测：${info.python} · Python ${info.version}`);

  const started = Date.now();
  try {
    const out = await blueprint.plan('做一个给电商客服用的 AI 工单助手', { mock: true, maxCalls: 1, timeoutMs: 120000 });
    const planLen = (out.plan || '').length;
    const prdLen = (out.prd || '').length;
    const ok = (planLen + prdLen) > 200;
    console.log(`${ok ? '✓' : '✗'} 引擎产物：方案 ${planLen} 字 / PRD ${prdLen} 字 · ${Date.now() - started}ms`);
    console.log(`  目录：${out.dir}`);
    if (!ok) throw new Error('产物太短');
    if (!fs.existsSync(out.dir)) throw new Error('输出目录不存在');
    process.exit(0);
  } catch (e) {
    console.error(`✗ 引擎调用失败：${e.message}`);
    process.exit(1);
  }
})();
