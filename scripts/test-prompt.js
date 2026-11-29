'use strict';
/**
 * 提示词回归：L3 注入不能影响「关闭引擎时」的输出。
 */
const { planMessages } = require('../server/prompts');

let failed = 0;
const check = (name, ok, extra) => {
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`);
  if (!ok) failed++;
};

const base = planMessages('做一个工单助手', []);
const expected = '需求：做一个工单助手\n\n请给出原型方案 JSON。';
check('无 enrichment 时用户消息逐字不变', base[1].content === expected, JSON.stringify(base[1].content.slice(0, 40)));

const withAnswers = planMessages('做一个工单助手', [{ q: '给谁用？', a: '客服' }]);
check(
  '有追问回答时格式不变',
  withAnswers[1].content === '需求：做一个工单助手\n\n用户对追问的回答：\n- 给谁用？：客服\n\n请给出原型方案 JSON。'
);

const enriched = planMessages('做一个工单助手', [], '# 方案\n建议选工具系统 + 权限系统');
const c = enriched[1].content;
check('注入后包含方案摘要', c.includes('建议选工具系统 + 权限系统'));
check('注入后包含采纳约束', c.includes('只采纳与页面形态相关的部分'));
check('注入后仍以 JSON 指令收尾', c.endsWith('请给出原型方案 JSON。'));

const huge = planMessages('x', [], 'A'.repeat(20000));
check('超长摘要被截断到 8000 字', huge[1].content.length < 20000 && huge[1].content.includes('A'.repeat(8000)));

const blank = planMessages('做一个工单助手', [], '   \n  ');
check('空白 enrichment 不注入', blank[1].content === expected);

console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
process.exit(failed ? 1 : 0);
