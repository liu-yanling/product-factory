'use strict';
/**
 * 质检规则的回归测试：node scripts/test-quality.js
 * 这些规则会直接触发「自动重写」，误判一次就多花一次模型调用，所以要有测试。
 */
const { checkScreen } = require('../server/quality');

const spec = {
  screens: [{ id: 's1', title: '工作台' }, { id: 's2', title: '详情' }],
  navigation: { type: '左侧边栏', items: [{ screen: 's1', label: '工作台' }, { screen: 's2', label: '详情' }] },
};

const good = `<div class="h-full flex flex-col">
  <header class="h-14 border-b px-5 flex items-center">工作台</header>
  <div data-ai-panel class="p-5">
    <button data-ai-run>生成</button>
    <div data-ai-empty class="border border-dashed p-6">点生成看看</div>
    <div data-ai-out></div>
    <template data-ai-result>这是一段足够长的模拟输出，用来占位。</template>
    <button data-nav="s2">查看详情</button>
    <span>月销售额 1,284 万，环比增长 12.4%，门店三里屯太古里排名第一。</span>
    <span>张明远 · 区域经理 · 11 月 28 日 09:41</span>
    <p>本周新增客户 3 家，流失预警 2 家。云启科技近 7 天登录 0 次、工单 3 个未闭环，健康分 42，建议本周必访；恒达物流核心功能使用量下降 62%，需要确认是否换了供应商。</p>
    <p>今天的跟进清单按健康分从低到高排：云启科技、恒达物流、星野教育、明辉医疗。每家都附了最近一次沟通记录和负责人，点开可以直接写跟进备注。</p>
  </div>
</div>`;

const cases = [
  ['正常页面', good, (r) => r.score === 100 && !r.issues.length],
  ['截断', '<div class="h-full"><div class="p-5"><span>hi', (r) => r.issues.some((i) => i.code === 'truncated')],
  ['没有 AI 交互', '<div class="p-5">' + '文字'.repeat(200) + '</div>', (r) => r.issues.some((i) => i.code === 'no-ai')],
  ['缺少 template', good.replace(/<template[\s\S]*?<\/template>/, ''), (r) => r.issues.some((i) => i.code === 'no-ai-result')],
  ['缺少输出区', good.replace('data-ai-out', 'data-x-out'), (r) => r.issues.some((i) => i.code === 'no-ai-out')],
  ['emoji 图标', good.replace('月销售额', '🔥 月销售额'), (r) => r.issues.some((i) => i.code === 'emoji')],
  ['星星符号不算 emoji', good.replace('月销售额', '★ 月销售额'), (r) => !r.issues.some((i) => i.code === 'emoji')],
  ['外部图片', good.replace('<span>', '<img src="https://x.com/a.png"><span>'), (r) => r.issues.some((i) => i.code === 'remote-image')],
  ['写死超宽', good.replace('class="p-5"', 'class="w-[1600px] p-5"'), (r) => r.issues.some((i) => i.code === 'overflow')],
  ['h-screen', good.replace('h-full', 'h-screen'), (r) => r.issues.some((i) => i.code === 'h-screen')],
  ['占位文案', good.replace('月销售额', '示例数据'), (r) => r.issues.some((i) => i.code === 'placeholder')],
  ['跳转目标不存在', good.replace('data-nav="s2"', 'data-nav="s9"'), (r) => r.issues.some((i) => i.code === 'bad-nav')],
  ['内容太薄', '<div data-ai-panel><button data-ai-run>生成</button><div data-ai-out></div><template data-ai-result>ok</template></div>', (r) => r.issues.some((i) => i.code === 'thin')],
  ['技术堆栈泄露', good.replace('月销售额', 'Traceback (most recent call last)'), (r) => r.issues.some((i) => i.code === 'stack-leak' && i.level === 'error')],
  ['密钥泄露', good.replace('月销售额', 'sk-' + 'abcdefghijklmnopqrst'), (r) => r.issues.some((i) => i.code === 'secret-leak' && i.level === 'error')],
  ['危险按钮无确认', good.replace('<button data-nav="s2">查看详情</button>', '<button>删除客户</button>'), (r) => r.issues.some((i) => i.code === 'danger-no-confirm' && i.level === 'warn')],
  ['危险按钮有确认', good.replace('<button data-nav="s2">查看详情</button>', '<button data-open-modal="m1">删除客户</button>'), (r) => !r.issues.some((i) => i.code === 'danger-no-confirm')],
  ['标题里的退款不算危险动作', good.replace('月销售额', '订单 9107 申请退款 299 元未到账'), (r) => !r.issues.some((i) => i.code === 'danger-no-confirm')],
];

let failed = 0;
for (const [name, html, assert] of cases) {
  const r = checkScreen(html, spec, spec.screens[0]);
  const ok = assert(r);
  if (!ok) {
    failed++;
    console.log(`✗ ${name}  score=${r.score} issues=${r.issues.map((i) => i.code + ':' + i.level).join(',')}`);
  } else {
    console.log(`✓ ${name}`);
  }
}
console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
process.exit(failed ? 1 : 0);
