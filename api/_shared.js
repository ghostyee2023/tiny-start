import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

import { normalizeAiBreakdown } from '../src/habit-engine.js';

const model = process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-v4-flash';
const baseUrl = (process.env.DEEPSEEK_BASE_URL?.trim() || 'https://api.deepseek.com').replace(/\/$/, '');
const cookieName = 'tiny_start_credential';
const cookieMaxAge = 12 * 60 * 60;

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

function sessionKey() {
  const secret = process.env.TINY_START_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) return null;
  return createHash('sha256').update(secret).digest();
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

export function isSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

export function setCredentialCookie(response, apiKey) {
  const key = sessionKey();
  if (!key) throw new Error('SESSION_SECRET_MISSING');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()]);
  const token = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
  response.setHeader(
    'Set-Cookie',
    `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${cookieMaxAge}`,
  );
}

export function clearCredentialCookie(response) {
  response.setHeader('Set-Cookie', `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

export function resolveCredential(request) {
  const environmentKey = process.env.DEEPSEEK_API_KEY?.trim();
  const token = parseCookies(request)[cookieName];
  const key = sessionKey();
  if (token && key) {
    try {
      const payload = Buffer.from(token, 'base64url');
      const iv = payload.subarray(0, 12);
      const authTag = payload.subarray(12, 28);
      const encrypted = payload.subarray(28);
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      const apiKey = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
      if (apiKey) return { apiKey, source: 'session' };
    } catch {
      // Invalid or expired cookies fall back to the environment configuration.
    }
  }
  return environmentKey ? { apiKey: environmentKey, source: 'environment' } : null;
}

export function sendJson(response, statusCode, payload) {
  response.setHeader('Cache-Control', 'no-store');
  response.status(statusCode).json(payload);
}

export async function validateDeepSeekKey(apiKey) {
  const response = await fetch(`${baseUrl}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error('KEY_REJECTED');
}

export async function generateBreakdown(goal, apiKey) {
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
    signal: AbortSignal.timeout(30_000),
  });

  const payload = await response.json();
  if (!response.ok) throw new Error(`DeepSeek upstream ${payload?.error?.code || response.status}`);
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('DeepSeek 返回内容为空。');
  return normalizeAiBreakdown(JSON.parse(content), goal, model);
}

export { model };
