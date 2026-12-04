// 动态立场（N=2~4 派）自测：node --test，零依赖，ESM
// 覆盖方案 v1.1 第 7 节阶段 1 的验收点：几派、谁不进营、四种熔断、长度约束、可追溯、确定性。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  planStance, planSignature, attitudeOf, objectOf, stanceClause, FUSE_CODES,
} from "../stance-plan.js";

const QUESTION = "考研还是直接工作？";

function post(contentId, summary, votes = 0, extra = {}) {
  return {
    contentId,
    title: QUESTION,
    summary,
    url: `https://www.zhihu.com/question/1/answer/${contentId}`,
    authorName: `${contentId}作者`,
    tags: [],
    voteUpCount: votes,
    ...extra,
  };
}

// 一场普通的考研争论：2 个支持、1 个反对、1 个具体方案、1 个和稀泥 + 帖主
const BASE = [
  post("a1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。读研三年出来，起点完全不一样。", 320),
  post("a2", "别急着考研，先工作两年更划算。攒经验攒钱，还能看清自己到底想干嘛，很多人考完研还是迷茫。", 280),
  post("a3", "看情况，如果家里条件一般，可以先工作两年再考，边干边考也行，至少不脱节。", 150),
  post("a4", "因人而异吧，每个人情况不一样，家里条件、专业前景都能改变答案，没有标准答案。", 90),
  post("a5", "考研值得，尤其本科一般的话，读研是改命的机会，别被「工作几年更有经验」骗了。", 60),
  post("owner", "我考研上岸了，现在在准备考公。考研这两年给我最大的变化是心态，别指望它一步到位。", 400),
];

const TWO_SIDED = [
  post("b1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。", 300),
  post("b2", "考研值得，尤其本科一般的话，读研是改命的机会。", 120),
  post("b3", "别急着考研，先工作两年更划算。攒经验攒钱，很多人考完研还是迷茫。", 260),
  post("b4", "没必要考研，现在很多岗位看作品不看学历，读研三年出来同学都已经带项目了。", 80),
];

// ---------- 分营 ----------
test("普通考研争论拆成 3 派：支持 / 反对 / 具体方案", () => {
  const plan = planStance({ posts: BASE, sourceContentId: "owner" });
  assert.equal(plan.ok, true);
  assert.equal(plan.camps.length, 3, `应出 3 派，实际：${plan.camps.map((c) => c.label).join("/")}`);
  assert.deepEqual(plan.camps.map((c) => c.kind), ["support", "oppose", "plan"]);
  // 标签必须**正面回答主问题**：支持X / 反对X / 方案名。
  // 不再从原帖正文正则切分句（真实语料里切出来的是「万看起来是一个很庞大的数字」这类碎片）。
  assert.deepEqual(plan.camps.map((c) => c.label), ["支持考研", "反对考研", "先上班攒底"]);
  assert.equal(plan.camps[0].label, plan.camps[0].headline, "标签就是卡面主张，三处同源");
  assert.ok(plan.axis.includes(plan.camps[0].label), "轴条拼的就是标签");
  assert.ok(plan.axis.includes(plan.camps[1].label), "轴条拼的就是标签");
  for (const camp of plan.camps) {
    assert.ok(camp.label.length <= 7, "标签太长：" + camp.label);
    assert.ok(!/^万|你已经|第一章/u.test(camp.label), "标签里混进了原帖碎片：" + camp.label);
  }
  assert.ok(plan.camps[0].quote.includes("门槛"), "发言人原话要整句保留：" + plan.camps[0].quote);
});

test("「因人而异」不参战：只进观众席，并说明原因", () => {
  const plan = planStance({ posts: BASE, sourceContentId: "owner" });
  const ids = plan.camps.flatMap((camp) => camp.memberIds);
  assert.ok(!ids.includes("a4"), "和稀泥不该被塞进任何营");
  assert.deepEqual(plan.sidelines.map((s) => s.contentId), ["a4"]);
  assert.equal(plan.sidelines[0].reason, "和稀泥");
});

test("帖主那篇不入营，只提供命题与帖主站位", () => {
  const plan = planStance({ posts: BASE, sourceContentId: "owner" });
  const ids = plan.camps.flatMap((camp) => camp.memberIds);
  assert.ok(!ids.includes("owner"), "帖主是被辩的对象，不该自己站一派");
  assert.equal(plan.proposition.object, "考研");
  assert.equal(plan.proposition.question, "考研还是直接工作");
  assert.ok(plan.proposition.ownerStance, "帖主观点要能单独拿出来给命题卡用");
});

test("N=2：只有两拨人就是两派，不为凑四框硬拆", () => {
  const plan = planStance({ posts: TWO_SIDED, sourceContentId: "b1" });
  assert.equal(plan.ok, true);
  assert.equal(plan.camps.length, 2);
  // 营的顺序按人多人少排（街机上最大的那派拿最显眼的位），这里只校验两边都在
  assert.deepEqual(plan.camps.map((c) => c.kind).sort(), ["oppose", "support"]);
});

test("四派：支持 + 反对 + 两种具体方案，标签不重样", () => {
  const posts = [
    ...TWO_SIDED,
    post("c1", "看情况，可以先攒两年钱再考研，先工作再考压力小很多。", 70),
    post("c2", "看情况，边工作边考研也行，脱产风险太大，在职二战更稳。", 65),
  ];
  const plan = planStance({ posts, sourceContentId: "b1" });
  assert.equal(plan.ok, true);
  assert.equal(plan.camps.length, 4);
  const labels = plan.camps.map((c) => c.label);
  assert.equal(new Set(labels).size, 4, `标签不能重样：${labels.join("/")}`);
  assert.equal(plan.camps.filter((c) => c.kind === "plan").length, 2);
});

test("maxCamps=2 时收敛到两营，但人不丢（进观众席有记录）", () => {
  const posts = [
    ...TWO_SIDED,
    post("c1", "看情况，可以先攒两年钱再考研，先工作再考压力小很多。", 70),
    post("c2", "看情况，边工作边考研也行，脱产风险太大，在职二战更稳。", 65),
  ];
  const plan = planStance({ posts, sourceContentId: "b1", maxCamps: 2 });
  assert.equal(plan.camps.length, 2);
  const kept = new Set([
    ...plan.camps.flatMap((camp) => camp.memberIds),
    ...plan.sidelines.map((s) => s.contentId),
  ]);
  for (const item of posts) {
    if (item.contentId === "b1") continue;
    assert.ok(kept.has(item.contentId), `不能在收敛时把人弄丢：${item.contentId}`);
  }
});

// ---------- 熔断 ----------
test("熔断·样本不足：可辩的回答不到 3 篇", () => {
  const plan = planStance({
    posts: [
      post("d1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。", 10),
      post("d2", "别急着考研，先工作两年更划算，攒经验攒钱更重要。", 8),
    ],
    sourceContentId: "d1",
  });
  assert.equal(plan.ok, false);
  assert.ok(plan.fuse.codes.includes(FUSE_CODES.TOO_FEW));
  assert.equal(plan.camps.length, 0, "熔断时不出营");
});

test("熔断·一边倒：80% 同方向且样本 ≥5", () => {
  const posts = [
    post("e1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。", 300),
    post("e2", "考研值得，尤其本科一般的话，读研是改命的机会。", 240),
    post("e3", "应该读研，硕导手里的资源比本科强太多，也更容易进大厂。", 180),
    post("e4", "必须先考研，不然连简历筛选都过不了，别说能力。", 120),
    post("e5", "看情况，如果家里条件一般，可以先工作两年再考。", 60),
  ];
  // 不给 sourceContentId：5 篇全部算样本，才是要验证的 80% 一边倒
  const plan = planStance({ posts });
  assert.equal(plan.ok, false);
  assert.ok(plan.fuse.codes.includes(FUSE_CODES.ONE_SIDED), `实际：${plan.fuse.codes.join(",")}`);
  assert.match(plan.fuse.messages.join(" "), /80%/u);
});

test("熔断·话题不一致：3 篇考研 + 2 篇买房", () => {
  // 真实场景里「话题不一致」= 抓到的几篇根本不是同一道题下的回答（标题不同）
  const posts = [
    post("f1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。", 300, { title: "考研还是直接工作？" }),
    post("f2", "考研值得，尤其本科一般的话，读研是改命的机会。", 240, { title: "考研还是直接工作？" }),
    post("f3", "别急着考研，先工作两年更划算，攒经验攒钱更重要。", 180, { title: "考研还是直接工作？" }),
    post("f4", "现在别买房，房价还在往下走，租房更灵活一些。", 90, { title: "现在该不该买房？" }),
    post("f5", "应该买房，结婚要房子，租房永远没有安全感。", 80, { title: "现在该不该买房？" }),
  ];
  const plan = planStance({ posts });
  assert.equal(plan.ok, false);
  assert.ok(plan.fuse.codes.includes(FUSE_CODES.MIXED_TOPIC), `实际：${plan.fuse.codes.join(",")}`);
});

test("熔断·纯经历贴：没人在下判断", () => {
  const posts = [
    post("g1", "我去年二战考研，整个过程很煎熬，最后调剂去了一个普通学校。", 300),
    post("g2", "考研那两年我每天六点起，图书馆占座占到手软。", 240),
    post("g3", "我身边考研上岸的朋友，后来大多去了体制内。", 180),
    post("g4", "复试被刷的那一年，我在出租屋里躺了一个月。", 90),
  ];
  const plan = planStance({ posts, sourceContentId: "g1" });
  assert.equal(plan.ok, false);
  assert.ok(plan.fuse.codes.includes(FUSE_CODES.EXPERIENCE_ONLY), `实际：${plan.fuse.codes.join(",")}`);
});

test("空输入不抛错，按样本不足熔断", () => {
  for (const args of [undefined, {}, { posts: [] }]) {
    const plan = planStance(args);
    assert.equal(plan.ok, false);
    assert.ok(plan.fuse.codes.includes(FUSE_CODES.TOO_FEW));
  }
});

// ---------- 卡面约束与可追溯 ----------
test("卡面长度：标签 ≤7 字、主张 ≤20 字、锚点 ≤24 字", () => {
  for (const fixture of [BASE, TWO_SIDED]) {
    const plan = planStance({ posts: fixture, sourceContentId: fixture[0].contentId });
    for (const camp of plan.camps) {
      assert.ok(camp.label.length <= 7, `标签太长：${camp.label}`);
      assert.ok(camp.headline.length <= 20, `主张太长：${camp.headline}`);
      assert.ok(camp.headline.length >= 4, `主张太短：${camp.headline}`);
    }
    if (plan.ok) assert.ok(plan.axis.length <= 24, `锚点太长：${plan.axis}`);
  }
});

test("争议锚点 = 阵营标签，且必须回答主问题（不再用原帖碎片）", () => {
  const plan = planStance({ posts: BASE, sourceContentId: "owner" });
  assert.match(plan.axis, /支持考研/u);
  assert.match(plan.axis, /反对考研/u);
  assert.ok(!/应该先考研/u.test(plan.axis), "轴条不该再用正文切片：" + plan.axis);
});

test("营里记的是真实帖 id：发言人取最高赞，人数对得上（不再有「弹药库」）", () => {
  const plan = planStance({ posts: BASE, sourceContentId: "owner" });
  const support = plan.camps[0];
  assert.deepEqual(support.memberIds, ["a1", "a5"]);
  assert.equal(support.speakerId, "a1", "发言人取营内最高赞");
  assert.equal(support.size, 2);
  assert.equal(support.solo, false);
  assert.equal(support.keyArguments, undefined, "「弹药库」已按用户要求去掉：谁说话就用自己的原话");
});

test("权重按参与人数算，和稀泥不占权重", () => {
  const plan = planStance({ posts: BASE, sourceContentId: "owner" });
  const total = plan.camps.reduce((sum, camp) => sum + camp.weight, 0);
  assert.ok(Math.abs(total - 0.8) < 1e-6, `3 营共 4 人 / 5 篇可辩 = 0.8，实际：${total}`);
});

test("同样输入两次结果完全一致（确定性）", () => {
  const a = planStance({ posts: BASE, sourceContentId: "owner" });
  const b = planStance({ posts: BASE, sourceContentId: "owner" });
  assert.deepEqual(a.camps, b.camps);
  assert.equal(a.axis, b.axis);
});

// ---------- 真实样本回归（data/sample-posts.json） ----------
test("真实样本「50 万辞职开店」：一边倒 → 熔断，并说清「大家是一个意思」", () => {
  const sample = JSON.parse(readFileSync(new URL("../../data/sample-posts.json", import.meta.url), "utf8"));
  const plan = planStance({ posts: sample.posts, sourceContentId: sample.posts[0].contentId });
  assert.equal(plan.object, "创业", "「辞职去开店」要判成创业，不是就业");
  assert.equal(plan.ok, false, "这份样本全是「先小规模验证」，没有对立面，不该硬演");
  assert.ok(plan.fuse.codes.includes(FUSE_CODES.ONE_SIDED));
  assert.match(plan.fuse.messages.join(" "), /一个意思/u);
  assert.equal(plan.camps[0].kind, "plan", "有条件/有步骤的回答要归到方案派");
  // 观众席不允许同一个人出现两次（营里算过的人不能再算一遍「没有对立面」）
  const ids = plan.sidelines.map((s) => s.contentId);
  assert.equal(new Set(ids).size, ids.length, `观众席有重复：${ids.join(",")}`);
});

// ---------- 底层判定（词表边界） ----------
test("条件句算折中：先把账算清楚再决定，不是支持也不是反对", () => {
  assert.equal(attitudeOf("建议先按房租、人工和备货，把这 50 万能撑几个月算清楚，再决定是否辞职。"), "折中");
});

test("「别人都考研」不能判成反对：别+人 不是劝阻", () => {
  assert.equal(attitudeOf("别人都觉得考研没用，我还是应该考研。"), "支持");
  assert.equal(attitudeOf("别急着考研，先工作两年更划算。"), "反对");
});

test("「别被…骗了」不能把支持判成反对", () => {
  assert.equal(attitudeOf("考研值得，尤其本科一般的话，读研是改命的机会，别被「工作几年更有经验」骗了。"), "支持");
});

test("对象识别：先命中先算，识别不出就是「这件事」", () => {
  assert.equal(objectOf("考研还是直接工作？"), "考研");
  assert.equal(objectOf("现在该不该买房"), "买房");
  assert.equal(objectOf("如何评价这届世界杯"), "这件事");
});

test("具体方案识别：先工作 / 边干边考 / 考不上再说 / 和稀泥", () => {
  assert.equal(planSignature("可以先工作两年再考"), "先上班攒底");
  assert.equal(planSignature("边工作边考研也行"), "边干边准备");
  assert.equal(planSignature("考不上再去找工作也不迟"), "先试试再说");
  assert.equal(planSignature("因人而异，没有标准答案"), "");
});

test("stanceClause 与 debate.js 同源实现保持一致", () => {
  assert.equal(stanceClause("我觉得应该先考研，学历是门槛"), "我觉得应该先考研");
  assert.equal(stanceClause(""), "");
});

test("非决策/因果题（如「为什么戴拿奥特曼人气不如迪迦」）：绝不出「觉得该干/觉得别干」，不被正文偶发「出国/上班」劫持", () => {
  const q = "为什么戴拿奥特曼的人气远远不如迪迦奥特曼";
  const posts = [
    post("u0", "我觉得迪迦在国内引进得早，电视台轮播很多年，国民度天然高一截。", 500, { title: q }),
    post("u1", "迪迦的人气高非常值得肯定，当年黄金档覆盖全国，戴拿播映渠道明显少了太多。", 320, { title: q }),
    post("u2", "不建议单看画质，很多人没看过戴拿是因为当年引进少，而且演员后来出国风波也劝退了一批粉丝。", 260, { title: "为什么大家更喜欢迪迦而不是戴拿" }),
    post("u3", "戴拿前期偏搞笑、结局又很悲壮，很多小朋友根本看不进去，没必要硬和迪迦比国民度。", 210, { title: q }),
    post("u4", "其实戴拿的剧情立意很重要，应该多看几遍后期回味，比纯爽剧更有深度。", 180, { title: q }),
  ];
  const plan = planStance({ posts, sourceContentId: "u0" });
  assert.equal(plan.ok, true, `应正常开辩，实际 fuse: ${JSON.stringify(plan.fuse)}`);
  assert.equal(plan.proposition.mode, "causal");
  const allLabels = plan.camps.map((c) => c.label).join("|");
  assert.ok(!/觉得该干|觉得别干/u.test(allLabels), `不能再出现觉得该干/觉得别干：${allLabels}`);
  assert.ok(!/出国|上班|考研|买房/u.test(allLabels), `不能被正文偶发词劫持成离题阵营：${allLabels}`);
  assert.ok(!/觉得该干|觉得别干|出国/u.test(plan.axis), `顶部轴条不能脏：${plan.axis}`);
});
