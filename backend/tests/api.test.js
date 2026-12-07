import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { after, before, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { config } from '../src/config/env.js';
import { connectDatabase } from '../src/database/connect.js';
import { getUsage } from '../src/services/usageService.js';

let mongo;
let server;
let baseUrl;
let originalFetch;
let nvidiaMode = 'success';
let nvidiaPendingPolls = 0;
let geminiMode = 'success';
let providerTestUser;

const aiResponse = {
  detectedTask: 'Code explanation',
  summary: 'The request was processed by NVIDIA.',
  identifiedProblems: [],
  problems: [],
  explanation: 'This is a test response from the mocked NVIDIA API.',
  suggestedSolution: 'NVIDIA test response.',
  correctedCode: null,
  improvementSuggestions: [],
  needsClarification: false,
  verification: { status: 'not_run', message: 'The suggested code has not been executed.' },
};

function mockNvidiaFetch() {
  originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('generativelanguage.googleapis.com/v1beta/models/')) {
      assert.match(url, /gemini-(3\.6-flash|2\.5-(flash|pro|flash-lite)):generateContent/);
      assert.match(init.headers['x-goog-api-key'], /^test-/);
      if (geminiMode === 'failure') {
        return new Response(JSON.stringify({ error: { message: 'Test outage.' } }), { status: 503 });
      }
      if (geminiMode === 'invalid-json') {
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'not JSON' }] } }] }), { status: 200 });
      }
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ ...aiResponse, summary: 'The request was processed by Gemini.', correctedCode: 'function multiply(a, b) { return a * b; }', problems: [{ line: 2, severity: 'medium', certainty: 'definite', description: 'The expression adds values instead of multiplying them.' }], identifiedProblems: ['The expression adds values instead of multiplying them.'] }) }] } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('integrate.api.nvidia.com/v1/status/')) {
      nvidiaPendingPolls += 1;
      return new Response(JSON.stringify({
        choices: [{ message: { role: 'assistant', content: JSON.stringify(aiResponse) }, finish_reason: 'stop' }],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (!url.includes('integrate.api.nvidia.com/v1/chat/completions')) return originalFetch(input, init);
    await new Promise((resolve) => setTimeout(resolve, 25));
    if (nvidiaMode === 'pending') {
      return new Response('{}', { status: 202, headers: { 'NVCF-REQID': 'mock-pending-request' } });
    }
    if (nvidiaMode === 'failure') {
      return new Response(JSON.stringify({ error: { message: 'Test outage.' } }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { role: 'assistant', content: JSON.stringify(aiResponse) }, finish_reason: 'stop' }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

function request(path, { method = 'GET', body, cookie, origin } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(url, {
      method,
      headers: {
        ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        ...(cookie ? { cookie } : {}),
        ...(origin ? { origin } : {}),
      },
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString();
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: text ? JSON.parse(text) : {},
        });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function register(email) {
  const response = await request('/api/auth/register', {
    method: 'POST',
    origin: 'http://localhost:3000',
    body: { name: 'Test User', email, password: 'CorrectHorse42!', confirmPassword: 'CorrectHorse42!' },
  });
  return { ...response, cookie: response.headers['set-cookie']?.[0]?.split(';')[0] };
}

before(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  config.mongoUri = mongo.getUri();
  config.nvidiaApiKey = 'test-nvidia-key';
  config.geminiApiKey = 'test-gemini-key';
  await connectDatabase();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  mockNvidiaFetch();
}, { timeout: 180_000 });

after(async () => {
  if (originalFetch) globalThis.fetch = originalFetch;
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test('the existing health endpoint remains available', async () => {
  const health = await request('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');
});

test('auth lifecycle hashes credentials and never returns password data', async () => {
  const created = await register('auth@example.test');
  assert.equal(created.status, 201);
  assert.match(created.headers['set-cookie'][0], /HttpOnly/i);
  assert.match(created.headers['set-cookie'][0], /SameSite=Lax/i);
  assert.equal(created.body.data.user.email, 'auth@example.test');
  assert.equal('passwordHash' in created.body.data.user, false);
  assert.equal('password' in created.body.data.user, false);

  const me = await request('/api/auth/me', { cookie: created.cookie });
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.id, created.body.data.user.id);

  const duplicate = await register('auth@example.test');
  assert.equal(duplicate.status, 409);
  const badLogin = await request('/api/auth/login', {
    method: 'POST', body: { email: 'auth@example.test', password: 'WrongPassword42!' },
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await request('/api/auth/login', {
    method: 'POST', body: { email: 'auth@example.test', password: 'CorrectHorse42!' },
  });
  assert.equal(goodLogin.status, 200);
  assert.match(goodLogin.headers['set-cookie'][0], /HttpOnly/i);

  const logout = await request('/api/auth/logout', { method: 'POST', cookie: created.cookie });
  assert.equal(logout.status, 200);
  const clearedCookie = logout.headers['set-cookie']?.[0]?.split(';')[0];
  const signedOut = await request('/api/auth/me', { cookie: clearedCookie });
  assert.equal(signedOut.status, 401);
});

test('mutating routes reject a browser origin that is not configured', async () => {
  const blocked = await request('/api/auth/register', {
    method: 'POST',
    origin: 'https://untrusted.example',
    body: { name: 'Bad Origin', email: 'origin@example.test', password: 'CorrectHorse42!', confirmPassword: 'CorrectHorse42!' },
  });
  assert.equal(blocked.status, 403);
});

test('Gemini requests route through the selected provider and normalize the response', async () => {
  const user = await register('provider-ai@example.test');
  providerTestUser = user;
  const response = await request('/api/agent/ask', {
    method: 'POST', cookie: user.cookie, body: { request: 'Explain this function.', userText: 'Explain this function.', provider: 'gemini', model: 'gemini-2.5-pro', conversationId: 'provider-ai-conversation' },
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.data.summary, 'The request was processed by Gemini.');
  assert.equal(response.body.conversationId, 'provider-ai-conversation');
  assert.equal(response.body.data.problems[0].line, 2);
});

test('Fix Bugs workflow returns corrected code and persists an authenticated conversation', async () => {
  const response = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie,
    body: {
      request: 'Fix the addition operator in this multiply function.', userText: 'Fix this bug.',
      code: 'function multiply(a, b) { return a + b; }', language: 'JavaScript',
      provider: 'gemini', model: 'gemini-2.5-flash', task: 'fix_bugs', conversationId: 'provider-ai-conversation',
    },
  });
  assert.equal(response.status, 200);
  assert.match(response.body.data.correctedCode, /a \* b/);
  assert.equal(response.body.data.verification.status, 'not_run');

  const list = await request('/api/conversations', { cookie: providerTestUser.cookie });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.some((conversation) => conversation.conversationId === 'provider-ai-conversation'));
  const stored = await request('/api/conversations/provider-ai-conversation', { cookie: providerTestUser.cookie });
  assert.equal(stored.status, 200);
  assert.ok(stored.body.data.messages.some((message) => message.role === 'user' && message.code.includes('a + b')));
  assert.ok(stored.body.data.messages.some((message) => message.role === 'assistant' && message.response.correctedCode.includes('a * b')));
});

test('code tasks reject missing code and missing language', async () => {
  const missingCode = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie,
    body: { request: 'Fix bugs.', language: 'JavaScript', task: 'fix_bugs' },
  });
  assert.equal(missingCode.status, 400);
  const missingLanguage = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie,
    body: { request: 'Fix bugs.', code: 'const answer = 1;', task: 'fix_bugs' },
  });
  assert.equal(missingLanguage.status, 400);
});

test('large code input is accepted within the configured request limits', async () => {
  const response = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie,
    body: { request: 'Find bugs.', userText: 'Find bugs.', code: 'const value = 1;\n'.repeat(2_900), language: 'JavaScript', provider: 'gemini', model: 'gemini-2.5-flash', task: 'bug_detection' },
  });
  assert.equal(response.status, 200);
});

test('invalid model JSON fails safely and releases quota', async () => {
  const before = await request('/api/usage', { cookie: providerTestUser.cookie });
  geminiMode = 'invalid-json';
  const response = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie,
    body: { request: 'Fix this.', code: 'const value = 1;', language: 'JavaScript', provider: 'gemini', task: 'fix_bugs' },
  });
  geminiMode = 'success';
  assert.equal(response.status, 502);
  const after = await request('/api/usage', { cookie: providerTestUser.cookie });
  assert.equal(after.body.data.used, before.body.data.used);
  assert.equal(after.body.data.pending, 0);
});

test('selected NVIDIA provider reports a missing key without using another provider', async () => {
  const previousKey = config.nvidiaApiKey;
  config.nvidiaApiKey = '';
  try {
    const response = await request('/api/agent/ask', {
      method: 'POST', cookie: providerTestUser.cookie,
      body: { request: 'Explain this.', provider: 'nvidia', task: 'auto' },
    });
    assert.equal(response.status, 503);
    assert.match(response.body.message, /NVIDIA_API_KEY/);
  } finally {
    config.nvidiaApiKey = previousKey;
  }
});

test('NVIDIA pending inference is polled to a completed response', async () => {
  nvidiaMode = 'pending';
  nvidiaPendingPolls = 0;
  const response = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie,
    body: { request: 'Explain this function.', provider: 'nvidia', task: 'auto' },
  });
  nvidiaMode = 'success';
  assert.equal(response.status, 200);
  assert.equal(nvidiaPendingPolls, 1);
});

test('unsupported models are rejected for the selected provider', async () => {
  const response = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie, body: { request: 'Explain this function.', provider: 'gemini', model: 'meta/llama3' },
  });
  assert.equal(response.status, 400);
  assert.match(response.body.message, /Model is not supported/);
});

test('unsupported AI providers are rejected before reserving usage', async () => {
  const response = await request('/api/agent/ask', {
    method: 'POST', cookie: providerTestUser.cookie, body: { request: 'Explain this function.', provider: 'openai' },
  });
  assert.equal(response.status, 400);
  assert.match(response.body.message, /Provider must be either/);
});

test('twenty concurrent successful AI requests are allowed, a twenty-first is rejected, and users have separate quotas', async () => {
  nvidiaMode = 'success';
  const firstUser = await register('quota-one@example.test');
  assert.equal(firstUser.status, 201);

  const attempts = await Promise.all(Array.from({ length: 21 }, () => request('/api/agent/ask', {
    method: 'POST',
    cookie: firstUser.cookie,
    body: { request: 'Explain this function.', provider: 'nvidia' },
  })));
  assert.equal(attempts.filter((item) => item.status === 200).length, 20);
  assert.equal(attempts.filter((item) => item.status === 429).length, 1);
  assert.equal(attempts.find((item) => item.status === 200).body.usage.limit, 20);
  const firstUsage = await request('/api/usage', { cookie: firstUser.cookie });
  assert.equal(firstUsage.body.data.used, 20);
  assert.equal(firstUsage.body.data.remaining, 0);

  const secondUser = await register('quota-two@example.test');
  const independentUsage = await request('/api/usage', { cookie: secondUser.cookie });
  assert.equal(independentUsage.body.data.used, 0);
  assert.equal(independentUsage.body.data.remaining, 20);
});

test('failed NVIDIA requests release their reservation and do not consume quota', async () => {
  nvidiaMode = 'failure';
  const user = await register('failed-ai@example.test');
  const failed = await request('/api/agent/ask', {
    method: 'POST', cookie: user.cookie, body: { request: 'Explain this error.', provider: 'nvidia' },
  });
  assert.equal(failed.status, 503);

  const usage = await request('/api/usage', { cookie: user.cookie });
  assert.equal(usage.body.data.used, 0);
  assert.equal(usage.body.data.pending, 0);
  assert.equal(usage.body.data.remaining, 20);
  nvidiaMode = 'success';
});

test('usage is isolated by UTC date key', async () => {
  const user = await register('date-reset@example.test');
  const historical = await getUsage(user.body.data.user.id, '2000-01-01');
  assert.equal(historical.used, 0);
  assert.equal(historical.date, '2000-01-01');
  assert.match(historical.resetsAt, /^2000-01-02T00:00:00\.000Z$/);
});
