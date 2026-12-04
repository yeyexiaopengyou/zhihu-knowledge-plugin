import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatModelClient, readModelConfig, AutomaticQuestionnaireService } from './model-api.js';
import { TopicContextService, Repository } from './core.js';
import { ManualModelProvider } from './manual.js';
import { createContextServer } from './server.js';
const config = { apiKey: 'test-secret-never-expose', baseUrl: 'https://developer.zhihu.com/v1', model: 'zhida-fast-1p5', timeoutMs: 1000 };
const response = (content, extra = {}) => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }], usage: { total_tokens: 99 }, ...extra }));
test('只读最终密钥来源，固定官方域名，忽略旧DeepSeek配置', () => {
  const c = readModelConfig({ DEEPSEEK_API_KEY: 'old-key', DEEPSEEK_BASE_URL: 'https://old.example', DEEPSEEK_MODEL: 'old-model' }, { readSecret: () => '' }); assert.equal(c.model, 'zhida-fast-1p5'); assert.equal(c.apiKey, ''); assert.equal(c.baseUrl, 'https://developer.zhihu.com/v1');
  for (const env of [{ ZHIDA_MODEL: 'unknown' }, { ZHIDA_TIMEOUT_MS: '0' }]) assert.throws(() => readModelConfig(env, { readSecret: () => '' }));
});
test('请求协议、JSON模式、凭据仅在请求头，输出只包含受控元数据', async () => {
  const client = createChatModelClient({ config, async fetchImpl(url, options) {
    assert.equal(url, 'https://developer.zhihu.com/v1/chat/completions'); assert.equal(options.redirect, 'error'); assert.equal(options.headers.Authorization, 'Bearer '+config.apiKey); assert.match(options.headers['X-Request-Timestamp'], /^\d+$/);
    const body = JSON.parse(options.body); assert.equal(body.model, 'zhida-fast-1p5'); assert.deepEqual(Object.keys(body).sort(), ['messages','model','stream']); assert.equal(body.stream, false); assert.ok(!options.body.includes(config.apiKey));
    return response({ ok: true });
  } });
  assert.equal((await client.generate('只输出JSON')).output.ok, true); assert.ok(!JSON.stringify(client.info()).includes(config.apiKey));
});
test('未配置密钥不发请求；服务异常不泄露上游报错或密钥', async () => {
  let calls = 0; const missing = createChatModelClient({ config: { ...config, apiKey: '' }, fetchImpl() { calls++; } });
  await assert.rejects(missing.generate('json'), { code: 'model_not_configured' }); assert.equal(calls, 0);
  for (const status of [401, 402, 429, 500]) {
    const c = createChatModelClient({ config, async fetchImpl() { return new Response(config.apiKey, { status }); } });
    await assert.rejects(c.generate('json'), e => e.code === 'model_http_'+status && !e.message.includes(config.apiKey));
  }
});
test('空白、截断、坏JSON和超大响应均拒绝，服务端检索报告交给契约校验', async () => {
  for (const [payload, code] of [
    [{ choices: [{ finish_reason: 'stop', message: { content: '   ' } }] }, 'model_empty'],
    [{ choices: [{ finish_reason: 'length', message: { content: '{}' } }] }, 'model_incomplete'],
    [{ choices: [{ finish_reason: 'stop', message: { content: '{' } }] }, 'model_invalid_json'],
  ]) { const c = createChatModelClient({ config, async fetchImpl() { return new Response(JSON.stringify(payload)); } }); await assert.rejects(c.generate('json'), { code }); }
  const providerSearch = createChatModelClient({ config, async fetchImpl() { return response({ research: { status: 'searched' } }); } });
  const result = await providerSearch.generate('json'); assert.equal(result.output.research.status,'searched'); assert.equal(result.provider.researchMode,'provider-managed'); assert.equal(result.provider.webSearch,null);
  const huge = createChatModelClient({ config, async fetchImpl() { return new Response('x'.repeat(262145)); } }); await assert.rejects(huge.generate('json'), { code: 'model_response_too_large' });
});
test('超时、网络中断会清理并返回明确可重试错误', async () => {
  const c = createChatModelClient({ config: { ...config, timeoutMs: 10 }, fetchImpl(url, options) { return new Promise((resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('secret details')))); } });
  await assert.rejects(c.generate('json'), { code: 'model_timeout' });
  const broken = createChatModelClient({ config, async fetchImpl() { throw Error(config.apiKey); } }); await assert.rejects(broken.generate('json'), { code: 'model_network_error' });
});
function modelOutput(prompt) {
  const requestId = prompt.match(/"requestId": "([a-f0-9]{32})"/)[1];
  return { schemaVersion: 'ManualQuestionnaireV1', requestId, applicable: true, reason: '用于检索讨论范围', topic: { identity: 'hiking-general', label: '徒步安全' }, knownFacts: [], questions: ['scope', 'group'].map((id,i) => ({ id, text: i ? '你希望了解哪类人群的情况？' : '你希望了解哪类活动条件？', options: [{ id: 'ordinary', label: '普通情况', searchTerms: ['徒步'] }, { id: 'unknown', label: '不确定', unknown: true, searchTerms: [] }] })) };
}
async function setup() {
  const service = new TopicContextService({ repository: await new Repository().open() }); const { token } = await service.createSession(); const manual = new ManualModelProvider(service); let calls = 0;
  const client = { info: () => ({ configured: true, model: 'test-model', provider: 'deepseek', webSearch: false }), async generate(prompt) { calls++; return { output: modelOutput(prompt), provider: { name: 'deepseek', model: 'test-model', usage: { total_tokens: 10 }, webSearch: false } }; } };
  return { service, token, manual, client, automatic: new AutomaticQuestionnaireService({ manual, client }), calls: () => calls };
}
test('自动生成通过统一校验，保存后缓存复用，不重复付费生成', async () => {
  const x = await setup(); const r = await x.automatic.resolve(x.token, { query: '徒步活动是否安全' }); assert.equal(r.method, 'model-api'); assert.equal(r.provider.name, 'deepseek'); assert.equal(r.questionnaire.source, 'model-api');
  await x.service.update(x.token, { topicKey: r.topic.key, expectedRevision: r.context.revision, questionnaireVersion: r.questionnaire.version, status: 'answered', answers: { scope: 'ordinary', group: 'unknown' } });
  const cached = await x.automatic.resolve(x.token, { query: '徒步活动是否安全' }); assert.equal(cached.cached, true); assert.equal(cached.shouldPrompt, false); assert.equal(x.calls(), 1);
});
test('精简问卷扩展为可作答的题目，补齐未知选项并保留原文背景', async () => {
  const x = await setup();
  x.client.generate = async (prompt, options) => {
    assert.equal(options.questionnaireOnly, true);
    assert.match(prompt, /q 默认三行/);
    return { provider: { name: 'zhihu' }, output: {
      topic: { identity: 'futian-lunch', label: '福田午餐' },
      reason: '缩小午餐选择范围',
      facts: { 地点: '深圳福田' },
      q: [
        ['更希望控制人均午餐预算在哪一档？', '30 元以内', '30–50 元', '50 元以上'],
        ['更关注哪种午餐方式？', '堂食', '自取', '外送'],
        ['午休期间更能接受多远的步行路程？', '5 分钟内', '5–10 分钟', '10 分钟以上'],
      ],
    } };
  };
  const result = await x.automatic.resolve(x.token, { query: '在深圳福田怎么选午餐？' });
  assert.deepEqual(result.context.knownFacts.map(fact => fact.value), ['深圳福田']);
  assert.equal(result.questionnaire.questions.length, 3);
  const context = await x.service.update(x.token, {
    topicKey: result.topic.key, expectedRevision: result.context.revision,
    questionnaireVersion: result.questionnaire.version, status: 'answered',
    answers: { q1: 'a1', q2: 'unknown', q3: 'unknown' },
  });
  assert.ok(context.attributes.some(attribute => attribute.searchTerms?.includes('30 元以内')));
});
test('真实模型输出也不能绕过题目预设及原文校验，失败不创建答卷', async () => {
  const x = await setup(); x.client.generate = async prompt => { const output = modelOutput(prompt); output.questions[0].text = '你的领队是什么资质？'; return { output, provider: { name: 'deepseek' } }; };
  await assert.rejects(x.automatic.resolve(x.token, { query: '徒步是否安全' }), { status: 400 });
  assert.equal(x.automatic.running.size, 0);
  const s = await x.service.repo.transaction(state => x.service.session(state, x.token)); assert.equal(Object.keys(s.topics).length, 0); assert.equal(Object.keys(s.manualRequests).length, 0);
});
test('动态资料不可核验时不生成泛化问卷，明确返回检索缺口', async () => {
  const x = await setup(); x.client.generate = async prompt => {
    const output = modelOutput(prompt); output.research = { status: 'unavailable', premise: 'unverified', asOf: prompt.match(/"asOf": "(\d{4}-\d{2}-\d{2})"/)[1], summary: '本调用未配置搜索工具', sources: [] };
    return { output, provider: { name: 'deepseek', webSearch: false } };
  };
  const r = await x.automatic.resolve(x.token, { query: '某公司CEO离职会导致股价下跌吗' });
  assert.equal(r.applicable, false); assert.equal(r.questionnaire, null); assert.match(r.explanation, /需要先核验/);
});
test('模型提取的背景仅保留被原问题逐字支持的值', async () => {
  const x = await setup();
  x.client.generate = async prompt => {
    const output = modelOutput(prompt);
    output.knownFacts = [
      { name: '经验', value: '第一次', quote: '第一次徒步' },
      { name: '人数', value: '五人同行', quote: '第一次徒步' },
    ];
    return { output, provider: { name: 'zhihu' } };
  };
  const result = await x.automatic.resolve(x.token, { query: '第一次徒步要考虑什么？' });
  assert.equal(result.applicable, true);
  assert.deepEqual(result.context.knownFacts.map(fact => fact.value), ['第一次']);
});
test('知乎服务端检索报告可完成问卷闭环，仍标记来源未独立核验', async () => {
  const x = await setup();
  const client = createChatModelClient({ config, async fetchImpl(url, options) {
    const prompt = JSON.parse(options.body).messages[1].content;
    assert.ok(!JSON.parse(options.body).messages[0].content.includes('此调用没有配置联网搜索'));
    const output = modelOutput(prompt);
    output.research = { status:'searched',premise:'unverified',asOf:prompt.match(/"asOf": "(\d{4}-\d{2}-\d{2})"/)[1],summary:'服务端报告有检索资料，测试数据不代表真实核验',sources:[{title:'测试来源',url:'https://example.com/source',publishedAt:null,claim:'仅用于测试来源结构'}] };
    return response(output);
  } });
  const automatic = new AutomaticQuestionnaireService({manual:x.manual,client});
  const result = await automatic.resolve(x.token,{query:'徒步活动是否安全'});
  assert.equal(result.applicable,true); assert.equal(result.research.status,'searched'); assert.equal(result.research.independentlyVerified,false); assert.equal(result.research.sources.length,1); assert.equal(result.provider.researchMode,'provider-managed');
});
test('接受服务端检索不代表放行空来源或非法来源', async () => {
  for (const sources of [[],[{title:'不安全链接',url:'javascript:alert(1)',publishedAt:null,claim:'测试'}]]) {
    const x=await setup();
    const client=createChatModelClient({config,async fetchImpl(url,options) {
      const prompt=JSON.parse(options.body).messages[1].content; const output=modelOutput(prompt);
      output.research={status:'searched',premise:'unverified',asOf:prompt.match(/"asOf": "(\d{4}-\d{2}-\d{2})"/)[1],summary:'测试',sources}; return response(output);
    }});
    await assert.rejects(new AutomaticQuestionnaireService({manual:x.manual,client}).resolve(x.token,{query:'最新徒步安全政策有什么影响'}),{code:'invalid_research'});
  }
});
test('普通问卷忽略模型额外生成的不合格来源，问卷仍通过题目校验', async () => {
  const x = await setup();
  x.client.generate = async prompt => {
    assert.match(prompt, /无需联网或提供资料/);
    const output = modelOutput(prompt);
    output.research = {
      status: 'searched',
      premise: 'unverified',
      asOf: prompt.match(/"asOf": "(\d{4}-\d{2}-\d{2})"/)[1],
      summary: '测试 HTTP 参考链接',
      sources: [{ title: '测试来源', url: 'http://example.com/source', publishedAt: null, claim: '测试资料' }],
    };
    return { output, provider: { name: 'zhihu' } };
  };
  const result = await x.automatic.resolve(x.token, { query: '徒步活动是否安全' });
  assert.equal(result.applicable, true);
  assert.equal(result.questionnaire.questions.length, 2);
  assert.equal(result.research, null);
});
test('限流时辨别额度耗尽，成功调用不查询配额', async () => {
  let quotaCalls=0;
  const client=createChatModelClient({config:{...config,apiKey:'quota-test-key-only'},async fetchImpl(url) {
    if (url.includes('/api/v1/quota')) { quotaCalls++; return new Response(JSON.stringify({Code:0,Data:[{APIID:'zhida_openai',RemainingQuota:0,TotalUsed:2,TotalQuota:2}]})); }
    return new Response('{}',{status:429});
  }});
  await assert.rejects(client.generate('json'),e=>e.code==='model_quota_exhausted'&&e.message.includes('已用2/总额2')&&e.message.includes('比赛公布额度'));
  await assert.rejects(client.generate('json'),{code:'model_quota_exhausted'}); assert.equal(quotaCalls,1);
  let successfulCalls=0;
  const success=createChatModelClient({config,async fetchImpl(url) { successfulCalls++; assert.ok(url.endsWith('/chat/completions')); return response({ok:true}); }});
  await success.generate('json'); assert.equal(successfulCalls,1);
});
test('429但配额仍有余额时仅报限流，不能宣布每日额度耗尽', async () => {
  const client=createChatModelClient({config:{...config,apiKey:'positive-quota-test'},async fetchImpl(url) {
    if(url.includes('/api/v1/quota')) return new Response(JSON.stringify({Code:0,Data:[{APIID:'zhida_openai',RemainingQuota:98,TotalUsed:2,TotalQuota:100}]}));
    return new Response('{}',{status:429});
  }});
  await assert.rejects(client.generate('json'),e=>e.code==='model_http_429'&&!e.message.includes('已用尽'));
});
test('问卷只在配额有余且知乎给出短等待时间时补试一次', async () => {
  for (const [retryAfter, remaining, nextStatus, calls, errorCode] of [
    ['0', 7, 200, 2, null],
    ['0', 7, 429, 2, 'model_http_429'],
    ['60', 7, 200, 1, 'model_http_429'],
    [null, 7, 200, 1, 'model_http_429'],
    ['0', 0, 200, 1, 'model_quota_exhausted'],
  ]) {
    let requests = 0;
    const client = createChatModelClient({
      config: { ...config, apiKey: `retry-test-${retryAfter}-${remaining}-${nextStatus}` },
      async fetchImpl(url) {
        if (url.includes('/api/v1/quota')) {
          return Response.json({ Code: 0, Data: [
            { APIID: 'zhida_openai', RemainingQuota: remaining, TotalUsed: 100 - remaining, TotalQuota: 100 },
          ] });
        }
        requests++;
        if (requests > 1 && nextStatus === 200) return response({ ok: true });
        return new Response('{}', { status: 429, headers: retryAfter === null ? {} : { 'Retry-After': retryAfter } });
      },
    });
    const generation = client.generate('json', { questionnaireOnly: true });
    if (errorCode) await assert.rejects(generation, { code: errorCode, status: 429 });
    else assert.equal((await generation).output.ok, true);
    assert.equal(requests, calls);
  }
});
test('同会话并发阻止重复调用，并正确释放占用', async () => {
  const x = await setup(); let release; const gate = new Promise(r => { release = r; }); const original = x.client.generate;
  x.client.generate = async prompt => { await gate; return original(prompt); };
  const first = x.automatic.resolve(x.token, { query: '徒步安全吗' });
  await new Promise(r => setTimeout(r, 10)); await assert.rejects(x.automatic.resolve(x.token, { query: '徒步安全吗' }), { code: 'model_busy' }); release(); await first; assert.equal(x.automatic.running.size, 0);
});
test('HTTP状态不暴露密钥，自动问卷路由完成生成', async t => {
  const x = await setup(); const server = createContextServer(x.service, undefined, x.client); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => new Promise(r => { server.close(r); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/topic-context/model/`;
  const status = await (await fetch(base+'status')).json(); assert.equal(status.configured, true);
  const response = await fetch(base+'resolve', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: 'zhitan_context='+x.token }, body: JSON.stringify({ query: '徒步活动是否安全' }) });
  assert.equal(response.status, 200); assert.equal((await response.json()).method, 'model-api');
});
