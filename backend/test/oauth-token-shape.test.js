import test from "node:test";
import assert from "node:assert/strict";
import { createOfficialClient } from "../official-client.js";

const jsonResponse = (payload) => new Response(JSON.stringify(payload), {
  status: 200,
  headers: { "content-type": "application/json" },
});

// 知乎实测：/access_token 成功时业务字段 code=20000，token 包在 data 里。
// 之前把它当业务错误映射成 api_error，线上表现为「回调成功但换登录态失败」。
test("token 成功体 {code:20000, data:{access_token}} 能取出 access_token", async () => {
  const client = createOfficialClient({
    accessSecret: "x".repeat(24),
    fetchImpl: async () => jsonResponse({
      code: 20000,
      data: { access_token: "tok-wrapped", token_type: "Bearer", expires_in: 3600 },
    }),
    timeoutMs: 2000,
  });
  const out = await client.exchangeOAuthCode({ code: "abc", appId: "1290", appKey: "k" });
  assert.equal(out.accessToken, "tok-wrapped");
  assert.equal(out.expiresIn, 3600);
});

test("业务错误码（非 20000）依旧是失败，不会被当成 token", async () => {
  const client = createOfficialClient({
    accessSecret: "x".repeat(24),
    fetchImpl: async () => jsonResponse({ code: 20001, data: "Access denied: not exists" }),
    timeoutMs: 2000,
  });
  await assert.rejects(
    () => client.exchangeOAuthCode({ code: "abc", appId: "1290", appKey: "k" }),
    (error) => error.reason === "auth_error",
  );
});

test("扁平的成功体（无 code、access_token 在顶层）仍然可用", async () => {
  const client = createOfficialClient({
    accessSecret: "x".repeat(24),
    fetchImpl: async () => jsonResponse({ access_token: "tok-flat", token_type: "Bearer", expires_in: 1800 }),
    timeoutMs: 2000,
  });
  const out = await client.exchangeOAuthCode({ code: "abc", appId: "1290", appKey: "k" });
  assert.equal(out.accessToken, "tok-flat");
});
