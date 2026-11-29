'use strict';
/**
 * 生成任务：后台跑，页面关掉也继续。
 *
 * 之前的实现是「HTTP 请求 = 一次生成」：刷新页面就丢、关掉浏览器就断。
 * 现在拆成 job：事件写进日志，前端可以随时重连（/api/jobs/:id/stream 回放 + 续订），
 * 也可以中断（/api/jobs/:id/cancel）。
 */
const crypto = require('crypto');

const MAX_EVENTS = 800;
const jobs = new Map();

function create(requirement, answers) {
  const id = crypto.randomBytes(5).toString('hex');
  const job = {
    id,
    requirement,
    answers: answers || [],
    status: 'running',
    createdAt: Date.now(),
    events: [],
    subs: new Set(),
    controller: new AbortController(),
    cancelled: false,
    usage: { prompt: 0, completion: 0, total: 0, calls: 0, cost: 0 },
    sid: null,
    error: '',
  };
  jobs.set(id, job);
  // 只留最近 40 个任务，避免内存里堆太多
  if (jobs.size > 40) {
    const oldest = [...jobs.values()].filter((j) => j.status !== 'running').sort((a, b) => a.createdAt - b.createdAt)[0];
    if (oldest) jobs.delete(oldest.id);
  }
  return job;
}

function get(id) {
  return jobs.get(id) || null;
}

function emit(job, ev) {
  if (!ev || typeof ev !== 'object') return;
  const payload = Object.assign({ t: Date.now() }, ev);
  job.events.push(payload);
  if (job.events.length > MAX_EVENTS) job.events.splice(0, job.events.length - MAX_EVENTS);
  for (const fn of job.subs) {
    try {
      fn(payload);
    } catch (e) {}
  }
}

function subscribe(job, fn) {
  job.subs.add(fn);
  return () => job.subs.delete(fn);
}

function finish(job, status, extra) {
  job.status = status;
  Object.assign(job, extra || {});
  emit(job, { type: 'end', status });
  job.subs.clear();
}

function cancel(job) {
  if (!job || job.status !== 'running') return false;
  job.cancelled = true;
  try {
    job.controller.abort();
  } catch (e) {}
  return true;
}

module.exports = { create, get, emit, subscribe, finish, cancel };
