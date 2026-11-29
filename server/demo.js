'use strict';
/**
 * 内置示例：没有 Key 时也能立刻看到真实水准的原型。
 *
 * 注意：示例里的 HTML 只包含「页面主区域」——导航、logo、用户区由 shell.js 渲染。
 * 这和生成流水线的约定完全一致，所以示例同时也是提示词的参照物。
 */

/* ---------------- B 端：AI 工单助手 ---------------- */
const workbench = `
<div class="h-full flex flex-col">
  <header class="h-14 shrink-0 flex items-center gap-3 border-b border-slate-200 bg-white px-5">
    <h1 class="text-[15px] font-semibold">工作台</h1>
    <span class="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600">AI 在线</span>
    <div class="ml-auto flex items-center gap-2">
      <div class="relative">
        <svg class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input placeholder="搜索工单、客户、订单号" class="w-60 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-[12px] placeholder:text-slate-400 focus:border-[#4f46e5] focus:bg-white focus:outline-none">
      </div>
      <button data-open-modal="m-new" class="rounded-lg bg-[#4f46e5] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#4338ca]">+ 新建工单</button>
    </div>
  </header>

  <div class="flex-1 min-h-0 flex">
    <section class="w-[332px] shrink-0 border-r border-slate-200 bg-white flex flex-col">
      <div class="px-4 pt-4 pb-2 flex items-center justify-between">
        <div class="text-[13px] font-medium">待处理 <span class="text-slate-400">37</span></div>
        <button data-toast="已按优先级排序" class="text-[11px] text-slate-500 hover:text-[#4f46e5]">优先级 ↓</button>
      </div>
      <div class="px-3 pb-2 flex gap-1.5 text-[11px]">
        <button class="rounded-md bg-slate-900 px-2 py-1 text-white">全部</button>
        <button class="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100">超时 6</button>
        <button class="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100">退款 4</button>
      </div>
      <div class="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
        <button class="w-full text-left px-4 py-3 hover:bg-slate-50 bg-[#eef2ff]/60">
          <div class="flex items-center gap-2">
            <span class="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
            <span class="text-[13px] font-medium truncate">订单 8823 物流停滞 3 天</span>
            <span class="ml-auto text-[10px] text-slate-400">2 小时前</span>
          </div>
          <div class="mt-1 pl-3.5 text-[11px] text-slate-500 truncate">王女士 · 已超时 · 未分配</div>
        </button>
        <button class="w-full text-left px-4 py-3 hover:bg-slate-50">
          <div class="flex items-center gap-2">
            <span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
            <span class="text-[13px] font-medium truncate">会员权益未生效</span>
            <span class="ml-auto text-[10px] text-slate-400">3 小时前</span>
          </div>
          <div class="mt-1 pl-3.5 text-[11px] text-slate-500 truncate">李先生 · 处理中 · 陈可</div>
        </button>
        <button class="w-full text-left px-4 py-3 hover:bg-slate-50">
          <div class="flex items-center gap-2">
            <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
            <span class="text-[13px] font-medium truncate">发票抬头开错，需重开</span>
            <span class="ml-auto text-[10px] text-slate-400">5 小时前</span>
          </div>
          <div class="mt-1 pl-3.5 text-[11px] text-slate-500 truncate">赵女士 · 待处理 · 陈可</div>
        </button>
        <button class="w-full text-left px-4 py-3 hover:bg-slate-50">
          <div class="flex items-center gap-2">
            <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
            <span class="text-[13px] font-medium truncate">优惠券叠加规则咨询</span>
            <span class="ml-auto text-[10px] text-slate-400">昨天</span>
          </div>
          <div class="mt-1 pl-3.5 text-[11px] text-slate-500 truncate">孙先生 · 待处理 · 未分配</div>
        </button>
        <button class="w-full text-left px-4 py-3 hover:bg-slate-50">
          <div class="flex items-center gap-2">
            <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
            <span class="text-[13px] font-medium truncate">换货后差价未退</span>
            <span class="ml-auto text-[10px] text-slate-400">昨天</span>
          </div>
          <div class="mt-1 pl-3.5 text-[11px] text-slate-500 truncate">周女士 · 处理中 · 陈可</div>
        </button>
        <button class="w-full text-left px-4 py-3 hover:bg-slate-50">
          <div class="flex items-center gap-2">
            <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
            <span class="text-[13px] font-medium truncate">App 内消息推送不到</span>
            <span class="ml-auto text-[10px] text-slate-400">昨天</span>
          </div>
          <div class="mt-1 pl-3.5 text-[11px] text-slate-500 truncate">吴先生 · 待处理 · 未分配</div>
        </button>
      </div>
    </section>

    <section class="flex-1 min-w-0 overflow-y-auto p-5">
      <div class="mx-auto max-w-[820px] space-y-4">
        <div class="rounded-xl border border-slate-200 bg-white p-5">
          <div class="flex items-start gap-3">
            <div class="h-10 w-10 shrink-0 rounded-full bg-rose-100 text-rose-600 grid place-items-center text-[13px] font-medium">王</div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h2 class="text-[15px] font-semibold">订单 8823 物流停滞 3 天</h2>
                <span class="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-600">已超时 4h</span>
              </div>
              <div class="mt-1 text-[11px] text-slate-500">王女士 · 金牌会员 · 下单 11-24 · 顺丰 SF13208… · ¥ 1,286.00</div>
            </div>
            <div class="ml-auto flex gap-1.5">
              <button data-toast="已转交二线物流组" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-600 hover:bg-slate-50">转交</button>
              <button data-toast="已标记为加急" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-600 hover:bg-slate-50">加急</button>
            </div>
          </div>

          <div class="mt-4 space-y-2.5 rounded-xl bg-slate-50 p-4">
            <div class="flex gap-2.5">
              <div class="h-6 w-6 shrink-0 rounded-full bg-rose-100 text-rose-600 grid place-items-center text-[10px]">王</div>
              <div class="rounded-xl rounded-tl-sm bg-white px-3 py-2 text-[12px] leading-6 text-slate-700 shadow-sm">包裹 25 号就显示"运输中"，到现在没动过，孩子生日礼物赶不上了，能帮我查一下吗？</div>
            </div>
            <div class="flex gap-2.5">
              <div class="h-6 w-6 shrink-0 rounded-full bg-slate-200 text-slate-600 grid place-items-center text-[10px]">陈</div>
              <div class="rounded-xl rounded-tl-sm bg-white px-3 py-2 text-[12px] leading-6 text-slate-700 shadow-sm">王女士您好，我这边看到包裹在杭州中转场停留，我先帮您发起物流查询。</div>
            </div>
          </div>
        </div>

        <div data-ai-panel class="rounded-xl border border-slate-200 bg-white">
          <div class="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
            <span class="h-1.5 w-1.5 rounded-full bg-[#0ea5e9]"></span>
            <div class="text-[13px] font-medium">AI 回复建议</div>
            <span class="rounded-md bg-[#e0f2fe] px-1.5 py-0.5 text-[10px] font-medium text-[#0369a1]">基于 3 条历史工单</span>
            <button data-ai-run class="ml-auto rounded-lg bg-[#0ea5e9] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#0284c7]">生成回复</button>
          </div>
          <div class="p-5">
            <div data-ai-loading class="hidden flex items-center gap-2 text-[12px] text-slate-400">
              <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0ea5e9]"></span>正在结合物流接口与话术库生成…
            </div>
            <div data-ai-empty class="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-slate-400">点「生成回复」，AI 会读工单上下文写一版可直接发送的回复</div>
            <div data-ai-out class="text-[12.5px] leading-7 whitespace-pre-wrap text-slate-700"></div>
            <template data-ai-result>王女士您好，已为您核实：包裹 11-25 从杭州中转场发出后停留在分拣环节，顺丰系统显示预计 11-28 晚 20:00 前送达。

针对您的情况，我为您做了两件事：
1. 已发起物流加急，客服工单号 SF-JJ-20261128-8823，顺丰会在 4 小时内回电确认；
2. 因时效延误，为您申请了 30 元无门槛补偿券，已发到账户，可在「我的-优惠券」查看。

如果 28 日晚仍未收到，您回复「仍未收到」，我直接为您走补发流程，不用再重复说明情况。</template>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div class="rounded-xl border border-slate-200 bg-white p-4">
            <div class="text-[11px] text-slate-500">平均首响</div>
            <div class="mt-1 text-[20px] font-semibold tracking-tight">1 分 42 秒</div>
            <div class="mt-0.5 text-[10px] text-emerald-600">↓ 比上周快 38 秒</div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-white p-4">
            <div class="text-[11px] text-slate-500">AI 采纳率</div>
            <div class="mt-1 text-[20px] font-semibold tracking-tight">76.4%</div>
            <div class="mt-0.5 text-[10px] text-emerald-600">↑ 6.1pt</div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-white p-4">
            <div class="text-[11px] text-slate-500">超时工单</div>
            <div class="mt-1 text-[20px] font-semibold tracking-tight">6</div>
            <div class="mt-0.5 text-[10px] text-rose-500">目标 ≤ 3</div>
          </div>
        </div>
      </div>
    </section>
  </div>

  <div id="m-new" data-modal class="hidden fixed inset-0 z-50">
    <div data-modal-backdrop class="absolute inset-0 bg-slate-900/40"></div>
    <div class="relative mx-auto mt-24 w-[460px] rounded-2xl bg-white p-5 shadow-xl">
      <h3 class="text-[14px] font-semibold">新建工单</h3>
      <p class="mt-1 text-[11px] text-slate-500">粘贴客户原话，AI 会自动归类并补全字段。</p>
      <textarea rows="4" class="mt-3 w-full rounded-lg border border-slate-200 p-3 text-[12px] outline-none focus:border-[#4f46e5]" placeholder="例：客户说优惠券用不了，提示活动已结束…"></textarea>
      <div class="mt-4 flex justify-end gap-2">
        <button data-modal-close class="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] text-slate-600">取消</button>
        <button data-modal-close data-toast="工单已创建，AI 已归类为「营销活动」" class="rounded-lg bg-[#4f46e5] px-3 py-1.5 text-[12px] font-medium text-white">创建</button>
      </div>
    </div>
  </div>
</div>`;

const analytics = `
<div class="h-full flex flex-col">
  <header class="h-14 shrink-0 flex items-center gap-3 border-b border-slate-200 bg-white px-5">
    <h1 class="text-[15px] font-semibold">数据分析</h1>
    <span class="text-[11px] text-slate-400">11-22 至 11-28 · 对比上周</span>
    <div class="ml-auto flex items-center gap-2">
      <div class="flex rounded-lg border border-slate-200 p-0.5 text-[11px]">
        <button class="rounded-md px-2 py-1 text-slate-500">日</button>
        <button class="rounded-md bg-slate-900 px-2 py-1 text-white">周</button>
        <button class="rounded-md px-2 py-1 text-slate-500">月</button>
      </div>
      <button data-toast="报表已导出为 CSV" class="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] text-slate-600 hover:bg-slate-50">导出</button>
    </div>
  </header>

  <div class="flex-1 min-h-0 overflow-y-auto p-5">
    <div class="mx-auto max-w-[1100px] space-y-4">
      <div class="grid grid-cols-4 gap-3">
        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <div class="text-[11px] text-slate-500">本周工单</div>
          <div class="mt-1 text-[22px] font-semibold tracking-tight">1,284</div>
          <div class="mt-1 text-[10px] text-emerald-600">↑ 12.4% 环比</div>
        </div>
        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <div class="text-[11px] text-slate-500">AI 直接解决</div>
          <div class="mt-1 text-[22px] font-semibold tracking-tight">61.7%</div>
          <div class="mt-1 text-[10px] text-emerald-600">↑ 4.8pt</div>
        </div>
        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <div class="text-[11px] text-slate-500">平均处理时长</div>
          <div class="mt-1 text-[22px] font-semibold tracking-tight">9m 12s</div>
          <div class="mt-1 text-[10px] text-emerald-600">↓ 1m 40s</div>
        </div>
        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <div class="text-[11px] text-slate-500">满意度</div>
          <div class="mt-1 text-[22px] font-semibold tracking-tight">4.71</div>
          <div class="mt-1 text-[10px] text-slate-400">回收率 38%</div>
        </div>
      </div>

      <div class="grid grid-cols-5 gap-4">
        <div class="col-span-3 rounded-xl border border-slate-200 bg-white p-5">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-[13px] font-medium">工单量趋势</div>
              <div class="mt-0.5 text-[11px] text-slate-400">柱：工单量　淡色：上周</div>
            </div>
            <span class="text-[10px] text-slate-400">单位：件</span>
          </div>
          <div class="mt-6 flex h-[190px] items-end gap-4">
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="flex h-[150px] w-full items-end justify-center gap-1.5">
                <div class="w-5 rounded-t bg-[#4f46e5]/20" style="height:52%"></div>
                <div class="w-5 rounded-t bg-[#4f46e5]" style="height:68%"></div>
              </div>
              <div class="text-[10px] text-slate-400">周一</div>
            </div>
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="flex h-[150px] w-full items-end justify-center gap-1.5">
                <div class="w-5 rounded-t bg-[#4f46e5]/20" style="height:44%"></div>
                <div class="w-5 rounded-t bg-[#4f46e5]" style="height:57%"></div>
              </div>
              <div class="text-[10px] text-slate-400">周二</div>
            </div>
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="flex h-[150px] w-full items-end justify-center gap-1.5">
                <div class="w-5 rounded-t bg-[#4f46e5]/20" style="height:61%"></div>
                <div class="w-5 rounded-t bg-[#4f46e5]" style="height:73%"></div>
              </div>
              <div class="text-[10px] text-slate-400">周三</div>
            </div>
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="flex h-[150px] w-full items-end justify-center gap-1.5">
                <div class="w-5 rounded-t bg-[#4f46e5]/20" style="height:38%"></div>
                <div class="w-5 rounded-t bg-[#4f46e5]" style="height:49%"></div>
              </div>
              <div class="text-[10px] text-slate-400">周四</div>
            </div>
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="flex h-[150px] w-full items-end justify-center gap-1.5">
                <div class="w-5 rounded-t bg-[#4f46e5]/20" style="height:70%"></div>
                <div class="w-5 rounded-t bg-[#4f46e5]" style="height:84%"></div>
              </div>
              <div class="text-[10px] text-slate-400">周五</div>
            </div>
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="flex h-[150px] w-full items-end justify-center gap-1.5">
                <div class="w-5 rounded-t bg-[#4f46e5]/20" style="height:33%"></div>
                <div class="w-5 rounded-t bg-[#4f46e5]" style="height:41%"></div>
              </div>
              <div class="text-[10px] text-slate-400">周六</div>
            </div>
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="flex h-[150px] w-full items-end justify-center gap-1.5">
                <div class="w-5 rounded-t bg-[#4f46e5]/20" style="height:26%"></div>
                <div class="w-5 rounded-t bg-[#4f46e5]" style="height:35%"></div>
              </div>
              <div class="text-[10px] text-slate-400">周日</div>
            </div>
          </div>
        </div>

        <div data-ai-panel class="col-span-2 rounded-xl border border-slate-200 bg-white flex flex-col">
          <div class="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
            <span class="h-1.5 w-1.5 rounded-full bg-[#0ea5e9]"></span>
            <div class="text-[13px] font-medium">AI 周报</div>
            <button data-ai-run class="ml-auto rounded-lg bg-[#0ea5e9] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0284c7]">生成</button>
          </div>
          <div class="flex-1 p-4">
            <div data-ai-loading class="hidden flex items-center gap-2 text-[12px] text-slate-400">
              <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0ea5e9]"></span>正在汇总本周数据…
            </div>
            <div data-ai-empty class="rounded-lg border border-dashed border-slate-200 px-3 py-10 text-center text-[11px] text-slate-400">生成一段可直接贴进周报的结论</div>
            <div data-ai-out class="text-[12px] leading-6 whitespace-pre-wrap text-slate-700"></div>
            <template data-ai-result>本周工单 1,284 件，环比 +12.4%，增量主要来自尾程物流延迟（+96 件）。

三个值得关注的点：
1. AI 直接解决率升至 61.7%，物流类最高（78%），退款类最低（41%）；
2. 周四工单量突降 38%，核对后是商家侧接口故障导致漏单，已补录 112 件；
3. 超时工单 6 件全部集中在「未分配」状态，建议开启自动派单。

下周建议：把退款话术加入知识库，目标该类型解决率提到 55%。</template>
          </div>
        </div>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-5">
        <div class="flex items-center justify-between">
          <div class="text-[13px] font-medium">问题类型分布</div>
          <button data-nav="s1" class="text-[11px] text-[#4f46e5] hover:underline">回到工作台 →</button>
        </div>
        <div class="mt-4 grid grid-cols-5 gap-6">
          <div>
            <div class="flex justify-between text-[11px]"><span class="text-slate-600">物流延迟</span><span class="text-slate-400">30.1%</span></div>
            <div class="mt-1 h-1.5 rounded-full bg-slate-100"><div class="h-full w-[30%] rounded-full bg-[#4f46e5]"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-[11px]"><span class="text-slate-600">退款售后</span><span class="text-slate-400">22.9%</span></div>
            <div class="mt-1 h-1.5 rounded-full bg-slate-100"><div class="h-full w-[23%] rounded-full bg-[#4f46e5]/85"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-[11px]"><span class="text-slate-600">优惠券</span><span class="text-slate-400">17.2%</span></div>
            <div class="mt-1 h-1.5 rounded-full bg-slate-100"><div class="h-full w-[17%] rounded-full bg-[#4f46e5]/70"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-[11px]"><span class="text-slate-600">账号会员</span><span class="text-slate-400">13.9%</span></div>
            <div class="mt-1 h-1.5 rounded-full bg-slate-100"><div class="h-full w-[14%] rounded-full bg-[#4f46e5]/55"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-[11px]"><span class="text-slate-600">其他</span><span class="text-slate-400">15.9%</span></div>
            <div class="mt-1 h-1.5 rounded-full bg-slate-100"><div class="h-full w-[16%] rounded-full bg-slate-300"></div></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>`;

/* ---------------- C 端：AI 减脂搭子 ---------------- */
const fitHome = `
<div>
  <div class="px-5 pt-5 pb-3">
    <div class="flex items-center justify-between">
      <div>
        <div class="text-[12px] text-[#64748b]">下午好，小满</div>
        <div class="mt-0.5 text-[20px] font-semibold tracking-tight">今天还差 480 千卡</div>
      </div>
      <div class="h-10 w-10 rounded-full bg-[#dcfce7] text-[#15803d] grid place-items-center text-[13px] font-medium">满</div>
    </div>
  </div>

  <div class="px-5">
    <div class="rounded-2xl bg-[#0f766e] p-5 text-white">
      <div class="flex items-end justify-between">
        <div>
          <div class="text-[11px] opacity-70">今日摄入</div>
          <div class="mt-1 text-[28px] font-semibold tracking-tight">1,320<span class="ml-1 text-[12px] font-normal opacity-70">千卡</span></div>
        </div>
        <div class="text-right">
          <div class="text-[11px] opacity-70">目标 1,800</div>
          <div class="mt-1 text-[12px]">已消耗 320</div>
        </div>
      </div>
      <div class="mt-4 h-1.5 rounded-full bg-white/20 overflow-hidden"><div class="h-full w-[73%] rounded-full bg-white"></div></div>
      <div class="mt-4 grid grid-cols-3 gap-2 text-center">
        <div><div class="text-[10px] opacity-70">碳水</div><div class="text-[13px] font-medium">142g</div></div>
        <div><div class="text-[10px] opacity-70">蛋白质</div><div class="text-[13px] font-medium">78g</div></div>
        <div><div class="text-[10px] opacity-70">脂肪</div><div class="text-[13px] font-medium">41g</div></div>
      </div>
    </div>
  </div>

  <div data-ai-panel class="px-5 mt-4">
    <div class="flex items-center justify-between">
      <div class="text-[13px] font-medium">AI 晚餐建议</div>
      <span class="rounded-full bg-[#ccfbf1] px-2 py-0.5 text-[10px] font-medium text-[#0f766e]">按今天的缺口算</span>
    </div>
    <div data-ai-loading class="hidden mt-2 flex items-center gap-2 text-[12px] text-[#64748b]">
      <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0f766e]"></span>正在按你的口味和缺口计算…
    </div>
    <div data-ai-empty class="mt-2 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-[#94a3b8]">点下面按钮，AI 会按今天的缺口配一顿晚饭</div>
    <div data-ai-out class="mt-2 text-[13px] leading-7 whitespace-pre-wrap text-slate-700"></div>
    <button data-ai-run class="mt-3 h-9 w-full rounded-xl bg-[#0f766e] text-[13px] font-medium text-white">让 AI 配一顿晚饭</button>
    <template data-ai-result>按你今天的缺口（480 千卡、蛋白质还差 42g），推荐「香煎鸡胸 + 藜麦 + 西兰花」：

· 热量约 460 千卡，蛋白质 46g，刚好补齐缺口；
· 做法 15 分钟：鸡胸两面各煎 3 分钟，藜麦提前泡 10 分钟；
· 你上次说不太能吃辣，这版没有放辣椒，用黑胡椒和柠檬调味。

要不要我加到今天的晚餐记录里？</template>
  </div>

  <div class="px-5 mt-5 pb-4">
    <div class="flex items-center justify-between">
      <div class="text-[13px] font-medium">今天吃了什么</div>
      <button data-nav="s2" class="text-[11px] text-[#0f766e]">全部记录 →</button>
    </div>
    <div class="mt-2 divide-y divide-slate-100">
      <div class="flex items-center gap-3 py-3">
        <div class="h-9 w-9 rounded-xl bg-[#fef3c7] grid place-items-center text-[11px] font-medium text-[#b45309]">早</div>
        <div class="min-w-0"><div class="text-[13px] truncate">全麦三明治 + 无糖豆浆</div><div class="text-[11px] text-[#94a3b8]">08:12 · 420 千卡</div></div>
        <div class="ml-auto text-[11px] text-[#94a3b8]">已记录</div>
      </div>
      <div class="flex items-center gap-3 py-3">
        <div class="h-9 w-9 rounded-xl bg-[#e0f2fe] grid place-items-center text-[11px] font-medium text-[#0369a1]">午</div>
        <div class="min-w-0"><div class="text-[13px] truncate">番茄牛腩饭（食堂）</div><div class="text-[11px] text-[#94a3b8]">12:36 · 900 千卡</div></div>
        <div class="ml-auto text-[11px] text-[#b45309]">偏高</div>
      </div>
      <div class="flex items-center gap-3 py-3">
        <div class="h-9 w-9 rounded-xl bg-slate-100 grid place-items-center text-[11px] font-medium text-slate-500">加</div>
        <div class="min-w-0"><div class="text-[13px] truncate">美式咖啡</div><div class="text-[11px] text-[#94a3b8]">15:02 · 5 千卡</div></div>
        <div class="ml-auto text-[11px] text-[#94a3b8]">已记录</div>
      </div>
    </div>
  </div>
</div>`;

const fitLog = `
<div>
  <div class="px-5 pt-5 pb-3">
    <div class="text-[20px] font-semibold tracking-tight">记录饮食</div>
    <div class="mt-1 text-[12px] text-[#64748b]">拍照或搜索，AI 自动估算热量</div>
  </div>

  <div class="px-5">
    <div class="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input placeholder="搜食物，比如「牛肉面」" class="w-full bg-transparent text-[13px] outline-none placeholder:text-[#94a3b8]">
    </div>
    <div class="mt-2 flex gap-2 overflow-x-auto pb-1">
      <button class="shrink-0 rounded-full bg-[#0f766e] px-3 py-1.5 text-[11px] text-white">拍照识别</button>
      <button class="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-[11px] text-slate-600">常吃</button>
      <button class="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-[11px] text-slate-600">早餐</button>
      <button class="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-[11px] text-slate-600">夜宵</button>
    </div>
  </div>

  <div class="px-5 mt-4">
    <div class="flex items-center justify-between">
      <div class="text-[13px] font-medium">最近吃过</div>
      <span class="text-[11px] text-[#94a3b8]">按次数排序</span>
    </div>
    <div class="mt-2 space-y-2">
      <div class="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3">
        <div class="h-10 w-10 rounded-lg bg-[#fee2e2] grid place-items-center text-[11px] font-medium text-[#b91c1c]">面</div>
        <div class="min-w-0"><div class="text-[13px]">牛肉面</div><div class="text-[11px] text-[#94a3b8]">520 千卡 · 本周 3 次</div></div>
        <button data-toast="已加入今天午餐：牛肉面 520 千卡" class="ml-auto rounded-lg bg-[#f0fdfa] px-2.5 py-1 text-[11px] font-medium text-[#0f766e]">+ 记录</button>
      </div>
      <div class="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3">
        <div class="h-10 w-10 rounded-lg bg-[#fef3c7] grid place-items-center text-[11px] font-medium text-[#b45309]">蛋</div>
        <div class="min-w-0"><div class="text-[13px]">水煮蛋 + 燕麦</div><div class="text-[11px] text-[#94a3b8]">310 千卡 · 本周 5 次</div></div>
        <button data-toast="已加入今天早餐：水煮蛋 + 燕麦 310 千卡" class="ml-auto rounded-lg bg-[#f0fdfa] px-2.5 py-1 text-[11px] font-medium text-[#0f766e]">+ 记录</button>
      </div>
      <div class="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3">
        <div class="h-10 w-10 rounded-lg bg-[#e0f2fe] grid place-items-center text-[11px] font-medium text-[#0369a1]">奶</div>
        <div class="min-w-0"><div class="text-[13px]">拿铁（无糖）</div><div class="text-[11px] text-[#94a3b8]">135 千卡 · 本周 6 次</div></div>
        <button data-toast="已加入今天加餐：拿铁 135 千卡" class="ml-auto rounded-lg bg-[#f0fdfa] px-2.5 py-1 text-[11px] font-medium text-[#0f766e]">+ 记录</button>
      </div>
    </div>
  </div>

  <div class="px-5 mt-4 pb-4">
    <div class="rounded-xl bg-[#f0fdfa] p-4">
      <div class="text-[12px] font-medium text-[#0f766e]">今天的节奏</div>
      <div class="mt-2 space-y-1.5 text-[11px] text-[#475569]">
        <div class="flex justify-between"><span>早餐</span><span>420 千卡 · 已记录</span></div>
        <div class="flex justify-between"><span>午餐</span><span>900 千卡 · 偏高</span></div>
        <div class="flex justify-between"><span>晚餐</span><span class="text-[#b45309]">还没记</span></div>
      </div>
    </div>
  </div>
</div>`;

const fitMe = `
<div>
  <div class="px-5 pt-6 pb-4">
    <div class="flex items-center gap-3">
      <div class="h-14 w-14 rounded-full bg-[#dcfce7] text-[#15803d] grid place-items-center text-[18px] font-semibold">满</div>
      <div>
        <div class="text-[16px] font-semibold">小满</div>
        <div class="text-[11px] text-[#64748b]">已坚持 23 天 · 减重 4.2kg</div>
      </div>
    </div>
  </div>

  <div class="px-5">
    <div class="grid grid-cols-3 gap-2">
      <div class="rounded-xl border border-slate-100 bg-white p-3 text-center">
        <div class="text-[18px] font-semibold">4.2</div>
        <div class="text-[10px] text-[#94a3b8]">已减重 kg</div>
      </div>
      <div class="rounded-xl border border-slate-100 bg-white p-3 text-center">
        <div class="text-[18px] font-semibold">23</div>
        <div class="text-[10px] text-[#94a3b8]">连续天数</div>
      </div>
      <div class="rounded-xl border border-slate-100 bg-white p-3 text-center">
        <div class="text-[18px] font-semibold">1,420</div>
        <div class="text-[10px] text-[#94a3b8]">日均摄入</div>
      </div>
    </div>
  </div>

  <div class="px-5 mt-4">
    <div class="rounded-xl border border-slate-100 bg-white divide-y divide-slate-100">
      <button data-toast="目标设置：1,800 千卡/天" class="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span class="text-[13px]">每日热量目标</span>
        <span class="ml-auto text-[12px] text-[#94a3b8]">1,800 千卡</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button data-toast="口味偏好：不吃辣、少油" class="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span class="text-[13px]">口味偏好</span>
        <span class="ml-auto text-[12px] text-[#94a3b8]">不吃辣 · 少油</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button data-toast="已开启每周回顾" class="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span class="text-[13px]">每周回顾</span>
        <span class="ml-auto text-[12px] text-[#94a3b8]">周一 09:00</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
    </div>
  </div>

  <div class="px-5 mt-4 pb-4">
    <div data-ai-panel>
      <div class="flex items-center justify-between">
        <div class="text-[13px] font-medium">这周我做得怎么样</div>
        <button data-ai-run class="rounded-lg bg-[#0f766e] px-2.5 py-1 text-[11px] font-medium text-white">问 AI</button>
      </div>
      <div data-ai-loading class="hidden mt-2 flex items-center gap-2 text-[12px] text-[#64748b]">
        <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0f766e]"></span>正在看你这周的数据…
      </div>
      <div data-ai-out class="mt-2 text-[12.5px] leading-6 whitespace-pre-wrap text-slate-700"></div>
      <template data-ai-result>这周整体不错：7 天里 6 天达标，日均 1,420 千卡，比目标低 380。

一个短板：周三、周五的晚餐都拖到 21 点后才吃，第二天早餐摄入偏高。建议把晚饭提前到 19 点前，或者那两天下午加一份酸奶顶一下。

下周目标建议定 1,750 千卡，先别降太多，稳住比降得快更重要。</template>
    </div>
  </div>
</div>`;

/* ---------------- 规格 ---------------- */
const workbenchSpec = {
  layout: 'content-only',
  requirement: '给电商客服做一个 AI 工单助手：自动读工单、写回复建议、盯超时，还能出周报',
  product: { name: '工单助手', tagline: 'AI 先写一版，客服只做最后判断', category: 'B端工作台' },
  audience: '电商客服主管与一线客服，在 9:00–18:00 的工单高峰里快速响应',
  design: { primary: '#4f46e5', accent: '#0ea5e9', bg: '#f8fafc', surface: '#ffffff', text: '#0f172a', muted: '#64748b', radius: 'rounded-xl', mood: '克制 专业 高密度' },
  dataset: {
    people: [{ name: '陈可', role: '客服主管', avatar: '陈' }],
    items: [{ title: '订单 8823 物流停滞 3 天', status: '待处理', meta: '王女士 · 2 小时前' }],
    stats: [{ label: '今日待处理', value: '37', delta: '+12%' }],
  },
  navigation: { type: '左侧边栏', items: [{ screen: 's1', label: '工作台' }, { screen: 's2', label: '数据分析' }] },
  flow: '工作台选中工单 → 生成回复 → 数据分析看效果',
  risks: ['AI 回复要不要自动发送，还是必须人工点确认？', '工单来源是自建后台还是接第三方？'],
  screens: [
    { id: 's1', title: '工作台', role: '首页 / 主工作区', purpose: '一进来先处理超时工单', layout: '顶部工具条 + 左 332px 列表 + 右详情', key_elements: ['待处理统计', '工单列表 8 条', 'AI 回复建议', '一键转交'], ai_action: '点「生成回复」→ 右侧逐字输出客服回复', html: workbench },
    { id: 's2', title: '数据分析', role: '效果页', purpose: '看 AI 带来的效率变化', layout: '4 张指标卡 + 趋势柱图 + 分布', key_elements: ['四个 KPI', '工单量趋势', 'AI 周报'], ai_action: '点「生成」→ 逐字输出周报结论', html: analytics },
  ],
};

const fitnessSpec = {
  layout: 'content-only',
  requirement: '做一个 AI 减脂搭子 App：记录饮食、按缺口配餐、每周给一次复盘',
  product: { name: '小满减脂', tagline: '不数卡路里，也能吃对', category: 'C端App' },
  audience: '想减重的上班族，晚饭前不知道吃什么、又不想算热量',
  design: { primary: '#0f766e', accent: '#0284c7', bg: '#f8fafc', surface: '#ffffff', text: '#0f172a', muted: '#64748b', radius: 'rounded-2xl', mood: '轻盈 温和' },
  dataset: {
    people: [{ name: '小满', role: '已坚持 23 天', avatar: '满' }],
    items: [{ title: '牛肉面', status: '520 千卡', meta: '本周 3 次' }],
    stats: [{ label: '今日摄入', value: '1,320', delta: '-480' }],
  },
  navigation: { type: '底部Tab', items: [{ screen: 's1', label: '首页' }, { screen: 's2', label: '记录' }, { screen: 's3', label: '我的' }] },
  flow: '首页看缺口 → 记录页加一顿 → 我的看复盘',
  risks: ['要不要接运动数据？这决定首页要不要放步数卡', '拍照识别准确率是核心卖点，先做不做？'],
  screens: [
    { id: 's1', title: '首页', role: '今日概览', purpose: '知道今天还能吃多少、晚饭怎么配', layout: '手机单列：摄入卡 + AI 建议 + 今日记录', key_elements: ['摄入环', 'AI 晚餐建议', '今日饮食 3 条'], ai_action: '点「让 AI 配一顿晚饭」→ 逐字输出配餐方案', html: fitHome },
    { id: 's2', title: '记录', role: '录入', purpose: '最快速度记一顿饭', layout: '手机单列：搜索 + 常吃列表 + 今日节奏', key_elements: ['搜索框', '常吃 3 条', '一键记录'], ai_action: '点 + 记录 → Toast 反馈', html: fitLog },
    { id: 's3', title: '我的', role: '设置与复盘', purpose: '看坚持情况、调目标', layout: '手机单列：三宫格 + 设置列表 + AI 复盘', key_elements: ['减重/天数/日均', '设置项 3 条', 'AI 周复盘'], ai_action: '点「问 AI」→ 逐字输出复盘', html: fitMe },
  ],
};

module.exports = { workbench: workbenchSpec, fitness: fitnessSpec };
