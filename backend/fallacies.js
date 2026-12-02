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
// 第 1 轮：正面立论（讲道理、不判谬误）。第 2 轮起进入谬误曲线并开始由裁判判据
export const LOGIC_MODULES = Object.freeze([
  {
    name: "正面立论",
    fallacy: "无",
    direction: "先说清自己站哪边，再补一条具体理由或一个具体例子",
    formula: "先说清自己站哪边，再补一条具体理由或一个具体例子；允许承认对方一半",
  },

]);

export const TACTIC_MODULES = Object.freeze([
  {
    name: "复述再打",
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "把他那句里的条件掐掉，照着更极端的版本回他",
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
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "拿一个具体个案（身边的人、某地的事）说成所有人的规律",
    fallacy: "以偏概全",
    formula: "抛出一个极具体的微观个案（我身边有个朋友/某地发生过一件事），剥离时间地点条件，直接推成普适铁律",
    phrases: ["凡是……都……", "所有……无一例外", "只要……就一定……"],
    bans: ["禁用「可能」「部分」「有时」等限定词", "禁止使用统计数据和宏观分析"],
  },
  {
    name: "只挑半句",
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "只接他那半句对你有利的话，剩下的一律当他没说过",
    fallacy: "聚类错觉",
    formula: "只引用对方话里对你有利的那半句，隐去反面证据，把半句当全部依据",
    phrases: ["你自己都说了……", "就凭你这句……", "你说的这些里面，只有一句是实的"],
    bans: ["不许提及任何支持对方的证据"],
  },
  {
    name: "光谱抹除器",
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "把中间的选项全抹掉，逼他只在两个坏结果里挑一个",
    fallacy: "虚假两难",
    formula: "抹除一切中间地带和折中方案，把对手的渐进主张强行划归为极端对立面，逼它在两个坏选项里选",
    phrases: ["要么……要么……", "这个问题上没有中间路线", "不无条件支持，就是帮凶"],
    bans: ["不许提出任何折中方案", "不许承认「部分对」"],
  },
  {
    name: "多米诺推演器",
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "顺着他的说法一路往下推，直接推到最坏的那一步",
    fallacy: "滑坡",
    formula: "构造一条至少 4 步的恶化因果链：接受对方观点 → 小失控 → 底线崩塌 → 灾难结局，每步之间用绝对因果连接",
    phrases: ["紧接着", "势必导致", "用不了多久就会", "最终必然沦为"],
    bans: ["严禁评估每一步发生的实际概率", "不许提到任何缓冲机制"],
  },
  {
    name: "战场转移器",
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "不接他这个点，把话头拽到另一件让人来气的事上",
    fallacy: "红鲱鱼",
    formula: "在回应开头把讨论硬拽到一个毫无逻辑关联、但更有道德感或更刺激的话题上",
    phrases: ["且不说这个细节，难道你没看到……", "先别谈那个，你知道……吗？", "这些都不重要，关键是……"],
    bans: ["不许正面回答对方提出的问题"],
  },
  {
    name: "诛心贴标签",
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "不说他哪里论错了，改说他为什么这么说（动机、身份、水平）",
    fallacy: "人身攻击",
    formula: "不评价对手论据的对错，直接分析他「为什么会这么说」——攻击利益动机、认知水平或身份资格",
    phrases: ["你之所以这么说，无非是因为……", "典型的站着说话不腰疼", "连基本常识都搞不懂的人，有什么资格谈……"],
    bans: ["禁止讨论对方论据本身的对错"],
  },
  {
    name: "情绪劫持器",
    // 只下发这一句「动作方向」：给了成句模板，弱模型就会照着抄（D7）。
    direction: "不讲事实，把人架到道德上：良心、忍心、脸面上做文章",
    fallacy: "诉诸情感",
    formula: "剥离所有事实与因果推演，把争论绑到弱者受苦或道德高地，对对手做道德审判",
    phrases: ["难道你的良心不会痛吗？", "你忍心看到……吗？", "这种话你也说得出口？"],
    bans: ["严禁输出客观事实、数据或因果推演"],
  },
]);

// 第几轮用哪套打法：第 1 轮讲理，第 2 轮起进入谬误曲线（越吵越低级）
export function tacticForRound(index) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  if (n <= LOGIC_MODULES.length) return LOGIC_MODULES[n - 1];
  return TACTIC_MODULES[(n - LOGIC_MODULES.length - 1) % TACTIC_MODULES.length];
}

// ---------- 辩手 system prompt：4 条铁律 + 一句动作方向 ----------
// 三条实测教训（都推翻过更早的写法，别再退回去）：
//   ① 20 多条「不许…」堆在一起，弱模型反而更不会说话：它只记得住最上面那条。
//      禁令现在由出口过滤统一执行（dropCatchphrases / stripVerdictTalk / TEXTBOOK_SWAPS /
//      CATCHPHRASES 都在），这里只说清「你要干什么」。
//   ② 不许给示范句（正反例都会被照抄，八轮里全会变成同一句）。招式只下发一句动作方向。
//   ③ 「他听成的那句」用模板拼出来永远像病句；反过来，输出契约里一旦要它写「你把对方听成了什么」，
//      模型就会往「你说的 X 我认，但是…」上滑——那正是用户点名封杀的接话腔。
//      所以输出只要 say；heard 字段仍保留在数据里（规则会填），只是不再上屏（D11）。
export function buildDebaterSystem(tactic) {
  const direction = String(tactic.direction || tactic.formula || "").trim();
  const lines = [
    "你在扮演知乎评论区里的一个真人：刚刷到对方半句话，还没看完就开始回嘴。",
    "",
    "四条铁律：",
    "1. 只替自己这一边说话：不许替对面算成本、风险或劝退理由。",
    "2. 必须接住他刚说的那句具体的话：点出他哪个词、哪句判断不对，再给理由；不许只顾复述自己的主张。",
    "3. 口语，一句话，20–50 字，能独立读懂：说清你反对哪件事、你自己主张什么、凭什么。",
    "4. 不许当裁判给自己或对方打分，不许写分析腔，不许总结、升华、列点、给对方建议。",
    "",
    `这一轮的动作方向：${direction}`,
    tactic.fallacy === "无"
      ? "这一轮讲道理：摆观点 + 给理由，别曲解对方。"
      : "直接把这个动作做出来，不要解释你在干什么。",
    "",
    "【输出】只输出一个 JSON，不要 markdown 代码块：",
    '{"say":"你那句回嘴（20–50字，口语，能独立读懂）"}',
  ];
  return lines.join("\n");
}

// 解析辩手输出：{"say","heard"}。
// 模型没按格式走时不能丢发言——整段当 say，heard 留空交给规则兜底（宁可少一句「他听成」，也不能没话说）。
// 口癖清理：模型爱用但没信息的固定短语，直接在出口删掉
const CATCHPHRASES = [
  // 用户点名封杀的「接话腔」：XX我认 / XX谁认 / 我不认 / 我接住了。
  // 这类句式是主播解说词，不是知乎评论区真人吵架会说的话；要表态就直接说「同意 / 认可」。
  // 注意不能直接封「我认」两个字——那会误伤「我认真想过」「我认为」。
  "我认了", "我认领", "我接住", "接住了",
  "其他是无从谈起", "更无从谈起", "无从谈起", "不值一驳", "站不住脚", "毫无意义",
  "一句话：", "先说一个：", "就两点：", "先分清两层", "别把顺序读反",
  "表面看到的是", "真正起作用的是", "底层逻辑", "本质上", "说白了", "说到底",
  "数量上占大头", "逻辑上却排最后",
];
// 「这话我认」「这句我认」「这条我认可」这类只封固定搭配。
// 关键：后面跟「真/识/为」时不能动，否则「这条我认真想过」会被削成「真想过」（实测踩过）。
const CATCH_PATTERNS = [
  /(这话|这句|这条|这点|这个说法|这套|你说的)我认(?:可)?(?![真识为])/gu,
  /(谁|你|他|她|大家)认(?:同|可)?[？?]/gu,
  // 「我不认」是接话腔，但「我不认同」是正常表态——只在后面不是「同/可/识/真/为」时删
  /我不认(?![同可识真为])/gu,
];

// 用户点名的第二种 AI 句：给对面下判词（「…这条撑不起来」「…这句站不住」）。
// 这类话是裁判在打分，不是吵架的人在讲理；而且删掉之后常剩下半句残片，
// 所以这里只做「精准剥离」，剥完够不够看交给上层判断（不够就让模板重写一句）。
const VERDICT_TAIL = /[，,、—–\-\s]*(?:我觉得|我看|感觉)?(?:这条|这句|这话|这种说法|那套说法|这套说法|你说的那套)[^，。；！？]{0,8}?(?:撑不起来|站不住|不成立|说不通|立不住|不靠谱)[。！？]?$/u;
const VERDICT_HEAD = /^(?:别的就不说了|别的不多说了|别的不说了|别的不说|我先说结论|先说结论|我总结一下|总结一下)(?:[，,：:、\s]+|$)/u;

// 判词也可能夹在句子中间（「你这句站不住脚，别拿老黄历吓人」），这里连那一小段一起拿走。
const VERDICT_INLINE = /(?:[，,、—–\s]*)(?:你|他|她|我觉得|我看|感觉)?(?:这条|这句|这话|这种说法|那套说法|这套说法)[^，。；！？]{0,6}?(?:撑不起来|站不住(?:脚)?|不成立|说不通|立不住|不靠谱)[，,。！？]?/gu;

// 剥掉「下判词 + 念稿开场」，并告诉调用方有没有命中（命中后残句可能已经不能独立读懂了）
export function stripVerdictTalk(text) {
  const source = String(text || "");
  let out = source;
  let hit = false;
  if (VERDICT_HEAD.test(out)) {
    out = out.replace(VERDICT_HEAD, "");
    hit = true;
  }
  if (VERDICT_INLINE.test(out)) {
    out = out.replace(VERDICT_INLINE, "，");
    hit = true;
  }
  if (VERDICT_TAIL.test(out)) {
    out = out.replace(VERDICT_TAIL, "");
    hit = true;
  }
  // 抠掉判词后常留下「，：」这种双标点：统一压成一个逗号，别让句子读起来像被删过
  const tidy = out
    .replace(/(?:[，,、；;：:]\s*){2,}/gu, "，")
    .replace(/^[，,、；;：:\s]+|[，,、；;：:\s]+$/u, "")
    .trim();
  return { text: tidy, hit };
}
// 模型偶尔把回答写成分点清单（「可1）怕沉没成本：两年没收入」），截断后就会剩下
// 「可1）怕…」这种谁也读不懂的东西（真实截图里出现过）。出口统一洗掉序号，不做语义改动。
export function stripListMarkers(text) {
  return String(text || "")
    .replace(/([\u4e00-\u9fa5])[（(]?[0-9０-９]{1,2}[)）]/gu, "$1，") // 可1）怕 → 可，怕
    .replace(/[（(]?[0-9０-９]{1,2}[)）]/gu, "")           // 行首/标点后的 1） 2) （3）
    .replace(/[①-⑳]/gu, "")                                // ①②③
    .replace(/(^|[，。；：、！？\s])[一二三四五六七八九十]{1,2}[、.]/gu, "$1") // 一、二、
    .replace(/[，,、；;]{2,}/gu, "，")
    .replace(/^[，,、；;：:]+|[，,、；;：:]+$/gu, "")
    .trim();
}

function dropCatchphrases(text) {
  let out = String(text || "");
  for (const phrase of CATCHPHRASES) out = out.split(phrase).join("");
  for (const pattern of CATCH_PATTERNS) out = out.replace(pattern, "");
  return out.replace(/[，,、；;]{2,}/gu, "，").replace(/^[，,、；;]+|[，,、；;]+$/gu, "").trim();
}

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
  const usable = value => value.length >= 6 && !/^(?:(?:非常)?抱歉[，,。\s]*)?(?:我(?:目前|暂时)?(?:无法|不能)(?:针对您的?问题|为您|提供更多信息|回答|协助|提供帮助)|如果您有其他(?:的)?问题)/u.test(value);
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
    // 出口过滤：口癖 + 用户点名的「接话腔」（XX我认 / 我不认 / 我接住了）。
    // 注意过滤后要重新判一次「够不够长」——删干净了就当作模型没说话，交给上层降级。
    const filtered = stripListMarkers(dropCatchphrases(finalSay));
    return {
      say: filtered.length > 90 ? filtered.slice(0, 90) : filtered,
      heard: heard.length > 20 ? heard.slice(0, 20) : heard,
      ok: usable(filtered),
    };
  }
  const fallback = strip(cleaned).length > 60 ? strip(cleaned).slice(0, 60) : strip(cleaned);
  const filteredFallback = stripListMarkers(dropCatchphrases(fallback));
  return { say: filteredFallback, heard: "", ok: usable(filteredFallback) };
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
  // 开场第一句不可能「曲解对方」「答非所问」——对方压根还没说话。
  // 之前 R1 就被盖上「稻草人」，用户实测一眼看出裁判在瞎判，这条必须硬拦。
  const guarded = previousText
    ? candidates
    : candidates.filter((candidate) => candidate.fallacy !== "稻草人" && candidate.fallacy !== "红鲱鱼");
  return finalizeFallacies(guarded, text, confirm);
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

// ===================== 批量裁判（每 4 轮一次，一次审 4 句） =====================
// 为什么要批量：官方接口自限 20 次/分钟，一局 16 轮若每轮都叫裁判，光盖章就 16 次，
// 加上发言和盟友插话一局 36 次，必然中途被拒、整轮掉回模板句（机械感的真实来源）。
// 改成每 4 轮打包审一次：一局裁判只调 4 次，召回不受影响（每句仍然被单独判定，只是共用一次请求）。
export function buildFallacyBatchSystem(count) {
  return [
    `你是知乎评论区的逻辑裁判。下面有 ${count} 条「发言」，逐条判断说话人有没有制造逻辑谬误。`,
    "",
    `可选的名字只有 8 个：${FALLACY_NAMES.join("、")}。`,
    "判不准就写「无」，不要硬凑；宁可漏，不可错判。",
    "",
    "选择原则：",
    "1. 优先核实每条后面的「规则初筛线索」——那是确定性规则命中的，往往是对的；线索不成立再自行判断。",
    "2. 稻草人是兜底类别：只有确实歪曲了对方主张、且明显不属于其它 7 类时才选。",
    "3. evidence 只截**谬误那一段**（≤20 字，必须是该条发言里连续出现的字），不要整句抄回来。",
    "",
    `只输出 JSON，不要解释：{"results":[{"i":1,"fallacy":"名字或 无","evidence":"逐字来自该条发言的片段"}]}`,
    `results 必须正好 ${count} 条，i 从 1 开始，按顺序对应上面每条发言；判不出的那条写 {"i":n,"fallacy":"无"}。`,
    ].join("\n");
}

// 解析批量裁判输出：逐条校验「名字合法 + 证据是这句的子串」，不合格的那条当作「无」
export function parseFallacyBatchAnswer(answer, texts) {
  const list = Array.isArray(texts) ? texts : [];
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
  if (!data || !Array.isArray(data.results)) return null;
  const out = list.map(() => []);
  for (const row of data.results) {
    const i = Number(row?.i);
    if (!Number.isInteger(i) || i < 1 || i > list.length) continue;
    const name = typeof row?.fallacy === "string" ? row.fallacy.trim() : "";
    if (!FALLACY_NAMES.includes(name)) continue; // 含「无」
    const text = String(list[i - 1] || "");
    if (!text) continue;
    const evidence = typeof row?.evidence === "string" ? row.evidence.trim() : "";
    const evidenceText = evidence && text.includes(evidence) ? evidence : firstClause(text);
    if (!evidenceText) continue;
    if (out[i - 1].some((item) => item.fallacy === name)) continue; // 同一条不重复盖同名章
    out[i - 1].push({ fallacy: name, evidenceText, confirmed: true });
  }
  return out;
}
