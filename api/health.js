import { model, resolveCredential, sendJson } from './_shared.js';

export default function handler(request, response) {
  if (request.method !== 'GET') return sendJson(response, 405, { error: '只支持 GET 请求。' });
  const credential = resolveCredential(request);
  return sendJson(response, 200, {
    aiConfigured: Boolean(credential),
    provider: 'deepseek',
    model: credential ? model : null,
    source: credential?.source || null,
  });
}
