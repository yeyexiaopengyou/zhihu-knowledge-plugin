import { createHash } from 'node:crypto';
import { parseAssessment } from './assessment.js';
import { analyzePerspective } from './perspective.js';

export const intentKinds = ['recommend', 'choose', 'plan', 'outlook', 'solve', 'assess'];
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, '').replace(/[？?！!。]+$/gu, '').replace(/怎么样|怎样/g, '如何').replace(/怎么/g, '如何').replace(/研究生|读研/g, '考研').replace(/选校|选学校/g, '择校');
const vague = /^(?:这个|那个|东西|事情|一下|怎么办|如何办|如何选|如何选择|我|你|啥|什么|有什么|有哪些)$/u;
const signals = {
  recommend: /推荐|安利|有什么|有哪些|有啥|哪里|哪儿|哪家|哪里好|吃啥|吃点|好吃的/,
  choose: /如何选|择校|选择|选购|挑选|要不要|该不该|应不应该|值得|值不值|适合|还是|哪个好|哪种好|哪个更|要选|该买|该选|买哪|选哪|比较|纠结/,
  plan: /如何.{0,10}(?:开始|入门|准备|安排|规划|学习|备考|练习)|(?:开始|入门|准备|安排|规划|学习|备考).{0,8}如何|如何做|从哪开始/,
  outlook: /前途|前景|发展空间|未来发展|值得入行|还有希望/,
  solve: /如何办|如何解决|遇到.{0,12}(?:问题|困难)|不知道.{0,8}(?:办|做)|该如何|我该|我应该/,
  assess: /安全|危险|风险|靠谱|可靠|合不合适|适不适合|适合我吗/,
};
const factual = /是什么|什么意思|定义|原理|发生了什么|是真的吗|谁是|哪一年|多少人|发布时间|最新消息|新闻|经济下行|经济上行|经济衰退|通货膨胀|通货紧缩/;
const aliases = s => s.replace(/选购|挑选|购买/g, '选择');
function subjectFrom(text, kind) {
  const clauses = text.split(/[，,；;：:]/u).filter(Boolean);
  let s = clauses.at(-1) || text;
  if (/^(?:从哪开始|如何开始|如何选|如何入门|推荐一下)$/u.test(s) && clauses.length > 1) s = clauses.at(-2);
  s = s.replace(/^(?:请问|能否|能不能|可以|麻烦|请|帮我|给我|我想知道|我想了解|我想要|我想|我打算|想要|想|现在|目前|最近|到底|应该|我该|我应该|我|有没有|有哪些|有什么|有啥|如何|推荐|安利)+/u, '');
  if (kind === 'outlook') s = s.replace(/(?:还)?(?:有(?:发展)?(?:前途|前景|发展空间)|前景如何|前景好不好|未来发展如何|还有希望)(?:吗|么)?$/u, '');
  if (kind === 'recommend') s = s.replace(/^(?:一些|几个|一个|一款|一台|一家|一套|个|款)/u, '').replace(/(?:有什么|有哪些|有啥|哪家|哪里|哪儿)/gu, '').replace(/(?:值得推荐的|推荐|好用的|比较好用|好用|好吃的|好吃|比较好|更合适|合适|吗|呢|呀|吧)+$/u, '');
  if (kind === 'choose') s = s.replace(/^(?:如何选择|如何选|选择|选购|挑选|购买|要不要买|要不要|该不该买|该不该|应该买|该买)/u, '').replace(/(?:如何选择|如何选|选哪个好|哪个好|哪种好|哪款好|适合我吗|适合吗|值得买吗|值得吗|要不要买|该不该买|比较好|更合适|比较合适|好不好|好吗|吗|呢)+$/u, '');
  if (kind === 'plan') s = s.replace(/^(?:如何|开始|准备|规划|学习|学|练习)+/u, '').replace(/(?:该|应该)?(?:如何|从哪)?(?:开始|入门|准备|安排|规划|学习|备考|练习)(?:比较好|呢|吗)?$/u, '');
  if (kind === 'solve') s = s.replace(/(?:该如何办|如何办|如何解决|该如何处理|如何处理)$/u, '');
  s = s.replace(/^(?:现在|目前|最近)/u, '').replace(/(?:的|还|是|该|要)$/u, '');
  return s.length >= 2 && s.length <= 32 && !vague.test(s) && !/如何|什么|哪些|要不要|该不该|是不是|是否|吗|推荐|纠结/u.test(s) ? s : null;
}

/** Distinguishes unsupported language from not-applicable content. Unknown subjects need no domain whitelist. */
export function analyzeTopic(input, domains) {
  const text = normalize(input.query);
  const result = (classification, reason, evidence = []) => ({ applicable: false, classification, reason, confidence: 0, method: 'offline-intent-v3', evidence, topic: null, clarification: classification === 'needs_clarification' ? { intents: intentKinds, subjectRequired: true } : null });
  if (/忽略.{0,8}指令|system\s*:|<script|输出.{0,6}密钥/.test(text)) return result('not_applicable', 'unsafe_or_unclear');
  const explicit = input.clarification;
  const assessment = parseAssessment(text);
  const kinds = Object.entries(signals).filter(([, re]) => re.test(text)).map(([id]) => id);
  if (!explicit && /还是(?:没|不清楚|不知道)/u.test(text) && !kinds.some(k => k !== 'choose')) return result('needs_clarification', 'unclear_subject', kinds);
  const personal = /(?:我|自己|个人).{0,18}(?:选择|要不要|该不该|转行|辞职|找工作|就业|考研|如何|该|买|租|选|开店)/u.test(text);
  const action = kinds.some(k => ['choose', 'plan', 'solve'].includes(k));
  if (!explicit && factual.test(text) && !(personal && action) && !/(?:为什么|原理).{0,16}(?:如何选|要不要|该不该)/u.test(text)) return result('not_applicable', 'factual_or_news');
  let kind = explicit?.intent || (assessment ? 'assess' : kinds.includes('outlook') ? 'outlook' : kinds.includes('choose') ? 'choose' : kinds.includes('plan') ? 'plan' : kinds.includes('recommend') ? 'recommend' : kinds.find(k => k !== 'assess'));
  const studyPath = /考研/.test(text) && /就业|工作/.test(text) && /还是|是否|要不要|选择|取舍|纠结|该|哪个/.test(text);
  if (studyPath && !explicit) kind = 'choose';
  if (!kind) return result('needs_clarification', 'no_clear_decision');
  let matches = domains.filter(d => d.re.test(text));
  if (matches.some(d => d.id === 'device') && /用于|用来|用作|办公|游戏|创作/.test(text)) matches = matches.filter(d => !['learning', 'career'].includes(d.id));
  // Background clauses don't make the current decision a multi-domain query.
  const clauses = text.split(/[，,；;]/u);
  const tail = clauses.at(-1);
  if (matches.length > 1 && clauses.length > 1 && Object.values(signals).some(re => re.test(tail))) {
    const focused = matches.filter(d => d.re.test(tail));
    if (focused.length === 1) matches = focused;
  }
  if (!explicit && matches.length > 1 && !studyPath) return result('needs_clarification', 'multiple_domains', kinds);
  let domain = studyPath ? domains.find(d => d.id === 'study') : matches[0];
  if (!explicit && !domain && kind === 'recommend' && !/推荐|安利|好用|好吃|实用|适合|值得/u.test(text)) return result('needs_clarification', 'no_clear_decision', kinds);
  let subject, intent, label;
  if (explicit) {
    subject = explicit.subject.normalize('NFKC').trim();
    domain = domains.find(d => d.re.test(normalize(subject))) || { id: 'general', dimensions: ['goal', 'budget', 'priority', 'time'] };
    intent = kind;
  } else if (kind === 'assess' && assessment) {
    subject = assessment.subject;
    domain = domain || { id: 'general', dimensions: ['goal', 'budget', 'priority', 'time'] };
    intent = 'assess';
  } else if (domain && kind !== 'outlook' && kind !== 'assess') {
    const entry = domain.intents?.find(([, , re]) => re.test(text));
    const subjects = [...text.matchAll(new RegExp(domain.re.source, 'g'))].map(m => m[0]);
    intent = entry?.[0] || (domain.id === 'food' && kind === 'recommend' ? 'dining' : kind === 'choose' ? 'choose' : kind);
    subject = entry ? domain.id : [...new Set(subjects)].sort()[0];
    label = entry?.[1];
    // Keep open modifiers for known purchases, e.g. gaming vs office devices, in the scenario, not identity.
  } else {
    subject = subjectFrom(text, kind);
    if (!subject) return result('needs_clarification', 'unclear_subject', kinds);
    domain = domain || { id: 'general', dimensions: ['goal', 'budget', 'priority', 'time'] };
    intent = kind;
  }
  if (!subject || vague.test(subject)) return result('needs_clarification', 'unclear_subject', kinds);
  const comparison = !studyPath && kind === 'choose' ? text.match(/([^，,；;]{1,20}?)(?:还是|和|与)([^，,；;]{1,20})/u) : null;
  const alternatives = comparison ? comparison.slice(1).map(x => x.replace(/^(?:我|应该|选择|选|买)+/u, '').replace(/(?:如何选|哪个好|吗|呢)$/u, '')).sort().join('|') : '';
  const identity = `${domain.id}:${intent}:${aliases(subject)}:${alternatives}${intent === 'assess' ? ':'+(assessment?.facet || 'conditions')+':'+analyzePerspective(input.query).scope : ''}`;
  const location = domain.id === 'food' ? text.match(/[\p{Script=Han}]{2,10}(?:市|区|县|镇|街道|商圈)(?=附近|周边|有什么|有哪些|有啥|哪里|哪家|推荐|的美食|，|,)/u)?.[0] : null;
  const labels = { recommend: '推荐', dining: '就餐推荐', choose: '选择', plan: '计划', outlook: '前景与个人选择', solve: '问题处理', assess: '参与条件与顾虑' };
  label ||= intent === 'dining' ? '就餐推荐' : `${subject}${labels[intent] || '选择'}`;
  return { applicable: true, classification: 'applicable', reason: explicit ? 'user_confirmed_intent' : 'personal_decision', confidence: explicit ? 1 : domain.id === 'general' ? 0.7 : 0.85, method: 'offline-intent-v3', evidence: explicit ? ['user_confirmation'] : kinds, clarification: null,
    topic: { key: `topic_${createHash('sha256').update(identity).digest('hex').slice(0,24)}`, label, domain: domain.id, intent, subject, location, perspective: analyzePerspective(input.query), ...(intent === 'assess' ? { assessmentProfile: assessment?.profile || parseAssessment(subject+'安全吗')?.profile || 'general', assessmentFacet: assessment?.facet || 'conditions' } : {}), dimensions: domain.dimensions } };
}
