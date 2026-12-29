const test = require('node:test');
const assert = require('node:assert/strict');
const { callGemini } = require('./services/geminiService');

test.beforeEach(t => {
  const original = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only';
  t.after(() => {
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
  });
});

const cases = [
  ['Dự án không có gói miễn phí', 'The Gemini API free tier is not available for this project.', 503, /không cấp gói Gemini miễn phí/],
  ['Dự án cần xác minh', 'FREE_TIER_VERIFICATION_REQUIRED', 503, /Verify project/],
  ['Key thiếu quyền', 'Permission denied', 502, /không có quyền/],
];

for (const [name, message, statusCode, expected] of cases) {
  test(name, async t => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({
      error: { code: 403, status: 'PERMISSION_DENIED', message: message + ' private-details' },
    }, { status: 403 }));

    await assert.rejects(callGemini({ prompt: 'test' }), error => {
      assert.equal(error.statusCode, statusCode);
      assert.match(error.message, expected);
      assert.doesNotMatch(error.message, /private-details/);
      return true;
    });
  });
}

test('Mất kết nối Gemini không gửi lại yêu cầu và lần gọi tiếp theo vẫn thành công', async t => {
  const request = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.ok(options.signal);
    throw new TypeError('fetch failed', {
      cause: Object.assign(new Error('private-details'), { code: 'ECONNRESET' }),
    });
  });
  await assert.rejects(callGemini({ prompt: 'test', json: true }), {
    statusCode: 502, geminiCode: 'ECONNRESET', message: /bị ngắt/,
  });
  assert.equal(request.mock.callCount(), 1);
  request.mock.mockImplementation(async () => Response.json({
    candidates: [{ content: { role: 'model', parts: [{ text: 'OK' }] } }],
  }));
  assert.equal(await callGemini({ prompt: 'test' }), 'OK');
});

test('Hết thời gian chờ Gemini trả 504', async t => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new DOMException('private-details', 'AbortError');
  });
  await assert.rejects(callGemini({ prompt: 'test' }), {
    statusCode: 504, geminiCode: 'AbortError', message: /quá chậm/,
  });
});

test('Gemini quá tải trả 503 và không để lộ nội dung chẩn đoán', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('private-details', { status: 503 }));
  await assert.rejects(callGemini({ prompt: 'test' }), err => {
    assert.equal(err.statusCode, 503);
    assert.equal(err.geminiCode, 503);
    assert.doesNotMatch(err.message, /private-details/);
    return true;
  });
});
