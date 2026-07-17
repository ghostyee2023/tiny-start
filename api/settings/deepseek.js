import {
  clearCredentialCookie,
  isSameOrigin,
  model,
  resolveCredential,
  sendJson,
  setCredentialCookie,
  validateDeepSeekKey,
} from '../_shared.js';

export default async function handler(request, response) {
  if (!isSameOrigin(request)) return sendJson(response, 403, { error: '请求来源无效。' });

  if (request.method === 'POST') {
    const apiKey = String(request.body?.apiKey || '').trim();
    if (apiKey.length < 16 || apiKey.length > 256) {
      return sendJson(response, 400, { error: '请输入有效的 DeepSeek API Key。' });
    }
    try {
      await validateDeepSeekKey(apiKey);
      setCredentialCookie(response, apiKey);
      return sendJson(response, 200, { configured: true, provider: 'deepseek', model });
    } catch (error) {
      if (error.message === 'SESSION_SECRET_MISSING') {
        return sendJson(response, 503, { error: '部署环境尚未完成安全配置。' });
      }
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      return sendJson(response, timedOut ? 504 : 401, {
        error: timedOut ? '连接 DeepSeek 超时，请稍后再试。' : 'Key 验证失败，请检查后重试。',
      });
    }
  }

  if (request.method === 'DELETE') {
    clearCredentialCookie(response);
    const environmentConfigured = Boolean(process.env.DEEPSEEK_API_KEY?.trim());
    return sendJson(response, 200, { configured: environmentConfigured, provider: 'deepseek', model });
  }

  return sendJson(response, 405, { error: '不支持这个请求。' });
}
