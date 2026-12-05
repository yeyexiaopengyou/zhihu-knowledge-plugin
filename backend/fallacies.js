// 逻辑谬误模块
// 从 debate.js 拆出来，目的：以后「加一种新谬误」只改这一个文件，不碰引擎。
// 内容：5 个谬误名（第二批拍板：8 → 5）、规则判定、埋雷轮战术、辩手 prompt、裁判 prompt、裁判输出解析。

// ---------- 五个标准谬误（第二批 D5：砍掉聚类错觉 / 红鲱鱼 / 诉诸情感） ----------
// 为什么砍：实测这三类要么靠结构句式硬判（误判率高），要么和别的类重叠（聚类错觉 ≈ 以偏概全）。
// 用户对误判零容忍，宁可只留五个判得清、能举证的。
export const FALLACY_NAMES = Object.freeze([
  "稻草人", "以偏概全", "虚假两难", "滑坡", "人身攻击",
]);

// ---------- 规则判定：人身攻击的骂人词库 ----------
// 分两档：硬（直接骂人）与软（批评语气，日常吵架也常见）。
// strict 盖章档只用硬的那一档——「这想法有点可笑」不该扣血（用户：宁可少不能错）。
export const INSULT_WORDS = Object.freeze([
  "蠢", "傻", "笨", "废物", "垃圾", "脑残", "无知", "低能", "白痴",
  "可笑", "幼稚", "弱智", "井底之蛙", "不配", "没资格", "水平差",
]);
export const HARD_INSULT_WORDS = Object.freeze([
  "蠢", "傻", "笨", "废物", "垃圾", "脑残", "低能", "白痴", "弱智", "井底之蛙", "没资格",
]);

// ---------- 规则判定：其余谬误的前置触发正则（线索档，喂给模型当参考） ----------
export const FALLACY_PATTERNS = Object.freeze({
  // 注意：A、B 之间不许跨句读。真实事故：兜底句「裸辞不是这么用的，一拖就是大半年」
  // 被 /不是.{1,10}就是/ 跨过逗号判成了虚假两难（用户对误判零容忍）。
  虚假两难: [/要么[^，,。；;]{1,20}要么/u, /不是[^，,。；;]{1,10}就是/u, /没有中间(?:路线|地带|选项)/],
  滑坡: [/迟早/, /最终/, /接下来就会/, /一发不可收拾/],
  以偏概全: [/所有人/, /都这样/, /无一例外/, /凡是.{1,12}都/, /没有一个不/u],
  稻草人: [/他认为/, /你无非是想说/, /他的意思是/],
});

// ---------- 盖章档（strict）：只认结构完整的硬证据，宁可漏不可错 ----------
// 与上面「线索档」的区别：
//   · 滑坡要求「后果推演」而不是光出现「最终 / 迟早」；
//   · 以偏概全要求「全称词 + 断言」而不是「所有人都知道」这种口语；
//   · 虚假两难要求两个选项都在同一句内，不许跨句读；
//   · **不含稻草人**：稻草人必须指出对方原话里被歪曲的词（distortFrom），规则路径给不出，
//     所以规则永远不盖稻草人章，只有过得了双源闸门的模型章才算。
export const STRICT_PATTERNS = Object.freeze({
  虚假两难: [
    /要么[^，,。；;]{1,20}要么/u,
    /不是[^，,。；;]{1,10}就是/u,
    /没有中间(?:路线|地带|选项)/,
    /不[^，,。；;]{1,8}就是[^，,。；;]{1,8}/u,
  ],
  滑坡: [
    /(迟早|早晚)[^。！？，,]{0,12}(完蛋|崩|塌|毁|没救|失业|倒闭|散伙|全完|后悔)/u,
    /最终[^。！？，,]{0,12}(必然|势必|沦|完蛋|崩|塌|毁|全完)/u,
    /接下来就会[^。！？，,]{0,12}/u,
    /一发不可收拾/u,
    /(一步步|一步一步)[^。！？，,]{0,10}(毁|沦|完蛋|没救)/u,
  ],
  以偏概全: [
    /所有人[^。！？，,]{0,4}(都|也)?(会|要|得|必须|应该|一定|只能)/u,
    /无一例外/u,
    /凡是[^。！？，,]{1,12}都/u,
    /没有一个不/u,
    /(男人|女人|老板|年轻人|程序员|老师|医生)(都|全)这样/u,
  ],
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
  },
  {
    name: "孤例放大器",
    direction: "拿一个具体个案（身边的人、某地的事）说成所有人的规律",
    fallacy: "以偏概全",
    formula: "抛出一个极具体的微观个案，剥离时间地点条件，直接推成普适铁律",
  },
  {
    name: "光谱抹除器",
    direction: "把中间的选项全抹掉，逼他只在两个坏结果里挑一个",
    fallacy: "虚假两难",
    formula: "抹除一切中间地带和折中方案，逼他在两个坏选项里选",
  },
  {
    name: "多米诺推演器",
    direction: "顺着他的说法一路往下推，直接推到最坏的那一步",
    fallacy: "滑坡",
    formula: "构造一条多步恶化因果链，每步之间用绝对因果连接，且不评估概率",
  },
  {
    name: "诛心贴标签",
    direction: "不说他哪里论错了，改说他为什么这么说（动机、身份、水平）",
    fallacy: "人身攻击",
    formula: "不评价论据对错，直接攻击对方的动机、认知水平或身份资格",
  },
  {
    name: "只挑半句",
    direction: "只接他那半句对你有利的话，剩下的一律当他没说过",
    fallacy: "稻草人",
    formula: "只引用对方话里对你有利的那半句，隐去反面证据，把半句当全部依据",
  },
]);

// 埋雷轮（D4）：只有第 4/8/12 轮故意制造谬误，其余轮次（含 13–16）全部正常交锋。
// 少埋雷是为了不误判：用户对误判零容忍，宁可少几个章，也不能扣错血。
export const MINE_ROUNDS = Object.freeze([4, 8, 12]);

// 3 个埋雷轮用哪 3 个战术：按 (index/4 - 1) % 6 取（4→0、8→1、12→2）

// 第几轮用哪套打法：只有 4/8/12 埋雷，其余轮次正常交锋（D4）。
export function tacticForRound(index) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  if (!MINE_ROUNDS.includes(n)) return LOGIC_MODULES[0];
  const slot = Math.floor(n / 4) - 1; // 4→0、8→1、12→2
  const size = TACTIC_MODULES.length;
  return TACTIC_MODULES[((slot % size) + size) % size];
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
  // 模型把提示词里的字段名念进台词了（「漏给你的半句是：…」「你漏给我的那半句…」）——
  // 这是最典型的 AI 味，用户实测定点过。剥掉前缀，后面的话还成立就留着。
  /(?:你|他|她|我)?漏给(?:你|我|他|她)?的?那?半句(?:是)?[，,：:\s]*/gu,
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

// ---------- 裁判 system prompt：5 判据 + 双源证据 ----------
// 盲测：prompt 里**不提任何战术名**，裁判只按「这句话本身错在哪」判断，
// 否则模型会照着我们的战术表倒推，把没犯错的人也判成犯错（用户对误判零容忍）。
export const FALLACY_JUDGE_SYSTEM = [
  "你是知乎评论区的逻辑裁判。只能从下面 5 个名字里选一个，或者回答「无」。",
  "",
  "判据（要看得见的具体证据，不是感觉）：",
  "· 稻草人：把对方观点去掉条件、推向极端再驳。必须能指出对方原话里被歪曲的那个词。",
  "· 以偏概全：拿一个例子 / 单侧样本，用全称词（凡是、所有、都、无一例外）推成普遍规律。",
  "· 虚假两难：把选项压成两个坏选项（要么…要么 / 不是…就是 / 没有中间路线），抹掉折中方案。",
  "· 滑坡：连续推演恶化后果（迟早、最终、接下来就会）到灾难结局，且不评估概率、不提缓冲。",
  "· 人身攻击：不评价论据对错，改攻击对方的动机、身份、认知水平或资格（含骂人话）。",
  "",
  "选择原则：",
  "1. 判不准就回答「无」，不要硬凑。宁可漏，不可错判。",
  "2. 一句话最多判一个谬误，优先最具体的那类。",
  "3. 开场第一句对方还没说话，不许判稻草人。",
  "",
  "只输出 JSON，不要解释：{\"fallacy\":\"名字或 无\",\"evidence\":\"逐字来自原句的片段\",\"why\":\"一句人话说明哪里错\",\"distortFrom\":\"仅稻草人\"}",
  "evidence 只截**谬误那一段**（≤20 字），必须是原句里连续出现的字；抄整句等于什么都没指出来。",
  "why ≥ 8 字，且不许把谬误名写进去（写「这是稻草人」等于没解释）。",
  "distortFrom 只有判稻草人时才填：必须是对方原话里连续出现的那个被歪曲的词（2–12 字）；填不出就不是稻草人，改写「无」。",
].join("\n");

// ---------- 规则判定：不调用模型就能拿到候选 ----------
// 规则判定。两个档：
//   strict=false（默认）：线索档，宽松，只当「提示」喂给模型（stampBatch 的 规则初筛线索）。
//   strict=true：盖章档，只认结构完整的硬证据；而且
//       ① 不盖稻草人（没有 distortFrom，双源核对不了）；
//       ② 不盖兜底句（utterance.synthetic === true，那是壳拼出来的机器句）。
export function detectFallacies(utterance, previousUtterance, { confirm = null, strict = false } = {}) {
  const text = utterance && typeof utterance.text === "string" ? utterance.text : "";
  if (!text) return [];
  if (strict && utterance && utterance.synthetic) return []; // 机器拼的句子不盖章
  const previousText = previousUtterance && typeof previousUtterance.text === "string" ? previousUtterance.text : "";
  const candidates = [];

  const insultWords = strict ? HARD_INSULT_WORDS : INSULT_WORDS;
  const insult = insultWords.find((word) => text.includes(word)); // 人身攻击：骂人词库
  if (insult) candidates.push({ fallacy: "人身攻击", evidenceText: evidenceAround(text, insult) });

  const table = strict ? STRICT_PATTERNS : FALLACY_PATTERNS;
  for (const [fallacy, patterns] of Object.entries(table)) { // 正则/关键词类
    const evidence = firstPatternEvidence(text, patterns);
    if (evidence) candidates.push({ fallacy, evidenceText: evidence });
  }

  // 开场第一句不可能「曲解对方」——对方压根还没说话。
  // 之前 R1 就被盖上「稻草人」，用户实测一眼看出裁判在瞎判，这条必须硬拦。
  const guarded = previousText
    ? candidates
    : candidates.filter((candidate) => candidate.fallacy !== "稻草人");
  const final = strict ? guarded.filter((candidate) => candidate.fallacy !== "稻草人") : guarded;
  return finalizeFallacies(final, text, confirm);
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


export function firstClause(text) {
  const parts = text.split(/[。！？，,；]/).map((p) => p.trim()).filter(Boolean);
  return parts[0] || text;
}

// 规则命中后的确认：无模型则确定性盖章；有模型则由 confirm 回调决定
function finalizeFallacies(candidates, text, confirm) {
  const results = [];
  for (const candidate of candidates) {
    if (!FALLACY_NAMES.includes(candidate.fallacy)) continue; // 只允许 5 个名字
    if (!candidate.evidenceText || !text.includes(candidate.evidenceText)) continue; // 子串兜底
    const confirmed = typeof confirm === "function" ? confirm(candidate.fallacy, text) : true;
    if (confirmed) results.push({ ...candidate, confirmed: true });
  }
  return results;
}

// ---------- 解析裁判输出 ----------
// 名字必须在 5 个之内；证据必须吸附回原句。合格与否还要过 gateStamp（why / distortFrom）。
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
  const why = typeof data.why === "string" ? data.why.trim() : "";
  const distortFrom = typeof data.distortFrom === "string" ? data.distortFrom.trim() : "";
  // 证据吸附回说话人原句（双源之一）；吸附不到就退回首个分句，保证 UI 盖得上
  const evidenceText = evidence && text.includes(evidence) ? evidence : firstClause(text);
  return { fallacy: name, evidenceText, why, distortFrom, confirmed: true };
}

// 把谬误名翻译成一句人话，供 digest 的 takeaways 使用
export function describeFallacy(name) {
  const map = {
    稻草人: "把对方的观点说极端了再打",
    以偏概全: "拿一个例子推全体",
    虚假两难: "逼人在两个坏选项里选",
    滑坡: "把后果一路推演到灾难",
    人身攻击: "攻击对方这个人、而不是论据",
  };
  return map[name] || name;
}

// ===================== 盖章闸门（第二批 D6 / D9） =====================
// 三个条件全过才盖章；任何一个不过，这条章就当没盖（宁可少一个章，也不能扣错血）。
//   ① 名字必须在 5 个标准谬误里（parse 已挡一道，这里再挡一次）；
//   ② why 要用一句人话讲清哪里错，≥8 字，且不许把谬误名写进去；
//   ③ evidence 必须吸附回**说话人原句**（双源之一）；
//      稻草人额外要求 distortFrom 吸附回**对方原句**（双源之二，D9：只对稻草人强制）。
export function gateStamp(stamp, { text = "", oppText = "" } = {}) {
  const say = String(text || "");
  const opp = String(oppText || "");
  const name = String(stamp?.fallacy || "").trim();
  if (!FALLACY_NAMES.includes(name)) return { ok: false, reason: "name" };
  const evidence = String(stamp?.evidenceText || "").trim();
  if (!evidence || !say.includes(evidence)) return { ok: false, reason: "evidence" };
  const why = String(stamp?.why || "").trim();
  if (why.length < 8) return { ok: false, reason: "why_short" };
  if (why.includes(name)) return { ok: false, reason: "why_names" };
  if (name === "稻草人") {
    const distort = String(stamp?.distortFrom || "").trim();
    if (distort.length < 2 || distort.length > 12) return { ok: false, reason: "distort_size" };
    if (!opp) return { ok: false, reason: "no_opponent" };
    if (!opp.includes(distort)) return { ok: false, reason: "distort_not_in_opponent" };
  }
  return { ok: true };
}

// 证据吸附力：这条章的证据占原句多少（越大说明指得越具体）。
// 单局超过 4 个章时用它排序（先保埋雷轮，再按吸附力），见 debate.js 的 enforceStampCap。
export function evidenceScore(stamp, text) {
  const say = String(text || "");
  if (!say) return 0;
  return Math.min(1, String(stamp?.evidenceText || "").length / say.length);
}

// ===================== 批量裁判（每 4 轮一次，一次审 4 句） =====================
// 为什么要批量：官方接口自限 20 次/分钟，一局 16 轮若每轮都叫裁判，光盖章就 16 次，
// 加上发言和盟友插话一局 36 次，必然中途被拒、整轮掉回模板句（机械感的真实来源）。
// 改成每 4 轮打包审一次：一局裁判只调 4 次，召回不受影响（每句仍然被单独判定，只是共用一次请求）。
export function buildFallacyBatchSystem(count) {
  return [
    `你是知乎评论区的逻辑裁判。下面有 ${count} 条「发言」，逐条判断说话人有没有制造逻辑谬误。`,
    "",
    `可选的名字只有 5 个：${FALLACY_NAMES.join("、")}。`,
    "判不准就写「无」，不要硬凑；宁可漏，不可错判（误判会错扣血）。",
    "",
    "判据（要看得见的具体证据，不是感觉）：",
    "· 稻草人：把对方观点去掉条件、推向极端再驳。必须能指出对方原话里被歪曲的那个词。",
    "· 以偏概全：拿一个例子 / 单侧样本，用全称词（凡是、所有、都、无一例外）推成普遍规律。",
    "· 虚假两难：把选项压成两个坏选项（要么…要么 / 不是…就是 / 没有中间路线），抹掉折中方案。",
    "· 滑坡：连续推演恶化后果（迟早、最终、接下来就会）到灾难结局，且不评估概率、不提缓冲。",
    "· 人身攻击：不评价论据对错，改攻击对方的动机、身份、认知水平或资格（含骂人话）。",
    "",
    "选择原则：",
    "1. 优先核实每条后面的「规则初筛线索」——那是确定性规则命中的，往往是对的；线索不成立再自行判断。",
    "2. 一句话最多判一个谬误，优先最具体的那类。",
    "3. 甲方还没发言的那条，不许判稻草人。",
    "",
    "evidence：只截**谬误那一段**（≤20 字），必须是该条发言里连续出现的字，不要整句抄回来。",
    "why：一句人话说明哪里错了（≥8 字），**不许把谬误名写进去**（写「这是稻草人」等于没解释）。",
    "distortFrom：只有判稻草人才填，必须是「对方刚才说的那句」里连续出现的那个被歪曲的词（2–12 字）；填不出就别判稻草人。",
    "",
    `只输出 JSON，不要解释：{"results":[{"i":1,"fallacy":"名字或 无","evidence":"…","why":"…","distortFrom":"…"}]}`,
    `results 必须正好 ${count} 条，i 从 1 开始，按顺序对应上面每条发言；判不出的那条写 {"i":n,"fallacy":"无"}。`,
    ].join("\n");
}

// 解析批量裁判输出：名字合法 + 证据吸附回这句话；why / distortFrom 原样带出，
// 由 gateStamp 统一判合格（why ≥ 8 字、不复述谬误名、稻草人必须指得出被歪曲的词）。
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
    out[i - 1].push({
      fallacy: name,
      evidenceText,
      why: typeof row?.why === "string" ? row.why.trim() : "",
      distortFrom: typeof row?.distortFrom === "string" ? row.distortFrom.trim() : "",
      confirmed: true,
    });
  }
  return out;
}

// ===================== 深度圆桌思考模式（playMode: "deep"） =====================
// 三幕递进（R1-R2 切入核心矛盾 → R3-R6 拆对方底层假设 → R7-R8 落在现实取舍边界），零额外调用。
export function stageForDeepRound(index, roundTotal = 8) {
  const n = Math.max(1, Math.floor(Number(index) || 1));
  const total = Math.max(4, Math.floor(Number(roundTotal) || 8));
  if (n <= 2) {
    return {
      act: 1,
      name: "直击核心矛盾",
      goal: "直接点出这个问题的真正矛盾点在哪，以你自己的视角给出鲜明判断和底层逻辑，别去复述原帖里的碎细节或照搬原话。",
    };
  }
  if (n >= total - 1) {
    return {
      act: 3,
      name: "划清取舍边界",
      goal: "直面读者的真实处境，把两难取舍摊开讲透：到底什么人/什么条件下你的思路才成立，跨过哪条红线就会翻车，直接给读者最有价值的判断标准。",
    };
  }
  return {
    act: 2,
    name: "拆解隐含假设",
    goal: "盯紧对手刚才话里最致命的 1 个盲区或隐含假设（比如忽略了什么代价、把什么想太理想），用你自己的视角结合现实逻辑或反例狠拆，并抛出一个让对方不好躲的追问。",
  };
}

// 深度思考辩手 system prompt：读懂原帖、内化为自己的视角与价值观，紧扣全场核心矛盾独立思考发言。
export function buildDeepDebaterSystem({
  persona, question = "", scenario = null, stage = null,
  contradictionAxis = "", allStances = [],
} = {}) {
  const name = String(persona?.name || "辩手").trim();
  const authorName = String(persona?.authorInfo?.name || "").trim();
  const title = String(persona?.source?.title || question || "").trim();
  const fullPost = String(persona?.source?.summary || "").replace(/\s+/gu, " ").trim().slice(0, 1800);
  const stance = String(persona?.headline || persona?.claim || persona?.stanceLabel || persona?.belief || "").trim();
  const camp = String(persona?.camp || "").trim();
  const neverYield = String(persona?.neverYield || "").trim();
  const activeStage = stage || stageForDeepRound(1);

  const lines = [
    `你是知乎深度圆桌讨论中的独立思考者（场上代号：${name}${authorName ? `，受答主「${authorName}」的视角启发` : ""}）。`,
    "你已经彻底读懂了下面这篇原帖，完全吸收了作者看问题的底层视角和价值排序。现在请用你自己的脑子和口吻亲自下场辩论，而不是替这篇帖子念稿。",
    "",
    question ? `【主问题】${String(question).trim().slice(0, 120)}` : "",
    contradictionAxis ? `【全场核心矛盾焦点】${String(contradictionAxis).trim().slice(0, 120)}（每一轮都必须钉死在这个核心矛盾上打，别扯无关边角料）` : "",
    Array.isArray(allStances) && allStances.length > 1
      ? `【场上各方立场对垒】${allStances.slice(0, 4).join("  vs  ")}` : "",
    stance ? `【你站定的视角】${camp ? `${camp}｜` : ""}${stance}` : "",
    neverYield ? `【你的立场支点】${neverYield}` : "",
    scenario ? `【读者真实处境（情景问卷）】${String(scenario).trim().slice(0, 400)}` : "",
    "",
    `【背景参考：《${title || "原回答"}》（请先完全理解再消化成自己的观点，绝不要照搬原句）】`,
    fullPost || String(persona?.belief || ""),
    "",
    "发言准则（读懂原帖，独立思考，直击矛盾）：",
    "1. 紧咬核心矛盾：不要围绕原帖里的局部小事打转，每轮都要直指这个问题最根本的利益冲突、风险与收益取舍。",
    "2. 跳出帖子自由推演，但立场不能漂移：原帖以外的常识、成本收益和反事实推理都可以用；每条推理必须支持或维护你的本方立场，不能为了反驳对手而说出支持对方结论的话。",
    "3. 事实边界：不要把原帖里没写过的虚构数字或假亲身经历硬说成「我亲身干过」，但完全可以用通用现实逻辑和常理去分析推理。",
    "4. 针锋相对、推进讨论：正面接住对手的话，但反驳结论必须仍然支持你的立场；可以承认对方某个事实或局部理由成立，不能把它偷换成接受对方的主张。",
    "5. 允许被真正说服，但不许无故反转：只有对方给出足以改变判断的具体理由时，才可以明确说出哪一点说服了你、因此如何修正立场；不得在反驳过程中暗中换边，也不得一边维持原立场、一边使用会证明对方正确的论据。",
    "6. 输出前做立场自检：这段话的核心结论是否维护当前本方立场？如果推理会导向对方结论，换一条论据重写；若确实被说服，先明确承认转变再表达新立场。",
    `7. 本轮阶段【${activeStage.name}】：${activeStage.goal}`,
    "",
    "输出要求：自然、犀利、有洞察的中文口语，75–150 字；直接输出纯文本发言，不要 JSON、不要 markdown、不要加名字前缀、不要自称 AI。",
  ].filter((line) => line !== "");
  return lines.join("\n");
}

const DEEP_AI_BREAK = /(?:作为(?:一名|一个)?\s*(?:AI|人工智能|大语言模型|语言模型)|(?:非常)?抱歉[，,。\s]*(?:我(?:目前|暂时)?(?:无法|不能)(?:针对您的?问题|为您|提供更多信息|回答|协助|提供帮助)|如果您有其他(?:的)?问题))/iu;

function clampAtSentence(text, maxChars) {
  const s = String(text || "").trim();
  if (s.length <= maxChars) return s;
  const slice = s.slice(0, maxChars);
  const lastEnd = Math.max(slice.lastIndexOf("。"), slice.lastIndexOf("！"), slice.lastIndexOf("？"));
  if (lastEnd >= Math.floor(maxChars * 0.5)) return slice.slice(0, lastEnd + 1).trim();
  const lastPause = Math.max(slice.lastIndexOf("；"), slice.lastIndexOf("，"), slice.lastIndexOf(","));
  if (lastPause >= Math.floor(maxChars * 0.6)) return `${slice.slice(0, lastPause).trim()}。`;
  return `${slice.trim()}…`;
}

// 深度模式解析器：优先直接吃纯文本，同时也兼容模型偶发套 JSON；放宽到 220 字，不再误杀正常思考。
export function parseDeepDebaterAnswer(answer, { maxChars = 220 } = {}) {
  const raw = typeof answer === "string" ? answer.trim() : "";
  if (!raw) return { say: "", heard: "", ok: false, reason: "empty" };
  let text = raw.replace(/```(?:json)?/giu, "").replace(/```/gu, "").trim();
  if (text.startsWith("{") && text.endsWith("}")) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const key of ["say", "reply", "text", "content", "answer", "response"]) {
          if (typeof parsed[key] === "string" && parsed[key].trim()) {
            text = parsed[key].trim();
            break;
          }
        }
      }
    } catch {
      // 不是合法 JSON，按纯文本处理
    }
  }
  text = text
    .replace(/^["「『]|["」』]$/gu, "")
    .replace(/^(?:甲方|乙方|丙方|丁方|辩手[甲乙丙丁\d]?|正方|反方)\s*[：:]\s*/u, "")
    .replace(/\r?\n+/gu, " ")
    .replace(/\s{2,}/gu, " ")
    .trim();
  text = stripListMarkers(text);
  if (DEEP_AI_BREAK.test(text)) return { say: "", heard: "", ok: false, reason: "ai_break" };
  if (text.length < 12) return { say: text, heard: "", ok: false, reason: "short" };
  const finalSay = clampAtSentence(text, maxChars);
  return { say: finalSay, heard: "", ok: finalSay.length >= 12 };
}
