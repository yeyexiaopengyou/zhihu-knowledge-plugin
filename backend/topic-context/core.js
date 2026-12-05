import { analyzeTopic, intentKinds } from './intent.js';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { extractQuestionFacts, selectPersonalizedQuestions } from './personalization.js';

const hash = value => createHash('sha256').update(value).digest('hex');
export class DomainError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const fail = (code, message, status = 400) => { throw new DomainError(status, code, message); };
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);


// Domain knowledge supplies dimensions, not predetermined answers to sample queries.
export const domains = [
  { id: 'study', label: '升学', re: /考研|研究生|读研|择校|保研/, dimensions: ['stage', 'goal', 'time', 'budget'], intents: [['path', '升学与就业取舍', /就业|工作|值不值|值得|要不要考研|是否考研/], ['school', '院校选择', /择校|学校|院校|选校/], ['major', '专业选择', /专业|跨考/], ['prepare', '备考安排', /备考|复习|准备|安排/]] },
  { id: 'career', label: '职业', re: /工作|就业|职业|转行|跳槽|offer|离职|岗位/, dimensions: ['stage', 'goal', 'risk', 'time'], intents: [['switch', '职业转换', /转行|跳槽|离职/], ['offer', '工作选择', /offer|岗位|公司|选/]] },
  { id: 'business', label: '经营', re: /开店|创业|加盟|摆摊|经营/, dimensions: ['experience', 'capital', 'risk', 'time'] },
  { id: 'housing', label: '居住', re: /租房|合租|整租|住房|买房|购房/, dimensions: ['housing', 'budget', 'priority', 'time'], intents: [['buy', '购房决策', /买房|购房/], ['rent', '租住选择', /租房|合租|整租/]] },
  { id: 'food', label: '饮食', re: /吃什么|吃啥|好吃|餐厅|餐馆|美食|小吃|饮食|外卖|食堂|聚餐/, dimensions: ['location', 'food', 'budget', 'priority'] },
  { id: 'device', label: '设备', re: /电脑|手机|相机|平板|笔记本|耳机|显示器|打印机/, dimensions: ['usage', 'budget', 'priority', 'time'] },
  { id: 'travel', label: '旅行', re: /旅行|旅游|出游|度假|行程/, dimensions: ['companions', 'budget', 'priority', 'time'] },
  { id: 'learning', label: '学习', re: /学习|学英语|培训|课程|自学|学编程/, dimensions: ['experience', 'goal', 'time', 'budget'] },
  { id: 'exercise', label: '运动', re: /健身|跑步|运动|游泳|骑行/, dimensions: ['experience', 'goal', 'time', 'priority'] },
];
export function resolveTopic(input) {
  if (!plain(input)) fail('invalid_input', '请求必须是对象');
  if (typeof input.query !== 'string' || input.query.trim().length < 2 || input.query.length > 300) fail('invalid_query', '问题长度应为 2–300 字');
  if (input.post !== undefined && (!plain(input.post) || ['contentId', 'title', 'summary', 'url'].some(k => input.post[k] !== undefined && (typeof input.post[k] !== 'string' || input.post[k].length > (k === 'summary' ? 5000 : 1000))))) fail('invalid_post', '帖子字段格式错误');
  if (input.clarification !== undefined && (!plain(input.clarification) || !intentKinds.includes(input.clarification.intent) || typeof input.clarification.subject !== 'string' || input.clarification.subject.trim().length < 2 || input.clarification.subject.length > 60)) fail('invalid_clarification', '请选择意图并填写 2–60 字的具体主题');
  return analyzeTopic(input, domains);
}
const dimensions = {
  location: ['你目前对就餐区域有什么要求？', ['固定在附近', '可以跨区域前往', '主要考虑配送范围', '地点可以灵活调整']],
  capital: ['你提到的经营预算主要指哪类资金？', ['启动投入', '日常周转资金', '可承受的总损失上限', '尚未区分资金用途']],
  school: ['选择院校时，你更希望先明确什么？', ['专业与研究方向', '录取机会与准备难度', '城市与生活条件', '未来就业或深造路径']],
  major: ['你目前的专业基础与目标方向是什么关系？', ['继续原有专业', '转向相近专业', '转向差异较大的专业', '还在探索目标方向']],
  stage: ['你目前处于哪个阶段？', ['在校阶段', '即将毕业', '已经工作', '其他阶段']],
  experience: ['你在这件事上有多少经验？', ['尚未尝试', '有少量经验', '已有持续实践', '有较多经验']],
  goal: ['你希望这次决策主要帮助你做到什么？', ['解决眼前需求', '为长期发展做准备', '探索兴趣和可能性', '兼顾多个目标']],
  budget: ['这次决策可投入的预算处于什么状态？', ['有明确上限且难以增加', '有上限但可以调整', '暂不受预算约束', '暂未确定预算']],
  time: ['你希望在多长时间内做出决定？', ['一周以内', '一个月以内', '三个月以内', '可以更长期考虑']],
  risk: ['你目前能接受怎样的试错方式？', ['优先保持现状', '可以小规模尝试', '可以阶段性投入', '可以接受较大调整']],
  priority: ['除了基本需求，你更关注哪一项？', ['成本和性价比', '便利和时间成本', '质量和长期体验', '灵活性和可调整空间']],
  usage: ['设备主要用于什么场景？', ['日常沟通和浏览', '学习和办公', '创作或专业工作', '游戏和娱乐']],
  housing: ['你目前主要考虑哪种居住安排？', ['独自居住', '与熟人同住', '与他人合住', '与家人同住']],
  food: ['饮食方面有需要优先考虑的限制吗？', ['没有特别限制', '过敏或不耐受', '素食或其他饮食习惯', '希望在补充中说明']],
  companions: ['这次计划主要与谁同行？', ['独自出行', '伴侣或朋友', '家人', '团队或其他同行者']],
};

export function validateQuestionnaire(q) {
  if (!plain(q) || typeof q.version !== 'string' || !Array.isArray(q.questions) || q.questions.length < 2 || q.questions.length > 4) fail('invalid_questionnaire', '问卷结构不合法', 503);
  const ids = new Set();
  for (const item of q.questions) {
    if (!plain(item) || typeof item.id !== 'string' || ids.has(item.id) || typeof item.text !== 'string' || !item.text.trim() || !Array.isArray(item.options) || (item.selection_mode !== undefined && !['single', 'multi'].includes(item.selection_mode)) || item.options.length < (item.selection_mode ? 1 : 2) || item.options.length > 5) fail('invalid_questionnaire', '题目结构不合法', 503);
    ids.add(item.id);
    const options = new Set();
    for (const option of item.options) {
      if (!plain(option) || typeof option.id !== 'string' || options.has(option.id) || typeof option.label !== 'string' || !option.label.trim()) fail('invalid_questionnaire', '选项结构不合法', 503);
      options.add(option.id);
    }
  }
  return q;
}

export function generateQuestionnaire(topic, facts = []) {
  const questions = selectPersonalizedQuestions(topic, facts, dimensions);
  const version = `q1_${hash(JSON.stringify({ topic: topic.key, questions })).slice(0,16)}`;
  return validateQuestionnaire({ version, title: `关于${topic.label}，补充一点你的情景`, questions, knownFacts: facts, maxNoteLength: 300, source: 'offline-personalized-v2' });
}

/** Single-process repository: serialized copy-on-write and atomic file replacement. */
export class Repository {
  constructor(file) { this.file = file; this.state = { version: 1, sessions: {} }; this.queue = Promise.resolve(); }
  async open() {
    if (this.file) {
      try {
        this.state = JSON.parse(await readFile(this.file, 'utf8'));
        if (this.state.version !== 1 || !plain(this.state.sessions)) throw new Error('Invalid repository format');
      } catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
    return this;
  }
  transaction(fn) {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.state);
      const result = await fn(draft);
      if (this.file) {
        await mkdir(path.dirname(this.file), { recursive: true });
        const temp = `${this.file}.tmp`;
        await writeFile(temp, JSON.stringify(draft), { mode: 0o600 });
        await rename(temp, this.file);
      }
      this.state = draft;
      return structuredClone(result);
    });
    this.queue = run.catch(() => {});
    return run;
  }
}

export class TopicContextService {
  constructor({ repository, now = Date.now, ttlMs = 12*60*60*1000, resolver = resolveTopic, generator = generateQuestionnaire }) {
    this.repo = repository; this.now = now; this.ttlMs = ttlMs; this.resolver = resolver; this.generator = generator;
  }
  async createSession() {
    const token = randomBytes(32).toString('base64url');
    return this.repo.transaction(state => {
      for (const [id, s] of Object.entries(state.sessions)) if (s.expiresAt <= this.now()) delete state.sessions[id];
      if (Object.keys(state.sessions).length >= 1000) fail('capacity', '会话容量已满，请稍后重试', 503);
      const expiresAt = this.now()+this.ttlMs;
      state.sessions[hash(token)] = { expiresAt, topics: {} };
      return { token, expiresAt };
    });
  }
  session(state, token) {
    if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) fail('unauthorized', '会话无效，请重新开始', 401);
    const s = state.sessions[hash(token)];
    if (!s || s.expiresAt <= this.now()) fail('unauthorized', '会话已过期，请重新开始', 401);
    return s;
  }
  async end(token) { return this.repo.transaction(s => { this.session(s, token); delete s.sessions[hash(token)]; return { deleted: true }; }); }
  async resolve(token, input) {
    const result = this.resolver(input);
    return this.repo.transaction(state => {
      const s = this.session(state, token);
      if (!result.applicable) return { ...result, shouldPrompt: false, questionnaire: null, context: { schemaVersion: 'TopicContextV1', topic: null, status: 'not_applicable', answers: [], attributes: [], summary: '', unknownFactors: ['未确认适用主题'] } };
      let record = s.topics[result.topic.key];
      const extracted = extractQuestionFacts(input.query);
      const factMap = new Map((record?.knownFacts || []).map(f => [f.name, f]));
      for (const f of extracted) if (factMap.get(f.name)?.value !== f.value) factMap.set(f.name, f);
      const mergedFacts = [...factMap.values()];
      let questionnaire;
      try { questionnaire = validateQuestionnaire(this.generator(result.topic, mergedFacts)); }
      catch { return { ...result, applicable: false, reason: 'generation_unavailable', shouldPrompt: false, questionnaire: null, context: { schemaVersion: 'TopicContextV1', topic: result.topic, status: 'not_applicable', answers: [], attributes: [], summary: '', unknownFactors: ['问卷生成失败'] } }; }
      if (!record) {
        if (Object.keys(s.topics).length >= 100) fail('capacity', '本会话主题已达上限，请开始新会话', 409);
        record = s.topics[result.topic.key] = { topic: result.topic, questionnaire, knownFacts: mergedFacts, status: 'unanswered', revision: 0, selections: {}, note: '', updatedAt: null };
      } else if (record.questionnaire.version !== questionnaire.version || JSON.stringify(record.knownFacts || []) !== JSON.stringify(mergedFacts)) {
        const selections = Object.fromEntries(questionnaire.questions.filter(q => q.options.some(o => o.id === record.selections[q.id]) && record.questionnaire.questions.some(old => old.id === q.id && JSON.stringify(old.options) === JSON.stringify(q.options))).map(q => [q.id, record.selections[q.id]]));
        if (record.status === 'answered' && Object.keys(selections).length !== questionnaire.questions.length) record.status = 'unanswered';
        Object.assign(record, { questionnaire, knownFacts: mergedFacts, selections, revision: record.revision+1 });
      }
      return { ...result, shouldPrompt: record.status === 'unanswered', questionnaire: record.questionnaire, context: this.context(record) };
    });
  }
  context(r) {
    const perspective = r.topic.perspective || { scope: 'unspecified', evidenceQuote: null, hasConcretePersonalPlan: false };
    const answerSemantics = ({ general: 'discussion_scope', hypothetical: 'hypothetical_condition', third_party: 'third_party_context', personal_interest: 'personal_background', personal_plan: 'personal_plan' })[perspective.scope] || 'unspecified';
    const answers = r.status === 'skipped' ? [] : r.questionnaire.questions.flatMap(q => {
      const selected = [r.selections[q.id]].flat();
      return q.options.filter(o => selected.includes(o.id)).map(o => ({
        questionId: q.id, question: q.text, optionId: o.id, value: o.label, unknown: !!o.unknown,
        ...(q.source_comparison && { sourceComparison: true }), ...(o.searchTerms && { searchTerms: o.searchTerms })
      }));
    });
    const custom_angles = r.custom_angles || [];
    const knownFacts = r.status === 'skipped' ? [] : (r.knownFacts || []);
    const attributes = r.status === 'answered' ? [...knownFacts, ...answers.filter(a => !a.unknown).map(a => ({ name: a.questionId, value: a.value, ...(a.searchTerms ? { searchTerms: a.searchTerms } : {}), source: { type: 'user_answer', questionId: a.questionId, optionId: a.optionId, questionnaireVersion: r.questionnaire.version } }))] : [];
    // Sibling options of answered 信源对比 questions, so 视角对照 can classify unselected angles even when only one source is checked.
    const sourceAngles = r.status === 'answered' ? r.questionnaire.questions.flatMap(q => {
      if (!q.source_comparison) return [];
      const selected = [r.selections[q.id]].flat().filter(Boolean);
      if (!selected.some(id => q.options.some(o => o.id === id && !o.unknown))) return [];
      return q.options.filter(o => !o.unknown).map(o => ({
        questionId: q.id, question: q.text, optionId: o.id, value: o.label, selected: selected.includes(o.id),
        ...(o.searchTerms && { searchTerms: o.searchTerms }),
      }));
    }) : [];
    return { custom_angles, sourceAngles, overview: r.status === 'skipped' || (r.status === 'answered' && !answers.some(a => !a.unknown) && !custom_angles.length), schemaVersion: 'TopicContextV1', topic: r.topic, originalQuery: r.manualQuery || r.topic.label, perspective, answerSemantics, status: r.status, revision: r.revision, questionnaireVersion: r.questionnaire.version, knownFacts, answers, attributes, note: r.note || '', noteSource: r.note ? { type: 'user_text', trusted: false } : null, summary: [...custom_angles, ...attributes.map(a => `${a.source.type === 'question_text' ? '问题中已提供' : r.questionnaire.questions.find(q => q.id === a.name).text}：${a.value}`)].join('；'), unknownFactors: r.questionnaire.questions.filter(q => !answers.some(a => a.questionId === q.id && !a.unknown)).map(q => q.text), updatedAt: r.updatedAt };
  }
  async get(token, key) { return this.repo.transaction(state => { const topics = this.session(state, token).topics; const r = Object.hasOwn(topics, key) && topics[key]; if (!r) fail('not_found', '当前会话没有该主题', 404); return this.context(r); }); }
  async update(token, body) {
    if (plain(body) && (body.selections !== undefined || body.skipped !== undefined || body.custom_angles !== undefined || (body.status === undefined && body.answers === undefined))) {
      if (body.skipped !== undefined && typeof body.skipped !== 'boolean') fail('invalid_answer', '跳过标记无效');
      body = { ...body, status: body.skipped ? 'skipped' : body.status || 'answered' };
    }
    if (!plain(body) || !['answered', 'skipped'].includes(body.status) || !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 0) fail('invalid_answer', '请提供状态和当前修订号');
    return this.repo.transaction(state => {
      const topics = this.session(state, token).topics;
      const r = typeof body.topicKey === 'string' && Object.hasOwn(topics, body.topicKey) && topics[body.topicKey];
      if (!r) fail('not_found', '当前会话没有该主题', 404);
      if (body.questionnaireVersion !== r.questionnaire.version || body.expectedRevision !== r.revision) fail('conflict', '问卷版本或答卷已改变，请重新读取后提交', 409);
      let selections = {}, note = '';
      let custom_angles = [];
      if (body.status === 'answered' && (body.selections !== undefined || body.custom_angles !== undefined || body.skipped === false || (r.topic.intent === 'search' && body.answers === undefined))) {
        const values = body.selections ?? {};
        if (!plain(values) || Object.keys(values).some(id => !r.questionnaire.questions.some(q => q.id === id))) fail('invalid_answer', '筛选维度无效');
        for (const q of r.questionnaire.questions) {
          const ids = values[q.id] ?? [];
          if (!Array.isArray(ids) || ids.some(id => !q.options.some(o => o.id === id && !o.unknown))) fail('invalid_answer', '筛选选项无效');
          const unique = [...new Set(ids)];
          if (q.selection_mode !== 'multi' && unique.length > 1) fail('invalid_answer', '单选维度最多选一项');
          if (unique.length) selections[q.id] = unique;
        }
        const angles = body.custom_angles ?? [];
        if (!Array.isArray(angles) || angles.some(a => typeof a !== 'string' || !a.trim() || [...a.trim()].length > 40)) fail('invalid_answer', '补充角度限 1–40 字');
        custom_angles = [...new Set(angles.map(a => a.trim()))];
      } else if (body.status === 'answered') {
        if (!plain(body.answers) || Object.keys(body.answers).length !== r.questionnaire.questions.length) fail('invalid_answer', '每题请选择一个选项，可选择不确定');
        for (const q of r.questionnaire.questions) {
          if (!Object.hasOwn(body.answers, q.id) || !q.options.some(o => o.id === body.answers[q.id])) fail('invalid_answer', '题目或选项不属于当前问卷');
          selections[q.id] = body.answers[q.id];
        }
        if (body.note !== undefined && (typeof body.note !== 'string' || [...body.note].length > r.questionnaire.maxNoteLength)) fail('invalid_note', '补充内容不能超过 300 字');
        note = body.note?.trim() || '';
      }
      Object.assign(r, { selections, note, custom_angles, status: body.status, revision: r.revision+1, updatedAt: new Date(this.now()).toISOString() });
      return this.context(r);
    });
  }
}
