// Context-dependent judgments need conditions, not a generic purpose-selection form.
export function parseAssessment(text) {
  let subject = text.replace(/[？?！!。]+$/gu, '').replace(/[吗么呢吧]$/u, '');
  const suffix = /(?:到底|究竟|真的|真|是否|是不是|会不会|能不能|很|比较|太)*(?:有多大风险|有风险|有危险|安全不安全|安全|危险|风险大不大|风险大|风险高|风险如何|风险|靠不靠谱|靠谱|可靠不可靠|可靠|值得信任|能放心|合不合适|适不适合|适合我|适合|合适)$/u;
  const m = subject.match(suffix);
  if (!m) return null;
  const facet = /靠不靠谱|靠谱|可靠|信任|放心/u.test(m[0]) ? 'reliability' : /适合|合适/u.test(m[0]) ? 'suitability' : 'safety';
  subject = subject.slice(0, m.index).replace(/^(?:请问|我想知道|我想了解|我打算|我准备|我想|我是|我|第一次|初次|独自|一个人|跟团|参加|进行|去|做)+/u, '').replace(/(?:到底|究竟|真的|真|是否|是不是|会不会|的|还|是)$/u, '');
  if (subject.length < 2 || subject.length > 40 || /^(这个|那个|这样|它|这件事)$/u.test(subject) || /是什么|什么意思|原理|新闻|事故统计|发生了什么/u.test(subject)) return null;
  const activity = subject.match(/徒步|登山|露营|攀岩|溯溪|骑行|潜水|滑雪|漂流|越野/u)?.[0];
  const profile = activity ? 'outdoor' : /兼职|网课|平台|中介|培训|二手|机构|交易|拼团/u.test(subject) ? 'transaction' : 'general';
  return { subject: activity || subject, facet, profile };
}

export const assessmentDimensions = {
  outdoorScope: ['你希望重点了解哪类路线或活动环境？', ['成熟景区或维护完善的路线', '普通郊野或山地路线', '偏远、高海拔或需要专项技能的路线', '暂不限定，想先了解总体情况']],
  outdoorRiskFocus: ['你想优先弄清哪一类安全问题？', ['地形、天气等环境因素', '体能、经验与活动难度的关系', '组织管理和应急保障', '总体风险及常见误区']],
  outdoorEvidence: ['哪类信息更能帮助你理解这个问题？', ['事故成因与相关数据', '不同活动条件的比较', '参与者经历与案例', '活动条件的核实方法']],
  outdoorAudience: ['你希望了解哪类参与者的情况？', ['初次接触这类活动的人', '有一定经验的普通参与者', '儿童、长者或其他特定人群', '不限定人群，先看一般规律']],
  assessmentScope: ['你希望重点了解哪种讨论范围？', ['一般原理与影响因素', '不同场景下的差别', '特定人群或条件是否适用', '实例和信息核实方法']],
  assessmentEvidence: ['你更希望参考哪类信息？', ['数据或事实依据', '不同条件的比较', '真实使用或参与案例', '需要核实的条件清单']],
  route: ['你考虑的是哪种路线或场地？', ['成熟景区或维护完善的路线', '常规山野或非铺装路线', '偏远、复杂或需要专项技能的路线', '还没有确定具体路线']],
  outdoorExperience: ['你有多少同类活动经验？', ['第一次参加或几乎没有经验', '有少量同类活动经验', '经常参加相近难度的活动', '有专项训练或较多复杂环境经验']],
  team: ['你计划以什么方式参加？', ['独自参加', '与熟悉的朋友自行组织', '参加有明确组织者的团队', '同行和组织方式尚未确定']],
  preparation: ['路线信息和应急准备目前核实到哪一步？', ['已核实天气、路线、装备和联络安排', '只核实了其中一部分', '主要依赖组织方或同行者安排', '还没有开始核实']],
  outdoorConcern: ['你最担心活动的哪个方面？', ['路线与环境条件', '体能或活动经验是否匹配', '装备及途中补给', '组织和应急联络安排']],
  outdoorDuration: ['活动预计持续多久？', ['半天以内', '一天往返', '跨天或需要过夜', '还没有明确时长']],
  outdoorLogistics: ['活动地点与撤离安排目前明确吗？', ['地点、交通和撤离方式均已明确', '只明确了部分安排', '主要依赖其他参与者安排', '尚未核实这些信息']],
  informationSource: ['你主要通过什么渠道了解到这个对象？', ['可核实的官方或机构说明', '熟人或真实参与者介绍', '社交平台广告或推广', '目前只有零散信息']],
  commitment: ['目前是否涉及付款、资料提交或其他承诺？', ['尚未涉及', '被要求付款或交押金', '被要求提交个人资料或授权', '已参与，想复核相关条件']],
  verification: ['你已经核实过哪些信息？', ['主体身份、条款及独立来源', '只核实了其中一部分', '主要依据对方口头或宣传说明', '还没有开始核实']],
  assessmentGoal: ['这次判断主要与你的什么安排有关？', ['准备第一次尝试或使用', '准备长期参与或使用', '已经参与，想检查现有安排', '先了解条件，尚无具体安排']],
  assessmentConditions: ['你目前对具体使用或参与条件了解多少？', ['已有明确场景和条件', '知道大致场景，细节待确认', '不同方案之间还未确定', '目前只了解对象名称']],
  assessmentExperience: ['你对这类事情有多少相关经验？', ['初次接触', '尝试过但经验较少', '有持续使用或参与经验', '有较系统的学习或实践']],
  assessmentConcern: ['你最想进一步核实哪个方面？', ['使用或参与条件', '对自己是否适用', '信息来源是否可靠', '风险与退出、应急安排']],
};

export function assessmentQuestionIds(topic) {
  if (!topic.perspective?.hasConcretePersonalPlan) {
    if (topic.assessmentProfile === 'outdoor') return topic.perspective?.scope === 'personal_interest'
      ? ['outdoorScope', 'outdoorExperience', 'outdoorRiskFocus', 'outdoorEvidence']
      : ['outdoorScope', 'outdoorRiskFocus', 'outdoorEvidence', 'outdoorAudience'];
    return ['assessmentScope', 'assessmentConcern', 'assessmentEvidence', 'informationSource'];
  }
  if (topic.assessmentProfile === 'outdoor') return ['route', 'outdoorExperience', 'team', 'preparation', 'outdoorConcern'];
  if (topic.assessmentProfile === 'transaction') return ['informationSource', 'commitment', 'verification', 'assessmentGoal'];
  return ['assessmentGoal', 'assessmentConditions', 'assessmentExperience', 'assessmentConcern'];
}
