import { describePosts, matchingFields, sortSearchItems } from '../result-analysis.js';
import { readFile } from 'node:fs/promises';
import { normalizeSamplePost } from '../normalizer.js';
import { filterSamplePosts } from '../posts-service.js';
import { DomainError } from './core.js';
import { buildFocusedQuestion, decoratePost, ratePost } from './post-review.js';

const terms = {
  outdoorScope: ['成熟路线', '郊野 山地', '高海拔 复杂路线', '总体风险'],
  outdoorRiskFocus: ['地形 天气风险', '体能 经验 难度', '组织 应急保障', '风险 误区'],
  outdoorEvidence: ['事故成因 数据', '不同条件 比较', '参与经历 案例', '条件 核实'],
  outdoorAudience: ['新手', '普通参与者', '特定人群', '一般规律'],
  assessmentScope: ['影响因素', '场景比较', '适用条件', '实例 核实'],
  assessmentEvidence: ['事实 数据', '条件比较', '使用经历', '核实清单'],
  route: ['成熟路线', '山野路线', '复杂路线', '路线选择'],
  outdoorExperience: ['新手', '初级经验', '同难度经验', '专项训练'],
  team: ['独自参与', '朋友结伴', '组织团队', '组织方式'],
  preparation: ['天气 装备 应急联络', '准备核查', '领队 组织安排', '出行准备'],
  outdoorConcern: ['路线 环境', '体能 经验', '装备 补给', '组织 应急'],
  outdoorDuration: ['短途活动', '一日活动', '过夜活动', '活动时长'],
  outdoorLogistics: ['交通 撤离', '活动安排', '团队组织', '地点 核实'],
  informationSource: ['官方信息 核实', '真实参与经历', '广告 推广核实', '信息来源'],
  commitment: ['参与条件', '付款 押金', '个人资料 授权', '条款复核'],
  verification: ['身份 条款 核实', '信息核实', '宣传说明', '核查方法'],
  assessmentGoal: ['初次尝试', '长期使用', '条件核查', '参与条件'],
  assessmentConditions: ['使用条件', '场景细节', '方案比较', '条件了解'],
  assessmentExperience: ['新手', '使用经验', '长期参与', '实践经验'],
  assessmentConcern: ['参与条件', '适用性', '信息可靠性', '风险 应急安排'],
  outlookPurpose: ['入行 专业选择', '职业发展', '转行', '行业趋势'],
  outlookConcern: ['机会 门槛', '收入 稳定', '发展路径', '长期发展'],
  outlookHorizon: ['近期选择', '职业规划', '长期趋势', ''],
  outlookEvidence: ['招聘信息', '从业经历', '行业报告', '信息来源'],
  planTarget: ['初次尝试', '入门方法', '长期实践', '长期目标'],
  planResources: ['碎片时间', '时间安排', '持续投入', ''],
  problemImpact: ['解决问题', '长期选择', '时间成本 经济成本', '信息核实'],
  problemTried: ['入门方法', '解决方法', '不同解决方案', '问题分析'],
  diningScene: ['一人食', '朋友聚餐', '家庭聚餐', '小吃'],
  direction: ['本科就业 岗位', '读研 岗位要求', '转专业 转行', '读研成本 就业成本'],
  evidence: ['实习 项目经验', '行业经验', '招聘要求', '行业了解'],
  readiness: ['考研备考', '考研规划', '考研基础 备考时间', '考研决策'],
  support: ['读研费用', '奖助学金 兼职', '就业收入', '读研成本'],
  constraints: ['预算控制', '时间成本', '用途需求', '可调整性'],
  housingChecks: ['通勤 交通', '租房合同 稳定', '居住设施 环境', '合租 室友'],
  deviceChecks: ['性能 用途', '便携 续航', '耐用 售后', '兼容 升级'],
  businessChecks: ['客流 需求验证', '成本 现金流', '经营工作', '退出成本'],
  stage: ['在校', '应届毕业', '在职', ''], experience: ['入门', '初学', '实践经验', '进阶'],
  goal: ['实际需求', '长期发展', '兴趣探索', '多目标权衡'], budget: ['预算有限', '预算调整', '', ''],
  time: ['短期决策', '近期规划', '阶段规划', '长期规划'], risk: ['降低风险', '小规模试错', '分阶段投入', '风险评估'],
  priority: ['性价比', '便利性', '质量体验', '灵活调整'], usage: ['日常使用', '学习办公', '专业创作', '游戏娱乐'],
  housing: ['独居', '与熟人同住', '合租', '家庭居住'], food: ['', '过敏 忌口', '饮食习惯', ''],
  companions: ['独自旅行', '朋友出行', '家庭旅行', '团队出行'], location: ['附近就餐', '跨区就餐', '外卖配送', ''],
  capital: ['启动资金', '现金流 周转资金', '损失上限 风险', '预算规划'],
  school: ['专业研究方向', '录取难度', '城市生活', '就业深造'], major: ['本专业', '相近专业', '跨专业', '专业探索'],
};
const focus = { study: { path: '考研 就业', school: '考研 择校', major: '考研 专业', prepare: '考研 备考' }, career: { switch: '转行 跳槽', offer: '工作 岗位选择' }, housing: { rent: '租房', buy: '买房' } };
export function buildSearchPlan(context) {
  const topic = context.topic;
  if (!topic) throw new DomainError(409, 'no_topic', '请先解析一个适用主题');
  const broadBase = topic.intent === 'search'
    ? (context.originalQuery || topic.subject).trim()
    : focus[topic.domain]?.[topic.intent] || topic.subject;
  const discipline = context.status === 'answered' && !context.overview ? context.knownFacts?.find(f => f.name === 'discipline')?.value : '';
  const location = context.status === 'answered' && !context.overview && topic.domain === 'food' ? context.knownFacts?.find(f => f.name === 'location')?.value : '';
  const base = [discipline, location, broadBase].filter(Boolean).join(' ');
  const factors = context.status === 'answered' && !context.overview ? context.attributes.flatMap(a => {
    if (a.source.type === 'question_text') return [{ term: a.value, value: a.value, source: { ...a.source, questionId: `known_${a.name}` } }];
    if (a.searchTerms?.length) return [{ term: a.searchTerms.join(' '), value: a.value, source: a.source }];
    const index = Number(a.source.optionId.split('_').at(-1))-1;
    const term = terms[a.name]?.[index];
    return term ? [{ term, value: a.value, source: a.source }] : [];
  }) : [];
  for (const [index, value] of (context.custom_angles || []).entries()) {
    factors.push({ term: value, value, source: { type: 'custom_angle', questionId: 'custom:' + index } });
  }
  const selections = factors.map(f => ({
    ...f, id: context.answers?.filter(a => a.questionId === f.source.questionId).length > 1 ? f.source.questionId + ':' + f.source.optionId : f.source.questionId,
    question: context.answers?.find(a => a.questionId === f.source.questionId)?.question || (f.source.type === 'custom_angle' ? '补充角度' : '原问题中的已知背景'),
    searchTerms: [f.term],
  }));
  const focusedQuestion = buildFocusedQuestion(context, selections);
  // Keep a broad fallback alongside contextual and source-specific searches.
  const answerFactors = factors.filter(f => f.source.type !== 'question_text');
  const queryFactors = answerFactors.length ? answerFactors : factors;
  const queryFor = group => [base, ...group.map(f => f.term)].join(' ').slice(0, 300);
  // Cover all selected answers instead of silently ignoring questions 3 and 4.
  const groups = [queryFactors];
  if ([base, ...queryFactors.map(f => f.term)].join(' ').length > 300) {
    groups.splice(0, 1, queryFactors.filter((_, i) => i % 2 === 0), queryFactors.filter((_, i) => i % 2 === 1));
  }
  const sources = (context.answers || []).filter(a => a.sourceComparison);
  const sourceComparisons = sources.length < 2 ? [] : sources.map(a => ({
    label: a.value, query: [a.value, base].join(' ').slice(0, 300)
  }));
  // Always classify every sibling option of an answered source_comparison question (even when only one is checked).
  // sourceComparisons itself still requires 2+ selections so the 信源对照 tab does not appear for a single pick.
  const situationSourceAngles = (context.sourceAngles || []).map(a => ({
    label: a.value,
    query: [a.value, base].join(' ').slice(0, 300),
    selected: !!a.selected,
    questionId: a.questionId,
  }));
  const queries = [...new Set([
    ...sourceComparisons.map(s => s.query),
    ...situationSourceAngles.map(s => s.query),
    ...groups.filter(g => g.length).map(queryFor),
    base,
  ])];
  const problems = [{ question: focusedQuestion, query: queries[0], source: factors[0]?.source || null, sources: factors.map(f => f.source) }];
  return { sourceComparisons, situationSourceAngles, schemaVersion: 'TopicSearchPlanV1', topicKey: topic.key, contextRevision: context.revision, base, focusedQuestion, factors: selections, problems, queries, excludedInputs: ['note'], mode: factors.length ? 'contextual' : 'topic_only' };
}

export async function createLocalPostsSearch(file) {
  const raw = JSON.parse(await readFile(file, 'utf8'));
  if (!Array.isArray(raw.posts) || raw.posts.length > 50000) throw new Error('本地语料必须是最多 50000 条原帖数据包的 posts 数组');
  const posts = raw.posts.map(p => ({ ...normalizeSamplePost(p), isSample: p.isSample === true }));
  return {
    async search(query, limit, excludeContentId = '') {
      return { posts: filterSamplePosts(posts, query).filter(p => p.contentId !== excludeContentId).slice(0, limit), meta: { mode: 'local', fallbackReason: null } };
    }
  };
}

export class ContextPostRetriever {
  #recentResults = new Map();
  constructor({ contextService, postsService, reviewer = null }) { this.context = contextService; this.posts = postsService; this.reviewer = reviewer; }
  async search(token, input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.topicKey !== 'string' || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0 || (input.excludeContentId !== undefined && (typeof input.excludeContentId !== 'string' || input.excludeContentId.length > 200))) throw new DomainError(400, 'invalid_search', '请提供主题及答卷修订号');
    const context = await this.context.get(token, input.topicKey);
    if (context.revision !== input.expectedRevision) throw new DomainError(409, 'conflict', '答卷已改变，请重新读取后检索');
    if (input.sort !== undefined && !['default', 'match', 'time', 'votes'].includes(input.sort)) throw new DomainError(400, 'invalid_sort', '不支持的排序');
    const cacheKey = JSON.stringify([input.sort, token, input.topicKey, context.originalQuery, context.questionnaireVersion, context.revision, input.excludeContentId || '']);
    const cached = this.#recentResults.get(cacheKey);
    if (cached && cached.until > Date.now()) return cached.result;
    const plan = buildSearchPlan(context);
    const results = await Promise.allSettled(plan.queries.map(query => this.posts.search(query, 10, input.excludeContentId || '')));
    const candidates = new Map(), searches = [];
    results.forEach((result, i) => {
      const query = plan.queries[i];
      if (result.status !== 'fulfilled') { searches.push({ query, mode: 'unavailable', returned: 0, fallbackReason: result.reason?.code === 'posts_quota_exhausted' ? 'quota_exhausted' : 'search_unavailable' }); return; }
      const { posts, meta } = result.value;
      searches.push({ query, mode: meta.mode, returned: posts.length, fallbackReason: meta.fallbackReason });
      for (const post of posts) {
        if (post.contentId === input.excludeContentId) continue;
        const key = post.contentId;
        let item = candidates.get(key);
        if (!item) { item = { post, matchedQueries: [], matchedFactors: [], relevance: 0 }; candidates.set(key, item); }
        item.matchedQueries.push(query);
      }
    });
    // A save/skip during retrieval invalidates this response.
    const latest = await this.context.get(token, input.topicKey);
    if (latest.revision !== context.revision) throw new DomainError(409, 'conflict', '检索期间答卷已改变，请重试');
    const urls = new Set();
    let items = [...candidates.values()].map(item => decoratePost(item, plan)).sort((a,b) => b.relevance-a.relevance).filter(item => {
      const url = new URL(item.post.url); url.hash = ''; const key = url.toString();
      // Sample fixtures may intentionally share a placeholder homepage URL.
      if (!item.post.isSample && urls.has(key)) return false;
      if (!item.post.isSample) urls.add(key); return true;
    });
    if (plan.sourceComparisons.length && items.length > 10) {
      // Reserve the best available result for each requested angle before the review limit.
      const representatives = plan.sourceComparisons.map(s => items.find(item => item.matchedQueries.includes(s.query))).filter(Boolean);
      items = [...new Set([...representatives, ...items])];
    }
    const reviewBatch = items.slice(0, 10);
    let reviewStatus = 'excerpt';
    if (this.reviewer && items.length && !context.overview) {
      try {
        const reviewed = await this.reviewer.review(context, plan, reviewBatch);
        plan.focusedQuestion = reviewed.focusedQuestion;
        plan.problems[0].question = reviewed.focusedQuestion;
        items = [...reviewed.items, ...items.slice(reviewBatch.length)];
        reviewStatus = 'model';
      } catch { reviewStatus = 'unavailable'; }
    }
    // Answers may also change while the model is reviewing the returned excerpts.
    if ((await this.context.get(token, input.topicKey)).revision !== context.revision) throw new DomainError(409, 'conflict', '整理期间答卷已改变，请重试');
    const descriptions = describePosts(items.map(item => item.post), context.originalQuery || context.topic.label, items);
    const customized = plan.factors.some(f => f.source.type !== 'question_text');
    const sort = input.sort === 'match' && !customized ? 'default' : input.sort || (customized ? 'match' : 'default');
    items = items.map((item, index) => {
      const rated = { ...item, rating: ratePost(item, plan.factors.length) };
      return { ...rated, ...descriptions[index], ...matchingFields(rated, plan.factors) };
    });
    if (sort === 'default') {
      // Preserve the broad search order for ties in the UI's composite sort.
      const baseResult = results[plan.queries.indexOf(plan.base)];
      const ordered = new Map();
      const remember = post => {
        if (!ordered.has(post.contentId)) ordered.set(post.contentId, ordered.size);
      };
      if (baseResult?.status === 'fulfilled') baseResult.value.posts.forEach(remember);
      candidates.forEach(item => remember(item.post));
      items.sort((a, b) => ordered.get(a.post.contentId) - ordered.get(b.post.contentId));
    } else {
      sortSearchItems(items, sort);
    }
    const result = { plan, items, sort, default_compare_tab: plan.sourceComparisons.length >= 2 ? 'source' : 'timeline', meta: { returned: items.length, searches, reviewStatus, partialFailure: searches.some(s => s.mode === 'unavailable'), status: searches.every(s => s.mode === 'unavailable') ? 'unavailable' : items.length ? 'ok' : 'empty' } };
    if (reviewStatus === 'model' && items.length && !result.meta.partialFailure) {
      this.#recentResults.set(cacheKey, { until: Date.now() + 60_000, result });
      if (this.#recentResults.size > 64) this.#recentResults.delete(this.#recentResults.keys().next().value);
    }
    return result;
  }
}
