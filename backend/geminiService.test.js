const test = require('node:test');
const assert = require('node:assert/strict');
const { callGemini } = require('./services/geminiService');

const cases = [
  ['Dự án không có gói miễn phí', 'The Gemini API free tier is not available for this project.', 503, /không cấp gói Gemini miễn phí/],
  ['Dự án cần xác minh', 'FREE_TIER_VERIFICATION_REQUIRED', 503, /Verify project/],
  ['Key thiếu quyền', 'Permission denied', 502, /không có quyền/],
];

for (const [name, message, statusCode, expected] of cases) {
  test(name, async t => {
    const original = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-only';
    t.after(() => {
      if (original === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = original;
    });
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
