// A topic mention is not evidence of personal participation or a concrete event.
export const PERSPECTIVE_POLICY_VERSION = 2;
export function analyzePerspective(query) {
  const q = query.normalize('NFKC');
  const result = (scope, match = null) => ({ scope, evidenceQuote: match?.[0] || null, hasConcretePersonalPlan: scope === 'personal_plan' });
  if (/假如|假设|如果|设想/u.test(q)) return result('hypothetical', q.match(/假如|假设|如果|设想/u));
  if (/(?:朋友|同学|家人|父母|孩子|别人|他|她)(?:想|准备|计划|打算|下周|周末|要|第一次|已经)/u.test(q) && !/(?:我和|我与|我们)/u.test(q)) return result('third_party', q.match(/(?:朋友|同学|家人|父母|孩子|别人|他|她)(?:想|准备|计划|打算|下周|周末|要|第一次|已经)/u));
  if (/我(?:不|没|并非|不是|暂不|没有)(?:是)?(?:打算|准备|计划|要|想|参加|参与|买|租)|只是(?:了解|好奇)|不准备|不打算/u.test(q)) return result('general');
  // Inquiry verbs do not establish an event; keep separate later clauses available for actual plans.
  const planningQuery = q.replace(/(?:我|我们)(?:想|准备|打算)(?:知道|了解|研究|讨论|询问|咨询)[^，,。？！!?]*/gu, '');
  const plan = planningQuery.match(/(?:我|我们)(?:下周|周末|明天|下个月|近期)?(?:打算|计划|准备|要|想去|想买|想租|想|已经报名|已报名|报名了|已经参加|已参加)(?:(?:去|参加|参与|购买|买|租|报|转行|辞职|开店|考研|入职|创业|徒步|登山|露营|骑行|潜水|滑雪|旅游|旅行)|[^，,。？！!?]{0,10}(?:徒步|登山|露营|骑行|潜水|滑雪|旅行|旅游|买房|租房))/u)
    || q.match(/(?:我|我们)(?:下周|周末|明天|下个月)(?:去|参加|参与|买|租)/u)
    || q.match(/我第一次(?:一个人|独自|去|参加)?(?:徒步|登山|露营|骑行|潜水|滑雪)/u);
  if (plan) return result('personal_plan', plan);
  const interest = q.match(/适合我|我适合|我能不能|我是否适合|对我|我的情况|我(?:在)?考虑/u);
  if (interest) return result('personal_interest', interest);
  return result('general');
}

/** Conservative surface checks, not a claim of complete semantic hallucination detection. */
export function presuppositionIssues(questions, perspective) {
  const unsupportedArrangements = [
    /(?:你|您)(?:的|所选的|选定的|已选的|报名的|这次的)(?:领队|导游|路线|行程|团队|订单|房东|预算)/u,
    /(?:你|您)(?:已经|已)(?:报名|付款|预订|决定|购买|选定|参加)/u,
  ];
  const patterns = [...unsupportedArrangements, ...(!perspective.hasConcretePersonalPlan ? [
    /(?:你|您|你们)(?:这次|此次|本次)/u,
    /(?:这次|此次|本次).{0,12}(?:你|您|出行|徒步|领队|路线|行程|购买|租房)/u,
    /(?:你|您)(?:计划|准备|打算)(?:和谁|与谁|以什么方式|什么时候|何时|参加|出发|购买|去)/u,
  ] : [])];
  return questions.filter(q => patterns.some(re => re.test(q.text)) && !/^(?:如果|假如|假设|若|在.{0,12}情况下)/u.test(q.text)).map(q => q.id);
}
