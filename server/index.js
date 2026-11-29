'use strict';
/**
 * 产品工厂 · 本地服务（零依赖，Node 18+）
 * 绑定 127.0.0.1，只给本机用。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');

const env = require('./env');
const llm = require('./llm');
const prompts = require('./prompts');
const pipeline = require('./pipeline');
const shell = require('./shell');
const demo = require('./demo');
const handoff = require('./handoff');
const kit = require('./kit');
const jobs = require('./jobs');
const blueprint = require('./blueprint');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/** sid -> spec */
const sessions = new Map();

function newSid() {
  return crypto.randomBytes(6).toString('hex');
}

function persist(sid, spec) {
  try {
    fs.mkdirSync(path.join(DATA, 'sessions'), { recursive: true });
    fs.writeFileSync(path.join(DATA, 'sessions', `${sid}.json`), JSON.stringify(spec), 'utf8');
  } catch (e) {
    console.warn('[warn] 会话落盘失败', e.message);
  }
}

/** 读历史会话：内存优先，其次磁盘 */
function readSession(sid) {
  if (sessions.has(sid)) return sessions.get(sid);
  try {
    const spec = JSON.parse(fs.readFileSync(path.join(DATA, 'sessions', `${sid}.json`), 'utf8'));
    sessions.set(sid, spec);
    return spec;
  } catch (e) {
    return null;
  }
}

function listSessions() {
  const dir = path.join(DATA, 'sessions');
  let files = [];
  try {
    files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  } catch (e) {
    return [];
  }
  const list = [];
  for (const f of files) {
    const spec = readSession(f.replace(/\.json$/, ''));
    if (!spec || !spec.product) continue;
    list.push({
      id: spec.id || f.replace(/\.json$/, ''),
      name: spec.product.name,
      tagline: spec.product.tagline,
      category: spec.product.category,
      pages: (spec.screens || []).length,
      createdAt: spec.createdAt || '',
      requirement: spec.requirement || '',
      usage: spec.usage || null,
    });
  }
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return list;
}

function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('请求体太大'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch (e) {
        reject(new Error('请求不是合法 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function json(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(body);
}

function sseStart(res) {
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
    'x-accel-buffering': 'no',
  });
  res.write(': ok\n\n');
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch (e) {}
  }, 15000);
  res.on('close', () => clearInterval(heartbeat));
  return {
    send(ev) {
      try {
        res.write(`data: ${JSON.stringify(ev)}\n\n`);
      } catch (e) {}
    },
    end() {
      clearInterval(heartbeat);
      try {
        res.end();
      } catch (e) {}
    },
  };
}

function serveStatic(res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.join(PUBLIC, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(PUBLIC)) {
    res.writeHead(403);
    return res.end('forbidden');
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('not found');
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(buf);
  });
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://127.0.0.1');
  const p = url.pathname;

  if (req.method === 'GET' && p === '/api/status') {
    const cfg = env.config;
    return json(res, 200, {
      hasKey: !!cfg.apiKey,
      keyMasked: env.mask(cfg.apiKey),
      model: cfg.model,
      baseUrl: cfg.baseUrl,
    });
  }

  if (req.method === 'POST' && p === '/api/key') {
    const body = await readBody(req);
    const cfg = env.saveKey(body.key);
    const test = await llm.testConnection();
    return json(res, 200, Object.assign({ model: cfg.model, keyMasked: env.mask(cfg.apiKey) }, test));
  }

  if (req.method === 'POST' && p === '/api/test') {
    const r = await llm.testConnection();
    return json(res, 200, r);
  }

  if (req.method === 'POST' && p === '/api/clarify') {
    const body = await readBody(req);
    const requirement = String(body.requirement || '').trim();
    if (!requirement) return json(res, 400, { error: '先说一句要做什么' });
    try {
      const out = await llm.chatJson({
        messages: prompts.clarifyMessages(requirement),
        maxTokens: 600,
        temperature: 0.4,
        timeoutMs: 60000,
      });
      const DIMENSIONS = new Set(['goal', 'user', 'loop', 'external', 'knowledge', 'redline', 'failure', 'metric']);
      const seen = new Set();
      const questions = (Array.isArray(out.questions) ? out.questions : [])
        .filter((q) => q && q.question)
        .map((q) => {
          const dim = String(q.dimension || '').toLowerCase();
          return {
            question: String(q.question),
            options: Array.isArray(q.options) ? q.options.map(String).slice(0, 4) : [],
            recommend: q.recommend ? String(q.recommend) : '',
            dimension: DIMENSIONS.has(dim) ? dim : '',
          };
        })
        .filter((q) => {
          if (!q.dimension) return true;
          if (seen.has(q.dimension)) return false;
          seen.add(q.dimension);
          return true;
        })
        .slice(0, 5);
      return json(res, 200, { questions });
    } catch (e) {
      // 追问失败不该挡住生成
      return json(res, 200, { questions: [], warning: e.message });
    }
  }

  if (req.method === 'POST' && p === '/api/generate') {
    const body = await readBody(req);
    const requirement = String(body.requirement || '').trim();
    if (!requirement) return json(res, 400, { error: '先说一句要做什么' });
    if (!env.config.apiKey) {
      return json(res, 400, { error: '还没有配置 API Key。点右上角「设置模型」粘贴 DeepSeek Key，或先看内置示例。' });
    }

    const job = jobs.create(requirement, Array.isArray(body.answers) ? body.answers : []);
    runGeneration(job, { enrich: body.enrich === true });

    const stream = sseStart(res);
    stream.send({ type: 'job', jobId: job.id });
    job.events.forEach((ev) => stream.send(ev));
    const unsub = jobs.subscribe(job, (ev) => {
      stream.send(ev);
      if (ev.type === 'end') stream.end();
    });
    res.on('close', () => {
      unsub();
      stream.end();
    });
    return;
  }

  if (req.method === 'GET' && /^\/api\/jobs\/[a-f0-9]+\/stream$/.test(p)) {
    const job = jobs.get(p.split('/')[3]);
    if (!job) return json(res, 404, { error: '任务不存在' });
    const stream = sseStart(res);
    job.events.forEach((ev) => stream.send(ev));
    if (job.status !== 'running') {
      stream.end();
      return;
    }
    const unsub = jobs.subscribe(job, (ev) => {
      stream.send(ev);
      if (ev.type === 'end') stream.end();
    });
    res.on('close', () => {
      unsub();
      stream.end();
    });
    return;
  }

  if (req.method === 'GET' && p.startsWith('/api/jobs/')) {
    const job = jobs.get(p.split('/')[3]);
    if (!job) return json(res, 404, { error: '任务不存在' });
    return json(res, 200, {
      id: job.id,
      status: job.status,
      requirement: job.requirement,
      sid: job.sid,
      usage: job.usage,
      error: job.error,
      createdAt: job.createdAt,
    });
  }

  if (req.method === 'POST' && /^\/api\/jobs\/[a-f0-9]+\/cancel$/.test(p)) {
    const job = jobs.get(p.split('/')[3]);
    if (!job) return json(res, 404, { error: '任务不存在' });
    jobs.cancel(job);
    return json(res, 200, { ok: true });
  }

  if (req.method === 'POST' && p === '/api/revise') {
    const body = await readBody(req);
    const spec = readSession(body.sid);
    if (!spec) return json(res, 404, { error: '会话失效了，请重新生成' });
    try {
      const spent = pipeline.newUsage();
      const updated = await pipeline.reviseScreen(spec, body.screenId, String(body.instruction || ''), {
        onUsage: (u) => pipeline.addUsage(spent, u),
      });
      spec.screens = spec.screens.map((s) => (s.id === updated.id ? updated : s));
      const prev = spec.usage || {};
      const cfg = env.config;
      const total = {
        prompt: (prev.prompt || 0) + spent.prompt,
        completion: (prev.completion || 0) + spent.completion,
        total: (prev.total || 0) + spent.total,
        calls: (prev.calls || 0) + spent.calls,
        cost: 0,
      };
      total.cost = (total.prompt / 1e6) * (cfg.priceIn || 0) + (total.completion / 1e6) * (cfg.priceOut || 0);
      spec.usage = total;
      persist(body.sid, spec);
      return json(res, 200, { screen: updated, usage: total });
    } catch (e) {
      return json(res, 500, { error: e.message });
    }
  }

  if (req.method === 'POST' && p === '/api/demo') {
    const body = await readBody(req).catch(() => ({}));
    const kind = body.kind === 'mobile' ? 'mobile' : 'b2b';
    const sid = 'demo-' + kind;
    const spec = JSON.parse(JSON.stringify(kind === 'mobile' ? demo.fitness : demo.workbench));
    spec.id = sid;
    spec.createdAt = new Date().toISOString();
    sessions.set(sid, spec);
    return json(res, 200, { sid, spec });
  }

  if (req.method === 'GET' && p === '/api/engine') {
    const info = await blueprint.detect();
    return json(res, 200, info);
  }

  if (req.method === 'POST' && p === '/api/engine') {
    const body = await readBody(req);
    if (body.path !== undefined) {
      env.setSetting('BLUEPRINT_ENGINE_PATH', String(body.path || '').trim());
    }
    if (body.enable === true) {
      const info = await blueprint.detect();
      env.setSetting('BLUEPRINT_ENGINE', info.ok ? 'on' : 'off');
    } else if (body.enable === false) {
      env.setSetting('BLUEPRINT_ENGINE', 'off');
    }
    return json(res, 200, await blueprint.detect());
  }

  if (req.method === 'GET' && p === '/api/kit') {
    return json(res, 200, kit.inspect(env.config.kitPath));
  }

  if (req.method === 'POST' && p === '/api/kit') {
    const body = await readBody(req);
    const info = kit.inspect(body.path);
    if (!info.valid) return json(res, 400, { error: info.reason, path: info.path });
    env.setSetting('KIT_PATH', info.path);
    return json(res, 200, { path: info.path, valid: true });
  }

  if (req.method === 'POST' && p === '/api/kit/handoff') {
    const body = await readBody(req);
    const spec = readSession(body.sid);
    if (!spec) return json(res, 404, { error: '没有这个会话' });
    const kitPath = body.path || env.config.kitPath;
    try {
      const out = kit.writeIntoKit({ path: kitPath }, spec);
      if (body.path) env.setSetting('KIT_PATH', kit.inspect(kitPath).path || kitPath);
      return json(res, 200, out);
    } catch (e) {
      return json(res, 400, { error: e.message });
    }
  }

  if (req.method === 'POST' && p === '/api/open') {
    const body = await readBody(req);
    const target = String(body.path || '');
    if (!target || !fs.existsSync(target)) return json(res, 400, { error: '目录不存在' });
    exec(`open "${target.replace(/"/g, '')}"`);
    return json(res, 200, { ok: true });
  }

  if (req.method === 'GET' && p === '/api/sessions') {
    return json(res, 200, { sessions: listSessions() });
  }

  if (req.method === 'DELETE' && p.startsWith('/api/session/')) {
    const sid = p.split('/').pop();
    sessions.delete(sid);
    try {
      fs.unlinkSync(path.join(DATA, 'sessions', `${sid}.json`));
    } catch (e) {}
    return json(res, 200, { ok: true });
  }

  if (req.method === 'GET' && p.startsWith('/api/handoff/')) {
    const sid = p.split('/').pop();
    const spec = sessions.get(sid) || readSession(sid);
    if (!spec) return json(res, 404, { error: '没有这个会话' });
    const { zipName, buffer } = handoff.buildHandoff(spec);
    res.writeHead(200, {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="handoff.zip"; filename*=UTF-8''${encodeURIComponent(zipName)}`,
    });
    return res.end(buffer);
  }

  if (req.method === 'GET' && p.startsWith('/api/session/')) {
    const sid = p.split('/').pop();
    const spec = readSession(sid);
    if (!spec) return json(res, 404, { error: '没有这个会话' });
    return json(res, 200, { spec });
  }

  if (req.method === 'GET' && p.startsWith('/api/preview/')) {
    const sid = p.split('/').pop();
    const spec = readSession(sid);
    if (!spec) {
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      return res.end('<h1 style="font:14px sans-serif;padding:24px">原型不存在或服务已重启</h1>');
    }
    const html = shell.buildHtml(spec, { active: url.searchParams.get('screen') || undefined });
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    });
    return res.end(html);
  }

  if (req.method === 'GET' && p.startsWith('/api/export/')) {
    const sid = p.split('/').pop();
    const spec = readSession(sid);
    if (!spec) return json(res, 404, { error: '没有这个会话' });
    const html = shell.buildHtml(spec, {});
    const name = shell.exportFileName(spec);
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'content-disposition': `attachment; filename="prototype.html"; filename*=UTF-8''${encodeURIComponent(name)}`,
    });
    return res.end(html);
  }

  if (p.startsWith('/api/')) return json(res, 404, { error: '没有这个接口' });

  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(res, p);
  return json(res, 405, { error: 'method not allowed' });
}

/** 后台跑一次生成：与 HTTP 连接解耦，页面关掉也继续 */
async function runGeneration(job, opts) {
  opts = opts || {};
  const started = Date.now();
  try {
    let enrichment = '';
    let enrichmentInfo = null;

    if (opts.enrich) {
      const info = await blueprint.detect();
      if (!info.ok) {
        jobs.emit(job, { type: 'warn', message: '没跑成 agent-workshop：' + info.reason });
      } else {
        jobs.emit(job, { type: 'stage', key: 'engine', status: 'run', label: '用 agent-workshop 推方案' });
        try {
          const out = await blueprint.plan(job.requirement, {
            signal: job.controller.signal,
            maxCalls: env.config.blueprintMaxCalls,
          });
          enrichment = [out.plan, out.prd].filter(Boolean).join('\n\n---\n\n');
          enrichmentInfo = {
            source: 'agent-workshop',
            ok: true,
            dir: path.relative(ROOT, out.dir),
            chars: enrichment.length,
            ms: out.ms,
          };
          jobs.emit(job, { type: 'stage', key: 'engine', status: 'done' });
        } catch (e) {
          if (job.cancelled || e.code === 'CANCELLED') throw e;
          enrichmentInfo = { source: 'agent-workshop', ok: false, error: e.message };
          jobs.emit(job, { type: 'stage', key: 'engine', status: 'fail' });
          jobs.emit(job, { type: 'warn', message: '推方案失败，继续生成原型：' + e.message });
        }
      }
    }

    const spec = await pipeline.generate({
      requirement: job.requirement,
      answers: job.answers,
      signal: job.controller.signal,
      enrichment,
      enrichmentInfo,
      emit: (ev) => {
        if (ev.type === 'usage') job.usage = ev.usage;
        jobs.emit(job, ev);
      },
    });
    const sid = newSid();
    spec.id = sid;
    sessions.set(sid, spec);
    persist(sid, spec);
    job.sid = sid;
    jobs.emit(job, { type: 'done', sid, elapsed: Date.now() - started, spec });
    jobs.finish(job, 'done');
  } catch (e) {
    if (job.cancelled || e.code === 'CANCELLED') {
      jobs.emit(job, { type: 'cancelled' });
      jobs.finish(job, 'cancelled');
    } else {
      console.error('[generate]', e.message);
      job.error = e.message;
      jobs.emit(job, { type: 'error', message: e.message });
      jobs.finish(job, 'error', { error: e.message });
    }
  }
}

function createServer() {
  return http.createServer((req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    handle(req, res).catch((e) => {
      console.error('[server]', e);
      if (!res.headersSent) json(res, 500, { error: e.message });
      else try { res.end(); } catch (x) {}
    });
  });
}

function start(port, tries = 0) {
  const server = createServer();
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && tries < 12) {
      start(port + 1, tries + 1);
    } else {
      console.error(e);
      process.exit(1);
    }
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}`;
    const cfg = env.config;
    console.log('');
    console.log('  产品工厂 已启动');
    console.log(`  ${url}`);
    console.log(`  模型：${cfg.model} ${cfg.apiKey ? '（已配置 Key）' : '（未配置 Key，只能看示例）'}`);
    console.log('');
    if (!process.env.NO_OPEN && process.platform === 'darwin') {
      exec(`open "${url}"`);
    }
  });
}

if (require.main === module) {
  start(env.config.port);
}

module.exports = { createServer, start };
