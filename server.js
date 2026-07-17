import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

import { normalizeAiBreakdown } from './src/habit-engine.js';

const root = fileURLToPath(new URL('.', import.meta.url));
try {
  loadEnvFile(join(root, '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const isProduction = process.argv.includes('--production');
const port = Number(process.env.PORT || 5173);
const host = process.env.HOST || '0.0.0.0';
const environmentApiKey = process.env.DEEPSEEK_API_KEY?.trim();
const model = process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-v4-flash';
const baseUrl = (process.env.DEEPSEEK_BASE_URL?.trim() || 'https://api.deepseek.com').replace(/\/$/, '');
const requestWindows = new Map();
const sessionCredentials = new Map();
const sessionTtl = 12 * 60 * 60 * 1000;

const systemPrompt = `你是一个行动拆解器。用户会输入一件迟迟没有推进的事，你要把它拆成今天可以直接勾选的 3 到 5 个动作。

成功标准：
- 先理解用户真正想得到的可观察结果，不复述空泛目标。
- 第一步必须是无需继续规划、两分钟内可以完成的物理动作。
- 每一步只包含一个主要动词和一个明确对象，能清楚判断是否完成。
- 动作按真实依赖顺序排列，后一步建立在前一步已经发生的基础上。
- 后续单步通常控制在 2 到 10 分钟；大任务只拆“开头这一轮”，不假装一次做完。
- 避免“准备一下、想一想、规划一下、推进、优化、处理”等无法直接勾选的模糊表达；如果必须使用，要写清具体对象和完成边界。
- 不编造用户拥有的材料、账号、设备、人脉或时间。信息不足时只做最小、常识性的假设。
- 文案短、自然、具体，不教育用户，不引用书名，不使用感叹号。

只输出一个合法 JSON 对象，不要输出 Markdown。必须包含：
{
  "typeLabel": "2 到 12 字的任务类型",
  "summary": "8 到 100 字的拆解判断",
  "difficulty": "较低、 中等、偏高三选一",
  "clarity": "清楚、需少量假设、较模糊三选一",
  "todayStandard": "2 到 24 字的最低完成标准",
  "risk": "4 到 60 字的一个主要风险",
  "sequenceMode": "ordered 或 flexible。只有后一步依赖前一步时才用 ordered，彼此独立时必须用 flexible",
  "sequenceReason": "4 到 60 字，解释为什么需要按顺序或可以自由选择",
  "nextSteps": ["全部完成后可以继续推进的 2 到 3 个可选动作，每项不超过 40 字"],
  "items": [
    {
      "title": "2 到 32 字的可勾选动作",
      "note": "4 到 60 字的完成边界",
      "analysis": "4 到 60 字，说明这一步消除什么阻力",
      "effort": "2 到 12 字的预计时间"
    }
  ]
}`;

function sendJson(response, statusCode, payload, extraHeaders = {}) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 16_384) throw new Error('请求内容过长。');
  }
  return JSON.parse(body || '{}');
}

function withinRateLimit(request) {
  const key = request.socket.remoteAddress || 'local';
  const now = Date.now();
  const recent = (requestWindows.get(key) || []).filter((time) => now - time < 10 * 60 * 1000);
  if (recent.length >= 20) return false;
  recent.push(now);
  requestWindows.set(key, recent);
  return true;
}

function parseCookies(request) {
  return Object.fromEntries(
    String(request.headers.cookie || '')
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separator = part.indexOf('=');
        return separator === -1
          ? [part, '']
          : [part.slice(0, separator), decodeURIComponent(part.slice(separator + 1))];
      }),
  );
}

function getSessionCredential(request) {
  const sessionId = parseCookies(request).tiny_start_session;
  if (!sessionId) return null;
  const credential = sessionCredentials.get(sessionId);
  if (!credential) return null;
  if (Date.now() - credential.lastUsed > sessionTtl) {
    sessionCredentials.delete(sessionId);
    return null;
  }
  credential.lastUsed = Date.now();
  return { apiKey: credential.apiKey, source: 'session', sessionId };
}

function resolveCredential(request) {
  return (
    getSessionCredential(request) ||
    (environmentApiKey ? { apiKey: environmentApiKey, source: 'environment', sessionId: null } : null)
  );
}

function createSessionCookie(sessionId, maxAge) {
  const parts = [
    `tiny_start_session=${encodeURIComponent(sessionId)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
  ];
  if (typeof maxAge === 'number') parts.push(`Max-Age=${maxAge}`);
  return parts.join('; ');
}

function isSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

async function validateDeepSeekKey(apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('KEY_REJECTED');
  } finally {
    clearTimeout(timeout);
  }
}

async function generateBreakdown(goal, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `请拆解这件事：${goal}` },
        ],
        response_format: { type: 'json_object' },
        thinking: { type: 'disabled' },
        max_tokens: 1200,
      }),
      signal: controller.signal,
    });

    const payload = await response.json();
    if (!response.ok) {
      const upstreamCode = payload?.error?.code || response.status;
      throw new Error(`DeepSeek upstream ${upstreamCode}`);
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('DeepSeek 返回内容为空。');
    return normalizeAiBreakdown(JSON.parse(content), goal, model);
  } finally {
    clearTimeout(timeout);
  }
}

async function handleSettings(request, response) {
  if (request.url !== '/api/settings/deepseek') return false;
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: '请求来源无效。' });
    return true;
  }

  if (request.method === 'POST') {
    try {
      const body = await readJson(request);
      const apiKey = String(body.apiKey || '').trim();
      if (apiKey.length < 16 || apiKey.length > 256) {
        sendJson(response, 400, { error: '请输入有效的 DeepSeek API Key。' });
        return true;
      }

      await validateDeepSeekKey(apiKey);
      const oldSession = getSessionCredential(request);
      if (oldSession?.sessionId) sessionCredentials.delete(oldSession.sessionId);
      const sessionId = randomBytes(24).toString('base64url');
      sessionCredentials.set(sessionId, { apiKey, lastUsed: Date.now() });
      sendJson(
        response,
        200,
        { configured: true, provider: 'deepseek', model },
        { 'Set-Cookie': createSessionCookie(sessionId) },
      );
    } catch (error) {
      const timedOut = error?.name === 'AbortError';
      sendJson(response, timedOut ? 504 : 401, {
        error: timedOut ? '连接 DeepSeek 超时，请稍后再试。' : 'Key 验证失败，请检查后重试。',
      });
    }
    return true;
  }

  if (request.method === 'DELETE') {
    const credential = getSessionCredential(request);
    if (credential?.sessionId) sessionCredentials.delete(credential.sessionId);
    sendJson(
      response,
      200,
      { configured: Boolean(environmentApiKey), provider: 'deepseek', model },
      { 'Set-Cookie': createSessionCookie('', 0) },
    );
    return true;
  }

  sendJson(response, 405, { error: '不支持这个请求。' });
  return true;
}

async function handleApi(request, response) {
  if (await handleSettings(request, response)) return true;

  if (request.url === '/api/health' && request.method === 'GET') {
    const credential = resolveCredential(request);
    sendJson(response, 200, {
      aiConfigured: Boolean(credential),
      provider: 'deepseek',
      model: credential ? model : null,
      source: credential?.source || null,
    });
    return true;
  }

  if (request.url !== '/api/breakdown') return false;
  if (request.method !== 'POST') {
    sendJson(response, 405, { error: '只支持 POST 请求。' });
    return true;
  }
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: '请求来源无效。' });
    return true;
  }
  if (!withinRateLimit(request)) {
    sendJson(response, 429, { error: '请求太频繁，请稍后再试。' });
    return true;
  }

  const credential = resolveCredential(request);
  if (!credential) {
    sendJson(response, 503, { error: 'DeepSeek 尚未配置。', code: 'AI_NOT_CONFIGURED' });
    return true;
  }

  try {
    const body = await readJson(request);
    const goal = String(body.goal || '').replace(/\s+/g, ' ').trim();
    if (goal.length < 2 || goal.length > 120) {
      sendJson(response, 400, { error: '请输入 2 到 120 个字的具体任务。' });
      return true;
    }

    const breakdown = await generateBreakdown(goal, credential.apiKey);
    sendJson(response, 200, { breakdown });
  } catch (error) {
    const timedOut = error?.name === 'AbortError';
    console.error(`[DeepSeek breakdown] ${timedOut ? 'timeout' : error.message}`);
    sendJson(response, 502, {
      error: timedOut ? 'DeepSeek 拆解超时。' : 'DeepSeek 暂时没有完成拆解。',
      code: timedOut ? 'AI_TIMEOUT' : 'AI_FAILED',
    });
  }
  return true;
}

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

async function serveProduction(request, response) {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const requested = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const safePath = normalize(requested).replace(/^(\.\.(\\|\/|$))+/, '');
  let filePath = join(root, 'dist', safePath);

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = join(filePath, 'index.html');
    const content = await readFile(filePath);
    response.writeHead(200, { 'Content-Type': mimeTypes[extname(filePath)] || 'application/octet-stream' });
    response.end(content);
  } catch {
    const content = await readFile(join(root, 'dist', 'index.html'));
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(content);
  }
}

let vite;
if (!isProduction) {
  const { createServer: createViteServer } = await import('vite');
  vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
}

const server = createServer(async (request, response) => {
  if (await handleApi(request, response)) return;
  if (vite) {
    vite.middlewares(request, response, (error) => {
      if (error) sendJson(response, 500, { error: '页面加载失败。' });
    });
    return;
  }
  await serveProduction(request, response);
});

server.listen(port, host, () => {
  console.log(`Tiny Start: http://localhost:${port}/`);
  console.log(`DeepSeek: ${environmentApiKey ? `${model} environment key ready` : 'waiting for page configuration'}`);
});
