'use strict';
/**
 * L3 · agent-workshop 引擎外挂（可选）。
 *
 * 只做两件事：
 *   1. detect()  探测环境（目录、python 版本），永远返回结构化结果，不抛异常；
 *   2. plan()    跑一次 `python -m blueprint plan`，读出 PRD.md / 方案.md。
 * 失败一律由调用方降级——引擎挂了不能影响出原型。
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const env = require('./env');

const ROOT = path.resolve(__dirname, '..');
const ENGINE_OUT = path.join(ROOT, 'data', 'engine');
const KEEP_MS = 24 * 60 * 60 * 1000;

function safetyName(s) {
  return String(s || '').replace(/[\\/:*?"<>|]/g, '').slice(0, 24) || 'run';
}

function pythonCandidates(enginePath) {
  const list = [];
  if (env.config.blueprintPython) list.push(env.config.blueprintPython);
  if (enginePath) list.push(path.join(enginePath, '.venv', 'bin', 'python'));
  list.push('python3', 'python');
  return list;
}

/** 跑一个短命令，带超时；返回 {code, stdout, stderr, timedOut} */
function runCmd(cmd, args, opts) {
  opts = opts || {};
  const timeoutMs = opts.timeoutMs || 10000;
  const signal = opts.signal;
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(cmd, args, { cwd: opts.cwd || ROOT, env: process.env });
    } catch (e) {
      return reject(e);
    }
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const kill = () => {
      try {
        child.kill('SIGTERM');
      } catch (e) {}
      setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch (e) {}
      }, 2000).unref?.();
    };

    const timer = setTimeout(() => {
      timedOut = true;
      kill();
    }, timeoutMs);

    const onAbort = () => {
      kill();
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        const e = new Error('已取消');
        e.code = 'CANCELLED';
        reject(e);
      }
    };
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }

    child.stdout.on('data', (d) => {
      stdout += d.toString();
      if (stdout.length > 40000) stdout = stdout.slice(-40000);
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
      if (stderr.length > 20000) stderr = stderr.slice(-20000);
    });
    child.on('error', (e) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(new Error(`无法执行 ${cmd}：${e.message}`));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}

/** 读 python 版本：返回 {python, version, major, minor} 或 null */
async function probePython(python) {
  try {
    const out = await runCmd(python, ['-c', 'import sys;print("%d.%d" % sys.version_info[:2])'], {
      timeoutMs: 6000,
    });
    if (out.code !== 0) return null;
    const version = (out.stdout || '').trim().split('\n').pop();
    const [major, minor] = version.split('.').map(Number);
    if (!Number.isFinite(major) || !Number.isFinite(minor)) return null;
    return { python, version, major, minor };
  } catch (e) {
    return null;
  }
}

/**
 * @returns {Promise<{enabled:boolean, ok:boolean, python:string, version:string, enginePath:string, reason:string}>}
 */
async function detect() {
  const enabled = env.config.blueprintEngine === 'on';
  const enginePath = String(env.config.blueprintEnginePath || '').trim();
  const base = { enabled, ok: false, python: '', version: '', enginePath, reason: '' };

  if (!enginePath) return Object.assign(base, { reason: '还没设置 agent-workshop 目录' });

  const abs = path.resolve(enginePath.replace(/^~(?=$|\/)/, process.env.HOME || '~'));
  base.enginePath = abs;
  let stat = null;
  try {
    stat = fs.statSync(abs);
  } catch (e) {
    return Object.assign(base, { reason: '目录不存在：' + abs });
  }
  if (!stat.isDirectory()) return Object.assign(base, { reason: '不是目录：' + abs });
  if (!fs.existsSync(path.join(abs, 'blueprint'))) {
    return Object.assign(base, { reason: '这个目录里没有 blueprint/，不像是 agent-workshop' });
  }

  for (const py of pythonCandidates(abs)) {
    const got = await probePython(py);
    if (!got) continue;
    if (got.major >= 3 && got.minor >= 10) {
      return Object.assign(base, { ok: true, python: py, version: got.version });
    }
    base.reason = `找到 python ${got.version}，引擎需要 3.10+`;
  }
  if (!base.reason) base.reason = '找不到可用的 python（试过 .venv、python3、python）';
  return base;
}

function findOutput(dir) {
  const pick = (d) => {
    const plan = path.join(d, '方案.md');
    const prd = path.join(d, 'PRD.md');
    if (fs.existsSync(plan) || fs.existsSync(prd)) {
      return {
        plan: fs.existsSync(plan) ? fs.readFileSync(plan, 'utf8') : '',
        prd: fs.existsSync(prd) ? fs.readFileSync(prd, 'utf8') : '',
      };
    }
    return null;
  };
  const direct = pick(dir);
  if (direct) return direct;
  // 引擎可能在 -o 下再建一层 <产品名>/
  try {
    for (const name of fs.readdirSync(dir)) {
      const sub = path.join(dir, name);
      if (fs.statSync(sub).isDirectory()) {
        const nested = pick(sub);
        if (nested) return nested;
      }
    }
  } catch (e) {}
  return null;
}

/** 清理 24 小时前的临时产物 */
function cleanup() {
  try {
    if (!fs.existsSync(ENGINE_OUT)) return;
    const now = Date.now();
    for (const name of fs.readdirSync(ENGINE_OUT)) {
      const dir = path.join(ENGINE_OUT, name);
      const st = fs.statSync(dir);
      if (now - st.mtimeMs > KEEP_MS) fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch (e) {}
}

/**
 * 跑一次推导。
 * @param {string} requirement
 * @param {{signal?:AbortSignal, mock?:boolean, maxCalls?:number, timeoutMs?:number}} opts
 * @returns {Promise<{dir:string, prd:string, plan:string, ms:number, stdout:string}>}
 */
async function plan(requirement, opts) {
  opts = opts || {};
  const info = await detect();
  if (!info.ok) {
    const e = new Error(info.reason || '引擎不可用');
    e.code = 'ENGINE_UNAVAILABLE';
    throw e;
  }
  cleanup();

  const id = crypto.randomBytes(5).toString('hex');
  const dir = path.join(ENGINE_OUT, `${Date.now()}-${safetyName(requirement)}-${id}`);
  fs.mkdirSync(dir, { recursive: true });
  const reqFile = path.join(dir, '需求.txt');
  fs.writeFileSync(reqFile, String(requirement || ''), 'utf8');

  const maxCalls = Number(opts.maxCalls || env.config.blueprintMaxCalls || 12);
  const timeoutMs = Number(opts.timeoutMs || (env.config.blueprintTimeout || 300) * 1000);
  const args = ['-m', 'blueprint', 'plan', reqFile, '-o', dir, '--max-calls', String(maxCalls)];
  if (opts.mock) args.push('--mock');

  const started = Date.now();
  const res = await runCmd(info.python, args, {
    cwd: info.enginePath,
    timeoutMs,
    signal: opts.signal,
  });

  if (res.timedOut) throw new Error(`引擎超时（${Math.round(timeoutMs / 1000)} 秒）`);
  if (res.code !== 0) {
    const tail = (res.stderr || res.stdout || '').trim().split('\n').filter(Boolean).slice(-2).join(' / ');
    throw new Error(`引擎退出码 ${res.code}：${String(tail).slice(0, 300) || '没有输出'}`);
  }

  const out = findOutput(dir);
  if (!out) throw new Error('引擎跑完了，但没找到 PRD.md / 方案.md');

  return {
    dir,
    prd: out.prd,
    plan: out.plan,
    ms: Date.now() - started,
    stdout: (res.stdout || '').slice(-4000),
  };
}

module.exports = { detect, plan, cleanup, ENGINE_OUT };
