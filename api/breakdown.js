import { generateBreakdown, isSameOrigin, resolveCredential, sendJson } from './_shared.js';

export default async function handler(request, response) {
  if (request.method !== 'POST') return sendJson(response, 405, { error: '只支持 POST 请求。' });
  if (!isSameOrigin(request)) return sendJson(response, 403, { error: '请求来源无效。' });

  const credential = resolveCredential(request);
  if (!credential) {
    return sendJson(response, 503, { error: 'DeepSeek 尚未配置。', code: 'AI_NOT_CONFIGURED' });
  }

  const goal = String(request.body?.goal || '').trim();
  if (goal.length < 2 || goal.length > 500) {
    return sendJson(response, 400, { error: '请输入 2 到 500 个字的事情。' });
  }

  try {
    const breakdown = await generateBreakdown(goal, credential.apiKey);
    return sendJson(response, 200, breakdown);
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return sendJson(response, timedOut ? 504 : 502, {
      error: timedOut ? 'AI 拆解超时，请稍后再试。' : 'AI 拆解暂时失败，请稍后再试。',
    });
  }
}
