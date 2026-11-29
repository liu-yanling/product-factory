'use strict';
/**
 * 模型调用层：OpenAI 兼容协议（DeepSeek 默认），支持流式、JSON 模式、重试。
 */
const env = require('./env');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function headers(key) {
  return {
    'content-type': 'application/json',
    authorization: `Bearer ${key}`,
  };
}

function apiError(status, body) {
  let msg = body;
  try {
    const j = JSON.parse(body);
    msg = (j.error && (j.error.message || j.error.type)) || j.message || body;
  } catch (e) {}
  const err = new Error(`模型接口 ${status}：${String(msg).slice(0, 300)}`);
  err.status = status;
  return err;
}

/**
 * @param {object} o
 * @param {Array} o.messages
 * @param {number} [o.temperature]
 * @param {number} [o.maxTokens]
 * @param {boolean} [o.json] 使用 response_format=json_object
 * @param {(text:string)=>void} [o.onDelta] 传入则使用流式
 * @param {number} [o.timeoutMs]
 */
async function chat(o) {
  const cfg = env.config;
  if (!cfg.apiKey) {
    const e = new Error('还没有配置 API Key');
    e.code = 'NO_KEY';
    throw e;
  }

  const body = {
    model: cfg.model,
    messages: o.messages,
    temperature: o.temperature == null ? 0.6 : o.temperature,
    max_tokens: o.maxTokens || 4096,
    stream: !!o.onDelta,
  };
  if (o.onDelta) body.stream_options = { include_usage: true };
  if (o.json) {
    body.response_format = { type: 'json_object' };
    body.temperature = o.temperature == null ? 0.2 : o.temperature;
  }

  const timeoutMs = o.timeoutMs || 240000;
  let lastErr = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    if (o.signal) {
      if (o.signal.aborted) {
        clearTimeout(timer);
        const err = new Error('已取消');
        err.code = 'CANCELLED';
        throw err;
      }
      o.signal.addEventListener('abort', () => ctrl.abort(), { once: true });
    }
    try {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: headers(cfg.apiKey),
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const text = await res.text();
        const err = apiError(res.status, text);
        // 某些模型不支持 JSON 模式：去掉后重试一次
        if (o.json && res.status === 400 && /response_format|json/i.test(text)) {
          delete body.response_format;
          continue;
        }
        if (res.status === 401 || res.status === 403) throw err;
        lastErr = err;
        await sleep(900);
        continue;
      }
      if (!o.onDelta) {
        const data = await res.json();
        const choice = (data.choices && data.choices[0]) || {};
        const text = (choice.message && choice.message.content) || '';
        if (o.onFinish) o.onFinish(choice.finish_reason || '');
        if (o.onUsage && data.usage) o.onUsage(data.usage);
        return text;
      }
      return await readStream(res, o.onDelta, o.onFinish);
    } catch (e) {
      if (e.status === 401 || e.status === 403) throw e;
      lastErr = e;
      if (attempt === 0) await sleep(700);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('模型调用失败');
}

async function readStream(res, onDelta, onFinish) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let full = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      let chunk;
      try {
        chunk = JSON.parse(payload);
      } catch (e) {
        continue;
      }
      if (chunk.error) throw new Error(chunk.error.message || '流式输出出错');
      const choice = (chunk.choices && chunk.choices[0]) || {};
      const delta = choice.delta || {};
      if (delta.content) {
        full += delta.content;
        onDelta(delta.content);
      }
      if (choice.finish_reason && onFinish) onFinish(choice.finish_reason);
    }
  }
  return full;
}

function extractJson(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const start = s.search(/[[{]/);
  if (start < 0) throw new Error('模型没有返回 JSON');
  const open = s[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) {
        const raw = s.slice(start, i + 1);
        try {
          return JSON.parse(raw);
        } catch (e) {
          throw new Error('模型返回的 JSON 解析失败');
        }
      }
    }
  }
  throw new Error('模型返回的 JSON 不完整');
}

async function chatJson(o) {
  const text = await chat(Object.assign({}, o, { json: true }));
  try {
    return extractJson(text);
  } catch (e) {
    // 兜底：再要一次「只输出 JSON」
    const retry = await chat(
      Object.assign({}, o, {
        json: false,
        temperature: 0,
        messages: o.messages.concat([
          { role: 'user', content: '只输出合法的 JSON，不要任何解释、不要 markdown 代码块。' },
        ]),
      })
    );
    return extractJson(retry);
  }
}

/** 测连通：/models 不通就发一个最小的 chat 请求 */
async function testConnection() {
  const cfg = env.config;
  if (!cfg.apiKey) return { ok: false, error: '还没有配置 API Key' };
  try {
    const res = await fetch(`${cfg.baseUrl}/models`, {
      headers: { authorization: `Bearer ${cfg.apiKey}` },
    });
    if (res.ok) return { ok: true, model: cfg.model };
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'Key 无效或没有权限' };
    }
  } catch (e) {}
  try {
    await chat({
      messages: [{ role: 'user', content: '回复 ok' }],
      maxTokens: 8,
      temperature: 0,
      timeoutMs: 30000,
    });
    return { ok: true, model: cfg.model };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

module.exports = { chat, chatJson, extractJson, testConnection, sleep };
