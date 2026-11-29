'use strict';
/**
 * 极简配置：读项目根目录的 .env，允许在页面上保存 Key。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');

function parseEnv(text) {
  const out = {};
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 0) continue;
    const key = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function readEnvFile() {
  try {
    return parseEnv(fs.readFileSync(ENV_PATH, 'utf8'));
  } catch (e) {
    return {};
  }
}

let fileEnv = readEnvFile();

function pick(key, fallback) {
  if (fileEnv[key]) return fileEnv[key];
  if (process.env[key]) return process.env[key];
  return fallback;
}

function load() {
  const base = (pick('LLM_BASE_URL', 'https://api.deepseek.com') || '').replace(/\/+$/, '');
  return {
    port: Number(pick('PORT', 7788)),
    apiKey: pick('DEEPSEEK_API_KEY', ''),
    baseUrl: base,
    model: pick('LLM_MODEL', 'deepseek-chat'),
    kitPath: pick('KIT_PATH', ''),
    // L3：agent-workshop 引擎（可选）
    blueprintEngine: pick('BLUEPRINT_ENGINE', 'off'),
    blueprintEnginePath: pick('BLUEPRINT_ENGINE_PATH', ''),
    blueprintPython: pick('BLUEPRINT_PYTHON', ''),
    blueprintMaxCalls: Number(pick('BLUEPRINT_MAX_CALLS', 12)),
    blueprintTimeout: Number(pick('BLUEPRINT_TIMEOUT', 300)),
    // 估算用：每百万 token 的价格（元）。默认按 DeepSeek 官方价，实际以账单为准。
    priceIn: Number(pick('PRICE_IN_PER_M', 2)),
    priceOut: Number(pick('PRICE_OUT_PER_M', 8)),
    root: ROOT,
    envPath: ENV_PATH,
  };
}

let config = load();

function reload() {
  fileEnv = readEnvFile();
  config = load();
  return config;
}

function setSetting(name, value) {
  const clean = String(value || '').trim();
  let text = '';
  try {
    text = fs.readFileSync(ENV_PATH, 'utf8');
  } catch (e) {
    text = '';
  }
  const lines = text.split(/\r?\n/);
  const re = new RegExp('^\\s*' + name + '\\s*=');
  let found = false;
  const next = lines.map((line) => {
    if (re.test(line)) {
      found = true;
      return `${name}=${clean}`;
    }
    return line;
  });
  if (!found) next.push(`${name}=${clean}`);
  fs.writeFileSync(ENV_PATH, next.join('\n').replace(/\n+$/, '') + '\n', 'utf8');
  return reload();
}

function saveKey(key) {
  const clean = String(key || '').trim();
  if (!clean) throw new Error('Key 不能为空');
  return setSetting('DEEPSEEK_API_KEY', clean);
}

function mask(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••';
  return key.slice(0, 4) + '••••' + key.slice(-4);
}

module.exports = {
  get config() {
    return config;
  },
  saveKey,
  setSetting,
  reload,
  mask,
  ROOT,
  ENV_PATH,
};
