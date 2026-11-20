import { loadBackendEnv } from '../config.js';
import { Repository, TopicContextService } from './core.js';
import { ManualModelProvider } from './manual.js';
import { AutomaticQuestionnaireService, createChatModelClient } from './model-api.js';

// Explicit opt-in CLI: not discovered by node --test. At most one paid call per case.
loadBackendEnv();
const client = createChatModelClient();
if (!client.info().configured) {
  console.error('未找到有效的 backend/知乎_key.txt。请检查最终密钥文件；本次没有发送请求。');
  process.exitCode = 1;
} else {
  const service = new TopicContextService({ repository: await new Repository().open() });
  const { token } = await service.createSession();
  const automatic = new AutomaticQuestionnaireService({ manual: new ManualModelProvider(service), client });
  for (const query of ['徒步活动是否安全', '土木工程大三学生是就业还是考研', '某公司CEO离职会影响股价吗']) {
    try {
      const r = await automatic.resolve(token, { query });
      console.log(JSON.stringify({ query, applicable: r.applicable, reason: r.reason, perspective: r.context.perspective?.scope || null, questions: r.questionnaire?.questions.map(q => q.text) || [], research: r.research ? { status: r.research.status, premise: r.research.premise } : null, usage: r.provider?.usage || {} }, null, 2));
    } catch (e) { console.error(JSON.stringify({ query, error: e.code || 'failed', message: e.status ? e.message : '测试失败' })); process.exitCode = 1; }
  }
  await service.end(token);
}
