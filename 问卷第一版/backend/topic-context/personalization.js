import { assessmentDimensions, assessmentQuestionIds } from './assessment.js';
// Only extract explicit statements from the user's question, never from a post.
export function extractQuestionFacts(query) {
  const facts = [];
  const add = (name, match, value = match?.[0]) => {
    if (!match) return;
    const prefix = query.slice(Math.max(0, match.index-8), match.index);
    if (/假如|假设|如果|不是|并非|朋友|同学|别人|有人/.test(prefix)) return;
    facts.push({ name, value, source: { type: 'question_text', text: match[0], start: match.index, end: match.index+match[0].length, trusted: false } });
  };
  const stage = query.match(/大[一二三四五]|研[一二三]|应届(?:毕业生)?|已毕业|在职|已经工作|工作\d+年/u);
  add('stage', stage);
  add('location', query.match(/[\p{Script=Han}]{2,10}(?:市|区|县|镇|街道|商圈)(?=附近|周边|有什么|有哪些|有啥|哪里|哪家|推荐|的美食|，|,)/u));
  const major = query.match(/(?:我是|我学的是|我读的是|我读|我学|^|[，,。\s])([\p{Script=Han}]{2,12}?)(?=大[一二三四五]|专业(?:的)?(?:学生|大|，|,|是|$)|学生)/u);
  if (major) {
    const offset = major[0].lastIndexOf(major[1]);
    const discipline = major[1].replace(/^(?:大[一二三四五]|研[一二三])(?:的)?/u, '');
    if (discipline.length >= 2 && !/^(我是|现在|目前|今年|一个|一名)$/u.test(discipline)) add('discipline', { 0: discipline, index: major.index+offset+major[1].indexOf(discipline) }, discipline);
  }
  add('budget', query.match(/(?:预算|每月租金|租金上限)(?:为|是|约|只有|不超过|最多|在)?\s*\d+(?:\.\d+)?\s*(?:到|至|[-~～])?\s*\d*(?:\.\d+)?\s*(?:万|千|k|K)?(?:元|块)?/u));
  const usage = query.match(/(?:主要|平时|只)(?:用于|用来|用作)([^，,。？！!?]{2,16})/u);
  add('usage', usage, usage?.[1]);
  add('housing', query.match(/(?:独居|独自住|和家人住|与家人同住|已经合租)/u));
  add('food', query.match(/(?:对[^，,。？！!?]{1,8}过敏|不吃[^，,。？！!?]{1,6}|只吃素|我是素食者)/u));
  add('experience', query.match(/(?:零基础|没有[^，,。？！!?]{0,6}经验|第一次(?:创业|开店|健身|露营))/u));
  if (/徒步|登山|露营|攀岩|溯溪|骑行|潜水|滑雪|漂流|越野/u.test(query)) {
    add('outdoorExperience', query.match(/第一次|初次|没有(?:同类|户外|徒步|登山|露营)?经验|零基础/u));
    add('team', query.match(/独自|一个人|跟团|与朋友同行|和朋友一起|朋友组队/u));
  }
  add('companions', query.match(/(?:独自(?:旅行|旅游|出游)|带孩子(?:旅行|旅游|出游)|和父母(?:旅行|旅游|出游))/u));
  return facts;
}

const extra = {
  outlookPurpose: ['你了解这个领域的前景，主要是为了什么？', ['考虑是否入行或选择相关方向', '判断是否继续当前工作', '考虑转向其他领域', '了解行业趋势']],
  outlookConcern: ['你最想了解前景的哪个方面？', ['机会与进入门槛', '收入与稳定性', '发展路径与能力积累', '长期变化']],
  outlookHorizon: ['你主要关注多长时间内的变化？', ['近期的选择', '未来一到三年', '更长期的发展', '还没有时间范围']],
  outlookEvidence: ['你目前主要参考哪类信息？', ['招聘或具体机会信息', '相关从业者经历', '行业数据或报告', '还没有可靠信息来源']],
  planTarget: ['你希望这次计划达到哪种程度？', ['先完成一次尝试', '掌握基本方法', '达到可持续实践的水平', '为更长期的目标做准备']],
  planResources: ['你目前可以投入的时间精力如何？', ['只能零散投入', '可固定安排少量时间', '可持续安排较多时间', '暂时还不能确定']],
  problemImpact: ['目前这件事对你的影响主要是什么？', ['阻碍眼前的任务', '影响长期选择', '增加时间或经济成本', '主要是需要厘清信息']],
  problemTried: ['你已经尝试到哪一步？', ['还没有开始尝试', '尝试过一种办法', '尝试过多种办法', '需要先明确问题']],
  diningScene: ['这次更接近哪种就餐场景？', ['日常一人用餐', '朋友或同事聚餐', '与家人一起吃饭', '逛街途中尝尝小吃']],
  direction: ['在就业与考研之间，你现在更希望先解决哪个疑问？', ['本科就业能进入哪些岗位', '读研对目标岗位是否有帮助', '是否继续本专业方向', '两条路径的时间与经济成本']],
  evidence: ['你已经通过哪些方式了解过目标工作？', ['有实习或项目实践', '与从业者交流过', '主要看过招聘或经验信息', '还没有系统了解']],
  readiness: ['如果考虑考研，你目前的准备情况如何？', ['已确定目标并开始准备', '有方向但尚未开始', '正在评估基础和备考时间', '尚未确定是否投入备考']],
  support: ['对继续读研期间的生活和学习开支，你目前有什么安排？', ['有比较明确的支持安排', '需要奖助学金或兼职补充', '更希望尽早获得稳定收入', '还没有核算相关开支']],
  constraints: ['围绕这次选择，你最不希望妥协的是什么？', ['总支出不超过承受范围', '不占用太多时间精力', '满足主要用途或目标', '以后仍有调整余地']],
  housingChecks: ['租住选择中，你最想进一步比较哪方面？', ['通勤距离与交通条件', '合同条款与租住稳定性', '居住设施与环境', '室友或邻里相处']],
  deviceChecks: ['这台设备的选择中，你还需要重点比较什么？', ['性能是否满足实际用途', '便携性与续航', '耐用性和售后', '兼容性与后续升级']],
  businessChecks: ['在投入之前，你最需要验证哪件事？', ['是否有稳定的顾客需求', '成本和现金流是否可承受', '自己能否承担日常经营', '退出或缩小投入的方式']],
};

export function selectPersonalizedQuestions(topic, facts, dimensionBank) {
  const known = new Set(facts.map(f => f.name));
  const studyPath = topic.domain === 'study' && topic.intent === 'path';
  const selected = topic.intent === 'assess' ? assessmentQuestionIds(topic) : topic.intent === 'outlook' ? ['outlookPurpose', 'outlookConcern', 'outlookHorizon', 'outlookEvidence']
    : topic.intent === 'plan' ? ['planTarget', 'experience', 'planResources', 'constraints']
    : topic.intent === 'solve' ? ['problemImpact', 'problemTried', 'constraints', 'goal']
    : topic.domain === 'food' ? ['location', 'food', 'budget', 'diningScene', 'priority'] : studyPath
    ? [...(!known.has('stage') ? ['stage'] : []), 'direction', 'readiness', 'support', 'evidence']
    : topic.intent === 'school' ? ['stage', 'school', 'time', 'budget']
    : topic.intent === 'major' ? ['stage', 'major', 'goal', 'time'] : [...topic.dimensions];
  const fallback = topic.domain === 'housing' ? 'housingChecks' : topic.domain === 'device' ? 'deviceChecks' : topic.domain === 'business' ? 'businessChecks' : 'constraints';
  const candidates = [...new Set(topic.intent === 'assess' ? [...selected, ...(topic.assessmentProfile === 'outdoor' ? ['outdoorDuration', 'outdoorLogistics'] : ['assessmentConditions', 'assessmentConcern'])] : [...selected, fallback, 'priority', 'goal', 'time'])];
  return candidates.filter(id => !known.has(id)).slice(0,4).map(id => {
    let [text, choices] = assessmentDimensions[id] || extra[id] || dimensionBank[id] || dimensionBank.goal;
    if (topic.intent === 'assess') text = `关于${topic.subject}，${text}`;
    const discipline = facts.find(f => f.name === 'discipline')?.value;
    if (topic.intent === 'outlook' && id === 'outlookPurpose') text = `你提到「${topic.subject}」，了解它的前景主要是为了什么？`;
    if (['planTarget', 'problemImpact'].includes(id)) text = `围绕「${topic.subject}」，${text}`;
    if (studyPath && discipline && id === 'direction') {
      text = `围绕${discipline}的就业与考研，你更希望先弄清什么？`;
      choices = [`${discipline}本科毕业的岗位选择`, `读研对${discipline}目标岗位的帮助`, '继续本专业还是转向其他方向', '就业与读研的时间和经济成本'];
    }
    if (studyPath && id === 'readiness') {
      const stage = facts.find(f => f.name === 'stage')?.value;
      if (stage) text = `你提到目前${stage}，如果准备考研，你的准备情况如何？`;
    }
    if (!studyPath && ['goal', 'priority', 'constraints'].includes(id)) text = `针对${topic.label}，${text}`;
    return { id, text, options: [...choices.map((label, i) => ({ id: `${id}_${i+1}`, label })), { id: `${id}_unknown`, label: '不确定 / 暂不提供', unknown: true }] };
  });
}
