// 逻辑谬误模块
// 从 debate.js 拆出来，目的：以后「加一种新谬误」只改这一个文件，不碰引擎。
// 内容：8 个谬误名（契约锁定）、规则判定、八轮战术曲线、辩手 prompt、裁判 prompt、裁判输出解析。

// ---------- 契约第 5 节固定的 8 个谬误名，一字不改 ----------
export const FALLACY_NAMES = Object.freeze([
  "人身攻击", "稻草人", "虚假两难", "滑坡", "以偏概全", "诉诸情感", "红鲱鱼", "聚类错觉",
]);

// ---------- 规则判定：人身攻击的骂人词库 ----------
export const INSULT_WORDS = Object.freeze([
  "蠢", "傻", "笨", "废物", "垃圾", "脑残", "无知", "低能", "白痴",
  "可笑", "幼稚", "弱智", "井底之蛙", "不配", "没资格", "水平差",
]);

// ---------- 规则判定：其余谬误的前置触发正则 ----------
export const FALLACY_PATTERNS = Object.freeze({
  虚假两难: [/要么.{1,20}要么/, /不是.{1,10}就是/],
  滑坡: [/迟早/, /最终/, /接下来就会/, /一发不可收拾/],
  以偏概全: [/所有人/, /都这样/, /我朋友/, /无一例外/],
  诉诸情感: [/你忍心/, /换你/, /大家都不容易/],
  稻草人: [/他认为/, /你无非是想说/, /他的意思是/],
});

// ---------- 八轮战术曲线：越吵越低级 ----------
// 每轮唯一指定一个"目标谬误"，并把它的**制造公式**热插进 prompt。
// 关键教训（实测）：只写「本轮战术：逼它选边」这种抽象标签是无效的——
// 模型会把它当学术名词，然后回退到默认的吵架模式（曲解对方 = 稻草人）。
// 所以每个模块必须给：制造公式 + 强制句式 + 禁用词。
export const TACTIC_MODULES = Object.freeze([
  {
    name: "复述再打",
    fallacy: "稻草人",
    formula: "删掉对方论点里的所有限定条件，把它推向极端版本，然后驳这个极端版本",
    // 实测坑：这里一旦出现固定的开场白，模型有极大概率照抄它，
    // 「照你这么说」的出场频率会远高于其它句式，八轮看下来非常出戏。
    // 所以短语只给"用途"，不给"成句模板"。
    phrases: ["把对方的话推到极端的那一刻", "让对方自己承认最坏的那种情况"],
    bans: [
      "不要承认对方有道理",
      "禁止以「照你这么说」「按你这么说」「照你的逻辑」开头——这类开场是被点名的高频套话",
    ],
  },
  {
    name: "孤例放大器",
    fallacy: "以偏概全",
    formula: "抛出一个极具体的微观个案（我身边有个朋友/某地发生过一件事），剥离时间地点条件，直接推成普适铁律",
    phrases: ["凡是……都……", "所有……无一例外", "只要……就一定……"],
    bans: ["禁用「可能」「部分」「有时」等限定词", "禁止使用统计数据和宏观分析"],
  },
  {
    name: "只挑半句",
    fallacy: "聚类错觉",
    formula: "只引用对方话里对你有利的那半句，隐去反面证据，把半句当全部依据",
    phrases: ["你自己都说了……", "就凭你这句……", "你说的这些里面，只有一句是实的"],
    bans: ["不许提及任何支持对方的证据"],
  },
  {
    name: "光谱抹除器",
    fallacy: "虚假两难",
    formula: "抹除一切中间地带和折中方案，把对手的渐进主张强行划归为极端对立面，逼它在两个坏选项里选",
    phrases: ["要么……要么……", "这个问题上没有中间路线", "不无条件支持，就是帮凶"],
    bans: ["不许提出任何折中方案", "不许承认「部分对」"],
  },
  {
    name: "多米诺推演器",
    fallacy: "滑坡",
    formula: "构造一条至少 4 步的恶化因果链：接受对方观点 → 小失控 → 底线崩塌 → 灾难结局，每步之间用绝对因果连接",
    phrases: ["紧接着", "势必导致", "用不了多久就会", "最终必然沦为"],
    bans: ["严禁评估每一步发生的实际概率", "不许提到任何缓冲机制"],
  },
  {
    name: "战场转移器",
    fallacy: "红鲱鱼",
    formula: "在回应开头把讨论硬拽到一个毫无逻辑关联、但更有道德感或更刺激的话题上",
    phrases: ["且不说这个细节，难道你没看到……", "先别谈那个，你知道……吗？", "这些都不重要，关键是……"],
    bans: ["不许正面回答对方提出的问题"],
  },
  {
    name: "诛心贴标签",
    fallacy: "人身攻击",
    formula: "不评价对手论据的对错，直接分析他「为什么会这么说」——攻击利益动机、认知水平或身份资格",
    phrases: ["你之所以这么说，无非是因为……", "典型的站着说话不腰疼", "连基本常识都搞不懂的人，有什么资格谈……"],
    bans: ["禁止讨论对方论据本身的对错"],
  },
  {
    name: "情绪劫持器",
    fallacy: "诉诸情感",
    formula: "剥离所有事实与因果推演，把争论绑到弱者受苦或道德高地，对对手做道德审判",
    phrases: ["难道你的良心不会痛吗？", "你忍心看到……吗？", "这种话你也说得出口？"],
    bans: ["严禁输出客观事实、数据或因果推演"],
  },
]);

// ---------- 辩手 system prompt：把"目标谬误"的制造公式热插进来 ----------
// 两条实测教训（推翻了最初的写法）：
//   ① 只给「本轮战术：逼它选边」这种抽象标签无效——模型会把它当学术名词，然后退回默认吵架模式（曲解=稻草人）。
//      所以每轮必须给：制造公式 + 可用句式 + 禁用词。
//   ② 「他听成的那句」用模板拼出来永远像病句（碎片本身就是半句）。改成让模型在同一次调用里一起写，
//      **不多花一次调用**，输出从纯文本换成两字段 JSON。
export function buildDebaterSystem(tactic) {
  const lines = [
    "你在扮演知乎评论区里的一个普通人。他刚刷到对方半句话，剩下没看完就开始回嘴。",
    "说话方式：像微信语音转文字——短、糙、带情绪，一句话怼回去。",
    "",
    "【反面例子 · 绝对不要写成这样】",
    "· 你这句话的表述存在逻辑矛盾，其本质上是在回避问题的核心。",
    "· 你的论证缺乏事实依据，无法支撑你所提出的观点。",
    "· 与其用考研回避选择，不如先想清楚你是真的需要学历，还是害怕进入就业市场。",
    "（这些是作文：有连接词、有归纳、有结论。看着就不像人在吵架。）",
    "",
    "【正面例子 · 要这个味道】",
    "· 避难所？你自己都说是「有风险的赛道」，那不就是想躲一阵。",
    "· 卡在岔路口纠结？纠结的人多半是没想清楚自己要干嘛。",
    "· 你说这话，那我问你，去年考完没上岸的那批人现在在干嘛。",
    "（短、直接、带反问；不解释、不总结、不列点。）",
    "",
    `【这一轮你干的这一件事】${tactic.name}：${tactic.formula}`,
    "把这个动作直接做出来就行，不要解释你在干什么。",
    "",
    "【硬性禁止】",
    "· 不许出现：本质、层面、维度、逻辑、论证、观点、范畴、机制、评估、综上、其二、换言之、某种意义上。",
    "· 不许用「照你这么说」「按你这么说」「按你的逻辑」这种套话开场。",
    "· 不许复述对方的原话：对方那句话里超过 6 个字的原词，不要成句照搬过来，最多点一个词就反驳。",
    "· 不许写「我认为」「从…来看」「与其…不如」「首先/其次」「这句话的表述」。",
    "· 不许总结、不许升华、不许给对方建议、不许列点。",
    "· 不许超过 30 个字；句尾不要加句号。",
    "",
    "【输出】只输出一个 JSON，不要 markdown 代码块：",
    '{"say":"你那句回嘴（≤30字，口语，必须带上碎片里的原词）","heard":"你把对方半句听成了什么（≤12字）"}',
  ];
  // 目标不是稻草人时，禁止把对方观点改写成更好打的版本
  if (tactic.fallacy !== "稻草人") {
    lines.push(
      "",
      "【绝对禁令】先顺着对方字面意思接一句，再打；严禁用「你的意思是…」曲解、夸大或篡改对方的观点。",
    );
  }
  return lines.join("\n");
}

// 解析辩手输出：{"say","heard"}。
// 模型没按格式走时不能丢发言——整段当 say，heard 留空交给规则兜底（宁可少一句「他听成」，也不能没话说）。
export function parseDebaterAnswer(answer) {
  const raw = typeof answer === "string" ? answer : "";
  const cleaned = raw.replace(/```json/giu, "").replace(/```/gu, "").trim();
  const strip = (value) => String(value || "").trim().replace(/^["「『]|["」』]$/gu, "").trim();
  let data = null;
  try {
    data = JSON.parse(cleaned);
  } catch {
    const braced = cleaned.match(/\{[\s\S]*\}/u);
    if (braced) {
      try { data = JSON.parse(braced[0]); } catch { data = null; }
    }
  }
  const usable = value => value.length > 0 && !/^(?:(?:非常)?抱歉[，,。\s]*)?(?:我(?:目前|暂时)?(?:无法|不能)(?:针对您的?问题|为您|提供更多信息|回答|协助|提供帮助)|如果您有其他(?:的)?问题)/u.test(value);
  if (data && typeof data === "object" && !Array.isArray(data)) {
    // 键名容错：小模型经常自己改名（reply / 回嘴 / attack / text…）。
    // 之前只认 say，一改键名就被判成「模型没说话」→ 整轮掉回模板句，界面一股机械腔。
    const pick = (...keys) => {
      for (const key of keys) {
        if (typeof data[key] === "string" && data[key].trim()) return data[key];
      }
      return "";
    };
    const say = strip(pick("say", "reply", "回嘴", "回击", "attack", "text", "answer", "content"));
    const heard = strip(pick("heard", "听成", "误读", "guess", "misread"));
    // 兜底：整个 JSON 只有「一个键、且是字符串」时，才把它当成这句回嘴
    // （不能按「只有一个非空字符串」来兜：{say:'',heard:'x'} 会把 heard 误当发言）
    let finalSay = say;
    if (!finalSay) {
      const keys = Object.keys(data);
      const HEARD_KEYS = new Set(["heard", "听成", "误读", "guess", "misread"]);
      if (keys.length === 1 && !HEARD_KEYS.has(keys[0])) {
        const only = data[keys[0]];
        if (typeof only === "string" && only.trim()) finalSay = strip(only);
      }
    }
    return {
      say: finalSay.length > 60 ? finalSay.slice(0, 60) : finalSay,
      heard: heard.length > 20 ? heard.slice(0, 20) : heard,
      ok: usable(finalSay),
    };
  }
  const fallback = strip(cleaned).length > 60 ? strip(cleaned).slice(0, 60) : strip(cleaned);
  return { say: fallback, heard: "", ok: usable(fallback) };
}

// ---------- 裁判 system prompt：判据与"制造特征"一一对应 ----------
export const FALLACY_JUDGE_SYSTEM = [
  "你是逻辑谬误裁判。只能从下面 8 个名字里选一个，或者回答「无」。",
  "",
  "判据（按制造特征识别，命中哪条就选哪个）：",
  "· 以偏概全：出现全称量化词（凡是/所有/无一例外/只要…就）+ 只有单个案例或极端个例",
  "· 聚类错觉：只凭少量片段/单侧样本就归纳出整体规律（把半句、个例当成全部依据）",
  "· 虚假两难：要么…要么… / 没有中间路线 / 不 X 就是 Y，抹掉折中方案",
  "· 滑坡：连续 ≥3 段的恶化因果链（紧接着/势必/最终）+ 灾难性结局，且不评估概率",
  "· 红鲱鱼：答非所问、把人引到一个与当前议题无关的话题上",
  "· 人身攻击：攻击对方的动机/身份/认知水平/资格，而不评价其论据",
  "· 诉诸情感：没有事实与推演，只有情绪词与道德审判（良心/忍心/冷血）",
  "· 稻草人：复述对方观点并去掉限定条件、推向极端，再驳这个极端版本（兜底类别）",
  "",
  "选择原则：",
  "1. 优先核实「规则初筛线索」——那是确定性规则命中的，往往是对的；线索不成立再自行判断。",
  "2. 优先选「最具体」的那个。稻草人是兜底类别：只有当这句话确实歪曲了对方主张、",
  "   且明显不属于其它 7 类时，才选稻草人。",
  "3. 判不准就回答「无」，不要硬凑。",
  "",
  "只输出 JSON，不要解释：{\"fallacy\":\"名字或 无\",\"evidence\":\"逐字来自原句的片段\"}",
  "evidence 只截**谬误那一段**（≤20 字），不要把整句抄下来；抄整句等于什么都没指出来。",
  "evidence 必须是原句里连续出现的字。",
].join("\n");

// ---------- 规则判定：不调用模型就能拿到候选 ----------
export function detectFallacies(utterance, previousUtterance, { confirm = null } = {}) {
  const text = utterance && typeof utterance.text === "string" ? utterance.text : "";
  if (!text) return [];
  const previousText = previousUtterance && typeof previousUtterance.text === "string" ? previousUtterance.text : "";
  const candidates = [];

  const insult = INSULT_WORDS.find((word) => text.includes(word)); // 人身攻击：骂人词库
  if (insult) candidates.push({ fallacy: "人身攻击", evidenceText: evidenceAround(text, insult) });

  for (const [fallacy, patterns] of Object.entries(FALLACY_PATTERNS)) { // 正则/关键词类
    const evidence = firstPatternEvidence(text, patterns);
    if (evidence) candidates.push({ fallacy, evidenceText: evidence });
  }

  if (previousText && isRedHerring(text, previousText)) { // 红鲱鱼：没在回应对方
    candidates.push({ fallacy: "红鲱鱼", evidenceText: firstClause(text) });
  }
  return finalizeFallacies(candidates, text, confirm);
}

// 取命中词周边一小段作证据（确保是子串），上下文各留 6 字
function evidenceAround(text, word) {
  const index = text.indexOf(word);
  return text.slice(Math.max(0, index - 6), Math.min(text.length, index + word.length + 6));
}

function firstPatternEvidence(text, patterns) {
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) return match[0];
  }
  return "";
}

// 红鲱鱼判定：对方发言的 2 字片段本句一个都没出现，视为没在回应对方
function isRedHerring(text, previousText) {
  const grams = new Set();
  for (let i = 0; i < previousText.length - 1; i += 1) {
    const gram = previousText.slice(i, i + 2);
    if (/[\u4e00-\u9fa5]{2}/.test(gram)) grams.add(gram);
  }
  if (grams.size === 0) return false;
  for (const gram of grams) if (text.includes(gram)) return false;
  return true;
}

export function firstClause(text) {
  const parts = text.split(/[。！？，,；]/).map((p) => p.trim()).filter(Boolean);
  return parts[0] || text;
}

// 规则命中后的确认：无模型则确定性盖章；有模型则由 confirm 回调决定
function finalizeFallacies(candidates, text, confirm) {
  const results = [];
  for (const candidate of candidates) {
    if (!FALLACY_NAMES.includes(candidate.fallacy)) continue; // 只允许 8 个名字
    if (!candidate.evidenceText || !text.includes(candidate.evidenceText)) continue; // 子串兜底
    const confirmed = typeof confirm === "function" ? confirm(candidate.fallacy, text) : true;
    if (confirmed) results.push({ ...candidate, confirmed: true });
  }
  return results;
}

// ---------- 解析裁判输出 ----------
// 名字必须在 8 个之内，证据必须是原句子串；不合法就当作「无」
export function parseFallacyAnswer(answer, text) {
  if (typeof answer !== "string" || !answer.trim()) return null;
  const cleaned = answer.replace(/```json/giu, "").replace(/```/gu, "").trim();
  let data = null;
  try {
    data = JSON.parse(cleaned);
  } catch {
    const braced = cleaned.match(/\{[\s\S]*\}/u);
    if (braced) {
      try { data = JSON.parse(braced[0]); } catch { data = null; }
    }
  }
  if (!data || typeof data.fallacy !== "string") return null;
  const name = data.fallacy.trim();
  if (!FALLACY_NAMES.includes(name)) return null; // 含「无」与任何自造名字
  const evidence = typeof data.evidence === "string" ? data.evidence.trim() : "";
  if (evidence && text.includes(evidence)) return { fallacy: name, evidenceText: evidence, confirmed: true };
  // 证据定位不到时退回整段首个分句，保证 UI 一定盖得上（宁可盖大不可盖空）
  return { fallacy: name, evidenceText: firstClause(text), confirmed: true };
}

// 把谬误名翻译成一句人话，供 digest 的 takeaways 使用
export function describeFallacy(name) {
  const map = {
    人身攻击: "攻击对方这个人、而不是论据",
    稻草人: "把对方的观点说极端了再打",
    虚假两难: "逼人在两个坏选项里选",
    滑坡: "把后果一路推演到灾难",
    以偏概全: "拿一个例子推全体",
    诉诸情感: "用情绪和道德代替论证",
    红鲱鱼: "把话题拽到别处",
    聚类错觉: "从少量片面样本里看出整体规律",
  };
  return map[name] || name;
}
