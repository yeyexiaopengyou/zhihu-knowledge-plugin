export function testFinalClient() {
  return { info: () => ({ configured: true, provider: 'test-final', model: 'test-model', cacheKey: 'test-final', webSearch: false }), async generate(prompt) {
    const requestId = prompt.match(/"requestId": "([a-f0-9]{32})"/)[1];
    const data = JSON.parse(prompt.split('DATA\n').at(-1));
    return { provider: { name: 'test-final', model: 'test-model', webSearch: false }, output: { schemaVersion: 'ManualQuestionnaireV1', requestId, applicable: true, reason: '测试模型输出', topic: { identity: data.query, label: '测试讨论' }, knownFacts: [], questions: ['scope','concern'].map(id => ({ id, text: '希望重点比较哪类条件？', options: [{ id: 'a', label: '一般条件', searchTerms: ['条件比较'] }, { id: 'unknown', label: '不确定', unknown: true, searchTerms: [] }] })), research: { status: data.freshness.required ? 'unavailable' : 'not_needed', premise: 'unverified', asOf: data.freshness.asOf, summary: '测试响应不进行真实检索', sources: [] } } };
  } };
}
