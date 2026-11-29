'use strict';
/**
 * 冒烟测试：不接模型，只验证服务、示例、预览、导出四条链路。
 * 用法：node scripts/smoke.js
 */
const { createServer } = require('../server/index.js');

const PORT = 7799;
const base = `http://127.0.0.1:${PORT}`;
let failed = 0;

function check(name, ok, extra) {
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`);
  if (!ok) failed++;
}

(async () => {
  const server = createServer();
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  try {
    const status = await fetch(base + '/api/status').then((r) => r.json());
    check('GET /api/status', typeof status.hasKey === 'boolean', `model=${status.model}`);

    const home = await fetch(base + '/').then((r) => r.text());
    check('GET / 工作台', home.includes('产品工厂') && home.includes('生成原型'));

    const demo = await fetch(base + '/api/demo', { method: 'POST' }).then((r) => r.json());
    check('POST /api/demo', !!demo.sid && demo.spec.screens.length >= 2, `${demo.sid} · ${demo.spec.screens.length} 页`);

    const preview = await fetch(`${base}/api/preview/${demo.sid}`).then((r) => r.text());
    check(
      'GET /api/preview',
      preview.includes('<!doctype html') &&
        preview.includes('data-screen="s1"') &&
        preview.includes('data-ai-run') &&
        preview.includes('tailwind'),
      `${Math.round(preview.length / 1024)}KB`
    );

    const exp = await fetch(`${base}/api/export/${demo.sid}`);
    const disp = exp.headers.get('content-disposition') || '';
    const body = await exp.text();
    check('GET /api/export', disp.includes('attachment') && body.startsWith('<!doctype html'), disp.slice(0, 60));

    const handoff = await fetch(`${base}/api/handoff/${demo.sid}`);
    const zipBuf = Buffer.from(await handoff.arrayBuffer());
    const names = ['01-需求与页面.md', '02-给编码AI的提示词.md', '03-接到idea-to-launch-kit.md', '04-验收清单.md'];
    check(
      'GET /api/handoff 交接包',
      handoff.headers.get('content-type') === 'application/zip' &&
        zipBuf.subarray(0, 2).toString() === 'PK' &&
        names.every((n) => zipBuf.includes(Buffer.from(n, 'utf8'))),
      `${Math.round(zipBuf.length / 1024)}KB · ${names.length + 1} 个文件`
    );

    const missing = await fetch(`${base}/api/preview/nope`);
    check('不存在的会话返回 404', missing.status === 404);

    const noJob = await fetch(`${base}/api/jobs/abc`);
    check('不存在的任务返回 404', noJob.status === 404);

    const badCancel = await fetch(`${base}/api/jobs/abc/cancel`, { method: 'POST' });
    check('取消不存在的任务返回 404', badCancel.status === 404);

    const bad = await fetch(base + '/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requirement: '' }),
    });
    check('空需求被拒绝', bad.status === 400);
  } finally {
    server.close();
  }
  console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
  process.exit(failed ? 1 : 0);
})();
