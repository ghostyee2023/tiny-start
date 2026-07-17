import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';

function listen(server, port = 0) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

async function getFreePort() {
  const server = createServer();
  const port = await listen(server);
  await close(server);
  return port;
}

function waitForReady(child) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('测试服务启动超时')), 8_000);
    child.stdout.on('data', (chunk) => {
      if (!String(chunk).includes('Tiny Start:')) return;
      clearTimeout(timeout);
      resolve();
    });
    child.once('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`测试服务提前退出：${code}`));
    });
  });
}

test('页面配置 DeepSeek Key 后可完成结构化拆解', async () => {
  const received = [];
  const mockDeepSeek = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    received.push({
      method: request.method,
      url: request.url,
      authorization: request.headers.authorization,
      body: body ? JSON.parse(body) : null,
    });

    if (request.method === 'GET' && request.url === '/models') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ data: [{ id: 'test-model' }] }));
      return;
    }

    const modelOutput = {
      typeLabel: '方案写作',
      summary: '先进入文档，再写出一个足够粗糙的结构。',
      difficulty: '偏高',
      clarity: '需少量假设',
      todayStandard: '完成第 1 项',
      risk: '继续查资料而不进入真实写作。',
      sequenceMode: 'ordered',
      sequenceReason: '先进入文档并确定结构，才能继续写正文。',
      nextSteps: ['补出第一段正文', '为核心观点补一个证据', '列出下一轮修改清单'],
      items: [
        { title: '打开方案文档', note: '停在正文第一页。', analysis: '消除寻找入口的阻力。', effort: '1 分钟' },
        { title: '写下临时标题', note: '只表达方案主题。', analysis: '让空白页面出现方向。', effort: '1 分钟' },
        { title: '列出三个要点', note: '每点只写一个短句。', analysis: '把脑内信息变成结构。', effort: '3 分钟' },
      ],
    };

    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        choices: [{ message: { role: 'assistant', content: JSON.stringify(modelOutput) } }],
      }),
    );
  });

  const mockPort = await listen(mockDeepSeek);
  const appPort = await getFreePort();
  const child = spawn(process.execPath, ['server.js', '--production'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(appPort),
      DEEPSEEK_API_KEY: '',
      DEEPSEEK_MODEL: 'test-model',
      DEEPSEEK_BASE_URL: `http://127.0.0.1:${mockPort}`,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForReady(child);

    const settingsResponse = await fetch(`http://127.0.0.1:${appPort}/api/settings/deepseek`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: 'sk-test-key-for-integration' }),
    });
    const cookie = settingsResponse.headers.get('set-cookie')?.split(';')[0];
    assert.equal(settingsResponse.status, 200);
    assert.match(cookie, /^tiny_start_session=/);

    const breakdownResponse = await fetch(`http://127.0.0.1:${appPort}/api/breakdown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ goal: '把客户方案第一版写出来' }),
    });
    const payload = await breakdownResponse.json();
    const completionRequest = received.find((item) => item.url === '/chat/completions');

    assert.equal(breakdownResponse.status, 200);
    assert.equal(payload.breakdown.source, 'ai');
    assert.equal(payload.breakdown.items.length, 3);
    assert.equal(received[0].url, '/models');
    assert.equal(received[0].authorization, 'Bearer sk-test-key-for-integration');
    assert.equal(completionRequest.authorization, 'Bearer sk-test-key-for-integration');
    assert.equal(completionRequest.body.response_format.type, 'json_object');
    assert.equal(completionRequest.body.thinking.type, 'disabled');
    assert.equal(completionRequest.body.model, 'test-model');

    const removeResponse = await fetch(`http://127.0.0.1:${appPort}/api/settings/deepseek`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    });
    assert.equal(removeResponse.status, 200);
  } finally {
    child.kill();
    await close(mockDeepSeek);
  }
});
