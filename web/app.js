const THEME_KEY = "zhihu-knowledge-display-mode";
const PROGRESS_KEY = "zhihu-knowledge-arcade-progress";
/* 临时本地演示：小屋商店把金币当成无穷——兑换不检查、不扣除，界面仍显示已存余额。改 false 即恢复原扣费。 */
/* Judge/public build: must be false. */
const HUT_COINS_INFINITE_DEMO = false;
const HUD_LEVEL_CAP = 30;
const VIEW_MS = 420;
const ARCADE_READ_MS = 520;
const ARCADE_READ_RECENT_MS = 8000;
/* Same-origin when UI is served under /app/ (local OR public). Extension pages still use local gateway. */
const GATEWAY_ORIGIN = location.pathname.startsWith("/app/")
  ? location.origin
  : "http://127.0.0.1:3000";
const GATEWAY_IS_APP = location.pathname.startsWith("/app/");
const GATEWAY_TIMEOUT_MS = 8000;
const ZHIHU_SESSION_STORAGE_KEY = "zhitan_zhihu_session_id";
const ZHIHU_AUTH_MESSAGE_SOURCE = "zhitan-zhihu-auth";
const ZHIHU_WORKBENCH_TYPES = new Set(["answer", "article"]);
const WEB_SEARCH_LIMIT = 20;
const SAMPLE_NOTE = "以下为示意问答，仅供联调界面和分身绑定来源，不是真实爬取的全文。";
const QUERY_STOP_WORDS = new Set(["的", "了", "吗", "呢", "是", "在", "有", "和", "与", "或", "啊", "吧", "么", "呀", "嘛"]);
const SNIPPET_MIN = 80;
const SNIPPET_MAX = 110;
const POINT_MAX_LEN = 28;
const GENERAL_TAGS = ["事实与进展", "原因分析", "方法建议", "不同看法"];
const TAG_HINTS = [
  { tag: "事实与进展", keys: ["进展", "通报", "恢复通车", "目前已", "最新消息"] },
  { tag: "原因分析", keys: ["原因", "为何", "导致", "因为"] },
  { tag: "方法建议", keys: ["建议", "教程", "方法", "步骤", "可以先"] },
  { tag: "不同看法", keys: ["不一定", "另一种", "其实不然", "不同看法"] },
  { tag: "最新进展", keys: ["最新进展", "刚刚恢复"] },
  { tag: "亲身探店", keys: ["探店", "排队", "店里"] },
  { tag: "避坑", keys: ["避坑", "踩坑"] },
  { tag: "风险与代价", keys: ["风险", "代价", "亏损", "撑过"] },
];
const SORTS = [
  { id: "default", label: "综合", short: "综合" },
  { id: "votes", label: "按赞同", short: "赞同" },
  { id: "time", label: "按时间", short: "时间" },
];
const AVATAR_COLORS = ["#1772f6", "#e6a23c", "#67c23a", "#f56c6c", "#9b59b6", "#13c2c2"];
const FOX_SCALE = 3;
const FOX_OUTLINE = "#E8F0FF";
const FOX_OUTLINE_DIRS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0],           [1, 0],
  [-1, 1],  [0, 1],  [1, 1],
];
const FOX_PALETTE = {
  ".": null,
  n: "#141414",
  w: "#f7f7f7",
  g: "#d6d6d6",
  s: "#9a9a9a",
  y: "#ffffff",
  t: "#ffe566",
  o: "#141414",
  m: "#ff3d9a",
  e: "#d6d6d6",
  c: "#9a9a9a",
};

const FOX_POSES = {
  idle: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  blink: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  nod: [
    "................................",
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......"
  ],
  ear: [
    "........nwww.n.....nnn..........",
    "........nwwww.n....nwww.n.......",
    "........nwwwwwss..nwwwwwn.......",
    "........nwwwwwwwsnwwwwwwn.......",
    "................wwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  held: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn........nnn.......",
    "..........nnnn........nnn.......",
    "..........nnnn........nnn.......",
    "..........nnnn........nnnn......",
    "................................",
    "................................",
    "................................",
    "................................"
  ],
  land: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnnn......nnnnn......",
    "..........nnnnn......nnnnn......",
    "..........nnnnn......nnnnn......",
    ".........nnnnnnn....nnnnnnnn....",
    "................................",
    "................................",
    "................................",
    "................................"
  ],
  tumble: [
    "................................",
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnn......nnnnn......",
    "..........nnnnn......nnnnn......",
    "..........nnnnn......nnnnn......",
    ".........nnnnnnn....nnnnnnnn....",
    "................................",
    "................................",
    "................................",
    "................................"
  ],
  rubHead: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwnnnnnnn...",
    "........nwwwwwwwwwwwwnnnnnnnnn..",
    ".......nwwwwwwwwwwwwwwnwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  rubArm: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    "....nnnnwwwwwwnnwwwwwwwwnnnnnnnn",
    "....nnnnwwwwwwwwwwwwwwwwnnnnnnn.",
    ".....nnnwwwwwwwwwwwwwwwwnnnnnn..",
    ".....nnnwwwwwwwwwwwwwwwwwnnnn...",
    ".....nnwwwwwwwwwwwwwwwwwwgnn....",
    ".....nnwwwwwwwwwwwwwwwwwggg.....",
    ".....nnwwwwwwwwwwwwwwwwgggg.....",
    ".....nnwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".......wwwwwwwwwwwwwwwwwwwwwnn..",
    ".......wwwwwwwwwwwwwwwwwwwwwnn..",
    ".......wwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn...wwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww...wwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww...wwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww...wwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn...wwwwwwwwwwwwwwwwwwwwwnn..",
    ".......wwwwwwwwwwwwwwwwwwwwwnnn.",
    ".......wwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  runA: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "...........nn...........nn......",
    "...........nn...........nn......",
    "...........nn...........nn......",
    "...........nn...........nn......",
    "...........nn...........nnnnnn..",
    "..........nnn...........nnnnnn..",
    ".........nnn....................",
    "................................"
  ],
  runB: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "............nn.........nn.......",
    "............nn.........nn.......",
    "............nn.........nn.......",
    "............nn.........nn.......",
    "..........nnnnnn.......nn.......",
    "..........nnnnn.........nnn.....",
    ".........................nn.....",
    "................................"
  ],
  sadRunA: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwnwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "...........nn...........nn......",
    "...........nn...........nn......",
    "...........nn...........nn......",
    "...........nn...........nn......",
    "...........nn...........nnnnnn..",
    "..........nnn...........nnnnnn..",
    ".........nnn....................",
    "................................"
  ],
  sadRunB: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwnwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "............nn.........nn.......",
    "............nn.........nn.......",
    "............nn.........nn.......",
    "............nn.........nn.......",
    "..........nnnnnn.......nn.......",
    "..........nnnnn.........nnn.....",
    ".........................nn.....",
    "................................"
  ],
  peek: [
    "................................",
    "................................",
    "................................",
    "................................",
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnw..nnnn........nnnn......",
    ".....nnw..nnnn........nnnn......",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................"
  ],
  happy: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwnwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwnwwnnnnnnn..",
    ".......nwwwwwwwwwwwwwnnwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  sad: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwnwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  curious: [
    "........nwww.n.....nnn..........",
    "........nwwww.n....nwww.n.......",
    "........nwwwwwss..nwwwwwn.......",
    "........nwwwwwwwsnwwwwwwn.......",
    "................wwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwnwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ],
  sleep: [
    ".........nnn.......nnn.......ttt",
    "........nwww.n.....nwww.n.tttt.t",
    "........nwwww.n...nwwwwwn.t.tttt",
    "........nwwwwwsssnwwwwwwn.ttt...",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnnn",
    ".......nwwwwwnnnnwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnnn......nnnnn......",
    "..........nnnnn......nnnnn......",
    "..........nnnnn......nnnnn......",
    ".........nnnnnnn....nnnnnnnn....",
    "................................",
    "................................",
    "................................",
    "................................"
  ],
  angry: [
    ".........nnn.......nnn..........",
    "........nwww.n.....nwww.n.......",
    "........nwwww.n...nwwwwwn.......",
    "........nwwwwwsssnwwwwwwn.......",
    "........nwwwwwwwwwwwwwwwnnn.....",
    "........nwwwwwwwwwwwwwwwnnnnn...",
    "........nwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwnnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwnnwwwwwwwwnnnnnnnn",
    ".......nwwwwwwwwwwwwwwwwnnnnnnn.",
    ".......nwwwwwwwwwwwwwwwwnnnnnn..",
    ".......nwwwwwwwwwwwwwwwwwnnnn...",
    "......nwwwwwwwwwwwwwwwwwwgnn....",
    "......nwwwwwwwwwwwwwwwwwggg.....",
    "......nwwwwwwwwwwwwwwwwgggg.....",
    "......nwwwwwwwwwwwwwwwwggwwn....",
    ".....nnnwwwwwwwwwwwwwwwwwwnnnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".....nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "nwww.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    ".nnn.nnwwwwwwwwwwwwwwwwwwwwwnn..",
    "....nnnwwwwwwwwwwwwwwwwwwwwwnnn.",
    ".....nnwwngwwwwwwwwwwwwwwgnwnn..",
    ".........ngggwwwwwwwwwwggn......",
    "..........nnnnnggggggnnn........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnn.........",
    "..........nnnn......nnnn........",
    "..........nnnn......nnnnn.......",
    ".........nnnnnn....nnnnnnn......",
    ".........nnnnnn.....nnnnnn......",
    "..........nnnn.......nnnn......."
  ]
};

const REACTS = ["blink", "nod", "ear"];
const MOODS = ["happy", "sad", "curious", "sleep", "angry"];
const MOOD_LINES = {
  happy: ["嘿嘿", "开心！", "好耶"],
  sad: ["呜…", "好委屈", "哼"],
  curious: ["嗯？", "这是啥", "盯"],
  sleep: ["呼…", "困了", "Zzz"],
  angry: ["哼！", "生气了", "不许戳"],
};
const MOOD_ICONS = {
  happy: [".nnnnn..", "nwwwww.n", "nww.nwwn", "nww.nwwn", "nwwwn.nn", "nwwwwnnn", ".nwwww.n", "..nnnn.."],
  sad: [".nnnnn..", "nwwwww.n", "nwwwwwwn", "nww.n.nn", "nwww.nnn", "nwwww.wn", ".nwwww.n", "..nnnn.."],
  curious: ["nnn.nnn.", "nww.nww.", "nwwwwwwn", "nww.nnnn", "nwwwnnnn", "nwwwwww.", ".nwwww.n", "..nnnn.."],
  sleep: [".nnnnn.t", "nwwwww.t", "nwwwwwwn", "nww....n", "nww.nnnn", "nwwwwww.", ".nwwww.n", "..nnnn.."],
  angry: [".nnnnn..", "nwwwww.n", "nwnwwwwn", "nw.nn.nn", "nwwwnnnn", "nwwwwww.", ".nwwww.n", "..nnnn.."]
};
const CLICK_LINES = {
  entry: ["嗯？", "要进去吗？", "嘿嘿", "点气泡呀"],
  results: ["哦！", "嘿嘿", "我跟你看", "别戳脸"],
  workbench: ["我在听", "哦", "左边是原帖"],
  account: ["嗯", "去左边换", "看山在"],
};
const BUBBLE_TEXT = {
  entry: "要用知探筛选这批结果吗？",
  questionnaire: "填完问卷，就能看筛选结果。",
  results: "要不要换一条看看？",
  workbench: "左边是原帖，右边是工作台。",
  account: "去左边切换显示模式。",
};
const PET_WORKBENCH_SLOTS = {
  author: "author-slot",
  debate: "debate-slot",
  fav: "fav-slot",
};
const DRAG_THRESHOLD = 8;
const PET_PAD = 8;
const PET_HOME_RIGHT = 18;
const PET_HOME_BOTTOM = 12;
/* 显示在桌宠右键菜单底部的构建号。**必须和 web/manifest.json 的 version 一致**，
   backend/test/web-assets.test.js 会校验。作用是让「我是不是还在跑旧代码」这件事
   不用开 DevTools 就能看出来 —— 排查缓存问题时被它坑过。 */
const PET_BUILD = "0.1.78";
const FALL_GRAVITY = 360;
const FALL_VY0 = 22;
const FALL_VY_MAX = 240;
/* 跟随鼠标时每一步走的像素（每 64ms 的基准步长）。
   实际速率 = 这个基准 × 坐骑倍数，见 PET_RIDE_SPEED。 */
const PET_FOLLOW_SPEED = 5.6;
/* 坐骑的跟随速度倍数：不佩戴 : 滑板车 : 自行车 : 敞篷车 : 飞机 : 飞碟 = 1 : 2 : 2 : 2.5 : 3 : 4。
   只按 id 查表 —— 不能用「有没有坐骑」一刀切，用户量的是每一档。 */
const PET_RIDE_SPEED = {
  "kick-scooter": 2,
  "bicycle": 2,
  "convertible": 2.5,
  "airplane": 3,
  "ufo": 4,
};
/* 会飞的坐骑：拖拽松手后不摔，直接飞回右下角并生气。
   其余坐骑照旧掉落 → 落地摔疼 → 揉一揉 → 回家。 */
const PET_FLY_RIDES = ["airplane", "ufo"];
/* 飞回家时每一步的间隔与步长（比走路快，看起来是「飞」回去的） */
const PET_FLY_STEP_MS = 34;
const PET_FLY_STEP_PX = 16;

const state = {
  query: "手里有 50 万，要不要辞职去开店？",
  note: SAMPLE_NOTE,
  posts: [],
  contrasts: [],
  contrastDim: "",
  /* 结果页的卡带来源提示：{ title, keyword, dismissed }。
     只是提示，不写进 custom_angles，也不触发重新筛选。 */
  cardSource: null,
  topics: [],
  topicId: "",
  topicKind: "",
  filterPlan: null,
  dataMode: "sample",
  /* 本地中转站（127.0.0.1:3000）连不上时置 true：界面要明说「后端没启动」，
     而不是静默退回示意数据，否则用户只会看到「连不上知乎」。 */
  gatewayDown: false,
  zhihuSessionId: "",
  zhihuUser: null,
  zhihuAuthMeta: null,
  zhihuFavlists: [],
  zhihuFavlistToken: "",
  zhihuFavlistTitle: "",
  zhihuFavlistItems: [],
  zhihuAuthBusy: false,
  rankKeywords: [],
  defaultRankKeywords: [],
  keywordSourceQuery: "",
  activePostId: "",
  selectedTags: new Set(),
  sort: "default",
  savedOnly: false,
  preferLived: false,
  webResults: [],
  webMeta: null,
  view: "entry",
  theme: "warm",
};

const pet = {
  pose: "idle",
  mode: "idle",
  dragging: false,
  leftDown: false,
  dragged: false,
  guardContext: false,
  sway: 0,
  grabX: 0,
  grabY: 0,
  startX: 0,
  startY: 0,
  x: null,
  y: null,
  vx: 0,
  vy: 0,
  flip: false,
  cycle: 0,
  walkFrame: 0,
  walkAt: 0,
  stepAcc: 0,
  lastTs: 0,
  mouseX: 0,
  mouseY: 0,
  lagX: 0,
  lagY: 0,
  followDist: 118,
  following: false,
  mood: "",
  tx: 0,
  ty: 0,
  sad: false,
  afterRub: "",
  actionUntil: 0,
  nextThink: 0,
  bubbleTimer: 0,
};

let viewTimer = 0;
/* 导航序号：每次 showView 递增。转场动画的收尾回调拿它判断自己是否已经过期 ——
   过期了还去写 state.view / 加 is-active / setSurface，就会把用户已经切走的新视图顶掉。
   曾因此出现「小屋 → 账户」后账户页 is-active 却被 html.is-hut-open 压成
   visibility:hidden 的纯背景空白页。 */
let navSeq = 0;
let flashTimer = 0;
let slotFlashTimer = 0;
let questionnaireSession = sessionStorage.getItem("zhitan-questionnaire-session") || "";
let questionnaireFlow = null;
let workbenchSeq = 0;
let arcadeReadTimer = 0;
let arcadeReadPending = false;
let arcadeReadPostId = "";
let arcadeReadAt = 0;
let reactTimer = 0;
let swayTimer = 0;
let idleBlinkTimer = 0;

function $(id) {
  return document.getElementById(id);
}

function makeEl(tag, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function setText(el, value) {
  el.textContent = value == null ? "" : String(value);
  return el;
}

function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch (err) {
    /* ignore */
  }
  return "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compactText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

const KW_FUNCTION = new Set([
  ...QUERY_STOP_WORDS,
  "什么", "怎么", "如何", "是否", "可以", "一下", "这个", "那个", "问题", "请问",
  "哪些", "哪个", "还是", "怎样", "为何", "为什么", "多少", "几个", "以及", "或者",
  "如果", "如果有", "因为", "所以", "然后", "还有", "不是", "就是", "真的", "比较", "大家",
  "感觉", "觉得", "应该", "需要", "知道", "看看", "说说", "问问", "有人", "有没有",
  "要不要", "是不是", "好不好", "会不会", "能不能", "该不该", "不该", "该", "多久", "要", "会",
  "什么样", "手里",
  "里面", "方面", "情况", "时候", "地方", "东西", "自己", "我们", "你们", "他们",
  "现在", "已经", "一种", "一些", "一起", "一直", "一手", "不要", "没有",
  "之后", "之前", "以后", "以前", "然后", "为了", "对于", "关于", "通过",
  "之间", "其中", "被", "把", "去", "后", "前", "不", "多", "所", "刚", "不再", "不向",
  "一个", "这种", "那种", "这样", "那样", "这么", "那么", "这个", "那个",
]);

const KW_NOUNS = new Set([
  "跨境通勤", "亲身经历", "事实与进展", "风险与代价", "不同看法", "原因分析", "方法建议",
  "转专业", "小笼包", "茶餐厅", "回乡证", "深港", "尖沙咀", "深圳", "香港",
  "深圳湾", "早茶",
  "口岸", "时间", "美食", "教程", "方法", "原因", "进展", "新闻", "通报",
  "合同", "实习", "证件", "签注", "医保", "暴雨", "地铁", "海关", "宵夜", "外卖",
  "关口", "早餐", "广告", "房子", "买房", "开店", "租房", "通车", "延误",
  "房价", "楼价", "楼盘", "物业",
  "年轻人", "楼市", "二手车", "驾照", "车位",
  "程序员", "美军", "贫铀弹", "劣化铀",
  "经济下行期", "经济下行", "粤港澳大湾区", "跨境", "英伟达", "以太网", "坠亡",
]);

const KW_VERBS = new Set([
  "过关", "通勤", "探店", "避坑", "排队", "辞职", "开店", "推荐", "预约", "备案",
  "挂号", "租房", "买房", "就医", "通车", "恢复", "开通", "延误", "北上",
  "购买", "买入", "卖掉", "出租", "求租", "入住", "搬家", "办理", "申请",
  "报名", "投资", "贷款", "还款", "通勤", "换乘",
  "引爆", "取代", "考研", "受控",
]);

// ===== 关键词抽取 =====
// 远端 a0e6e3f 为修「合并把关键词抽取整块吞掉」的 ReferenceError，从 cfb1e7a 原样补回了
// KW_PUNCT / keywordDictTerms / isNumeralToken / isVerbWord / isContentKeyword / segmentQueryWords /
// nextContentToken / mergeKeywordTokens / KW_NUMERALS。其中只有 isVerbWord 还有用 ——
// 其余几个只服务于 postClaimTerms 的旧写法 mergeKeywordTokens(segmentQueryWords(...))，
// 本文件已改用 kwMergedWords（词典优先切分、允许跨分词器边界取整词），它们没有调用点了。
// 两套关键词流水线并存只会让人改一半，所以不再保留。
function isVerbWord(word) {
  const token = String(word || "").trim();
  if (!token || isFunctionWord(token)) return false;
  if (KW_VERBS.has(token)) return true;
  if (token.length === 1 && KW_VERB_CHARS.has(token)) return true;
  if (token.length === 2 && KW_VERB_CHARS.has(token[0]) && KW_NOUN_SUFFIX.has(token[1])) return true;
  return false;
}

const KW_ADJECTIVES = new Set([
  "最新", "最大", "最好", "最低", "最高", "常见", "主要", "一般", "相关", "真正", "可能", "适合",
]);

const KW_UNITS = new Set(["万", "亿", "千万", "百万", "元", "块", "年", "天", "小时", "分钟"]);
const KW_MEASURE = new Set([
  ...KW_UNITS,
  "吨", "岁", "个", "次", "台", "件", "条", "张", "辆", "座", "所", "家", "间",
  "遍", "趟", "名", "杯", "碗", "份", "套", "圈", "层", "步", "项", "期", "届",
  "米", "斤", "克", "升", "度", "倍", "本", "篇", "只", "支", "棵", "颗", "粒",
  "公斤", "千克", "公里", "千米", "厘米", "毫升", "兆", "万亿", "日", "级",
]);
const KW_VERB_CHARS = new Set("买卖开关租住吃喝走看找换转办报读考打跑乘骑退订选购置投存取汇缴申签备挂搬拍住".split(""));
const KW_NOUN_SUFFIX = new Set("房店铺屋楼馆场站园街路巷港口岸证卡费税险餐饭菜业市镇村区湾岛山河湖海线网课班车船机票门厦宅岗塔桥咀价盘员人县省州乡症期长".split(""));

function isFunctionWord(word) {
  const token = String(word || "").trim();
  if (!token || QUERY_STOP_WORDS.has(token) || KW_FUNCTION.has(token)) return true;
  if (/^(不|没)(该|要|会|能|好|是|有)$/.test(token)) return true;
  return false;
}

function isQuantity(word) {
  const token = String(word || "").replace(/\s+/g, "");
  if (token.length < 2) return false;
  if (KW_NUMBER.test(token)) return true;
  const match = token.match(/^(\d+(?:\.\d+)?|[一二三四五六七八九十百千万两零半]+)(.+)$/u);
  return Boolean(match && KW_MEASURE.has(match[2]));
}

function isNounWord(word) {
  const token = String(word || "").trim();
  if (!token || isFunctionWord(token)) return false;
  if (KW_NOUNS.has(token) || isQuantity(token)) return true;
  if (/^[A-Za-z][A-Za-z0-9]{1,15}$/.test(token)) return true;
  if (token.length >= 2 && KW_NOUN_SUFFIX.has(token.slice(-1))) return true;
  if (/^[\u4e00-\u9fff]{2,4}$/.test(token) && !KW_VERBS.has(token) && !KW_ADJECTIVES.has(token)) {
    return !KW_VERB_CHARS.has(token[0]) || KW_NOUN_SUFFIX.has(token.slice(-1));
  }
  return false;
}

/* 结果页关键词只保留名词性成分：虚词、形容词、纯动词一律剔除。
   两点例外，否则「手里有 50 万，要不要辞职去开店？」这种问句会把关键词栏清空：
   - 数量短语（50万、三年）在中文里是名词性的，保留；
   - 「辞职 / 考研」这类动宾式在句子里当话题名词用，也保留。 */
const KW_TOPIC_VERBS = new Set([
  "辞职", "考研", "考公", "读研", "跳槽", "转行", "创业", "留学", "移民", "加班", "内卷", "躺平",
  "减肥", "健身", "结婚", "离婚", "生娃", "养老", "理财", "存钱", "攒钱", "省钱",
  "出国", "回国", "返乡", "转学", "退学", "休学", "复读", "二战",
]);

/* isNounWord 为了做高亮，把「首字不是动词字」的 2-4 字词都算名词，太宽松：
   「好吃 / 严重 / 耐用 / 值得 / 愿意 / 评价 / 注意」都会被放进来。
   结果页的关键词栏要的是名词，这里补一层黑名单 + 词尾/词首规则把它收紧。 */
const KW_NON_NOUN = new Set([
  "好吃", "好玩", "好看", "难吃", "难用", "好用", "耐用", "实用", "值得", "适合", "便宜", "严重",
  "明显", "普通", "重要", "简单", "复杂", "困难", "容易", "安全", "危险", "健康", "正常", "稳定",
  "合理", "具体", "基本", "一般", "实际", "真正", "主要", "常见", "特别", "方便", "麻烦", "舒服",
  "评价", "注意", "愿意", "需要", "想要", "觉得", "认为", "知道", "希望", "喜欢", "讨厌", "支持",
  "反对", "建议", "推荐", "考虑", "担心", "害怕", "决定", "选择", "尝试", "开始", "结束", "继续",
  "停止", "增加", "减少", "提高", "降低", "改变", "影响", "帮助", "解决", "处理", "准备", "计划",
  "安排", "要求", "允许", "禁止", "包括", "属于", "成为", "进行", "实现", "达到", "获得", "失去",
  "保持", "坚持", "放弃", "参加", "举办", "召开", "发布", "宣布", "报道", "调查", "研究", "分析",
  "讨论", "判断", "确认", "保证", "确保", "使用", "利用", "提供", "带来", "造成", "导致", "产生",
  "形成", "出现", "发生", "存在", "具有", "拥有", "得到", "取得", "完成", "经过", "随着", "排队",
  "通关", "转行", "跳槽", "加班", "内卷", "躺平", "值得", "相比", "对比", "取决于", "算不算",
  "年轻", "适合",
]);

function isNounKeyword(word) {
  const token = String(word || "").trim();
  if (!token || isFunctionWord(token)) return false;
  if (KW_ADJECTIVES.has(token) || KW_NON_NOUN.has(token)) return false;
  /* 「家庭的」「慢慢地的」「知道了」这类词尾一定是助词/语气词，不是名词 */
  if (/[的地得了着过吗呢吧啊么]$/.test(token)) return false;
  /* 「最好便宜」「非常适合」这类是程度副词开头的短语 */
  if (/^(最|很|太|更|挺|非常|特别|比较|相当|有点|稍微|十分)/.test(token)) return false;
  /* 指示/疑问/量词开头的是「哪些坑」「这种人」这种残缺片段 */
  if (/^(些|哪|这|那|几|每|某|多少|什么|怎|为何|如何)/.test(token)) return false;
  /* 「适合普通」是形容词被硬拼出来的，开头命中黑名单就丢掉；
     但「年轻人」「二手车」这类词尾是名词性后缀的要放行。 */
  if (!KW_NOUN_SUFFIX.has(token.slice(-1))) {
    for (const bad of KW_NON_NOUN) {
      if (token.length > bad.length && token.startsWith(bad)) return false;
    }
  }
  if (isQuantity(token)) return true;
  if (KW_TOPIC_VERBS.has(token)) return true;
  return isNounWord(token);
}

const KW_DICTIONARY = [...new Set([...KW_NOUNS, ...KW_VERBS, ...KW_TOPIC_VERBS, "生物系"])].sort((a, b) => b.length - a.length);
const KW_WHOLE = /《([^》]+)》|“([^”]+)”|‘([^’]+)’|"([^"]+)"|[\p{Script=Latin}0-9]+(?:[._-][\p{Script=Latin}0-9]+)*(?:\+\+|#)?/gu;
const KW_NUMBER = /^(?:\d+(?:\.\d+)?|[一二三四五六七八九十百千万两零半]+)$/u;
const KW_HAN = /^\p{Script=Han}+$/u;
const KW_SUFFIX = /^[省市区县州镇乡村网症期长]$/u;
const KW_SURNAME = /^[王李张刘陈杨黄赵吴周徐孙马朱胡林何郭高罗郑梁宋谢唐许韩邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱戴严莫孔汤向常武乔]$/u;
const KW_NAME_CONTEXT = /^(?:(?:已|刚|将|近日|已经|突然|正式|再次))?(?:(?:宣布|表示|发文|称|说|被|起诉|状告))?(?:离职|辞职|卸任|就任|出任|当选|去世|回应|道歉|获奖|结婚|离婚|复出|退休|起诉|被诉)/u;
const KW_LATIN = /^\p{Script=Latin}/u;
const KW_VERSION = /^\d+(?:\.\d+)*(?:[a-z]\d*)?$/iu;
const KW_ASCII_SUFFIX = /^[a-z]$/iu;

function keywordTokens(query) {
  const tokens = [];
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("zh-Hans", { granularity: "word" }) : null;
  const addWords = (text, offset) => {
    if (segmenter) {
      for (const { segment, index, isWordLike } of segmenter.segment(text)) {
        if (isWordLike) tokens.push({ word: segment, start: offset + index, end: offset + index + segment.length });
      }
    } else {
      for (const { 0: word, index } of text.matchAll(/[\p{L}\p{N}]+/gu)) {
        tokens.push({ word, start: offset + index, end: offset + index + word.length, unsegmented: true });
      }
    }
  };
  let end = 0;
  for (const match of query.matchAll(KW_WHOLE)) {
    addWords(query.slice(end, match.index), end);
    end = match.index + match[0].length;
    const quoted = match.slice(1).find(part => part !== undefined);
    tokens.push({ word: (quoted ?? match[0]).trim(), start: match.index, end, quoted: quoted !== undefined, technical: quoted === undefined && KW_LATIN.test(match[0]) });
  }
  addWords(query.slice(end), end);
  return tokens;
}

/* ===== 结果页关键词：按「主谓宾定状补」切分 =====
   没有模型可用，用规则近似中文句子成分：
     · 谓：动词性成分（含「辞职 / 考研」这类动宾式），后面跟「得/到/成/完/好/起来」
       这类补语时并成一个词 —— 谓 + 补
     · 主 / 宾 / 定：名词性成分。第一个名词算主语，谓语之后的名词算宾语，
       其余并列名词算定语（不硬拼，避免拼出「香港年轻人」这种过窄的词）
     · 状：程度 / 时间副词（很、都、已经、现在、可能…）和疑问词不单独成词，直接丢
     · 虚词：的 / 了 / 吗 / 呢 等丢掉
   最后按句子顺序输出，最多 4 个；超了先砍定语，再砍靠后的谓语。 */
const KW_ROLE_MAX = 4;
const KW_ROLE_DROP = new Set([
  "很", "太", "更", "最", "都", "就", "才", "也", "还", "又", "再", "已经", "正在", "马上",
  "一直", "总是", "经常", "常常", "偶尔", "特别", "非常", "比较", "相当", "有点", "稍微",
  "十分", "大概", "也许", "可能", "其实", "当然", "确实", "真的", "到底", "究竟", "仍然",
  "依然", "逐渐", "终于", "立刻", "刚刚", "快要", "赶紧", "顺便", "反而", "居然", "竟然",
]);
/* 补语标记：跟在前面的谓语后面，合成一个词 */
const KW_COMPLEMENT = new Set(["得", "到", "成", "完", "好", "住", "掉", "起来", "下去", "出来", "过来", "回来"]);

/* 成分权重：主 > 宾 > 谓 > 定。超过 4 个时按这个顺序砍 */
function kwRoleWeight(role) {
  if (role === "subj") return 4;
  if (role === "obj") return 3;
  if (role === "pred") return 2;
  return 1;
}

/* 是不是动词性成分（含「辞职 / 考研」这类动宾式）。
   实现见上面「关键词抽取」恢复块里的 isVerbWord（远端 a0e6e3f 从 cfb1e7a 原样补回，
   两边逻辑逐行一致，这里不再重复定义 —— 重复的 function 声明只会让后一个静默覆盖前一个）。
   远端另有一套字符串版的 segmentQueryWords / mergeKeywordTokens，是 postClaimTerms 的旧依赖；
   本文件已改用 kwMergedWords（带词典优先切分），那两个函数现在没有调用点。 */

/* 把一句话切成「已经合并好的词」，返回 [{ text, start, protected }]。
   protected = 引号里 / 技术词 / 分词器不可用时的整块，这类词不按名词规则过滤。
   合并规则照抄远端那版（数量短语 / 字母+版本号 / 姓+名 / 省市县后缀），
   但**先走一遍词典优先的最长匹配**：Intl.Segmenter 会把「考研二战」切成
   考 / 研二 / 战、把「马斯克」切成 马 / 斯克，关键词栏就会冒出「考」「研二」这种碎片。
   词典命中时允许跨过分词器给的词边界（只在中日韩文字段里跨，不碰引号 / 技术词）。 */
function kwMergedWords(text) {
  const q = compactText(text);
  if (!q) return [];
  const tokens = keywordTokens(q);
  const locked = tokens.filter((token) => token.quoted || token.technical || token.unsegmented);
  const out = [];
  let cursor = 0;
  let p = 0;
  while (p < q.length) {
    /* 游标推到「覆盖 p 或之后」的第一个 token */
    while (cursor < tokens.length && tokens[cursor].end <= p) cursor += 1;
    const token = tokens[cursor];
    const insideLock = Boolean(token) && p >= token.start && p < token.end
      && Boolean(token.quoted || token.technical || token.unsegmented);

    if (!insideLock) {
      const term = KW_DICTIONARY.find((word) => q.startsWith(word, p)
        /* 不许跨进引号 / 技术词那块 */
        && !locked.some((span) => p < span.end && p + word.length > span.start));
      if (term) {
        out.push({ text: term, start: p, protected: false });
        p += term.length;
        continue;
      }
    }

    if (!token || token.start !== p) { p += 1; continue; }

    const { word, start, end } = token;
    const next = tokens[cursor + 1];
    let keyword = word;
    let guarded = Boolean(token.quoted || token.technical || token.unsegmented);
    let last = cursor;
    if (!token.quoted && next && !next.quoted) {
      if (KW_NUMBER.test(word) && KW_MEASURE.has(next.word) && !q.slice(end, next.start).trim()) {
        keyword = word + next.word;
        last = cursor + 1;
      } else if (q.slice(end, next.start) === " " && KW_LATIN.test(word) && KW_VERSION.test(next.word)
        && !KW_MEASURE.has(tokens[cursor + 2] && tokens[cursor + 2].word)) {
        keyword = q.slice(start, next.end);
        last = cursor + 1;
      } else if (end === next.start && KW_HAN.test(word) && !KW_FUNCTION.has(word)) {
        if (KW_SUFFIX.test(next.word)
          || (word.length >= 2 && KW_ASCII_SUFFIX.test(next.word))
          || (KW_SURNAME.test(word) && next.word.length === 2 && KW_HAN.test(next.word)
            && KW_NAME_CONTEXT.test(q.slice(next.end)))) {
          keyword += next.word;
          guarded = guarded || KW_ASCII_SUFFIX.test(next.word);
          last = cursor + 1;
        } else if (word.length === 1 && /^\p{Script=Han}$/u.test(next.word)) {
          const third = tokens[cursor + 2];
          if (third && next.end === third.start && !third.quoted && !isFunctionWord(next.word)
            && (/^[省市区县镇乡村]$/u.test(third.word)
              || (KW_SURNAME.test(word) && /^\p{Script=Han}$/u.test(third.word)
                && KW_NAME_CONTEXT.test(q.slice(third.end))))) {
            keyword = q.slice(start, third.end);
            last = cursor + 2;
          }
        }
      }
    }
    out.push({ text: keyword, start, protected: guarded });
    p = tokens[last].end;
  }
  return out;
}

function kwClauseUnits(clause, clauseIndex) {
  const tokens = kwMergedWords(clause).map((item) => item.text);
  const units = [];
  let seenPred = false;
  let seenNoun = false;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = String(tokens[i] || "").trim();
    if (!token) continue;
    if (KW_ROLE_DROP.has(token) || isFunctionWord(token)) continue;

    if (isQuantity(token)) {
      units.push({ text: token, role: "obj", clause: clauseIndex, at: i });
      seenNoun = true;
      continue;
    }

    /* 字母 / 数字整块（iPhone 15、GPT-4、50万）当名词用：
       分词器把它们并成一整块，再按名词规则过滤会被整条丢掉。 */
    if (/[\p{Script=Latin}\d]/u.test(token)) {
      const role = seenPred ? "obj" : (seenNoun ? "attr" : "subj");
      units.push({ text: token, role, clause: clauseIndex, at: i });
      seenNoun = true;
      continue;
    }

    if (isVerbWord(token) || KW_TOPIC_VERBS.has(token)) {
      /* 「推荐 / 建议 / 影响」这类泛动词当关键词没信息量，扔掉；
         「探店 / 买房 / 辞职」这种动宾式留着（用户就是拿它当话题搜的）。 */
      if (KW_NON_NOUN.has(token) && !KW_TOPIC_VERBS.has(token)) continue;
      /* 谓 + 补：「开店」「说得通」这类把补语并进谓语 */
      let merged = token;
      let end = i;
      while (end + 1 < tokens.length && KW_COMPLEMENT.has(tokens[end + 1])) {
        merged += tokens[end + 1];
        end += 1;
      }
      units.push({ text: merged, role: "pred", clause: clauseIndex, at: i });
      i = end;
      seenPred = true;
      continue;
    }

    if (isNounKeyword(token)) {
      const role = seenPred ? "obj" : (seenNoun ? "attr" : "subj");
      units.push({ text: token, role, clause: clauseIndex, at: i });
      seenNoun = true;
      continue;
    }

    /* 分词器 / 合并规则会把「吃早茶」拼成一个整词，整词既不是名词也不是动词，
       整条就被丢了。这里把尾巴上的名词性成分捞回来（→「早茶」）。
       只在纯汉字词上捞：带空格 / 字母的词这样切会切出「 15」这种垃圾。 */
    if (token.length >= 3 && KW_HAN.test(token)) {
      for (let cut = 1; cut <= token.length - 2; cut += 1) {
        const tail = token.slice(cut);
        if (!isNounKeyword(tail)) continue;
        units.push({ text: tail, role: seenPred ? "obj" : (seenNoun ? "attr" : "subj"), clause: clauseIndex, at: i });
        seenNoun = true;
        break;
      }
    }
  }
  return units;
}

function extractRoleKeywords(q) {
  const clauses = String(q).split(/[，。！？；、,.!?;:：\n\r]+/).filter(Boolean);
  let units = [];
  clauses.forEach((clause, index) => {
    units = units.concat(kwClauseUnits(clause, index));
  });

  /* 去重 + 去掉被更长词包含的碎片（「深圳」和「深圳湾」只留长的那个） */
  const seen = new Set();
  const dedup = [];
  units.forEach((unit) => {
    const id = unit.text.toLocaleLowerCase();
    if (seen.has(id)) return;
    seen.add(id);
    dedup.push(unit);
  });
  const kept = dedup.filter((unit) => !dedup.some((other) => other !== unit
    && other.text.length > unit.text.length && other.text.includes(unit.text)));
  if (kept.length <= KW_ROLE_MAX) return kept.map((unit) => unit.text);

  const ranked = kept.slice().sort((a, b) => kwRoleWeight(b.role) - kwRoleWeight(a.role)
    || a.clause - b.clause || a.at - b.at);
  const keep = new Set(ranked.slice(0, KW_ROLE_MAX));
  /* 砍完仍按句子顺序输出，不能按权重顺序 —— 关键词栏是从左到右排重要度的 */
  return kept.filter((unit) => keep.has(unit)).map((unit) => unit.text);
}

function extractRankKeywords(query) {
  const q = compactText(query);
  if (q.length < 2) return [];

  /* 主路径：按主谓宾定状补切分（最多 4 个，按句子顺序输出） */
  const units = extractRoleKeywords(q);
  if (units.length) return units;

  /* 兜底：整句都被判成虚词时，退回「合并规则 + 名词性过滤」。
     kwMergedWords 里已经是远端那套合并规则（词典整词 / 数量短语 / 字母+版本号 /
     姓+名 / 省市县后缀），所以这里不用再写一遍循环，直接复用。 */
  const fallback = [];
  kwMergedWords(q).forEach((item) => {
    const token = String(item.text || "").trim();
    if (!/[\p{L}\p{N}]/u.test(token)) return;
    if (!item.protected && (token.length < 2 || isFunctionWord(token))) return;
    if (!item.protected && !isNounKeyword(token)) return;
    if (fallback.some((word) => word.toLocaleLowerCase() === token.toLocaleLowerCase())) return;
    fallback.push(token);
  });
  return fallback.sort((a, b) => b.length - a.length).slice(0, 8);
}

/* ---------------- 卡带 → 用这张的关键词再探一次 ---------------- */

/* 从一张收藏卡里抽关键词。顺序固定（用户 2026-12-02 指定）：
     冲突点（不是「待补充」时）→ 总结各行 → 用户备注 → 条目正文
   每段都走 extractRankKeywords 那一套（关键词字典 + 名词过滤 + 停用词），
   保序去重，最多 4 个。全程纯规则，不调模型。 */
const CARD_KEYWORD_MAX = 4;
function extractCardKeywords(card) {
  if (!card || typeof card !== "object") return [];
  const clash = String(card.clash || "").trim();
  const sources = [];
  if (clash && clash !== "待补充") sources.push(clash);
  for (const line of Array.isArray(card.summary) ? card.summary : []) sources.push(String(line || ""));
  sources.push(String(card.note || ""));
  for (const entry of Array.isArray(card.entries) ? card.entries : []) {
    sources.push(String(entry && entry.text ? entry.text : ""));
  }
  const out = [];
  const seen = new Set();
  for (const text of sources) {
    if (!text || !text.trim()) continue;
    for (const word of extractRankKeywords(text)) {
      const id = word.toLocaleLowerCase();
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(word);
      if (out.length >= CARD_KEYWORD_MAX) return out;
    }
  }
  return out;
}

/* 把卡带抽出的词放到关键词条最左，其余位置用这个问题默认抽出的词补齐（去重）。
   只动 rankKeywords / defaultRankKeywords：两者一旦不同，
   关键词条上的「恢复默认顺序」就会自己出现，符合「算用户调整过」。 */
function primeCardKeywords(query, words) {
  const defaults = extractRankKeywords(query);
  const merged = [];
  const seen = new Set();
  for (const word of [...(words || []), ...defaults]) {
    const id = String(word || "").toLocaleLowerCase();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    merged.push(word);
  }
  state.defaultRankKeywords = defaults.slice();
  state.rankKeywords = merged;
  state.keywordSourceQuery = String(query || "").trim();
}

/* 卡带正面那个按钮点下去之后的全部动作：
   关卡带（由卡带那边做）→ 搜索框和当前问题换成卡的 title
   → 走现有 startQuestionnaire 入口 → 抽出的词置顶关键词条
   → 结果页视角条挂一枚「来自卡带：X」的来源芯片。
   如果这个问题的问卷已经完成，就直接回结果页，不逼用户再填一遍。 */
function replayFromCard(payload) {
  const title = String((payload && payload.title) || "").trim().slice(0, 300);
  if (!title) return false;
  const words = (Array.isArray(payload && payload.keywords) ? payload.keywords : [])
    .map(word => String(word || "").trim())
    .filter(Boolean)
    .slice(0, CARD_KEYWORD_MAX);
  primeCardKeywords(title, words);
  const source = words.length ? { title, keyword: words[0], dismissed: false } : null;
  const input = $("search-input");
  if (input) input.value = title;
  const flow = questionnaireFlow;
  if (flow && flow.complete && flow.query === title) {
    commitCurrentQuestion(title);
    state.cardSource = source;
    renderResults();
    showView("results");
    return true;
  }
  /* startQuestionnaire 会同步走一遍 commitCurrentQuestion（换问题时清掉来源提示），
     所以来源提示要等它跑完同步段再写回去。 */
  const task = startQuestionnaire(title, { view: "results" });
  state.cardSource = source;
  void task;
  return true;
}

function syncRankKeywords(query, force) {
  const next = String(query || "").trim();
  if (!next) {
    state.rankKeywords = [];
    state.defaultRankKeywords = [];
    state.keywordSourceQuery = "";
    return;
  }
  if (!force && state.keywordSourceQuery === next) return;
  pinnedKeyword = hoveredKeyword = "";
  state.defaultRankKeywords = extractRankKeywords(next);
  state.rankKeywords = state.defaultRankKeywords.slice();
  state.keywordSourceQuery = next;
}

function activeKeywords(query) {
  if (state.keywordSourceQuery === String(query || "").trim()) {
    return state.rankKeywords.slice();
  }
  return extractRankKeywords(query);
}

let kwDrag = null;
let pinnedKeyword = "", hoveredKeyword = "";
function highlightField(el, text) {
  el.dataset.keywordField = "";
  const word = hoveredKeyword;
  const index = word ? text.toLowerCase().indexOf(word.toLowerCase()) : -1;
  if (index < 0) { el.textContent = text; return; }
  const mark = makeEl("mark", "kw");
  mark.textContent = text.slice(index, index + word.length);
  el.replaceChildren(document.createTextNode(text.slice(0,index)), mark, document.createTextNode(text.slice(index + word.length)));
}
function refreshKeywordHighlight() {
  const feed = $("results-feed");
  if (feed) feed.querySelectorAll("[data-keyword-field]").forEach(el => highlightField(el, el.textContent));
  const list = $("kw-list");
  if (!list) return;
  for (const pill of list.children) {
    const on = Boolean(hoveredKeyword && hoveredKeyword === pill.dataset.word);
    pill.setAttribute("aria-pressed", String(on));
    pill.classList.toggle("is-hover-kw", on);
  }
}
function setHoveredKeyword(word) {
  const next = String(word || "");
  if (hoveredKeyword === next) return;
  hoveredKeyword = next;
  refreshKeywordHighlight();
}
function clearHoveredKeyword(word) {
  if (word && hoveredKeyword !== word) return;
  if (!hoveredKeyword) return;
  hoveredKeyword = "";
  refreshKeywordHighlight();
}
function pinKeyword(word) {
  /* 结果卡荧光只在关键词条悬停或聚焦时出现，不再用点击钉住。 */
  setHoveredKeyword(pinnedKeyword === word ? "" : word);
  pinnedKeyword = "";
}

function clearKwDrag() {
  const drag = kwDrag;
  if (!drag) return;
  kwDrag = null;
  cancelAnimationFrame(drag.frame);
  drag.ghost?.remove();
  drag.pill.classList.remove("kw-placeholder");
  if (drag.list.hasPointerCapture(drag.id)) drag.list.releasePointerCapture(drag.id);
  unlockKwDragScroll();
}

function renderKwBar() {
  const bar = $("kw-bar");
  const list = $("kw-list");
  if (!bar || !list) return;
  clearKwDrag();
  const keys = state.rankKeywords;
  bar.hidden = !state.keywordSourceQuery;
  $("kw-reset").hidden = keys.length === state.defaultRankKeywords.length &&
    keys.every((word, i) => word === state.defaultRankKeywords[i]);
  list.replaceChildren();
  keys.forEach((word, i) => {
    /* 用 div 而不是 button：里面还要放一个删除按钮，button 套 button 是非法的 */
    const pill = makeEl("div", "kw-pill");
    pill.setAttribute("role", "button");
    pill.tabIndex = 0;
    pill.dataset.word = word;
    pill.setAttribute("aria-pressed", "false");
    pill.onpointerenter = e => { if (!kwDrag && e.pointerType !== "touch") setHoveredKeyword(word); };
    pill.onpointerleave = () => { if (!pill.contains(document.activeElement)) clearHoveredKeyword(word); };
    pill.onfocus = () => { if (!kwDrag) setHoveredKeyword(word); };
    pill.onblur = () => { if (!pill.matches(":hover")) clearHoveredKeyword(word); };
    pill.onpointerdown = e => { if (!kwDrag && e.pointerType === "touch") setHoveredKeyword(word); };
    pill.onpointerup = e => { if (e.pointerType === "touch") clearHoveredKeyword(word); };
    pill.onpointercancel = e => { if (e.pointerType === "touch") clearHoveredKeyword(word); };
    pill.onkeydown = e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      setHoveredKeyword(word);
    };
    const handle = makeEl("span", "kw-grip");
    handle.textContent = "⋮⋮";
    handle.setAttribute("aria-hidden", "true");
    const del = makeEl("span", "kw-del");
    del.setAttribute("role", "button");
    del.tabIndex = 0;
    del.textContent = "×";
    del.title = "删除「" + word + "」";
    del.setAttribute("aria-label", "删除关键词 " + word);
    del.onclick = e => { e.stopPropagation(); e.preventDefault(); removeKwWord(word); };
    del.onkeydown = e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.stopPropagation();
      e.preventDefault();
      removeKwWord(word);
    };
    pill.append(handle, makeEl("span", "n"), setText(makeEl("span", "kw-label"), word), del);
    list.append(pill);
  });
  numberKwPills(list);
}

/* 用户自己加的关键词：去空白、限长、去重，加在末尾（权重最低） */
function addKwWord(raw) {
  const word = String(raw || "").replace(/\s+/g, " ").trim();
  if (word.length < 1 || word.length > 12) return false;
  const exists = (state.rankKeywords || []).some(item => item.toLocaleLowerCase() === word.toLocaleLowerCase());
  if (exists) return false;
  state.rankKeywords = (state.rankKeywords || []).concat(word);
  if (pinnedKeyword && pinnedKeyword === word) pinnedKeyword = "";
  renderResults();
  return true;
}

function removeKwWord(word) {
  const next = (state.rankKeywords || []).filter(item => item !== word);
  state.rankKeywords = next;
  if (pinnedKeyword === word) pinnedKeyword = "";
  if (hoveredKeyword === word) hoveredKeyword = "";
  renderResults();
}

function numberKwPills(list) {
  Array.from(list.children).forEach((pill, i) => {
    pill.querySelector(".n").textContent = String(i + 1);
    pill.classList.toggle("is-lead", i === 0);
  });
}

function kwDropIndex(drag) {
  const { list, pill, x, y } = drag;
  const rect = list.getBoundingClientRect();
  if (x < rect.left - 6 || x > rect.right + 6 || y < rect.top - 6 || y > rect.bottom + 6) return -1;

  // offsetTop/Left give layout positions even while neighbours are animating.
  const items = Array.from(list.children);
  const localX = x - rect.left;
  const localY = y - rect.top;
  const rowDistance = el => Math.abs(localY - el.offsetTop - el.offsetHeight / 2);
  const nearest = items.reduce((a, b) => rowDistance(a) <= rowDistance(b) ? a : b);
  const row = items.filter(el => el.offsetTop === nearest.offsetTop);
  const before = row.find(el => localX < el.offsetLeft + el.offsetWidth / 2);
  const boundary = before ? items.indexOf(before) : items.indexOf(row[row.length - 1]) + 1;
  return boundary - Number(items.indexOf(pill) < boundary);
}

function moveKwPlaceholder(drag, index) {
  const { list, pill, ghost } = drag;
  const items = Array.from(list.children);
  if (items.indexOf(pill) === index) return;
  const others = items.filter(el => el !== pill);
  const animate = !prefersUiMotionReduce();
  const previous = animate ? others.map(el => el.getBoundingClientRect()) : [];
  for (const el of others) el.getAnimations().forEach(animation => animation.cancel());
  list.insertBefore(pill, others[index] || null);
  numberKwPills(list);
  ghost.querySelector(".n").textContent = String(index + 1);
  ghost.classList.toggle("is-lead", index === 0);
  if (animate) others.forEach((el, i) => {
    const rect = el.getBoundingClientRect();
    const dx = previous[i].left - rect.left;
    const dy = previous[i].top - rect.top;
    if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
      { duration: 140, easing: "ease-out" });
  });
}

function updateKwDrag(drag) {
  drag.frame = 0;
  const w = drag.ghost.offsetWidth || 0;
  const h = drag.ghost.offsetHeight || 0;
  let left = drag.x - drag.grabX;
  let top = drag.y - drag.grabY;
  const box = drag.bounds || kwDragBoundsRect();
  let hitX = 0;
  let hitY = 0;
  if (box) {
    const maxL = Math.max(box.left, box.right - w);
    const maxT = Math.max(box.top, box.bottom - h);
    if (left < box.left) { left = box.left; hitX = -1; }
    else if (left > maxL) { left = maxL; hitX = 1; }
    if (top < box.top) { top = box.top; hitY = -1; }
    else if (top > maxT) { top = maxT; hitY = 1; }
    const hit = !!(hitX || hitY);
    if (hit && !drag.atBound) bumpKwGhost(hitX, hitY);
    drag.atBound = hit;
    drag.x = Math.max(box.left, Math.min(box.right, drag.x));
    drag.y = Math.max(box.top, Math.min(box.bottom, drag.y));
  }
  let sx = 1;
  let sy = 1;
  if (drag.bump && performance.now() < drag.bump.until) {
    sx = drag.bump.sx;
    sy = drag.bump.sy;
    drag.frame = requestAnimationFrame(function () { updateKwDrag(drag); });
  } else {
    drag.bump = null;
  }
  const ox = (1 - sx) * w / 2;
  const oy = (1 - sy) * h / 2;
  drag.ghost.style.transform = "translate3d(" + (left + ox) + "px, " + (top + oy) + "px, 0) scale(" + sx + ", " + sy + ")";
  const index = kwDropIndex(drag);
  moveKwPlaceholder(drag, index < 0 ? drag.originalIndex : index);
  return index;
}

function finishKwSort(commit) {
  const drag = kwDrag;
  if (!drag) return;
  if (!drag.ghost) { clearKwDrag(); return; }
  cancelAnimationFrame(drag.frame);
  if (commit && updateKwDrag(drag) >= 0) {
    const words = Array.from(drag.list.children, el => el.dataset.word);
    if (words.some((word, i) => word !== state.rankKeywords[i])) {
      state.rankKeywords = words;
      clearKwDrag();
      renderResults();
      return;
    }
  }
  renderKwBar();
}

function bindKeywordDrag() {
  const list = $("kw-list");
  if (!list || list.dataset.bound === "1") return;
  list.dataset.bound = "1";
  $("kw-reset").addEventListener("click", () => {
    state.rankKeywords = state.defaultRankKeywords.slice();
    renderResults();
  });
  const addInput = $("kw-add-input");
  const addBtn = $("kw-add-btn");
  const submitKw = () => {
    if (!addInput) return;
    if (addKwWord(addInput.value)) {
      addInput.value = "";
      return;
    }
    /* 空/重复/超长：留在输入框里让用户改，不要静默吞掉 */
    addInput.select();
  };
  if (addBtn) addBtn.addEventListener("click", submitKw);
  if (addInput) {
    addInput.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      submitKw();
    });
  }
  list.addEventListener("pointerdown", event => {
    /* 删除按钮不参与拖拽 */
    if (event.target.closest(".kw-del")) return;
    const pill = event.target.closest(".kw-pill");
    if (kwDrag || !event.isPrimary || event.button !== 0 || !pill || list.children.length < 2) return;
    const rect = pill.getBoundingClientRect();
    kwDrag = { id: event.pointerId, list, pill, originalIndex: Array.from(list.children).indexOf(pill),
      startX: event.clientX, startY: event.clientY, grabX: event.clientX - rect.left,
      grabY: event.clientY - rect.top, frame: 0, ghost: null };
    list.setPointerCapture(event.pointerId);
  });
  list.addEventListener("pointermove", event => {
    const drag = kwDrag;
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.ghost) event.preventDefault();
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.ghost) {
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 5) return;
      const rect = drag.pill.getBoundingClientRect();
      const ghost = drag.pill.cloneNode(true);
      ghost.tabIndex = -1;
      ghost.setAttribute("aria-hidden", "true");
      ghost.classList.add("is-dragging");
      ghost.style.width = rect.width + "px";
      ghost.style.height = rect.height + "px";
      drag.pill.classList.add("kw-placeholder");
      clearHoveredKeyword();
      document.body.append(ghost);
      drag.ghost = ghost;
      drag.bounds = kwDragBoundsRect();
      drag.atBound = false;
      lockKwDragScroll();
      updateKwDrag(drag);
    } else if (!drag.frame) {
      drag.frame = requestAnimationFrame(() => updateKwDrag(drag));
    }
  }, { passive: false });
  list.addEventListener("pointerup", event => {
    if (event.pointerId !== kwDrag?.id) return;
    kwDrag.x = event.clientX;
    kwDrag.y = event.clientY;
    if (kwDrag.ghost) clearHoveredKeyword();
    finishKwSort(true);
  });
  const cancel = () => finishKwSort(false);
  for (const name of ["pointercancel", "lostpointercapture"]) {
    list.addEventListener(name, event => { if (event.pointerId === kwDrag?.id) cancel(); });
  }
  window.addEventListener("blur", cancel);
  window.addEventListener("resize", cancel);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") cancel(); });
}

function countKeywordHits(text, keywords) {
  const hay = String(text || "").toLocaleLowerCase();
  let score = 0;
  (keywords || []).forEach((word) => {
    const needle = String(word || "").toLocaleLowerCase();
    if (needle && hay.includes(needle)) score += 1;
  });
  return score;
}

function splitSentences(text) {
  const raw = compactText(text);
  if (!raw) return [];
  const out = [];
  let buf = "";
  for (const ch of raw) {
    buf += ch;
    if ("。！？!?；;".includes(ch)) {
      const piece = buf.trim();
      if (piece) out.push(piece);
      buf = "";
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function clipWithEllipsis(text, maxLen) {
  const raw = compactText(text);
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, Math.max(1, maxLen - 1)).replace(/[。！？!?；;,.，、\s]+$/, "")}…`;
}

function pickSnippet(text, keywords) {
  const raw = compactText(text);
  if (!raw) return "";
  if (raw.length <= SNIPPET_MAX) return raw;
  let bestStart = 0;
  let bestScore = -1;
  for (let start = 0; start < raw.length; start += 3) {
    const slice = raw.slice(start, Math.min(raw.length, start + SNIPPET_MAX));
    if (slice.length < Math.min(SNIPPET_MIN, raw.length)) break;
    const score = countKeywordHits(slice, keywords) + (start === 0 ? 0.05 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestStart = start;
    }
    if (start + SNIPPET_MAX >= raw.length) break;
  }
  if (bestScore < 1) {
    const lead = splitSentences(raw).slice(0, 2).join("");
    return clipWithEllipsis(lead || raw, SNIPPET_MAX);
  }
  let start = bestStart;
  const pause = raw.lastIndexOf("。", start);
  if (pause >= 0 && start - pause < 22) start = pause + 1;
  const end = Math.min(raw.length, start + SNIPPET_MAX);
  let snippet = raw.slice(start, end).trim();
  if (start > 0) snippet = `…${snippet}`;
  if (end < raw.length) snippet = `${snippet.replace(/[。！？!?；;,.，、\s]+$/, "")}…`;
  return snippet;
}

function pickPoints(text, keywords) {
  const raw = compactText(text);
  if (raw.length < 40) return [];
  const sentences = splitSentences(raw);
  if (!sentences.length) return [];
  const shorten = (sentence) => {
    const t = compactText(sentence);
    if (t.length <= POINT_MAX_LEN) return t;
    return `${t.slice(0, POINT_MAX_LEN - 1)}…`;
  };
  const ranked = sentences.map((sentence, index) => ({
    index,
    text: shorten(sentence),
    score: countKeywordHits(sentence, keywords),
  }));
  const preferred = ranked.filter((item) => item.score > 0);
  const pool = preferred.length ? preferred : ranked.slice(0, 3);
  pool.sort((a, b) => a.index - b.index);
  const out = [];
  const seen = new Set();
  pool.forEach((item) => {
    if (out.length >= 3 || !item.text || seen.has(item.text)) return;
    seen.add(item.text);
    out.push(item.text);
  });
  return out;
}

function extractHighlights(query, post) {
  const keywords = activeKeywords(query);
  const headline = compactText(post && post.headline);
  const summary = compactText(post && post.summary);
  const body = summary.length >= 24 ? summary : compactText(`${headline} ${summary}`);
  return {
    keywords,
    snippet: pickSnippet(body, keywords),
    points: pickPoints(body, keywords),
  };
}

function setHighlighted(el, text, keywords) {
  const raw = String(text ?? "");
  if (!el) return;
  if (!raw) {
    el.textContent = "";
    return;
  }
  const keys = [...new Set((keywords || []).map((word) => String(word || "").trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (!keys.length) {
    el.textContent = raw;
    return;
  }
  const escaped = escapeHtml(raw);
  const pattern = keys.map((word) => escapeRegExp(escapeHtml(word))).filter(Boolean).join("|");
  if (!pattern) {
    el.textContent = raw;
    return;
  }
  el.innerHTML = escaped.replace(new RegExp(`(${pattern})`, "gi"), '<mark class="kw">$1</mark>');
}

function renderEntryFollow() {
  const el = $("entry-follow");
  if (!el) return;
  const n = (state.posts || []).length;
  if (state.dataMode === "official") setText(el, `${n} 个结果 · 经本地中转站检索`);
  else if (state.gatewayDown) setText(el, `${n} 个示意回答 · 连不上本地中转站 127.0.0.1:3000，请先启动后端（start-backend.cmd）`);
  else setText(el, `${n} 个示意回答 · 未请求到官方结果`);
}

/* 中转站可达性：只在「连不上」和「恢复了」两个瞬间各刷一次入口提示，避免频繁重绘。 */
function markGatewayDown() {
  if (state.gatewayDown) return;
  state.gatewayDown = true;
  window.setTimeout(renderEntryFollow, 0);
}

function markGatewayReachable() {
  if (!state.gatewayDown) return;
  state.gatewayDown = false;
  window.setTimeout(renderEntryFollow, 0);
}

function readStoredZhihuSessionId() {
  try {
    return String(sessionStorage.getItem(ZHIHU_SESSION_STORAGE_KEY) || "").trim();
  } catch (err) {
    return "";
  }
}

function persistZhihuSessionId(sessionId) {
  const value = String(sessionId || "").trim();
  state.zhihuSessionId = value;
  try {
    if (value) sessionStorage.setItem(ZHIHU_SESSION_STORAGE_KEY, value);
    else sessionStorage.removeItem(ZHIHU_SESSION_STORAGE_KEY);
  } catch (err) {
    /* ignore quota / private mode */
  }
}

function gatewayAuthHeaders(extra) {
  const headers = { ...(extra || {}) };
  const sessionId = String(state.zhihuSessionId || "").trim();
  if (sessionId) headers["X-Zhihu-Session"] = sessionId;
  return headers;
}

function gatewayRequestInit(init) {
  const base = init || {};
  return {
    ...base,
    credentials: GATEWAY_IS_APP ? "include" : (base.credentials || "omit"),
    headers: gatewayAuthHeaders(base.headers || {}),
  };
}

async function gatewayGet(pathAndQuery) {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), GATEWAY_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`${GATEWAY_ORIGIN}${pathAndQuery}`, gatewayRequestInit({ signal: ctrl.signal }));
  } catch (err) {
    /* fetch 直接抛：DNS / 拒绝连接 / 超时 —— 后端没起来。 */
    markGatewayDown();
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
  markGatewayReachable();
  if (!res.ok) throw new Error("gateway");
  return await res.json();
}

// 辩驳（POST）用独立超时：后端单轮上限 15s，前端必须留出余量，
// 否则 8s 就会 abort——请求被中断但服务端的模型调用照跑，token 白烧、界面报错。
const POST_TIMEOUT_MS = 80000;

// POST 版中转站封装，供 /api/debate/* 使用。返回 { ok, status, code, data }，
// 不抛异常：辩驳失败只影响辩驳那一块，不要把页面其他部分带崩。
async function gatewayPost(pathAndQuery, body) {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), POST_TIMEOUT_MS);
  try {
    const res = await fetch(`${GATEWAY_ORIGIN}${pathAndQuery}`, gatewayRequestInit({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
      signal: ctrl.signal,
    }));
    let data = null;
    try {
      data = await res.json();
    } catch (err) {
      data = null;
    }
    const code = (data && data.error && data.error.code) || (res.ok ? "" : `http_${res.status}`);
    const message = (data && data.error && data.error.message) || (res.ok ? "" : `gateway ${res.status}`);
    return { ok: res.ok, status: res.status, code, message, data };
  } catch (err) {
    const aborted = err && err.name === "AbortError";
    return {
      ok: false,
      status: 0,
      code: aborted ? "client_timeout" : "network_error",
      message: aborted ? `超过 ${POST_TIMEOUT_MS / 1000} 秒没有响应` : "连不上本地中转站",
      data: null,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

function normalizeGatewayPost(raw) {
  if (!raw || typeof raw !== "object") return null;
  const contentId = String(raw.contentId || "").trim();
  if (!contentId) return null;
  const tags = Array.isArray(raw.tags) ? raw.tags.map((tag) => String(tag || "").trim()).filter(Boolean) : [];
  return {
    contentId,
    contentType: String(raw.contentType || ""),
    title: String(raw.title || ""),
    headline: String(raw.headline || ""),
    summary: String(raw.summary || ""),
    url: String(raw.url || ""),
    authorName: String(raw.authorName || ""),
    authorAvatar: String(raw.authorAvatar || ""),
    voteUpCount: Number(raw.voteUpCount) || 0,
    commentCount: Number(raw.commentCount) || 0,
    createTime: String(raw.createTime || ""),
    editTime: String(raw.editTime || ""),
    tags,
    isSample: Boolean(raw.isSample),
    experienceWeight: Number(raw.experienceWeight) || 0,
  };
}

function decoratePostTags(post) {
  const tags = Array.isArray(post.tags) ? post.tags.filter(Boolean) : [];
  if (tags.length) return { ...post, tags };
  const text = `${post.title || ""} ${post.headline || ""} ${post.summary || ""}`;
  const inferred = [];
  TAG_HINTS.forEach((item) => {
    if (item.keys.some((key) => text.includes(key))) inferred.push(item.tag);
  });
  return { ...post, tags: inferred };
}

function matchTopicByQuery(query) {
  const next = String(query || "").trim();
  return (state.topics || []).find((item) => String(item.query || "").trim() === next) || null;
}

function topicKindFromQuery(query) {
  const q = String(query || "");
  if (/进展|停运|暴雨|新闻|通报|最新/.test(q)) return "news";
  if (/美食|探店|小笼|排队|避坑/.test(q)) return "food";
  if (/开店|转专业|辞职|建议/.test(q)) return "advice";
  return "";
}

function postPlainText(post) {
  return compactText(`${post && post.title ? post.title : ""} ${post && post.headline ? post.headline : ""} ${post && post.summary ? post.summary : ""}`);
}

function dateRangeLabel(posts) {
  const times = (posts || []).map((post) => postTime(post)).filter(Boolean).sort((a, b) => a - b);
  if (!times.length) return "";
  const a = formatDate(new Date(times[0]).toISOString());
  const b = formatDate(new Date(times[times.length - 1]).toISOString());
  if (a && b && a !== b) return `${a} 至 ${b}`;
  return a || b;
}

function yearSpan(posts) {
  const years = [...new Set((posts || []).map((post) => {
    const t = postTime(post);
    return t ? new Date(t).getFullYear() : null;
  }).filter(Boolean))].sort((a, b) => a - b);
  if (!years.length) return "";
  if (years[0] === years[years.length - 1]) return `${years[0]} 年`;
  return `${years[0]}–${years[years.length - 1]} 年`;
}

function joinCnList(names) {
  const list = [...new Set((names || []).map((name) => String(name || "").trim()).filter(Boolean))];
  if (!list.length) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return list[0] + "和" + list[1];
  return list.slice(0, -1).join("、") + "和" + list[list.length - 1];
}

function angleQuestionTitle(question) {
  const title = (question && (question.title || question.text)) || "";
  return title === "关注重点" ? "关注" : title;
}

function situationFlowActive(flow) {
  return Boolean(flow && flow.personalized && flow.query === state.query);
}

function selectedSituationFactors(flow) {
  return ((flow && flow.plan && flow.plan.factors) || []).filter((factor) => factor && factor.source && factor.source.type !== "question_text");
}

function situationQuestions(flow) {
  const questions = flow?.result?.questionnaire?.questions || [];
  const selections = flow?.selections || {};
  return questions.map((question) => {
    const selectedIds = selections[question.id] || [];
    const options = question.options || [];
    return {
      id: question.id,
      title: angleQuestionTitle(question),
      selected: options.filter((option) => selectedIds.includes(option.id) && !option.unknown),
      others: options.filter((option) => !selectedIds.includes(option.id) && !option.unknown),
    };
  }).filter((question) => question.selected.length);
}

function situationPickedLabels(flow) {
  const custom = selectedSituationFactors(flow).some((factor) => factor.source?.type === "custom_angle");
  return joinCnList(situationQuestions(flow).map((question) => question.title).concat(custom ? ["补充角度"] : []));
}

function postSituationText(post) {
  return compactText([post && post.title, post && post.headline, post && post.summary, post && post.excerpt].filter(Boolean).join(" "));
}

function factorHitsForPost(post, factors) {
  const match = post && post.matching;
  const hitIds = new Set((match?.matchedFactors || []).map((row) => row.factorId));
  const dims = new Set((match?.matched_dimensions || []).map((value) => compactText(value)));
  return (factors || []).filter((factor) => hitIds.has(factor.id) || dims.has(compactText(factor.value)));
}

function questionWasHit(post, question, factors) {
  const labels = new Set(question.selected.map((option) => compactText(option.label)));
  const related = (factors || []).filter((factor) => factor.source?.questionId === question.id || labels.has(compactText(factor.value)));
  if (factorHitsForPost(post, related).length) return true;
  const dims = (post?.matching?.matched_dimensions || []).map((value) => compactText(value));
  return dims.some((value) => labels.has(value));
}

function officialSourceQueryForOption(label) {
  const text = compactText(label || "");
  if (!text) return "";
  const planBase = compactText(questionnaireFlow?.plan?.base || "");
  return [text, planBase].filter(Boolean).join(" ").slice(0, 300);
}

function otherOptionHits(post, question) {
  const matched = post?.matching?.matchedQueries || [];
  const angles = questionnaireFlow?.plan?.situationSourceAngles || [];
  const official = question.others.filter((option) => {
    const label = compactText(option.label || "");
    if ([...label].length < 2) return false;
    const query = officialSourceQueryForOption(label);
    if (query && matched.includes(query)) return true;
    // Prefer plan-provided sibling queries when present (same classification as 信源对照).
    return angles.some((angle) => (
      compactText(angle.label) === label
      && !angle.selected
      && angle.query
      && matched.includes(angle.query)
    ));
  });
  if (official.length) return official;
  // Literal label-in-text fallback for non-source questions / older payloads.
  const hay = postSituationText(post).toLocaleLowerCase();
  if (!hay) return [];
  return question.others.filter((option) => {
    const label = compactText(option.label || "");
    if ([...label].length < 2) return false;
    return hay.includes(label.toLocaleLowerCase());
  });
}

function preferredEvidenceQuote(post, keywords) {
  const quotes = (post?.matching?.matchedFactors || []).map((row) => row.evidenceQuote).filter(Boolean);
  const keys = (keywords || []).filter(Boolean);
  if (keys.length) {
    const hit = quotes.find((quote) => keys.some((word) => compactText(quote).toLocaleLowerCase().includes(String(word).toLocaleLowerCase())));
    if (hit) return hit;
  }
  return quotes[0] || "";
}

function keywordRankChanged() {
  const keys = state.rankKeywords || [];
  const defaults = state.defaultRankKeywords || [];
  if (!keys.length && !defaults.length) return false;
  if (keys.length !== defaults.length) return true;
  return keys.some((word, i) => word !== defaults[i]);
}

function contrastKeywordAxis() {
  if (!keywordRankChanged()) return "";
  return String((state.rankKeywords || [])[0] || "").trim();
}

function visiblePostNumber(post, list) {
  const rows = list || visiblePosts();
  const index = rows.findIndex((item) => item === post || (post && item.contentId === post.contentId));
  return index >= 0 ? index + 1 : 0;
}

function makeContrastDim(id, label, reason, left, right) {
  if (!left || !right || !(left.sourceIds || []).length || !(right.sourceIds || []).length) return null;
  return { id, label, reason, sides: [left, right] };
}

function postClaimText(post, sharedTitles) {
  const titles = sharedTitles || new Set();
  const parts = [post && post.summary_title, post && post.headline, post && post.summary, post && post.excerpt, ...((post && post.bullets) || [])];
  const title = compactText(post && post.title ? post.title : "");
  const sourceQuestion = compactText(post && post.source_question ? post.source_question : "");
  if (title && !titles.has(title) && title !== sourceQuestion) parts.unshift(title);
  return compactText(parts.filter(Boolean).join(" "));
}

function sharedPostTitles(posts) {
  const counts = new Map();
  for (const post of posts || []) {
    const title = compactText(post && post.title ? post.title : "");
    if (!title) continue;
    counts.set(title, (counts.get(title) || 0) + 1);
  }
  return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([title]) => title));
}

const TIMELINE_FILLER_TERMS = new Set([
  "也是", "只能", "尤其是", "尤其", "少", "尽快", "媒体", "就是", "不是", "还有", "可以", "应该",
  "还是", "只是", "但是", "可是", "而是", "总是", "都是", "才是", "若是",
  "然后", "而且", "并且", "所以", "因此", "于是", "因为", "如果", "虽然", "尽管",
  "即使", "无论", "不管", "或者", "以及", "另外", "此外", "其中", "其实", "当然",
  "总之", "例如", "比如", "包括", "通过", "对于", "关于", "作为", "根据",
  "现在", "目前", "当时", "以后", "之前", "之后", "时候", "问题", "情况", "方面",
  "东西", "大家", "自己", "我们", "他们", "这个", "那个", "这些", "那些",
  "什么", "怎么", "如何", "可能", "也许", "大概", "真的", "非常", "比较", "特别",
  "有点", "一些", "一种", "一样", "很多", "已经", "正在", "开始", "出现", "发生",
  "存在", "进行", "成为", "觉得", "认为", "知道", "希望", "喜欢", "需要",
  "不要", "不会", "不能", "没有", "只有", "只要", "更多", "更少", "更好", "更差",
  "不同", "相关", "主要", "一般", "同样", "完全", "基本", "确实", "其实是",
  "特别是", "的话", "这样", "那样", "这么", "那么", "还有就是", "也就是",
  "等等", "而已", "就好", "看看", "想想", "说说", "走走", "试试", "一想", "先看",
  "事情", "意见", "身边", "认真", "着急", "顾虑", "态度", "想法", "看法", "身边的",
]);

function timelineTokenLen(word) {
  return [...compactText(word).replace(/[。！？!?；;，,、．.\s“”"'‘’]+/g, "")].length;
}

function isTimelineFillerTerm(word) {
  const token = compactText(word);
  const bare = token.replace(/[。！？!?；;，,、．.\s“”"'‘’]+/g, "");
  if (!bare || timelineTokenLen(bare) < 2) return true;
  if (isFunctionWord(bare) || isFunctionWord(token)) return true;
  if (TIMELINE_FILLER_TERMS.has(bare) || TIMELINE_FILLER_TERMS.has(token)) return true;
  if (KW_ADJECTIVES.has(bare) || KW_NON_NOUN.has(bare)) return true;
  if (/^(也|都|还|就|却|但|并|又|再|才|挺|真|已|正|只|更|最|很|太)(是|能|会|要|有|在|可|可以)?$/.test(bare)) return true;
  if (/(也是|就是|不是|只是|还是|但是|可是|而是|总是|尤其是|特别是)$/.test(bare)) return true;
  if (/^(一|先|再|就|还|也|又|更|不|没|只)[一-鿿]$/.test(bare)) return true;
  if ([...bare].length <= 3 && /(是|能|会)$/.test(bare) && !KW_TOPIC_VERBS.has(bare) && !isQuantity(bare)) return true;
  return false;
}

function residualClaimText(sentence) {
  let rest = compactText(sentence);
  const phrases = [...TIMELINE_FILLER_TERMS, ...KW_FUNCTION, ...QUERY_STOP_WORDS].sort((a, b) => [...String(b)].length - [...String(a)].length);
  for (const phrase of phrases) {
    const token = String(phrase || "");
    if (timelineTokenLen(token) < 1 || !rest.includes(token)) continue;
    rest = rest.split(token).join(" ");
  }
  return rest.replace(/[。！？!?；;，,、．.\s“”"'‘’的了着过吗呢吧啊么]+/g, "");
}

function isTimelineContentTerm(word) {
  const token = compactText(word);
  if (isTimelineFillerTerm(token)) return false;
  if (isQuantity(token) || KW_TOPIC_VERBS.has(token)) return true;
  return isNounKeyword(token);
}

function postClaimTerms(text) {
  /* 原来这里是 mergeKeywordTokens(segmentQueryWords(text))；远端删掉那两个函数后
     换成 kwMergedWords —— 同样的「合并好的词表」，而且带词典优先切分。 */
  const tokens = kwMergedWords(text).map((item) => item.text);
  const out = [];
  const seen = new Set();
  for (const token of tokens) {
    const word = compactText(token);
    if (!isTimelineContentTerm(word)) continue;
    const id = word.toLocaleLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(word);
  }
  return out;
}

function splitClaimClauses(text) {
  const out = [];
  const seen = new Set();
  const add = (piece) => {
    const value = compactText(piece);
    if (!value || seen.has(value)) return;
    seen.add(value);
    out.push(value);
  };
  for (const sent of splitSentences(text)) {
    add(sent);
    if ([...compactText(sent)].length > 48) {
      compactText(sent).split(/[，,]/u).forEach(add);
    }
  }
  return out;
}

function claimSentenceScore(sentence, terms) {
  const s = compactText(sentence);
  const n = [...s].length;
  if (n < 8) return 0;
  const bare = s.replace(/[。！？!?；;，,、．.\s“”"'‘’]+/g, "");
  if (isTimelineFillerTerm(bare)) return 0;
  if (/^(也是|只能|尤其是|就是|不是|还有|可以|应该|少|尽快|媒体)[。！？!?；;，,、]*$/.test(s)) return 0;
  if (timelineTokenLen(residualClaimText(s)) < 8) return 0;
  let score = 0;
  if (/因为|所以|如果|要是|除非|只要|只有|建议|主张|更适合|更稳妥|更实际|风险|条件|成本|必须|应该先|可以先|先.{1,10}再|而不是|不如|优先|关键/.test(s)) score += 3;
  if (/\d|[一二三四五六七八九十百千万两]+[年月日天成倍个月万块元%人届级]/u.test(s)) score += 2;
  if ((terms || []).some((row) => s.toLocaleLowerCase().includes(String(row.term || row || "").toLocaleLowerCase()))) score += 2;
  if (n >= 12) score += 1;
  return score;
}

function clipClaimQuote(text) {
  const maxLen = 42;
  const raw = compactText(text).replace(/^[「『“"'‘]+/, "").replace(/[」』”"'’]+$/, "");
  if (!raw) return "";
  const chars = [...raw];
  let slice = raw;
  let trimmed = false;
  if (chars.length > maxLen) {
    const cut = chars.slice(0, maxLen);
    const punct = "，。！？；、,.!?";
    let found = -1;
    for (let i = cut.length - 1; i >= 10; i -= 1) {
      if (punct.includes(cut[i])) { found = i; break; }
    }
    slice = (found >= 10 ? cut.slice(0, found) : cut).join("");
    trimmed = true;
  }
  slice = compactText(slice).replace(/[，,、；;]+$/u, "");
  slice = slice.replace(/(也是|只能|尤其是|就是|不是|还有|可以|应该|尽快|特别是)$/u, "");
  slice = compactText(slice).replace(/[，,、；;]+$/u, "");
  if (timelineTokenLen(slice) < 8) return "";
  if (isTimelineFillerTerm(slice)) return "";
  const endsWithPunct = /[。！？!?]$/.test(slice);
  return slice + (trimmed && !endsWithPunct ? "…" : "");
}

function pickSideClaimQuote(sidePosts, terms, otherPosts, sharedTitles) {
  const otherText = compactText((otherPosts || []).map((post) => postClaimText(post, sharedTitles)).join("\n")).toLocaleLowerCase();
  const cands = [];
  for (const post of sidePosts || []) {
    for (const clause of splitClaimClauses(postClaimText(post, sharedTitles))) {
      const score = claimSentenceScore(clause, terms);
      if (!score) continue;
      const key = compactText(clause).toLocaleLowerCase();
      if (key.length >= 8 && otherText.includes(key)) continue;
      const quote = clipClaimQuote(clause);
      if (!quote) continue;
      cands.push({ quote, score, n: [...quote].length });
    }
  }
  cands.sort((a, b) => b.score - a.score || b.n - a.n);
  return cands[0] ? cands[0].quote : "";
}

function claimTermCounts(posts, sharedTitles) {
  const counts = new Map();
  for (const post of posts || []) {
    const seen = new Set();
    for (const term of postClaimTerms(postClaimText(post, sharedTitles))) {
      const id = term.toLocaleLowerCase();
      if (seen.has(id)) continue;
      seen.add(id);
      const row = counts.get(id) || { term, count: 0 };
      row.count += 1;
      counts.set(id, row);
    }
  }
  return counts;
}

function distinctiveClaimTerms(sidePosts, otherPosts, sharedTitles) {
  const side = claimTermCounts(sidePosts, sharedTitles);
  const other = claimTermCounts(otherPosts, sharedTitles);
  const otherText = compactText((otherPosts || []).map((post) => postClaimText(post, sharedTitles)).join(" ")).toLocaleLowerCase();
  const need = (sidePosts || []).length >= 4 ? 2 : 1;
  const hits = [];
  for (const [id, row] of side) {
    if (other.has(id)) continue;
    if (otherText.includes(id)) continue;
    if (row.count < need) continue;
    hits.push(row);
  }
  hits.sort((a, b) => b.count - a.count || b.term.length - a.term.length);
  return hits.slice(0, 3);
}

function significantTimeGaps(dated) {
  const DAY = 86400000;
  const times = (dated || []).map((post) => Date.parse(post.createTime || post.editTime || "") || 0);
  if (times.length < 2) return [];
  const span = times[times.length - 1] - times[0];
  const gaps = [];
  for (let i = 0; i < dated.length - 1; i += 1) {
    const gap = times[i + 1] - times[i];
    const early = dated.slice(0, i + 1);
    const late = dated.slice(i + 1);
    if (!early.length || !late.length) continue;
    // 不用固定截止日期，也不按名单对半砍。只有时间上出现明显断层时，才作为候选再核看法。
    const meaningful = gap >= 60 * DAY || (gap >= 30 * DAY && span > 0 && gap >= span * 0.3);
    if (!meaningful) continue;
    gaps.push({ gap, early, late });
  }
  gaps.sort((a, b) => b.gap - a.gap);
  return gaps;
}

function findTimeClaimSplit(posts) {
  const timeOf = (post) => Date.parse(post.createTime || post.editTime || "") || 0;
  const dated = (posts || []).filter((post) => timeOf(post)).sort((a, b) => timeOf(a) - timeOf(b));
  if (dated.length < 2) return null;
  const sharedTitles = sharedPostTitles(posts);
  let best = null;
  for (const cand of significantTimeGaps(dated)) {
    const earlyTerms = distinctiveClaimTerms(cand.early, cand.late, sharedTitles);
    const lateTerms = distinctiveClaimTerms(cand.late, cand.early, sharedTitles);
    if (!earlyTerms.length || !lateTerms.length) continue;
    const earlyQuote = pickSideClaimQuote(cand.early, earlyTerms, cand.late, sharedTitles);
    const lateQuote = pickSideClaimQuote(cand.late, lateTerms, cand.early, sharedTitles);
    if (!earlyQuote || !lateQuote || earlyQuote === lateQuote) continue;
    const score = earlyTerms.reduce((sum, row) => sum + row.count, 0) + lateTerms.reduce((sum, row) => sum + row.count, 0) + [...earlyQuote].length + [...lateQuote].length;
    if (!best || score > best.score || (score === best.score && cand.gap > best.gap)) {
      best = { early: cand.early, late: cand.late, earlyTerms, lateTerms, earlyQuote, lateQuote, score, gap: cand.gap };
    }
  }
  return best;
}

function noTimelineSplitReason(posts) {
  const DAY = 86400000;
  const now = Date.now();
  const dated = (posts || []).filter((post) => Date.parse(post.createTime || post.editTime || "") || 0);
  const allRecent = dated.length > 0 && dated.every((post) => {
    const t = Date.parse(post.createTime || post.editTime || "") || 0;
    return t > 0 && (now - t) <= 60 * DAY;
  });
  if (allRecent) return "这些说法都还比较新，没有明显的新旧对照。";
  const span = dateRangeLabel(dated.length ? dated : posts) || yearSpan(dated.length ? dated : posts);
  return span ? `这批看法没有明显的新旧之别。时间跨度：${span}。` : "这批看法没有明显的新旧之别。";
}

function buildTimeContrast(posts) {
  const list = (posts || []).filter(Boolean);
  const split = findTimeClaimSplit(list);
  if (!split) {
    const span = dateRangeLabel(list.filter((post) => Date.parse(post.createTime || post.editTime || "") || 0)) || yearSpan(list);
    return {
      id: "timeline",
      label: "新旧对照",
      reason: noTimelineSplitReason(list),
      sides: list.length ? [{
        id: "timeline-all",
        label: "本话题相关发布",
        sourceIds: list.map((post) => post.contentId),
        cue: span || "",
      }] : [],
    };
  }
  const earlySpan = dateRangeLabel(split.early);
  const lateSpan = dateRangeLabel(split.late);
  const span = dateRangeLabel(split.early.concat(split.late)) || yearSpan(list);
  return {
    id: "timeline",
    label: "新旧对照",
    reason: `较早写到：「${split.earlyQuote}」。较晚写到：「${split.lateQuote}」。时间跨度：${span}。`,
    sides: [
      { id: "timeline-late", label: "较晚出现的说法", sourceIds: split.late.map((post) => post.contentId), cue: (lateSpan ? lateSpan + "。" : "") + "较晚写到：「" + split.lateQuote + "」" },
      { id: "timeline-early", label: "较早出现的说法", sourceIds: split.early.map((post) => post.contentId), cue: (earlySpan ? earlySpan + "。" : "") + "较早写到：「" + split.earlyQuote + "」" },
    ],
  };
}

let stanceBatch = null;
function setStanceBatch(id) {
  stanceBatch = id ? {id, data:null, pending:false} : null;
}
async function requestStance() {
  const batch = stanceBatch;
  if (!batch || batch.pending || batch.data) return;
  batch.pending = true;
  renderContrast();
  try {
    const response = await fetch(GATEWAY_ORIGIN + "/api/stance/" + encodeURIComponent(batch.id), {signal:AbortSignal.timeout(245000)});
    if (!response.ok) throw Error("stance unavailable");
    batch.data = await response.json();
  } catch {
    batch.data = {has_divergence:false, status:"unavailable"};
  } finally {
    batch.pending = false;
    if (stanceBatch === batch && state.contrastDim === "stance") renderContrast();
  }
}
function stanceEmptyReason(data, pending) {
  if (pending) return "正在根据回答原文梳理争议点…";
  if (data?.status === "unavailable") return "暂时无法从原文核验立场，未生成分组。这次是核验失败，不是已经比过、得出同向结论。";
  if (data?.reason === "same_direction") return "这批回答的看法大体同向，没有硬切成两侧。";
  if (data?.reason === "insufficient") return "这批材料还不够判断出两组不同立场，没有硬切成两侧。";
  return "从原文还看不出可核验的两组对立观点，未硬切两侧。";
}
function buildStanceContrast() {
  const data = stanceBatch?.data;
  if (data?.has_divergence) {
    const axis = data.conflict_axis || "双方在同一议题上有不同主张";
    const extra = data.sides?.length === 2 ? `他们差在：${data.sides[0].label}，对上${data.sides[1].label}。` : "";
    return {id:"stance", label:"观点分歧", reason: extra ? axis.replace(/[。．.]+$/u, "") + "。" + extra : axis,
      sides:data.sides.map(s => ({label:s.label, cue:s.summary, sourceIds:s.items.map(i => i.id), items:s.items}))};
  }
  return {id:"stance", label:"观点分歧", reason:stanceEmptyReason(data, stanceBatch?.pending), sides:[]};
}

function buildPlannedContrast(posts) {
  if (state.dataMode === "official") return null;
  const topic = (state.topics || []).find((item) => item.id === state.topicId);
  const ids = new Set((posts || []).map((post) => post.contentId));
  const planned = ((topic && topic.contrasts) || [])
    .map((side) => ({
      id: side.id,
      label: side.label,
      sourceIds: (side.sourceIds || []).filter((id) => ids.has(id)),
    }))
    .filter((side) => side.sourceIds.length);
  if (planned.length < 2) return null;
  const left = planned[0];
  const right = planned[1];
  return makeContrastDim("planned", "题目对照", "这是这条示意问题预先整理的对照，两侧有明确不同的主张。", {
    id: left.id || "planned-a",
    label: left.label || "一侧说法",
    sourceIds: left.sourceIds,
    cue: left.label || "",
  }, {
    id: right.id || "planned-b",
    label: right.label || "另一侧说法",
    sourceIds: right.sourceIds,
    cue: right.label || "",
  });
}

function buildSituationContrast(posts) {
  const flow = questionnaireFlow;
  if (!situationFlowActive(flow)) return null;
  const list = (posts || []).filter((post) => post && !post.isSample);
  const factors = selectedSituationFactors(flow);
  const questions = situationQuestions(flow);
  const leftMap = new Map();
  const rightMap = new Map();
  for (const post of list) {
    const hitFactors = factorHitsForPost(post, factors);
    if (hitFactors.length) {
      const names = hitFactors.map((factor) => {
        const question = questions.find((item) => item.id === factor.source?.questionId);
        const title = question?.title || factor.question || "";
        return title ? `${title}：${factor.value}` : String(factor.value || "");
      }).filter(Boolean);
      leftMap.set(post.contentId, {
        id: post.contentId,
        cue: "命中：" + (names.join(" · ") || hitFactors.map((factor) => factor.value).join(" · ")),
        quote: preferredEvidenceQuote(post),
      });
    }
    const diffs = [];
    for (const question of questions) {
      if (questionWasHit(post, question, factors)) continue;
      const hits = otherOptionHits(post, question);
      if (!hits.length) continue;
      const selectedLabel = question.selected.map((option) => option.label).join("、");
      const otherLabel = hits.map((option) => option.label).join("、");
      diffs.push({
        title: question.title || "这项条件",
        cue: `差在${question.title || "这项条件"}：你选了${selectedLabel}，这篇在讲${otherLabel}`,
      });
    }
    if (diffs.length) {
      rightMap.set(post.contentId, {
        id: post.contentId,
        cue: diffs.map((item) => item.cue).join("；"),
        quote: preferredEvidenceQuote(post),
        diffTitles: diffs.map((item) => item.title),
      });
    }
  }
  for (const id of leftMap.keys()) {
    if (rightMap.has(id)) {
      leftMap.get(id).bothSides = true;
      rightMap.get(id).bothSides = true;
    }
  }
  const leftIds = [...leftMap.keys()];
  const rightIds = [...rightMap.keys()];
  const picked = situationPickedLabels(flow);
  const diffNames = joinCnList([...rightMap.values()].flatMap((item) => item.diffTitles || []));
  const sides = [];
  if (leftIds.length) {
    sides.push({
      id: "situation-fit",
      label: "贴合你的处境",
      sourceIds: leftIds,
      cue: "命中了你选的" + (picked || "条件"),
      items: leftIds.map((id) => leftMap.get(id)),
    });
  }
  if (rightIds.length) {
    sides.push({
      id: "situation-diff",
      label: "条件不同的说法",
      sourceIds: rightIds,
      cue: diffNames ? "差在" + diffNames : "",
      items: rightIds.map((id) => rightMap.get(id)),
    });
  }
  let reason;
  if (leftIds.length && rightIds.length) {
    reason = `按你选的${picked || "条件"}来对照。左侧是贴合你处境的说法，右侧条件不同` + (diffNames ? `，差在${diffNames}` : "") + "。";
  } else if (leftIds.length) {
    reason = "这批帖子里还看不出和你处境不同的条件，所以没有硬切成两侧。下面只保留贴合你处境的说法，其余帖子仍在左侧列表里。";
  } else if (rightIds.length) {
    reason = "这批帖子里还没有对上你选的处境，但有的帖子写到了同一道题的其他选项。下面只列出条件不同的说法，没有硬切成两侧。其余帖子仍在左侧列表里。";
  } else {
    reason = "这批帖子里还看不出和你处境不同的条件，所以没有硬切成两侧。其余帖子仍在左侧列表里。";
  }
  return { id: "situation", label: "按你选的视角对照", reason, sides };
}

function availableContrastDims(posts) {
  const list = (posts || []).filter(Boolean);
  const comparisons = questionnaireFlow?.sourceComparisons;
  let sources;
  if (comparisons?.length && questionnaireFlow.query === state.query) {
    const sides = comparisons.map(({ label, query }) => {
      const matches = list.filter(p => p.matching?.matchedQueries?.includes(query));
      return { label, sourceIds: matches.map(p => p.contentId), cue: matches.length ? "" : "当前结果中暂无该角度的帖子" };
    });
    sources = { id: "source", label: "信源对照", reason: "按所选角度的检索命中分组。同一篇帖子可能出现在多个角度，原文可供核对。", sides };
  }
  return [buildSituationContrast(list), buildTimeContrast(list), buildStanceContrast(), sources].filter(Boolean);
}

function selectedContrastDim(dims) {
  const found = (dims || []).find((dim) => dim.id === state.contrastDim);
  if (found) return found;
  const prefer = [];
  if (situationFlowActive(questionnaireFlow) && !questionnaireFlow.manualTab) prefer.push("situation");
  /* 从卡带再探过来、且用户没手动切过档：优先用卡带第一关键词当对照轴。
     只是「优先」，找不到同名轴就退回原来的默认档。 */
  const axis = questionnaireFlow && !questionnaireFlow.manualTab ? String(state.cardSource?.keyword || "") : "";
  if (axis) {
    const byAxis = (dims || []).find((dim) =>
      String(dim.label || "").includes(axis) ||
      (dim.sides || []).some((side) => String(side.label || "").includes(axis)));
    if (byAxis) prefer.push(byAxis.id);
  }
  prefer.push(questionnaireFlow?.defaultTab || "timeline", "timeline");
  const pick = prefer.map((id) => (dims || []).find((dim) => dim.id === id)).find(Boolean) || (dims || [])[0] || null;
  state.contrastDim = pick ? pick.id : "";
  return pick;
}

function applyKeywordAxis(dim) {
  if (!dim) return dim;
  const axis = contrastKeywordAxis();
  if (!axis) return dim;
  const postById = Object.fromEntries((state.posts || []).map((post) => [post.contentId, post]));
  const sides = (dim.sides || []).map((side) => {
    const mentioned = [];
    const rest = [];
    for (const id of side.sourceIds || []) {
      const post = postById[id];
      if (post && keywordPresence(post, axis).count > 0) mentioned.push(id);
      else rest.push(id);
    }
    const next = { ...side, sourceIds: mentioned.concat(rest), hasKeyword: mentioned.length > 0 };
    if ((side.sourceIds || []).length && !mentioned.length) {
      next.cue = `这一侧还没有明确讲到「${axis}」的帖子`;
    }
    return next;
  });
  const mentionedSides = sides.filter((side) => side.hasKeyword).length;
  let reason;
  if (!mentionedSides) {
    reason = `把「${axis}」拖到最前后，这批帖子里还看不出关于${axis}的两种说法。`;
  } else if (sides.length >= 2) {
    const prefix = dim.id === "situation"
      ? `当前优先看「${axis}」。左侧是贴合你处境时怎么讲${axis}，右侧是条件不同时怎么讲${axis}。`
      : `当前优先看「${axis}」。左侧是${sides[0].label || "这一侧"}里怎么讲${axis}，右侧是${sides[1].label || "另一侧"}里怎么讲${axis}。`;
    reason = prefix + (dim.reason || "");
  } else {
    reason = `当前优先看「${axis}」。先看这一侧里怎么讲${axis}。` + (dim.reason || "");
  }
  return { ...dim, reason, sides, keywordAxis: axis };
}

function commitCurrentQuestion(raw) {
  const typed = String(raw == null ? "" : raw).trim();
  const current = String(state.query || "").trim();
  const next = typed || current;
  if (!next) return { next: "", queryChanged: false };
  const queryChanged = next !== current;
  state.query = next;
  if (queryChanged) {
    state.selectedTags.clear();
    state.preferLived = false;
    state.contrastDim = "";
    /* 换了问题就把上一张卡的来源提示摘掉；同一个问题（比如从卡带再探一次）保留 */
    if (!state.cardSource || state.cardSource.title !== next) state.cardSource = null;
  }
  const title = $("results-query");
  if (title) revealQueryTitle(next, queryChanged);
  syncArcadeDecor();
  return { next, queryChanged };
}


const WEB_FACT_REASONS = {
  missing_credentials: "全网搜索暂不可用：本地中转站还没有配置访问密钥。",
  auth_error: "全网搜索暂不可用：中转站的授权没有通过。",
  permission_denied: "全网搜索暂不可用：当前授权没有全网搜索权限。",
  quota_exhausted: "全网搜索额度已用完，这次没有返回资料。",
  rate_or_quota_limited: "全网搜索当前被限流，稍后再试。",
  timeout: "全网搜索超时，这次没有返回资料。",
  network_error: "连不上本地中转站（127.0.0.1:3000），网上信息补充已停用。请先启动后端再重试。",
  http_error: "全网搜索接口出错，这次没有返回资料。",
  api_error: "全网搜索接口出错，这次没有返回资料。",
  invalid_response: "全网搜索返回的数据无法使用，这次没有展示资料。",
  official_unavailable: "全网搜索暂时不可用，这次没有返回资料。",
  invalid_parameter: "全网搜索参数无效，这次没有返回资料。",
};

function emptyWebSearchPayload(query, mode, reason) {
  return {
    results: [],
    meta: {
      searchType: "web_search",
      mode: mode,
      query: query,
      limit: WEB_SEARCH_LIMIT,
      returned: 0,
      fallbackReason: reason,
      cached: false,
    },
  };
}

function hostFromUrl(url) {
  try {
    return new URL(url).hostname || "";
  } catch (err) {
    return "";
  }
}

function isZhihuWebSource(item) {
  const host = String(hostFromUrl(item && item.url) || (item && item.sourceDomain) || "").trim().toLowerCase();
  return host === "zhihu.com" || host.endsWith(".zhihu.com");
}

function visibleWebResults() {
  return (state.webResults || []).filter((item) => !isZhihuWebSource(item));
}

function normalizeWebResult(raw) {
  if (!raw || typeof raw !== "object") return null;
  const url = safeHttpUrl(raw.url);
  if (!url) return null;
  const title = String(raw.title || "").trim();
  const summary = String(raw.summary || "").trim();
  const sourceDomain = String(raw.sourceDomain || "").trim() || hostFromUrl(url);
  const updatedAt = String(raw.updatedAt || "").trim();
  const rawId = raw.id;
  const id = rawId == null || String(rawId).trim() === "" ? null : String(rawId);
  return { id, title, summary, url, sourceDomain, updatedAt };
}

function normalizeWebSearchPayload(json, query) {
  if (!json || typeof json !== "object" || (json.error && !json.meta)) {
    const code = json && json.error && json.error.code === "invalid_parameter"
      ? "invalid_parameter"
      : "official_unavailable";
    return emptyWebSearchPayload(query, code === "invalid_parameter" ? "degraded" : "degraded", code);
  }
  const meta = json.meta && typeof json.meta === "object" ? json.meta : {};
  const mode = meta.mode === "official" || meta.mode === "unavailable" || meta.mode === "degraded"
    ? meta.mode
    : "degraded";
  if (mode !== "official") {
    const reason = String(meta.fallbackReason || "official_unavailable");
    return emptyWebSearchPayload(query, mode, reason);
  }
  const results = (Array.isArray(json.results) ? json.results : []).map(normalizeWebResult).filter(Boolean);
  return {
    results,
    meta: {
      searchType: "web_search",
      mode: "official",
      query: String(meta.query || query || ""),
      limit: Number(meta.limit) || WEB_SEARCH_LIMIT,
      returned: results.length,
      fallbackReason: null,
      cached: !!meta.cached,
    },
  };
}

function applyWebSearchPayload(payload) {
  const next = payload && typeof payload === "object" ? payload : emptyWebSearchPayload(state.query, "degraded", "official_unavailable");
  state.webResults = Array.isArray(next.results) ? next.results : [];
  state.webMeta = next.meta || emptyWebSearchPayload(state.query, "degraded", "official_unavailable").meta;
}

function resetWebSearchState() {
  state.webResults = [];
  state.webMeta = null;
}

async function fetchWebSearch(query) {
  const pathAndQuery = `/api/web/search?q=${encodeURIComponent(query)}&limit=${WEB_SEARCH_LIMIT}`;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), GATEWAY_TIMEOUT_MS);
  try {
    const res = await fetch(`${GATEWAY_ORIGIN}${pathAndQuery}`, { signal: ctrl.signal });
    markGatewayReachable();
    let json = null;
    try {
      json = await res.json();
    } catch (err) {
      json = null;
    }
    if (!res.ok) {
      const code = (json && json.error && json.error.code) || "";
      if (code === "invalid_parameter") return emptyWebSearchPayload(query, "degraded", "invalid_parameter");
      if (res.status === 403 || code === "permission_denied") {
        return emptyWebSearchPayload(query, "unavailable", "permission_denied");
      }
      return emptyWebSearchPayload(query, "degraded", "http_error");
    }
    return normalizeWebSearchPayload(json, query);
  } catch (err) {
    const aborted = err && err.name === "AbortError";
    markGatewayDown();
    return emptyWebSearchPayload(query, "degraded", aborted ? "timeout" : "network_error");
  } finally {
    window.clearTimeout(timer);
  }
}

function zhihuThinNote() {
  if (state.dataMode !== "official") return "";
  const count = (state.posts || []).length;
  if (!count) return "当前知乎观点很少，对照可能不够充分。下面的全网摘要只作事实补充，不能代替知乎讨论。";
  if (count <= 2) return "当前知乎结果偏少，观点对照可能不够充分。下面的全网摘要只作事实补充。";
  return "";
}

function webFactsNoteText(meta) {
  if (!meta) return "尚未检索全网资料。";
  if (meta.mode === "official") {
    const count = visibleWebResults().length;
    if (count >= 10) return "";
    if (count > 0) {
      return "站外资料目前有 " + count + " 条。已按官方上限一次请求 20 条，去掉知乎站内结果后仍不足 10 条，不会编造补齐。";
    }
    if ((state.webResults || []).some(isZhihuWebSource)) {
      return "全网搜索返回的结果都来自知乎站内，已从事实补充中去掉。";
    }
    return "未检索到相关的全网资料。";
  }
  return WEB_FACT_REASONS[meta.fallbackReason] || "全网搜索暂时不可用，这次没有返回资料。";
}


function openFactOnPage(article, item, listEl) {
  if (!article) return;
  const already = article.classList.contains("is-open");
  if (listEl) {
    Array.from(listEl.querySelectorAll(".web-fact.is-open")).forEach((node) => {
      node.classList.remove("is-open");
    });
  } else {
    article.classList.remove("is-open");
  }
  if (!already) article.classList.add("is-open");
  article.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function renderWebFactList(listEl, items) {
  if (!listEl) return;
  listEl.replaceChildren();
  items.forEach((item, index) => {
    const article = makeEl("article", "web-fact");
    article.style.setProperty("--fact-i", String(index));
    const kind = makeEl("p", "web-fact-kind");
    setText(kind, "事实补充");
    const title = makeEl("h3");
    const keywords = activeKeywords(state.query);
    const paint = listEl.id === "web-facts-list" ? highlightField : setHighlighted;
    paint(title, item.title || item.url || "", keywords);
    article.append(kind, title);
    if (item.summary) {
      const summary = makeEl("p", "summary snippet");
      paint(summary, item.summary, keywords);
      article.append(summary);
    }
    const metaLine = [item.sourceDomain, formatDate(item.updatedAt)].filter(Boolean).join(" · ");
    if (metaLine) {
      const meta = makeEl("p", "post-meta");
      setText(meta, metaLine);
      article.append(meta);
    }
    const href = safeHttpUrl(item.url);
    if (href) {
      appendOriginalActions(article, href, "打开原文");
    }
    article.tabIndex = 0;
    article.addEventListener("click", (event) => {
      if (event.target.closest("button, a")) return;
      openFactOnPage(article, item, listEl);
    });
    article.addEventListener("keydown", (event) => {
      if (event.target.closest("button, a")) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openFactOnPage(article, item, listEl);
    });
    listEl.append(article);
  });
}

let lastFactsPayload, lastFactsKeywords, lastFactsPostCount;
function renderWebFactsIfChanged() {
  const keywords = JSON.stringify(activeKeywords(state.query));
  if (lastFactsPayload !== state.webMeta || lastFactsKeywords !== keywords || lastFactsPostCount !== state.posts.length) renderWebFacts();
}
function renderWebFacts() {
  lastFactsPayload = state.webMeta;
  lastFactsKeywords = JSON.stringify(activeKeywords(state.query));
  lastFactsPostCount = state.posts.length;
  const items = visibleWebResults();
  const noteText = webFactsNoteText(state.webMeta);
  const thinText = zhihuThinNote();
  const thin = $("zhihu-thin-note");
  if (thin) {
    thin.hidden = !thinText;
    setText(thin, thinText);
  }
  const note = $("web-facts-note");
  if (note) {
    note.hidden = !noteText;
    setText(note, noteText);
  }
  const workNote = $("workbench-facts-note");
  if (workNote) {
    workNote.hidden = !noteText;
    setText(workNote, noteText);
  }
  renderWebFactList($("web-facts-list"), items);
  renderWebFactList($("workbench-facts-list"), items);
  if (isSoftMotionTheme()) {
    playSoftEnterCards(Array.from(document.querySelectorAll("#web-facts-list .web-fact")), POST_ENTER_MOTION);
  }
}

async function questionnaireRequest(path, method, data, flow) {
  if (location.protocol === "file:") throw new Error("请通过知探扩展打开，或在浏览器访问本机 3000 端口的 /app/。");
  let response;
  try {
    response = await fetch(`${GATEWAY_ORIGIN}/api/v1/topic-context/${path}`, {
      method,
      signal: AbortSignal.any([flow.controller.signal, AbortSignal.timeout(path === "posts" ? 180000 : 130000)]),
      headers: {
        "X-Zhitan-Client": "questionnaire",
        ...(questionnaireSession && { Authorization: `Bearer ${questionnaireSession}` }),
        ...(data !== undefined && { "Content-Type": "application/json" }),
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    markGatewayDown();
    throw new Error("未能连接本机问卷服务（127.0.0.1:3000）。请先启动后端：仓库根目录运行 start-backend.cmd，或 node backend/server.js。");
  }
  markGatewayReachable();
  const result = await response.json().catch(() => null);
  if (!result) throw new Error("问卷接口返回异常，请确认已启动新版知探后端。");
  if (!response.ok) {
    const error = new Error(result.error?.message || "问卷服务暂不可用。");
    error.code = result.error?.code;
    throw error;
  }
  return result;
}

function questionnaireError(flow, message, retry) {
  if (questionnaireFlow !== flow) return;
  setText($("questionnaire-status"), message);
  const button = $("questionnaire-retry");
  button.hidden = false;
  button.onclick = retry;
}

function refreshAngleControls(flow) {
  const { selections, custom_angles } = flow;
  let count = custom_angles.length;
  for (const group of $("questionnaire-questions").children) {
    const question = flow.result.questionnaire.questions.find(q => q.id === group.dataset.id);
    const selected = selections[question.id];
    count += selected.length;
    for (const chip of group.querySelectorAll("button")) {
      chip.setAttribute("aria-pressed", String(selected.includes(chip.value)));
    }
    const hint = group.querySelector("small");
    const compare = question.source_comparison && selected.length >= 2;
    hint.textContent = compare ? `已开启 ${selected.length} 类信源交叉对照` : question.hint || (question.selection_mode === "multi" ? "可多选" : "单选 · 再次点击可取消");
    hint.classList.toggle("active", Boolean(compare));
  }
  $("angle-custom").replaceChildren(...custom_angles.map(value => {
    const chip = makeEl("button", "angle-chip angle-added");
    chip.type = "button";
    chip.textContent = value + " ×";
    chip.setAttribute("aria-label", "移除" + value);
    chip.onclick = () => { flow.custom_angles = flow.custom_angles.filter(v => v !== value); refreshAngleControls(flow); };
    return chip;
  }));
  $("angle-clear").hidden = count === 0;
  $("angle-count").textContent = count ? `已选 ${count} 项筛选条件` : "未选择条件 · 将展示综合概览";
  $("questionnaire-submit").textContent = count ? `查看筛选结果（已选 ${count} 项）` : "查看综合概览";
}

function renderQuestionnaire(flow) {
  const { questionnaire, context } = flow.result;
  flow.selections = Object.fromEntries(questionnaire.questions.map(q => [q.id,
    context.answers.filter(a => a.questionId === q.id && !a.unknown).map(a => a.optionId)]));
  flow.custom_angles = [...(context.custom_angles || [])];
  const fields = questionnaire.questions.map((q, index) => {
    const group = makeEl("section", "angle-group");
    group.dataset.id = q.id;
    const heading = makeEl("div", "angle-label");
    const number = makeEl("span", "angle-number");
    number.textContent = String(index + 1).padStart(2, "0");
    const title = makeEl("h2");
    title.textContent = q.title || q.text;
    title.id = "angle-title-" + index;
    group.setAttribute("aria-labelledby", title.id);
    heading.append(number, title, makeEl("small"));
    const chips = makeEl("div", "angle-chips");
    q.options.filter(o => !o.unknown).forEach(option => {
      const chip = makeEl("button", "angle-chip");
      chip.type = "button";
      chip.value = option.id;
      chip.textContent = option.label;
      chip.onclick = () => {
        const values = flow.selections[q.id];
        flow.selections[q.id] = values.includes(option.id) ? values.filter(id => id !== option.id)
          : q.selection_mode === "multi" ? [...values, option.id] : [option.id];
        refreshAngleControls(flow);
      };
      chips.append(chip);
    });
    group.append(heading, chips);
    return group;
  });
  $("questionnaire-questions").replaceChildren(...fields);
  const input = $("angle-input");
  input.value = "";
  input.setCustomValidity("");
  $("angle-extra").open = false;
  const addAngle = () => {
    const value = input.value.trim();
    if (!value) return;
    if ([...value].length > 40) {
      input.setCustomValidity("每个角度最多 40 字"); input.reportValidity(); return;
    }
    if (!flow.custom_angles.includes(value)) flow.custom_angles.push(value);
    input.value = "";
    refreshAngleControls(flow);
  };
  input.oninput = () => input.setCustomValidity("");
  input.onkeydown = event => {
    if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); addAngle(); }
  };
  $("angle-add").onclick = addAngle;
  $("angle-clear").onclick = () => {
    Object.keys(flow.selections).forEach(key => { flow.selections[key] = []; });
    flow.custom_angles = [];
    input.value = "";
    input.setCustomValidity("");
    refreshAngleControls(flow);
  };
  refreshAngleControls(flow);
  $("questionnaire-form").hidden = false;
  setText($("questionnaire-status"), "");
}

async function startQuestionnaire(raw, launch) {
  const query = String(raw || "").trim().slice(0, 300);
  if (!query) return;
  if (questionnaireFlow?.query === query && !questionnaireFlow.complete && !questionnaireFlow.failed) {
    showView("questionnaire");
    return;
  }
  const previousSort = questionnaireFlow?.query === query ? state.sort : "default";
  questionnaireFlow?.controller?.abort();
  const flow = { query, launch, controller: new AbortController() };
  questionnaireFlow = flow;
  workbenchSeq++;
  resetDebateSlot();
  state.posts = [];
  state.sort = previousSort;
  state.savedOnly = false;
  state.activePostId = "";
  state.selectedTags.clear();
  state.contrastDim = "";
  state.filterPlan = null;
  applyWebSearchPayload(emptyWebSearchPayload(query, "degraded", ""));
  commitCurrentQuestion(query);
  const input = $("search-input");
  if (input) input.value = query;
  $("questionnaire-form").hidden = true;
  $("questionnaire-submit").disabled = false;
  $("questionnaire-retry").hidden = true;
  const skipBtn = $("questionnaire-skip");
  if (skipBtn) skipBtn.disabled = false;
  setText($("questionnaire-query"), query);
  setText($("questionnaire-status"), "正在根据知乎搜索问题生成问卷…也可以先跳过。");
  showView("questionnaire");
  try {
    const session = await questionnaireRequest("session", "POST", {}, flow);
    if (questionnaireFlow !== flow) return;
    if (!session.token) throw new Error("当前后端还未支持知探页内问卷，请更新并重启后端。");
    questionnaireSession = session.token;
    sessionStorage.setItem("zhitan-questionnaire-session", questionnaireSession);
    const result = await questionnaireRequest("model/resolve", "POST", { query }, flow);
    if (questionnaireFlow !== flow) return;
    if (!result.applicable || !result.questionnaire?.questions?.length) {
      throw new Error(result.explanation || "这次未能生成问卷，请重试或换个搜索词。");
    }
    flow.result = result;
    renderQuestionnaire(flow);
  } catch (error) {
    if (questionnaireFlow !== flow) return;
    flow.failed = true;
    if (await degradeQuestionnaire(flow, error.message)) return;
    questionnaireError(flow, error.message, () => void startQuestionnaire(query, launch));
  }
}

async function showQuestionnaireResults(flow) {
  const { query, saved, result } = flow;
  $("questionnaire-form").hidden = true;
  $("questionnaire-retry").hidden = true;
  setText($("questionnaire-status"), "正在根据问卷答案筛选知乎帖子…");
  try {
    const matched = await questionnaireRequest("posts", "POST", { topicKey: result.topic.key, expectedRevision: saved.revision, sort: "default" }, flow);
    if (questionnaireFlow !== flow) return;
    if (matched.meta.status === "unavailable") throw new Error("知乎帖子检索暂时不可用，已保存答案，可以重试筛选。");
    state.posts = matched.items.flatMap(item => {
      const post = normalizeGatewayPost(item.post);
      return post && !post.isSample ? [{ ...decoratePostTags(post), ...resultFields(item), matching: item }] : [];
    });
    setStanceBatch(matched.stance_batch);
    flow.plan = matched.plan || null;
    flow.sourceComparisons = matched.plan.sourceComparisons || [];
    flow.personalized = selectedAngles(flow).length > 0;
    flow.defaultTab = flow.personalized ? "situation" : "timeline";
    flow.manualTab = false;
    state.contrastDim = flow.defaultTab;
    if (!flow.personalized && state.sort === "match") state.sort = "default";
    flow.result.context = saved;
    state.selectedTags.clear();
    state.savedOnly = false;
    state.dataMode = "official";
    state.topicId = "";
    state.topicKind = topicKindFromQuery(query);
    state.note = "";
    state.contrasts = [];
    const scenario = $("results-scenario");
    setText(scenario, matched.plan.focusedQuestion);
    scenario.hidden = !matched.plan.factors?.length || matched.plan.focusedQuestion === query;
    const keepFacts = flow.updating && state.webMeta?.mode === "official" && state.webMeta.query === query;
    if (!keepFacts) applyWebSearchPayload(emptyWebSearchPayload(query, "degraded", ""));
    flow.complete = true;
    renderEntry();
    renderResults();
    showView("results");
    settleLaunchView(flow);
    // Supplemental web facts should never hold up the questionnaire or the matched posts.
    if (!keepFacts) void fetchWebSearch(query).then(payload => {
      if (questionnaireFlow !== flow) return;
      applyWebSearchPayload(payload);
      renderWebFacts();
    });
  } catch (error) {
    if (questionnaireFlow !== flow) return;
    if (flow.updating) showView("questionnaire");
    if (error.code === "conflict" || error.code === "questionnaire_required") {
      flow.failed = true;
      questionnaireError(flow, error.message, () => void startQuestionnaire(query, flow.launch));
    } else {
      questionnaireError(flow, error.message, () => void showQuestionnaireResults(flow));
    }
  }
}


async function skipQuestionnaire(note) {
  const previous = questionnaireFlow;
  const button = $("questionnaire-skip");
  if (!previous || button.disabled) return;
  if (previous.complete) {
    showView("results");
    return;
  }

  // Detach pending generation or personalised retrieval before starting a plain search.
  previous.controller?.abort();
  const { query, launch } = previous;
  const flow = { query, launch, controller: new AbortController(),
    directNote: note || previous.directNote || "已跳过问卷，以下为原问题的知乎搜索结果。" };
  questionnaireFlow = flow;
  button.disabled = true;
  $("questionnaire-form").hidden = true;
  $("questionnaire-retry").hidden = true;
  setText($("questionnaire-status"), "正在按原问题查找知乎帖子…");

  // Record a skip only for the version that was shown. A newer answer in another
  // tab must survive, and saving this preference must not hold up the search.
  const savedContext = previous.saved || previous.result?.context;
  if (previous.result && savedContext.status !== "skipped") {
    const { topic, questionnaire } = previous.result;
    void questionnaireRequest("answers", "PUT", { topicKey: topic.key,
      questionnaireVersion: questionnaire.version, expectedRevision: savedContext.revision,
      status: "skipped", skipped: true, selections: {} }, flow).catch(error => {
      if (!flow.controller.signal.aborted && error.code !== "conflict") console.warn("未记录本次跳过", error.message);
    });
  }

  try {
    const ok = await loadDirectPosts(query, flow);
    if (questionnaireFlow !== flow) return;
    if (!ok) {
      flow.failed = true;
      questionnaireError(flow, "知乎帖子检索暂不可用，点击重试可按原问题重新搜索。", () => void skipQuestionnaire());
      return;
    }
    flow.complete = true;
    renderEntry();
    if (state.sort === "match") state.sort = "default";
    state.contrastDim = "timeline";
    state.selectedTags.clear();
    state.savedOnly = false;
    renderResults();
    if (note) setResultsNote(flow.directNote);
    else $("results-scenario").hidden = true;
    void attachWebSearch(query, flow);
    await settleLaunchView(flow);
  } finally {
    if (questionnaireFlow === flow) button.disabled = false;
  }
}

async function submitQuestionnaire(event) {
  event.preventDefault();
  const flow = questionnaireFlow;
  if (!flow?.result || $("questionnaire-submit").disabled) return;
  $("questionnaire-submit").disabled = true;
  const { topic, questionnaire, context } = flow.result;
  const { selections, custom_angles } = flow;
  setText($("questionnaire-status"), "正在保存问卷…");
  try {
    flow.saved = await questionnaireRequest("answers", "PUT", {
      topicKey: topic.key, questionnaireVersion: questionnaire.version,
      expectedRevision: context.revision, status: "answered", selections, custom_angles, skipped: false,
    }, flow);
    if (questionnaireFlow === flow) await showQuestionnaireResults(flow);
  } catch (error) {
    questionnaireError(flow, error.message, () => void startQuestionnaire(flow.query, flow.launch));
    flow.failed = true;
  } finally {
    if (questionnaireFlow === flow) $("questionnaire-submit").disabled = false;
  }
}

function formatCount(n) {
  const num = Number(n) || 0;
  if (num >= 10000) {
    const wan = num / 10000;
    const text = wan >= 10 ? wan.toFixed(0) : wan.toFixed(1).replace(/\.0$/, "");
    return `${text}万`;
  }
  return String(num);
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function postTime(post) {
  return Date.parse(post.createTime || post.editTime || "") || 0;
}


function keywordPresence(post, word) {
  const needle = String(word || "").toLocaleLowerCase();
  if (!needle) return { title: false, count: 0 };
  const title = compactText(post && post.title ? post.title : "").toLocaleLowerCase();
  const hay = postPlainText(post).toLocaleLowerCase();
  let count = 0;
  let pos = 0;
  while ((pos = hay.indexOf(needle, pos)) !== -1) {
    count += 1;
    pos += needle.length;
  }
  return { title: title.includes(needle), count };
}

// 从左到右优先：先比标题是否命中，再比出现次数。返回负值表示 a 更靠前。
function compareKeywordRank(a, b) {
  const keys = state.rankKeywords || [];
  for (let i = 0; i < keys.length; i += 1) {
    const pa = keywordPresence(a, keys[i]);
    const pb = keywordPresence(b, keys[i]);
    if (pa.title !== pb.title) return pa.title ? -1 : 1;
    if (pa.count !== pb.count) return pb.count - pa.count;
  }
  return 0;
}

function mixedScore(post) {
  const votes = Number(post.voteUpCount) || 0;
  const comments = Number(post.commentCount) || 0;
  const ageDays = Math.max(0, (Date.now() - postTime(post)) / 86400000);
  const recency = Math.max(0, 180 - ageDays);
  let score = votes + comments * 12 + recency * 20;
  if (state.preferLived) score += (Number(post.experienceWeight) || 0) * 8000;
  return score;
}

function avatarColor(name) {
  let h = 0;
  for (const ch of String(name)) h = (h + ch.charCodeAt(0)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h];
}

function applyTheme(mode, persist) {
  const next = mode === "arcade" ? "arcade" : mode === "dark" ? "dark" : "warm";
  state.theme = next;
  if (document.documentElement.dataset.surface !== "zhihu") {
    document.documentElement.setAttribute("data-theme", next);
  }
  if (persist !== false) localStorage.setItem(THEME_KEY, next);
  const label = next === "arcade" ? "街机复古" : next === "dark" ? "深色" : "简约温馨";
  const rail = $("rail-mode-label");
  if (rail) rail.textContent = label;
  document.querySelectorAll(".mode-pick").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.mode === next ? "true" : "false");
  });
  syncArcadeDecor();
  drawFox(pet.pose || "idle");
  if (next !== "arcade") {
    cancelArcadePixelDissolve();
    clearArcadeBayerHovers();
    cancelArcadeTitleType(true);
    cancelArcadeSharedElement();
  }
  syncArcadeDotField();
  syncSoftScrollInertia();
  syncSoftEnterMotion();
  syncArcadeChest();
  if (next !== "arcade" && arcadeReadPending) finishArcadeRead(true);
  renderArcadeHud();
  if (state.view === "results") {
    revealQueryTitle(state.query, false);
    revealBrandChars(false);
  } else {
    const brand = $("brand");
    if (brand) brand.textContent = "知探";
  }
}

function syncArcadeDecor() {
  const track = $("arcade-ticker-track");
  if (!track) return;
  const q = String(state.query || "").trim();
  const unit = q ? `知探  ${q}    ` : "知探    ";
  track.textContent = unit.repeat(8);
}

function setSurface(view) {
  const surface = view === "entry" ? "zhihu" : "app";
  const tools = document.querySelector(".pet-mood-tools");
  if (tools) tools.hidden = !questionnaireFlow?.complete;
  document.documentElement.dataset.surface = surface;
  document.body.dataset.view = view;
  const dock = $("results-assistant");
  const assistant = $("pet");
  if (assistant && dock && assistant.parentElement === dock) {
    document.body.append(assistant);
  }
  if (surface === "zhihu") {
    document.documentElement.setAttribute("data-theme", "warm");
    $("search-submit").textContent = "搜索";
  } else {
    document.documentElement.setAttribute("data-theme", state.theme);
    $("search-submit").textContent = "搜索";
  }
  syncArcadeDecor();
  syncChromeHeight();
  drawFox(pet.pose || "idle");
  renderArcadeHud();
  syncArcadeDotField();
  syncSoftScrollInertia();
  syncSoftEnterMotion();
  syncArcadeChest();
  noteHutWeatherView(view);
}

function syncChromeHeight() {
  const chrome = document.querySelector(".chrome");
  if (!chrome) return;
  const h = Math.ceil(chrome.getBoundingClientRect().height);
  if (h > 0) document.documentElement.style.setProperty("--chrome-height", `${h}px`);
  if (h > 0 && !document.documentElement.classList.contains("is-results-compact")) {
    document.documentElement.style.setProperty("--chrome-slot", `${h}px`);
  }
}

function resultsScrollY() {
  const root = document.scrollingElement || document.documentElement;
  return root ? root.scrollTop : window.scrollY || 0;
}

function syncResultsCompact() {
  const onResults = state.view === "results";
  const y = onResults ? resultsScrollY() : 0;
  const was = document.documentElement.classList.contains("is-results-compact");
  const compact = onResults && (was ? y > 8 : y > 24);
  document.documentElement.classList.toggle("is-results-compact", compact);
  if (!onResults && was) document.documentElement.classList.remove("is-results-compact");
  if (!compact) closeFilterPopover();
  if (compact !== was) syncChromeHeight();
  syncColumnStick();
}

let resultsCompactRaf = 0;
function scheduleResultsCompact() {
  if (resultsCompactRaf) return;
  resultsCompactRaf = window.requestAnimationFrame(function () {
    resultsCompactRaf = 0;
    syncResultsCompact();
  });
}

function resetPageScroll() {
  const root = document.scrollingElement || document.documentElement;
  if (root) root.scrollTop = 0;
  window.scrollTo(0, 0);
  document.documentElement.classList.remove("is-results-compact");
  closeFilterPopover();
  resetColumnStick();
  syncChromeHeight();
}


let stickScrollY = 0;
let stickResizeObserver = null;
let stickHeightCache = new Map();

function resultsStickEnabled() {
  return (state.view === "results" || state.view === "workbench")
    && window.matchMedia("(min-width: 861px)").matches;
}

function resultsStickTopGap() {
  const chromeH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chrome-height")) || 0;
  return chromeH + 12;
}

function resultsStickBottomGap() {
  const root = document.documentElement;
  if (root.getAttribute("data-theme") === "arcade" && root.getAttribute("data-surface") === "app") {
    const ticker = parseFloat(getComputedStyle(root).getPropertyValue("--ticker-h")) || 0;
    return ticker + 12;
  }
  return 12;
}

function workbenchStickNodes() {
  const main = document.querySelector("#view-workbench .workbench-main");
  const tools = document.querySelector("#view-workbench .workbench > aside.pane");
  return [main, tools].filter(Boolean);
}

function allStickNodes() {
  const seen = new Set();
  const list = [];
  [$("results-feed"), $("contrast")].concat(workbenchStickNodes()).forEach((el) => {
    if (el && !seen.has(el)) {
      seen.add(el);
      list.push(el);
    }
  });
  return list;
}

function columnStickNodes() {
  if (state.view === "workbench") return workbenchStickNodes();
  return [$("results-feed"), $("contrast")].filter(Boolean);
}

function clearColumnStickStyles(nodes) {
  const list = nodes || allStickNodes();
  list.forEach((el) => {
    el.style.top = "";
    stickHeightCache.delete(el);
  });
}

function watchColumnStick() {
  if (typeof ResizeObserver === "undefined") return;
  if (!stickResizeObserver) {
    stickResizeObserver = new ResizeObserver(() => {
      syncColumnStick({ reclamp: true });
    });
  }
  allStickNodes().forEach((el) => stickResizeObserver.observe(el));
}

function resetColumnStick() {
  stickScrollY = resultsScrollY();
  clearColumnStickStyles();
  watchColumnStick();
}

function syncColumnStick(options) {
  const y = resultsScrollY();
  const cols = columnStickNodes();
  if (!resultsStickEnabled()) {
    clearColumnStickStyles();
    stickScrollY = y;
    return;
  }
  const reclamp = options && options.reclamp;
  const delta = reclamp ? 0 : y - stickScrollY;
  stickScrollY = y;
  const header = resultsStickTopGap();
  const footer = resultsStickBottomGap();
  const vh = window.innerHeight;
  cols.forEach((el) => {
    let height = reclamp ? 0 : stickHeightCache.get(el);
    if (!height) {
      height = el.offsetHeight;
      stickHeightCache.set(el, height);
    }
    const maxTop = header;
    const minTop = Math.min(maxTop, vh - footer - height);
    if (height <= vh - header - footer) {
      el.style.top = maxTop + "px";
      return;
    }
    const prev = parseFloat(el.style.top);
    const base = Number.isFinite(prev) ? prev : maxTop;
    const next = Math.min(maxTop, Math.max(minTop, base - delta));
    el.style.top = next + "px";
  });
}

function restPose() {
  return FOX_POSES[pet.mood] ? pet.mood : "idle";
}

function isPetMoodOpen() {
  const el = $("pet-mood");
  return el && !el.classList.contains("hidden");
}

function isPetPanelOpen() {
  const menu = $("pet-menu");
  return isPetMoodOpen() || (menu && !menu.classList.contains("hidden"));
}

function setBubble(text) {
  const el = $("pet-bubble");
  if (!el) return;
  el.textContent = text;
  /* 摔疼之后闷头走回家：不说话。
     但飞机 / 飞碟被拖拽后是「飞回家 + 生气」，这时候要留着气泡。 */
  if (pet.mode === "goHome" && pet.sad && !pet.flyHome) {
    el.classList.add("hidden");
    return;
  }
  el.classList.remove("hidden");
}

function bubbleForView(name) {
  return BUBBLE_TEXT[name] || BUBBLE_TEXT.entry;
}


let arcadeProgress = { xp: 0, coins: 0, posts: [], tools: [] };
let hudLevelUpTimer = 0;

function xpToNext(level) {
  return 12 + level * 8;
}

function levelFromXp(total) {
  let level = 1;
  let remain = Math.max(0, Number(total) || 0);
  while (level < HUD_LEVEL_CAP) {
    const need = xpToNext(level);
    if (remain < need) return { level, into: remain, need };
    remain -= need;
    level += 1;
  }
  const need = xpToNext(HUD_LEVEL_CAP - 1);
  return { level: HUD_LEVEL_CAP, into: need, need };
}

function loadArcadeProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "null");
    if (raw && typeof raw === "object") {
      arcadeProgress = {
        xp: Math.max(0, Number(raw.xp) || 0),
        coins: Math.max(0, Number(raw.coins) || 0),
        posts: Array.isArray(raw.posts) ? raw.posts.map(String).slice(-400) : [],
        tools: Array.isArray(raw.tools) ? raw.tools.map(String).slice(-400) : [],
      };
    }
  } catch (err) {
    arcadeProgress = { xp: 0, coins: 0, posts: [], tools: [] };
  }
}

function saveArcadeProgress() {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(arcadeProgress));
  } catch (err) {
    /* ignore quota */
  }
}

function renderArcadeHud(opts) {
  const hud = $("arcade-hud");
  const stats = $("account-arcade-stats");
  const info = levelFromXp(arcadeProgress.xp);
  const maxed = info.level >= HUD_LEVEL_CAP;
  const ratio = maxed ? 1 : info.need ? info.into / info.need : 0;
  /* HUD 只跟着「选了街机主题」走，不再额外要求 surface === "app"。
     入口页（surface === "zhihu"）会把 html 的 data-theme 强制成 warm，
     那时 CSS 里 html:not([data-theme="arcade"][data-surface="app"]) .arcade-hud
     本来就会藏起来，不用 JS 再隐藏一次；一旦进到工作台/结果页/账户页，
     setSurface() 会把 data-theme 写回 arcade，HUD 自然出现。
     之前把 surface 也写进判定，会导致「切了街机主题却看不到金币栏」。 */
  const arcadeTheme = state.theme === "arcade";
  const arcadeOn = arcadeTheme && document.documentElement.dataset.surface === "app";
  if (hud) {
    hud.hidden = !arcadeTheme;
    const levelEl = $("hud-level");
    const fill = $("hud-xp-fill");
    const bar = $("hud-xp-bar");
    const coins = $("hud-coins");
    if (levelEl) levelEl.textContent = String(info.level);
    if (fill) fill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
    if (coins) coins.textContent = String(arcadeProgress.coins);
    syncHutCoins();
    if (bar) {
      bar.setAttribute("aria-valuenow", String(maxed ? info.need : info.into));
      bar.setAttribute("aria-valuemax", String(info.need));
      bar.setAttribute("aria-label", maxed ? "阅历已满级" : `阅历 ${info.into} / ${info.need}`);
    }
    hud.setAttribute("aria-label", `阅历等级 ${info.level}，打开账户`);
    if (opts && opts.levelUp) {
      const flag = $("hud-levelup");
      if (flag) {
        flag.hidden = false;
        hud.classList.add("is-levelup");
        clearTimeout(hudLevelUpTimer);
        hudLevelUpTimer = window.setTimeout(() => {
          flag.hidden = true;
          hud.classList.remove("is-levelup");
        }, 1400);
      }
    }
  }
  if (stats) {
    stats.hidden = !arcadeOn;
    const xpLine = maxed ? "MAX" : `${info.into}/${info.need}`;
    stats.textContent = `阅历 LV ${info.level} · ${xpLine} · 金币 ${arcadeProgress.coins}`;
  }
  if (arcadeOn) syncChromeHeight();
}

function grantArcadeProgress(kind, key, xp, coins) {
  if (!key) return false;
  const bucket = kind === "tool" ? "tools" : "posts";
  if (arcadeProgress[bucket].includes(key)) return false;
  const before = levelFromXp(arcadeProgress.xp).level;
  arcadeProgress[bucket].push(key);
  if (arcadeProgress[bucket].length > 400) arcadeProgress[bucket] = arcadeProgress[bucket].slice(-400);
  arcadeProgress.xp += Math.max(0, xp);
  arcadeProgress.coins += Math.max(0, coins);
  saveArcadeProgress();
  const after = levelFromXp(arcadeProgress.xp).level;
  renderArcadeHud({ levelUp: after > before });
  return true;
}

function grantArcadeRead(post) {
  const id = String((post && post.contentId) || state.activePostId || "").trim();
  if (!id) return;
  // 街机模式下奖励由「宝箱开盖」结算：连续阅读 20s 才发，金币同步飞出。
  // 其他模式没有宝箱，仍旧即时发放。
  armArcadeChest(id);
}

function grantArcadeTool(slot) {
  const id = String(state.activePostId || "").trim();
  const tool = String(slot || "").trim();
  if (!id || !tool) return;
  grantArcadeProgress("tool", `${id}:${tool}`, 12, 5);
}

/* ============================================================
   街机模式 · 宝箱金币
   打开帖子后连续阅读 ARCADE_CHEST_MS 才开盖；开盖后金币从箱口
   冒出、旋转飞入导航栏的「账户」按钮，落地那一刻才真正发奖。
   只在街机模式挂载，warm / dark 不生成任何 DOM。
   ============================================================ */
const ARCADE_CHEST_MS = 20000;
const ARCADE_READ_REWARD = { xp: 25, coins: 8 };

const CHEST_LID0 = 120;
const CHEST_LID1 = 320;
const CHEST_GLOW_AT = 240;
const CHEST_GLOW_OFF = 1560;
const CHEST_COIN0 = 320;
const CHEST_GAP = 70;
const CHEST_POP = 120;
const CHEST_FLY = 700;

let arcadeChestTimer = 0;
let arcadeChestRaf = 0;
let arcadeChestFallback = 0;
let arcadeChestStart = 0;
let arcadeChestPostId = "";
let arcadeChestPending = false;
let arcadeChestResizeBound = false;
let arcadeChestObserver = null;
let arcadeChestPosTimer = 0;
let arcadeChestClientW = 0;
let arcadeChestArmStart = 0;
let arcadeChestProgRaf = 0;

function chestClamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function chestCenterOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function isArcadeChestOn() {
  return state.theme === "arcade" && document.documentElement.dataset.surface === "app";
}

function arcadeChestCoinCount() {
  return Math.max(1, ARCADE_READ_REWARD.coins);
}

function arcadeChestTotal() {
  return CHEST_COIN0 + (arcadeChestCoinCount() - 1) * CHEST_GAP + CHEST_POP + CHEST_FLY;
}

function setArcadeChestCap(text, hidden) {
  const cap = $("arcade-chest-cap");
  if (!cap) return;
  cap.textContent = text;
  cap.hidden = !!hidden;
}

function setArcadeChestProgress(p) {
  const root = $("arcade-chest");
  if (!root) return;
  root.style.setProperty("--chest-prog", chestClamp01(p).toFixed(4));
}

function stopArcadeChestProgress() {
  if (arcadeChestProgRaf) cancelAnimationFrame(arcadeChestProgRaf);
  arcadeChestProgRaf = 0;
}

/* 用现有 20s 阅读计时驱动外围进度，不另开一套倒计时。 */
function paintArcadeChestWait() {
  const root = $("arcade-chest");
  if (!root || !arcadeChestArmStart) return 1;
  const elapsed = Date.now() - arcadeChestArmStart;
  const p = chestClamp01(elapsed / ARCADE_CHEST_MS);
  setArcadeChestProgress(p);
  if (!root.classList.contains("is-open") && !root.classList.contains("is-spent")) {
    const left = Math.max(0, Math.ceil((ARCADE_CHEST_MS - elapsed) / 1000));
    if (arcadeChestTimer && left > 0) {
      const text = `再读 ${left} 秒`;
      const cap = $("arcade-chest-cap");
      if (!cap || cap.textContent !== text) setArcadeChestCap(text, false);
    }
  }
  return p;
}

function tickArcadeChestWait() {
  stopArcadeChestProgress();
  const step = () => {
    const p = paintArcadeChestWait();
    if (p < 1 && arcadeChestTimer) {
      arcadeChestProgRaf = requestAnimationFrame(step);
    } else {
      arcadeChestProgRaf = 0;
    }
  };
  arcadeChestProgRaf = requestAnimationFrame(step);
}

function resetArcadeChestVisual() {
  const root = $("arcade-chest");
  if (!root) return;
  root.classList.remove("is-open", "is-spent");
  root.classList.add("is-idle");
  root.style.setProperty("--lid", "0");
  root.style.setProperty("--open", "0");
  root.style.setProperty("--lid-o", "1");
  root.style.setProperty("--glow", "0");
  root.style.setProperty("--chest-prog", "0");
  document.querySelectorAll(".arc-coin").forEach((node) => {
    node.style.opacity = "0";
    node.style.transform = "translate3d(0,0,0)";
  });
  const target = arcadeCoinTargetEl();
  if (target) target.classList.remove("is-hit");
}

/* 金币落点：HUD 里的金币总数（账户按钮左边） */
function arcadeCoinTargetEl() {
  return document.querySelector(".arcade-hud-coins") || $("nav-account");
}

/* 金币飞到金币总数框「上方」，碰到附近就消失（不钻进框里） */
function arcadeCoinTargetPoint(el) {
  if (!el) return { x: window.innerWidth - 60, y: 30 };
  const r = el.getBoundingClientRect();
  return {
    x: r.left + r.width / 2,
    y: Math.max(12, r.top - 10),
  };
}

/* 宝箱横向锚在两栏中缝：取左栏右边界与右栏左边界的中间 */
function syncArcadeChestPosition() {
  const root = $("arcade-chest");
  if (!root) return;
  const host = document.querySelector("#view-workbench .workbench");
  if (!host) return;
  const main = host.querySelector(".workbench-main");
  const aside = host.querySelector("aside");
  let x = 0;
  if (main && aside) {
    const mr = main.getBoundingClientRect();
    const ar = aside.getBoundingClientRect();
    if (mr.width > 0 && ar.width > 0) x = (mr.right + ar.left) / 2;
  }
  if (!x) {
    const r = host.getBoundingClientRect();
    x = r.left + r.width * 0.545;
  }
  root.style.setProperty("--arc-chest-x", `${Math.round(x)}px`);
  arcadeChestClientW = document.documentElement.clientWidth;
}

/* 滚动条出现/消失会让可视宽度变化，中缝随之横移；只在宽度真变了时重算 */
function onArcadeChestScroll() {
  if (!arcadeChestClientW) return;
  if (document.documentElement.clientWidth !== arcadeChestClientW) syncArcadeChestPosition();
}

/* 视图刚切过来时内容还没撑开，滚动条一出现中缝就左移，补两次重算 */
function scheduleArcadeChestPosition() {
  window.requestAnimationFrame(syncArcadeChestPosition);
  clearTimeout(arcadeChestPosTimer);
  arcadeChestPosTimer = window.setTimeout(syncArcadeChestPosition, 180);
}

function mountArcadeChest() {
  if (!isArcadeChestOn()) return;
  if ($("arcade-chest")) return;
  if (!document.querySelector("#view-workbench .workbench")) return;

  const wrap = document.createElement("div");
  wrap.className = "arc-chest is-idle";
  wrap.id = "arcade-chest";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML =
    '<div class="arc-chest-panel">' +
      '<div class="arc-chest-box">' +
        '<div class="arc-chest-glow"></div>' +
        '<img class="arc-chest-base" src="./hut/ui/treasure-chest-16.png" alt="">' +
        '<div class="arc-chest-mouth"></div>' +
        '<div class="arc-chest-lid">' +
          '<img src="./hut/ui/treasure-chest-16.png" alt="">' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="arc-chest-cap" id="arcade-chest-cap" hidden></div>';
  // 必须挂在 body 上：.view 带 transform，会吃掉 fixed 定位
  document.body.appendChild(wrap);

  const layer = document.createElement("div");
  layer.className = "arc-coin-layer";
  layer.id = "arcade-coin-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  const n = arcadeChestCoinCount();
  for (let i = 0; i < n; i += 1) {
    const coin = document.createElement("img");
    coin.className = "arc-coin";
    coin.src = "./hut/ui/coin-16.png";
    coin.alt = "";
    coin.setAttribute("aria-hidden", "true");
    layer.appendChild(coin);
  }

  if (!arcadeChestResizeBound) {
    arcadeChestResizeBound = true;
    window.addEventListener("resize", syncArcadeChestPosition, { passive: true });
    window.addEventListener("scroll", onArcadeChestScroll, { passive: true });
  }
  // 滚动条出现/消失、字体加载完都会让中缝横移，跟着重算
  if (!arcadeChestObserver && typeof ResizeObserver === "function") {
    const host = document.querySelector("#view-workbench .workbench");
    if (host) {
      arcadeChestObserver = new ResizeObserver(() => syncArcadeChestPosition());
      arcadeChestObserver.observe(host);
    }
  }

  resetArcadeChestVisual();
  syncArcadeChestPosition();
  wrap.classList.add("is-mounted");
}

function unmountArcadeChest() {
  disarmArcadeChest();
  const root = $("arcade-chest");
  if (root) root.remove();
  const layer = $("arcade-coin-layer");
  if (layer) layer.remove();
  const target = arcadeCoinTargetEl();
  if (target) target.classList.remove("is-hit");
}

function syncArcadeChest() {
  if (isArcadeChestOn()) {
    mountArcadeChest();
    syncArcadeChestPosition();
    scheduleArcadeChestPosition();
  } else {
    unmountArcadeChest();
  }
  const root = $("arcade-chest");
  if (root) root.classList.toggle("is-on", isArcadeChestOn() && state.view === "workbench");
}

function stopArcadeChestRaf() {
  if (arcadeChestRaf) cancelAnimationFrame(arcadeChestRaf);
  arcadeChestRaf = 0;
  clearTimeout(arcadeChestFallback);
  arcadeChestFallback = 0;
}

/* 打开帖子时调用：重置计时，20s 后开盖。已领过奖励的帖子直接显示「今日已收」。 */
function armArcadeChest(postId) {
  const id = String(postId || "").trim();
  if (!id) return;
  if (!isArcadeChestOn()) {
    grantArcadeProgress("post", id, ARCADE_READ_REWARD.xp, ARCADE_READ_REWARD.coins);
    return;
  }
  mountArcadeChest();
  disarmArcadeChest();
  const root = $("arcade-chest");
  if (!root) {
    // 宝箱没挂上（结构异常）时不吞奖励
    grantArcadeProgress("post", id, ARCADE_READ_REWARD.xp, ARCADE_READ_REWARD.coins);
    return;
  }
  if (arcadeProgress.posts.includes(id)) {
    root.classList.remove("is-idle");
    root.classList.add("is-spent");
    setArcadeChestProgress(1);
    setArcadeChestCap("今日已收", false);
    return;
  }
  arcadeChestPostId = id;
  root.classList.add("is-idle");
  arcadeChestArmStart = Date.now();
  setArcadeChestProgress(0);
  setArcadeChestCap("再读 20 秒", false);
  arcadeChestTimer = window.setTimeout(openArcadeChest, ARCADE_CHEST_MS);
  tickArcadeChestWait();
}

/* 离开工作台 / 换主题 / 换帖子：断掉计时。已开盖但金币没飞完的，补发奖励。 */
function disarmArcadeChest() {
  clearTimeout(arcadeChestTimer);
  arcadeChestTimer = 0;
  stopArcadeChestProgress();
  arcadeChestArmStart = 0;
  stopArcadeChestRaf();
  settleArcadeChest();
  arcadeChestPostId = "";
  resetArcadeChestVisual();
  setArcadeChestCap("", true);
  // 宝箱挂在 body 上，离开工作台要主动收起来（不依赖视图的显隐）
  const root = $("arcade-chest");
  if (root && state.view !== "workbench") root.classList.remove("is-on");
}

function openArcadeChest() {
  arcadeChestTimer = 0;
  stopArcadeChestProgress();
  arcadeChestArmStart = 0;
  const root = $("arcade-chest");
  if (!root) {
    settleArcadeChest();
    return;
  }
  arcadeChestPending = true;
  root.classList.remove("is-idle");
  root.classList.add("is-open");
  setArcadeChestProgress(1);
  setArcadeChestCap("", true);

  if (prefersUiMotionReduce()) {
    root.style.setProperty("--lid", "90");
    root.style.setProperty("--open", "1");
    root.style.setProperty("--glow", "0.95");
    settleArcadeChest();
    return;
  }

  arcadeChestStart = performance.now();
  const total = arcadeChestTotal();
  const tick = (now) => {
    const t = now - arcadeChestStart;
    paintArcadeChest(t);
    if (t >= total) {
      arcadeChestRaf = 0;
      settleArcadeChest();
      return;
    }
    arcadeChestRaf = requestAnimationFrame(tick);
  };
  arcadeChestRaf = requestAnimationFrame(tick);
  // 兜底：后台标签页会暂停 rAF，别让奖励卡在「已开盖未落地」
  clearTimeout(arcadeChestFallback);
  arcadeChestFallback = window.setTimeout(() => {
    arcadeChestFallback = 0;
    if (arcadeChestPending) settleArcadeChest();
  }, total + 400);
}

function paintArcadeChest(t) {
  const root = $("arcade-chest");
  if (!root) return;

  const lidP = chestClamp01((t - CHEST_LID0) / (CHEST_LID1 - CHEST_LID0));
  const lidFrames = Math.ceil(lidP * 3) / 3;
  root.style.setProperty("--lid", (90 * lidFrames).toFixed(2));
  root.style.setProperty("--open", lidP > 0 ? "1" : "0");

  const glowOn = t >= CHEST_GLOW_AT && t < CHEST_GLOW_OFF;
  root.style.setProperty(
    "--glow",
    glowOn ? (Math.floor(t / 80) % 2 === 0 ? "0.95" : "0.5") : "0"
  );

  const mouthEl = root.querySelector(".arc-chest-mouth");
  const targetEl = arcadeCoinTargetEl();
  const mouth = mouthEl ? chestCenterOf(mouthEl) : { x: window.innerWidth / 2, y: 200 };
  const target = arcadeCoinTargetPoint(targetEl);
  const coins = document.querySelectorAll(".arc-coin");

  for (let i = 0; i < coins.length; i += 1) {
    const node = coins[i];
    const local = t - (CHEST_COIN0 + i * CHEST_GAP);
    if (local < 0 || local > CHEST_POP + CHEST_FLY) {
      node.style.opacity = "0";
      continue;
    }
    const spread = (i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 5);
    const popEnd = { x: mouth.x + spread, y: mouth.y - 36 };
    let x;
    let y;
    let rot;
    let scale;
    let op;
    if (local < CHEST_POP) {
      const p = local / CHEST_POP;
      const ps = Math.ceil(p * 4) / 4;
      x = mouth.x + (popEnd.x - mouth.x) * ps;
      y = mouth.y + (popEnd.y - mouth.y) * ps;
      rot = 180 * ps;
      scale = 1;
      op = 1;
    } else {
      const f = (local - CHEST_POP) / CHEST_FLY;
      const midY = (popEnd.y + target.y) / 2;
      const ctrl = {
        x: popEnd.x + (target.x - popEnd.x) * 0.42,
        y: Math.max(28, midY - 56),
      };
      const u = 1 - f;
      x = u * u * popEnd.x + 2 * u * f * ctrl.x + f * f * target.x;
      y = u * u * popEnd.y + 2 * u * f * ctrl.y + f * f * target.y;
      rot = 180 + 360 * f;
      scale = 1 - 0.65 * chestClamp01((f - 0.85) / 0.15);
      op = 1 - chestClamp01((f - 0.9) / 0.1);
    }
    node.style.opacity = String(op);
    node.style.transform =
      `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rot.toFixed(0)}deg) scale(${scale.toFixed(3)})`;
  }

  if (t >= arcadeChestTotal() - 40) {
    root.classList.remove("is-open");
    root.classList.add("is-spent");
  }
}

/* 金币落地那一刻才真正发奖，HUD 数字与飞入动画同步。 */
function settleArcadeChest() {
  if (!arcadeChestPending) return;
  arcadeChestPending = false;
  stopArcadeChestRaf();
  const id = arcadeChestPostId;
  arcadeChestPostId = "";

  const root = $("arcade-chest");
  if (root) {
    root.classList.remove("is-idle", "is-open");
    root.classList.add("is-spent");
    setArcadeChestProgress(1);
    root.style.setProperty("--lid", "90");
    root.style.setProperty("--open", "1");
    root.style.setProperty("--glow", "0");
  }
  setArcadeChestCap("今日已收", false);
  if (!id) return;

  const granted = grantArcadeProgress(
    "post",
    id,
    ARCADE_READ_REWARD.xp,
    ARCADE_READ_REWARD.coins
  );
  if (!granted) return;
  const target = arcadeCoinTargetEl();
  if (!target) return;
  target.classList.remove("is-hit");
  void target.offsetWidth;
  target.classList.add("is-hit");
  window.setTimeout(() => target.classList.remove("is-hit"), 240);
}



function canAccountReveal() {
  return document.documentElement.dataset.surface !== "zhihu" && !prefersUiMotionReduce();
}

function rememberAccountFrom(view) {
  const from = view && view !== "account" ? view : "results";
  state.accountFromView = from;
  return from;
}

function accountReturnView() {
  const from = (accountReveal && accountReveal.fromView) || state.accountFromView || "results";
  if (from && from !== "account" && document.querySelector('.view[data-view="' + from + '"]')) {
    return from;
  }
  return "results";
}

function syncAccountBackLabel() {
  const dest = accountReturnView();
  const label = dest === "workbench" ? "返回帖子" : dest === "results" ? "返回结果页" : "返回";
  document.querySelectorAll("#view-account .js-back-results").forEach((btn) => {
    /* 键帽也是 span，得排掉，否则「返回帖子」会被写到 Esc 那格上 */
    const span = btn.querySelector("span:not(.page-back-key)");
    if (span) setText(span, label);
    btn.setAttribute("aria-label", label + "，快捷键 Esc");
  });
}

function accountRevealOrigin() {
  const btn = $("nav-account");
  if (!btn) return null;
  const box = btn.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function accountRevealRadius(x, y) {
  const w = window.innerWidth || 0;
  const h = window.innerHeight || 0;
  return Math.ceil(Math.max(
    Math.hypot(x, y),
    Math.hypot(w - x, y),
    Math.hypot(x, h - y),
    Math.hypot(w - x, h - y),
  )) + 2;
}

function accountRevealItems() {
  const root = $("view-account");
  if (!root) return [];
  return Array.from(root.querySelectorAll(":scope > .page-bar, :scope > .account-title, :scope > .account-card, :scope > .account-grid > .account-card"));
}

function applyAccountClip(el, x, y, r) {
  el.style.clipPath = "circle(" + r + "px at " + x + "px " + y + "px)";
}

/* 收掉元素上所有「裁切类」动画。
   fill:"forwards" 的动画终值优先级高于行内样式 —— 只写 style.clipPath = "" 是盖不住它的，
   元素会永久停在 circle(0px)（表现为整屏空白页）。必须 cancel 动画本身，元素才落回行内值。
   账户页 / 小屋自身的动画只有圆形展开这一个（逐项的 is-reveal-item 动画挂在子元素上），
   所以这里整体 cancel 是安全的。 */
function cancelClipAnims(el) {
  if (!el) return;
  try {
    el.getAnimations().forEach(function (a) {
      try { a.cancel(); } catch (err) {}
    });
  } catch (err) {}
}

function currentAccountClipRadius(el, fallback) {
  const raw = getComputedStyle(el).clipPath || "";
  const match = raw.match(/circle\(([-0-9.]+)px/i);
  if (!match) return fallback;
  const r = Number(match[1]);
  /* ★ 读到 0 说明这个元素此刻已经被裁没了：上一次收尾的动画 fill:"forwards" 正停在
     circle(0px)，或者行内残留还没清。若把 0 当起点去算「从当前大小收到 0」，就会生成
     一条 0 → 0 的动画，并把 circle(0px) 写成新终值 —— 账户页从此永久隐身。
     兜底回完整半径，让收尾动画正常演一遍。 */
  return r > 0.5 ? r : fallback;
}

function clearAccountRevealItems() {
  accountRevealItems().forEach((el) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.classList.remove("is-reveal-item");
    el.style.opacity = "";
    el.style.transform = "";
  });
}

function cancelAccountReveal(keepLayer) {
  if (arcadeTear && !keepLayer) {
    clearAccountRevealItems();
    return;
  }
  if (accountReveal && accountReveal.anim) {
    try { accountReveal.anim.cancel(); } catch (err) {}
  }
  clearAccountRevealItems();
  clearArcadeGlitch(keepLayer);
  const account = $("view-account");
  if (account && !keepLayer) {
    account.classList.remove("is-reveal", "is-reveal-out", "is-arcade-glitch-view");
    /* 先 cancel 动画再清行内：否则 fill:"forwards" 的终值会盖住刚清空的行内样式，
       账户页停在 circle(0px) 上，下次进来就是纯背景空白页。 */
    cancelClipAnims(account);
    account.style.clipPath = "";
    account.style.removeProperty("clip-path");
  }
  if (!keepLayer) {
    document.documentElement.classList.remove("is-arcade-account-open");
    accountReveal = null;
  }
}

function finishAccountUnderlay() {
  document.querySelectorAll(".view.is-under-reveal").forEach((el) => {
    el.classList.remove("is-under-reveal");
  });
}

function showRevealUnderlay(dest) {
  document.querySelectorAll(".view").forEach((el) => {
    if (el.getAttribute("data-view") === "account") return;
    const isDest = el.getAttribute("data-view") === dest;
    el.classList.remove("is-leaving", "is-expand-enter", "is-under-expand");
    if (isDest) {
      el.classList.add("is-under-reveal");
    } else {
      el.classList.remove("is-active", "is-under-reveal");
    }
  });
}



let hutReveal = null;

function hutRevealOrigin() {
  const btn = $("nav-hut");
  if (!btn) return null;
  const box = btn.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function hutRevealItems() {
  const root = $("view-hut");
  if (!root) return [];
  return Array.from(root.querySelectorAll(":scope > .page-bar, :scope > .hut-title, :scope > .hut-stage"));
}

function clearHutRevealItems() {
  hutRevealItems().forEach((el) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.classList.remove("is-reveal-item");
    el.style.opacity = "";
    el.style.transform = "";
  });
}

function setHutCoverOpen(on) {
  document.documentElement.classList.toggle("is-hut-open", !!on);
}

function cancelHutReveal(keepLayer) {
  if (hutReveal && hutReveal.anim) {
    try { hutReveal.anim.cancel(); } catch (err) {}
  }
  clearHutRevealItems();
  const hut = $("view-hut");
  if (hut && !keepLayer) {
    hut.classList.remove("is-reveal", "is-reveal-out", "is-arcade-glitch-view");
    hut.style.clipPath = "";
  }
  if (!keepLayer) {
    hutReveal = null;
    setHutCoverOpen(false);
  }
}

/* 兜底：小屋视图可能残留一个「已结束 + fill:forwards」的裁切动画。
   这种动画的终值会盖住行内 clipPath，视图就永久停在 circle(0px)——
   一旦下次不带转场进来，看到的就是整屏空白。 */
function resetHutRevealClip(hut) {
  if (!hut) return;
  hut.getAnimations().forEach((anim) => {
    const timing = anim.effect && anim.effect.getTiming ? anim.effect.getTiming() : null;
    if (timing && timing.fill === "forwards") {
      try { anim.cancel(); } catch (err) {}
    }
  });
  hut.style.clipPath = "";
  hut.classList.remove("is-reveal", "is-reveal-out");
}

function rememberHutFrom(view) {
  const from = view && view !== "hut" ? view : "account";
  state.hutFromView = from;
  return from;
}

function hutReturnView() {
  const from = (hutReveal && hutReveal.fromView) || state.hutFromView || "account";
  if (from && from !== "hut" && document.querySelector('.view[data-view="' + from + '"]')) {
    return from;
  }
  return "account";
}

function openHutReveal() {
  const origin = hutRevealOrigin();
  const hut = $("view-hut");
  if (!origin || !hut) {
    showView("hut", { skipReveal: true });
    return;
  }
  cancelHutReveal(false);
  const seq = navSeq;
  const fromView = rememberHutFrom(state.view);
  const prev = document.querySelector('.view[data-view="' + fromView + '"]');
  const radius = accountRevealRadius(origin.x, origin.y);
  if (prev) {
    prev.classList.add("is-under-reveal");
    prev.classList.remove("is-active", "is-leaving", "is-expand-enter");
  }
  hut.classList.add("is-active", "is-reveal");
  hut.classList.remove("is-leaving", "is-under-expand", "is-under-reveal", "is-expand-enter", "is-reveal-out");
  /* 同 openAccountReveal：行内写终值，动画被 cancel 时落回「完整可见」而不是 circle(0px) */
  applyAccountClip(hut, origin.x, origin.y, radius);
  const items = hutRevealItems();
  items.forEach((el) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.classList.add("is-reveal-item");
  });
  state.view = "hut";
  setSurface("hut");
  setBubble(bubbleForView("hut"));
  closePetMenu();
  closePetMood();
  onPetViewChange("hut");
  syncViewInert("hut");
  syncHutLive("hut");
  const anim = hut.animate(
    [
      { clipPath: "circle(0px at " + origin.x + "px " + origin.y + "px)" },
      { clipPath: "circle(" + radius + "px at " + origin.x + "px " + origin.y + "px)" },
    ],
    { duration: REVEAL_MS, easing: REVEAL_EASE, fill: "forwards" },
  );
  hutReveal = { x: origin.x, y: origin.y, r: radius, anim, fromView };
  const itemDelay = REVEAL_MS * 0.85;
  items.forEach((el, i) => {
    const itemAnim = el.animate(
      [
        { opacity: 0, transform: "translateY(14px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      {
        duration: 420,
        delay: itemDelay + i * REVEAL_ITEM_STAGGER,
        easing: "ease-out",
        fill: "both",
      },
    );
    const clear = function () {
      try { itemAnim.cancel(); } catch (err) {}
      el.classList.remove("is-reveal-item");
      el.style.opacity = "";
      el.style.transform = "";
    };
    itemAnim.finished.then(clear, clear);
  });
  const done = function () {
    /* 过期：这次展开已经被后来的导航取代，收掉自己挂的裁切就走 */
    if (seq !== navSeq) {
      try { anim.cancel(); } catch (err) {}
      cancelClipAnims(hut);
      hut.style.clipPath = "";
      hut.style.removeProperty("clip-path");
      return;
    }
    if (hutReveal && hutReveal.anim === anim) {
      try { anim.cancel(); } catch (err) {}
      hut.style.clipPath = "none";
      hut.classList.add("is-active", "is-reveal");
      hut.classList.remove("is-reveal-out");
      setHutCoverOpen(true);
    }
  };
  anim.finished.then(done, done);
}

function closeHutReveal(name, opts) {
  const hut = $("view-hut");
  const dest = name || hutReturnView();
  if (!hut) {
    showView(dest, Object.assign({}, opts || {}, { skipReveal: true }));
    return;
  }
  const saved = hutReveal;
  const seq = navSeq;
  const origin = saved && saved.x != null
    ? { x: saved.x, y: saved.y, r: saved.r }
    : (hutRevealOrigin() || { x: window.innerWidth - 48, y: 28 });
  if (origin.r == null) origin.r = accountRevealRadius(origin.x, origin.y);
  /* 同 closeAccountReveal：先 cancel 上一次的裁切动画再读当前半径，
     否则 fill:"forwards" 停在 circle(0px) 时会把 0 当成起点，写出 0 → 0 的死循环动画。 */
  if (saved && saved.anim) {
    try { saved.anim.cancel(); } catch (err) {}
  }
  cancelClipAnims(hut);
  setHutCoverOpen(false);
  closeHutShop({ instant: true });
  closeHutPack({ instant: true });
  stopHutIdle();
  clearHutRevealItems();
  /* 目标视图如果还挂着上一次「账户页圆形展开」留下的 is-reveal / clipPath，
     它会变成 position:fixed 的整层盖住小屋，或者停在 circle(0px) 完全看不见。
     小屋这条路径从不给目标视图做裁切，所以直接清掉是安全的。 */
  const destEl = document.querySelector('.view[data-view="' + dest + '"]');
  if (destEl) {
    cancelClipAnims(destEl);
    destEl.classList.remove("is-reveal", "is-reveal-out", "is-arcade-glitch-view");
    destEl.style.clipPath = "";
    destEl.style.removeProperty("clip-path");
  }
  document.querySelectorAll(".view").forEach((el) => {
    const isDest = el.getAttribute("data-view") === dest;
    el.classList.remove("is-leaving", "is-expand-enter", "is-under-expand");
    if (isDest) {
      el.classList.add("is-active", "is-under-reveal");
    } else if (el !== hut) {
      el.classList.remove("is-active", "is-under-reveal");
    }
  });
  hut.classList.add("is-reveal", "is-reveal-out", "is-active");
  let startR = currentAccountClipRadius(hut, origin.r);
  if (!(startR > 0.5)) startR = origin.r;
  applyAccountClip(hut, origin.x, origin.y, startR);
  const anim = hut.animate(
    [
      { clipPath: "circle(" + startR + "px at " + origin.x + "px " + origin.y + "px)" },
      { clipPath: "circle(0px at " + origin.x + "px " + origin.y + "px)" },
    ],
    { duration: REVEAL_MS, easing: REVEAL_EASE, fill: "forwards" },
  );
  hutReveal = { x: origin.x, y: origin.y, r: origin.r, anim, fromView: saved && saved.fromView, closing: true };
  const finish = function () {
    const purge = function () {
      try { anim.cancel(); } catch (err) {}
      cancelClipAnims(hut);
      hut.style.clipPath = "";
      hut.style.removeProperty("clip-path");
    };
    /* 过期同理：只收掉这次动画自己的裁切，不改视图状态。
       fill:"forwards" 停在 circle(0px) 会让小屋永久不可见，下次进来就是整屏空白。 */
    if (seq !== navSeq) {
      purge();
      hut.classList.remove("is-reveal", "is-reveal-out");
      if (state.view !== "hut") hut.classList.remove("is-active");
      return;
    }
    if (hutReveal && hutReveal.anim === anim) hutReveal = null;
    /* fill:"forwards" 的动画终值优先级高于行内样式：只写 style.clipPath="" 是盖不住它的，
       视图会永久停在 circle(0px)。下次若走「不带转场」的分支进来，就是整屏空白。 */
    purge();
    hut.classList.remove("is-active", "is-reveal", "is-reveal-out", "is-leaving");
    state.view = dest;
    setSurface(dest);
    setBubble(bubbleForView(dest));
    closePetMenu();
    closePetMood();
    onPetViewChange(dest);
    const stay = document.querySelector('.view[data-view="' + dest + '"]');
    if (stay) {
      stay.classList.add("is-active");
      stay.classList.remove("is-under-reveal", "is-leaving", "is-expand-enter");
    }
    finishAccountUnderlay();
    syncViewInert(dest);
  };
  anim.finished.then(finish, finish);
}

const HUT_SHOP_FOODS = [
  { id: "carrot", name: "胡萝卜", price: 6, intimacy: 2, src: "./hut/food/carrot.png" },
  { id: "apple", name: "苹果", price: 8, intimacy: 3, src: "./hut/food/apple.png" },
  { id: "fried-egg", name: "煎蛋", price: 8, intimacy: 3, src: "./hut/food/fried-egg.png" },
  { id: "banana", name: "香蕉", price: 10, intimacy: 4, src: "./hut/food/banana.png" },
  { id: "rice", name: "米饭", price: 10, intimacy: 4, src: "./hut/food/rice.png" },
  { id: "jiaozi", name: "饺子", price: 12, intimacy: 5, src: "./hut/food/jiaozi.png" },
  { id: "hanbao", name: "汉堡", price: 12, intimacy: 5, src: "./hut/food/hanbao.png" },
  { id: "onigiri", name: "饭团", price: 16, intimacy: 6, src: "./hut/food/onigiri.png" },
  { id: "ramen", name: "拉面", price: 18, intimacy: 7, src: "./hut/food/ramen.png" },
  { id: "donut", name: "甜甜圈", price: 20, intimacy: 8, src: "./hut/food/donut.png" },
  { id: "drumstick", name: "鸡腿", price: 24, intimacy: 10, src: "./hut/food/drumstick.png" },
  { id: "cake", name: "生日蛋糕", price: 32, intimacy: 12, src: "./hut/food/cake.png" }
];
/* 形象 / 交通工具：一次性拥有，永不失去；同类只能戴一件。
   价格按现实物价拉阶梯，全部不等价（美食 6..32 之上继续往上走）。
   素材是 64x64 像素图（web/hut/ui/），按原 16px 图的色素块重绘，边缘 1px 描边。 */
const HUT_SHOP_SKINS = [
  { id: "hoodie-wine", name: "酒红连帽卫衣", price: 70, intimacy: 6, src: "./hut/ui/hoodie-wine.png" },
  { id: "hoodie-fog", name: "雾蓝连帽卫衣", price: 66, intimacy: 6, src: "./hut/ui/hoodie-fog.png" },
  { id: "sweater-apricot", name: "米杏圆领毛衣", price: 48, intimacy: 4, src: "./hut/ui/sweater-apricot.png" },
  { id: "vest-black", name: "玄黑马甲", price: 54, intimacy: 5, src: "./hut/ui/vest-black.png" },
  { id: "scarf-bow", name: "红围巾黄领结", price: 38, intimacy: 3, src: "./hut/ui/scarf-bow.png" },
  { id: "sweater-brick", name: "砖红圆领毛衣", price: 44, intimacy: 4, src: "./hut/ui/sweater-brick.png" },
  { id: "scarf-green", name: "深绿小围巾", price: 36, intimacy: 3, src: "./hut/ui/scarf-green.png" },
  { id: "sweatshirt-zhtan", name: "知探绿圆领卫衣", price: 50, intimacy: 5, src: "./hut/ui/sweatshirt-zhtan.png" },
  { id: "bow-small", name: "小领结", price: 22, intimacy: 2, src: "./hut/ui/bow-small.png" },
  { id: "glasses", name: "圆框眼镜", price: 30, intimacy: 3, src: "./hut/ui/glasses.png" },
  { id: "raincoat-yellow", name: "明黄色雨衣", price: 58, intimacy: 5, src: "./hut/ui/raincoat-yellow.png" }
];
const HUT_SHOP_RIDES = [
  { id: "kick-scooter", name: "滑板车", price: 128, intimacy: 10, src: "./hut/ui/kick-scooter.png" },
  { id: "bicycle", name: "自行车", price: 186, intimacy: 14, src: "./hut/ui/bicycle.png" },
  { id: "convertible", name: "雾蓝敞篷车", price: 388, intimacy: 32, src: "./hut/ui/convertible.png" },
  { id: "airplane", name: "灰银小飞机", price: 496, intimacy: 18, src: "./hut/ui/airplane.png" },
  { id: "ufo", name: "灰银飞碟", price: 520, intimacy: 26, src: "./hut/ui/ufo.png" }
];

/* 正面穿戴：坐标是 288x344 sprite 像素，left 以脚底中点为基准。
   y 是贴图上边缘的 sprite y（脚底 y=335）。
   帽子 / 领带 / 披风 / 滑板 / 小汽车都已下架，现在没有「正面叠加」类道具，
   表先留空；以后再加这类道具时往这里填，绘制侧不用改。 */
const HUT_WEAR_FRONT = {};

/* 侧视骑乘：ride 图是 400x400，地面线 y=400，画布中心 x=200。
   ax/ay 是侧视刘看山栅格左上角（1 格 = 8px）。 */
const HUT_RIDE_SIDE = {
  "kick-scooter": { src: "./hut/ui/ride-kick-scooter.png", frames: 4, ax: 24, ay: 64, pedal: true, play: true, fps: 8, duration: 500, petSheet: true },
  "bicycle": { src: "./hut/ui/ride-bicycle.png", frames: 8, ax: 40, ay: 24, pedal: true, play: true, fps: 8, duration: 1000, petSheet: true },
  "airplane": { src: "./hut/ui/ride-airplane.png", frames: 7, ax: 32, ay: 64, pedal: true, play: true, fps: 9, duration: 778, petSheet: true },
  "ufo": { src: "./hut/ui/ride-ufo.png", frames: 5, ax: 24, ay: 56, pedal: true, play: true, fps: 9, duration: 556, petSheet: true },
  "convertible": { src: "./hut/ui/ride-convertible.png", frames: 1, ax: 32, ay: 144, pedal: false, petSheet: true }
};

/* 侧视时形象相对侧视锚点的偏移（单位 = 栅格格，1 格 8px）。
   同上：帽子 / 领带 / 披风已下架，表暂时为空。 */
const HUT_SKIN_SIDE = {};

/* 桌宠身上：96x117 的盒子，x 是左边距百分比，y 是上边距百分比，w 是宽度百分比。
   帽子 / 领带 / 披风 / 滑板 / 汽车 / 摩托车已下架，只剩滑板车和自行车。 */
const HUT_PET_WEAR = {
  /* 桌宠没有侧视骑乘 sprite，用侧视车辆单体图盖住下半身 */
  "kick-scooter": { x: 50, y: 30, w: 78, src: "./hut/ui/side-kick-scooter.png" },
  "bicycle": { x: 50, y: 26, w: 84, src: "./hut/ui/side-bicycle.png" }
};

const HUT_GEAR_KEY = "zhtan-hut-gear";
const HUT_WORN_KEY = "zhtan-hut-worn";
const HUT_FED_KEY = "zhtan-hut-fed-at";
const HUT_SHOP_OWNED_KEY = "zhtan-hut-shop-owned";
const HUT_INTIMACY_KEY = "zhtan-hut-intimacy";
const HUT_SHOP_EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const HUT_SHOP_EASE_IN = "cubic-bezier(0.32, 0, 0.67, 0)";
/* 待机与点击动画。
   原图 web/hut/liukanshan-idle.png 作为 rest，以及系统开了「减少动效」时的静帧。
   主待机用 web/hut/anim/ 里像素坊导出的 8 帧呼吸表（10fps，288x344）。
   点击可播 jump（296x424，跳跃已画在帧里，不要再加 CSS 位移）或 sway（312x336）。
   以后若有新的待机或点击表：把 PNG 放到 web/hut/anim/，在 HUT_ANIMS 里加一项
   { src, fw, fh, frames, cols, fps, loop }，再到 HUT_IDLE_FRAMES / HUT_IDLE_LOOPS
   或 HUT_CLICK_ACTS 里引用这个键即可，不必改播放逻辑。
   旧的单帧 breathe/blink/tail/hop 仍可作偶尔点缀。 */
const HUT_IDLE_REST = "./hut/liukanshan-idle.png";
const HUT_ANIMS = {
  rest: { src: HUT_IDLE_REST, fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  breath: { src: "./hut/anim/liukanshan-breath-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 10, loop: true },
  jump: { src: "./hut/anim/liukanshan-jump-sheet-8x.png", fw: 296, fh: 424, frames: 8, cols: 8, fps: 10, loop: false },
  sway: { src: "./hut/anim/liukanshan-sway-sheet-8x.png", fw: 312, fh: 336, frames: 8, cols: 8, fps: 10, loop: false },
  breathe: { src: "./hut/liukanshan-idle-breathe.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  blink: { src: "./hut/liukanshan-idle-blink.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  tail: { src: "./hut/liukanshan-idle-tail.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  hop: { src: "./hut/liukanshan-idle-hop.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  "skin-hoodie-wine": { src: "./hut/anim/skin-hoodie-wine-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 8, loop: true },
  "skin-hoodie-fog": { src: "./hut/anim/skin-hoodie-fog-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 8, loop: true },
  "skin-sweater-apricot": { src: "./hut/anim/skin-sweater-apricot-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 8, loop: true },
  "skin-vest-black": { src: "./hut/anim/skin-vest-black-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 8, loop: true },
  "skin-scarf-bow": { src: "./hut/anim/skin-scarf-bow-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 8, loop: true },
  "skin-sweater-brick-rest": { src: "./hut/anim/skin-sweater-brick-rest.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  "skin-sweater-brick-breath": { src: "./hut/anim/skin-sweater-brick-breath-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 10, loop: true },
  "skin-sweater-brick-jump": { src: "./hut/anim/skin-sweater-brick-jump-sheet-8x.png", fw: 296, fh: 424, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-sweater-brick-sway": { src: "./hut/anim/skin-sweater-brick-sway-sheet-8x.png", fw: 312, fh: 336, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-scarf-green-rest": { src: "./hut/anim/skin-scarf-green-rest.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  "skin-scarf-green-breath": { src: "./hut/anim/skin-scarf-green-breath-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 10, loop: true },
  "skin-scarf-green-jump": { src: "./hut/anim/skin-scarf-green-jump-sheet-8x.png", fw: 296, fh: 424, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-scarf-green-sway": { src: "./hut/anim/skin-scarf-green-sway-sheet-8x.png", fw: 312, fh: 336, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-sweatshirt-zhtan-rest": { src: "./hut/anim/skin-sweatshirt-zhtan-rest.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  "skin-sweatshirt-zhtan-breath": { src: "./hut/anim/skin-sweatshirt-zhtan-breath-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 10, loop: true },
  "skin-sweatshirt-zhtan-jump": { src: "./hut/anim/skin-sweatshirt-zhtan-jump-sheet-8x.png", fw: 296, fh: 424, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-sweatshirt-zhtan-sway": { src: "./hut/anim/skin-sweatshirt-zhtan-sway-sheet-8x.png", fw: 312, fh: 336, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-bow-small-rest": { src: "./hut/anim/skin-bow-small-rest.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  "skin-bow-small-breath": { src: "./hut/anim/skin-bow-small-breath-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 10, loop: true },
  "skin-bow-small-jump": { src: "./hut/anim/skin-bow-small-jump-sheet-8x.png", fw: 296, fh: 424, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-bow-small-sway": { src: "./hut/anim/skin-bow-small-sway-sheet-8x.png", fw: 312, fh: 336, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-glasses-rest": { src: "./hut/anim/skin-glasses-rest.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  "skin-glasses-breath": { src: "./hut/anim/skin-glasses-breath-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 10, loop: true },
  "skin-glasses-jump": { src: "./hut/anim/skin-glasses-jump-sheet-8x.png", fw: 296, fh: 424, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-glasses-sway": { src: "./hut/anim/skin-glasses-sway-sheet-8x.png", fw: 312, fh: 336, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-raincoat-yellow-rest": { src: "./hut/anim/skin-raincoat-yellow-rest.png", fw: 288, fh: 344, frames: 1, cols: 1, fps: 10, loop: false },
  "skin-raincoat-yellow-breath": { src: "./hut/anim/skin-raincoat-yellow-breath-sheet-8x.png", fw: 288, fh: 344, frames: 8, cols: 8, fps: 10, loop: true },
  "skin-raincoat-yellow-jump": { src: "./hut/anim/skin-raincoat-yellow-jump-sheet-8x.png", fw: 296, fh: 424, frames: 8, cols: 8, fps: 10, loop: false },
  "skin-raincoat-yellow-sway": { src: "./hut/anim/skin-raincoat-yellow-sway-sheet-8x.png", fw: 312, fh: 336, frames: 8, cols: 8, fps: 10, loop: false }
};
/* 全身换装：替换小屋待机/呼吸/跳跃，不叠在原狐狸上。noAct 表示不要播未换装的 jump/sway。 */
const HUT_BODY_SKINS = {
  "hoodie-wine": { rest: "skin-hoodie-wine", breath: "skin-hoodie-wine", noAct: true },
  "hoodie-fog": { rest: "skin-hoodie-fog", breath: "skin-hoodie-fog", noAct: true },
  "sweater-apricot": { rest: "skin-sweater-apricot", breath: "skin-sweater-apricot", noAct: true },
  "vest-black": { rest: "skin-vest-black", breath: "skin-vest-black", noAct: true },
  "scarf-bow": { rest: "skin-scarf-bow", breath: "skin-scarf-bow", noAct: true },
  "sweater-brick": { rest: "skin-sweater-brick-rest", breath: "skin-sweater-brick-breath", jump: "skin-sweater-brick-jump", sway: "skin-sweater-brick-sway" },
  "scarf-green": { rest: "skin-scarf-green-rest", breath: "skin-scarf-green-breath", jump: "skin-scarf-green-jump", sway: "skin-scarf-green-sway" },
  "sweatshirt-zhtan": { rest: "skin-sweatshirt-zhtan-rest", breath: "skin-sweatshirt-zhtan-breath", jump: "skin-sweatshirt-zhtan-jump", sway: "skin-sweatshirt-zhtan-sway" },
  "bow-small": { rest: "skin-bow-small-rest", breath: "skin-bow-small-breath", jump: "skin-bow-small-jump", sway: "skin-bow-small-sway" },
  "glasses": { rest: "skin-glasses-rest", breath: "skin-glasses-breath", jump: "skin-glasses-jump", sway: "skin-glasses-sway" },
  "raincoat-yellow": { rest: "skin-raincoat-yellow-rest", breath: "skin-raincoat-yellow-breath", jump: "skin-raincoat-yellow-jump", sway: "skin-raincoat-yellow-sway" }
};
const HUT_IDLE_FRAMES = {
  rest: HUT_ANIMS.rest.src,
  breath: HUT_ANIMS.breath.src,
  jump: HUT_ANIMS.jump.src,
  sway: HUT_ANIMS.sway.src,
  breathe: HUT_ANIMS.breathe.src,
  blink: HUT_ANIMS.blink.src,
  tail: HUT_ANIMS.tail.src,
  hop: HUT_ANIMS.hop.src
};
const HUT_IDLE_LOOPS = [
  { name: "breath", weight: 8, sheet: "breath" },
  { name: "blink", weight: 2, frames: [["blink", 140], ["rest", 200]] },
  { name: "tail", weight: 2, frames: [["tail", 260], ["rest", 200]] },
  { name: "sway", weight: 1, sheet: "sway" }
];
const HUT_CLICK_ACTS = [
  { name: "jump", sheet: "jump", lines: ["再戳我可要跳起来了。", "跳一下给你看。", "哎，轻一点。"] },
  { name: "sway", sheet: "sway", lines: ["尾巴很怕痒的。", "嘿嘿。", "我在呢。"] },
  { name: "blink", frames: [["blink", 160], ["rest", 180], ["blink", 140], ["rest", 200]], lines: ["嗯？", "有事吗？", "我在看你呀。"] }
];
const HUT_WEATHER_SPOKE_KEY = "zhtan-hk-weather-spoke";

let hutShopOpen = false;
let hutShopBusy = false;
let hutShopTab = "food";
let hutInventory = {};
let hutShopAnims = [];
let hutPackOpen = false;
let hutPackBusy = false;
let hutPackTab = "food";
let hutPackAnims = [];
let hutIntimacy = 0;
let hutGear = { skin: {}, ride: {} };
let hutWorn = { skin: "", ride: "" };
let hutLastFedAt = 0;
/* 一次投喂最多夸几句、两句之间至少隔多久。投喂后 15 分钟窗口里如果每 45s 的
   情绪轮询都命中，会连着冒十几次「胡萝卜真好吃」，所以加个上限和间隔。 */
let hutFedHappySpoke = 0;
let hutMoodSpokeAt = 0;
let hutMoodTimer = 0;
let hutEquipGranted = { skin: {}, ride: {} };
let hutIdleTimer = 0;
let hutIdleOn = false;
let hutIdleLocked = false;
let hutFeedTimer = 0;
let hutFedPraiseTimer = 0;
let hutShopCloseWait = null;
let hutPackCloseWait = null;
let hutShopNoticeTimer = 0;
let hutSpeechTimer = 0;
let hutReactTimer = 0;
let hutSheetTimer = 0;
let hutSheetName = "";
let hutSheetIndex = 0;
let hutClickSeq = 0;
let hutWeather = null;
let hutWeatherSpoke = { hutEnterAt: 0, petAt: 0, clickAt: 0 };
let hutWeatherTalkTimer = 0;
let hutPetBubbleTimer = 0;


function syncViewInert(name) {
  document.querySelectorAll(".view").forEach((el) => {
    el.inert = el.dataset.view !== name;
  });
}

function isHutShopOpen() {
  return hutShopOpen;
}

function isHutPackOpen() {
  return hutPackOpen;
}

function hutFoodCount(id) {
  return hutInventory[id] || 0;
}

function loadHutInventory() {
  try {
    const raw = JSON.parse(localStorage.getItem(HUT_SHOP_OWNED_KEY) || "{}");
    const counts = {};
    if (Array.isArray(raw)) {
      raw.forEach((id) => {
        const key = String(id);
        counts[key] = (counts[key] || 0) + 1;
      });
    } else if (raw && typeof raw === "object") {
      Object.keys(raw).forEach((id) => {
        const n = Math.floor(Number(raw[id]));
        if (n > 0) counts[String(id)] = n;
      });
    }
    hutInventory = counts;
  } catch (err) {
    hutInventory = {};
  }
}

function saveHutInventory() {
  try {
    localStorage.setItem(HUT_SHOP_OWNED_KEY, JSON.stringify(hutInventory));
  } catch (err) {
    /* ignore quota */
  }
}

function loadHutIntimacy() {
  hutIntimacy = 0;
  hutEquipGranted = { skin: {}, ride: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(HUT_INTIMACY_KEY) || "0");
    if (typeof raw === "number") {
      hutIntimacy = Math.max(0, Math.floor(raw));
    } else if (raw && typeof raw === "object") {
      hutIntimacy = Math.max(0, Math.floor(Number(raw.score) || 0));
      const granted = raw.granted || {};
      hutEquipGranted = {
        skin: Object.assign({}, granted.skin),
        ride: Object.assign({}, granted.ride)
      };
    }
  } catch (err) {
    hutIntimacy = 0;
  }
}

function saveHutIntimacy() {
  try {
    localStorage.setItem(HUT_INTIMACY_KEY, JSON.stringify({
      score: hutIntimacy,
      granted: hutEquipGranted
    }));
  } catch (err) {
    /* ignore quota */
  }
}

function hutGearList(kind) {
  return kind === "ride" ? HUT_SHOP_RIDES : kind === "skin" ? HUT_SHOP_SKINS : [];
}

function hutGearFind(kind, id) {
  if (!id) return null;
  return hutGearList(kind).find((row) => row.id === id) || null;
}

function hutHasGear(kind, id) {
  return !!(id && hutGear[kind] && hutGear[kind][id]);
}

function loadHutGear() {
  hutGear = { skin: {}, ride: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(HUT_GEAR_KEY) || "{}");
    ["skin", "ride"].forEach((kind) => {
      const src = raw && raw[kind];
      if (!src || typeof src !== "object") return;
      Object.keys(src).forEach((id) => {
        if (hutGearFind(kind, id)) hutGear[kind][id] = true;
      });
    });
  } catch (err) {
    hutGear = { skin: {}, ride: {} };
  }
}

function saveHutGear() {
  try {
    localStorage.setItem(HUT_GEAR_KEY, JSON.stringify(hutGear));
  } catch (err) {
    /* ignore quota */
  }
}

function loadHutWorn() {
  hutWorn = { skin: "", ride: "" };
  try {
    const raw = JSON.parse(localStorage.getItem(HUT_WORN_KEY) || "{}");
    ["skin", "ride"].forEach((kind) => {
      const id = raw && raw[kind];
      /* 只有还拥有着才认这身行头 */
      if (id && hutHasGear(kind, id)) hutWorn[kind] = String(id);
    });
  } catch (err) {
    hutWorn = { skin: "", ride: "" };
  }
}

function saveHutWorn() {
  try {
    localStorage.setItem(HUT_WORN_KEY, JSON.stringify(hutWorn));
  } catch (err) {
    /* ignore quota */
  }
}

function hutWornItem(kind) {
  return hutGearFind(kind, hutWorn[kind]);
}

function loadHutFedAt() {
  try {
    const n = Number(localStorage.getItem(HUT_FED_KEY));
    hutLastFedAt = isFinite(n) && n > 0 ? n : 0;
  } catch (err) {
    hutLastFedAt = 0;
  }
}

function markHutFed(item) {
  hutLastFedAt = Date.now();
  /* 新的一口 = 重新给 15 分钟的「真好吃」窗口和夸人次数 */
  hutFedHappySpoke = 0;
  try {
    localStorage.setItem(HUT_FED_KEY, String(hutLastFedAt));
    if (item && item.name) localStorage.setItem(HUT_FED_KEY + "-name", item.name);
  } catch (err) {
    /* ignore quota */
  }
}

function hutFedName() {
  try {
    return localStorage.getItem(HUT_FED_KEY + "-name") || "";
  } catch (err) {
    return "";
  }
}

function grantEquipIntimacy(kind, item) {
  if (!item || (kind !== "skin" && kind !== "ride")) return 0;
  if (!hutEquipGranted[kind]) hutEquipGranted[kind] = {};
  if (hutEquipGranted[kind][item.id]) return 0;
  const add = Math.max(0, item.intimacy || 0);
  hutEquipGranted[kind][item.id] = true;
  hutIntimacy += add;
  saveHutIntimacy();
  syncHutIntimacy();
  return add;
}

function syncHutCoins() {
  const el = $("hut-coins-value");
  if (el) el.textContent = String(arcadeProgress.coins);
}

function hutCoinsAreShort(price) {
  if (HUT_COINS_INFINITE_DEMO) return false;
  return arcadeProgress.coins < price;
}

function hutTrySpendCoins(price) {
  if (HUT_COINS_INFINITE_DEMO) return true;
  if (arcadeProgress.coins < price) return false;
  arcadeProgress.coins -= price;
  saveArcadeProgress();
  renderArcadeHud();
  return true;
}

function syncHutIntimacy() {
  const el = $("hut-intimacy-value");
  if (el) el.textContent = String(hutIntimacy);
}

function syncHutLive(name) {
  if (name === "hut") {
    syncHutCoins();
    syncHutIntimacy();
    /* 每次进屋都站回「待机位」，不要沿用上次离开时的游走位置 —— 上次可能停在
       最右边，一进门就说话气泡又被裁掉。 */
    hutWanderX = HUT_WANDER_START_X;
    hutWanderTargetX = HUT_WANDER_START_X;
    hutWanderDir = 1;
    applyHutFoxX();
    startHutIdle();
    startHutWanderCycle();
    resumeHutFloorFoodTimers();
    return;
  }
  hideHutSpeech();
  hideHutShopNotice();
  hideHutRoomHint();
  stopHutWander();
  clearHutWanderResume();
  pauseHutFloorFoodTimers();
  stopHutIdle();
  closeHutShop({ instant: true });
  closeHutPack({ instant: true });
}

function cancelSideAnims(list) {
  list.forEach((anim) => {
    try { anim.cancel(); } catch (err) {}
  });
}

function resetHutSideMotion(root) {
  if (!root) return;
  root.querySelectorAll(".hut-shop-prelayer, .hut-shop-panel, .hut-shop-item, .hut-shop-empty, .hut-shop-hint").forEach((el) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.style.transform = "";
    el.style.opacity = "";
  });
}

function playHutSideOpen(root, fromX) {
  if (!root) return [];
  resetHutSideMotion(root);
  const layers = Array.from(root.querySelectorAll(".hut-shop-prelayer"));
  const panel = root.querySelector(".hut-shop-panel");
  const items = Array.from(root.querySelectorAll(".hut-shop-pane:not([hidden]) .hut-shop-item, .hut-shop-pane:not([hidden]) .hut-shop-empty, .hut-shop-hint"));
  const anims = [];
  const from = "translateX(" + fromX + ")";
  layers.forEach((el, i) => {
    anims.push(el.animate(
      [{ transform: from }, { transform: "translateX(0)" }],
      { duration: 500, delay: i * 70, easing: HUT_SHOP_EASE_OUT, fill: "both" }
    ));
  });
  if (panel) {
    const panelDelay = layers.length ? (layers.length - 1) * 70 + 80 : 0;
    anims.push(panel.animate(
      [{ transform: from }, { transform: "translateX(0)" }],
      { duration: 650, delay: panelDelay, easing: HUT_SHOP_EASE_OUT, fill: "both" }
    ));
    const itemsStart = panelDelay + 650 * 0.15;
    items.forEach((el, i) => {
      anims.push(el.animate(
        [
          { transform: "translateY(24px) rotate(8deg)", opacity: 0 },
          { transform: "translateY(0) rotate(0deg)", opacity: 1 }
        ],
        { duration: 1000, delay: itemsStart + i * 80, easing: HUT_SHOP_EASE_OUT, fill: "both" }
      ));
    });
  }
  return anims;
}

function playHutSideClose(root, toX) {
  if (!root) return [];
  const layers = Array.from(root.querySelectorAll(".hut-shop-prelayer"));
  const panel = root.querySelector(".hut-shop-panel");
  const all = panel ? layers.concat([panel]) : layers;
  return all.map((el) => el.animate(
    [{ transform: "translateX(0)" }, { transform: "translateX(" + toX + ")" }],
    { duration: 320, easing: HUT_SHOP_EASE_IN, fill: "forwards" }
  ));
}

function hutFoodCardHtml(item, opts) {
  const count = hutFoodCount(item.id);
  const short = !!(opts && opts.shop && hutCoinsAreShort(item.price));
  const feed = count > 0
    ? '<button type="button" class="hut-shop-feed" data-shop-feed="' + item.id + '">投喂（' + count + '）</button>'
    : "";
  const buy = opts && opts.shop
    ? '<button type="button" class="hut-shop-buy" data-shop-buy="' + item.id + '">兑换</button>'
    : "";
  const priceLine = opts && opts.shop
    ? item.price + " 金币 · +" + item.intimacy + " 亲密度"
    : "拥有 " + count + " · +" + item.intimacy + " 亲密度";
  const ownedLine = opts && opts.shop ? '<span class="hut-shop-owned">拥有 ' + count + "</span>" : "";
  return (
    '<div class="hut-shop-itemWrap">' +
      '<div class="hut-shop-item' + (short ? " is-short" : "") + (count ? " is-owned" : "") + '">' +
        '<span class="hut-shop-pix"><img src="' + item.src + '" alt="" width="16" height="16" draggable="false" /></span>' +
        '<span class="hut-shop-item-name">' + item.name + "</span>" +
        '<span class="hut-shop-price">' + priceLine + "</span>" +
        ownedLine +
        '<div class="hut-shop-actions">' + buy + feed + "</div>" +
      "</div>" +
    "</div>"
  );
}

function renderHutShopFoods() {
  const grid = $("hut-shop-food-grid");
  if (!grid) return;
  grid.innerHTML = HUT_SHOP_FOODS.map((item) => hutFoodCardHtml(item, { shop: true })).join("");
}

function renderHutPackFoods() {
  const grid = $("hut-pack-food-grid");
  if (!grid) return;
  const owned = HUT_SHOP_FOODS.filter((item) => hutFoodCount(item.id) > 0);
  if (!owned.length) {
    grid.innerHTML = '<p class="hut-shop-empty">背包里还没有美食，去商城兑换吧。</p>';
    return;
  }
  grid.innerHTML = owned.map((item) => hutFoodCardHtml(item, { shop: false })).join("");
}

/* ---------- 形象 / 交通工具的卡片（格式照「美食」） ---------- */
function hutGearCardHtml(item, kind, opts) {
  const shop = !!(opts && opts.shop);
  const owned = hutHasGear(kind, item.id);
  const worn = hutWorn[kind] === item.id;
  const short = shop && !owned && hutCoinsAreShort(item.price);
  let action = "";
  if (shop) {
    action = owned
      ? '<button type="button" class="hut-shop-buy is-done" disabled>已拥有</button>'
      : '<button type="button" class="hut-shop-buy" data-gear-buy="' + kind + ":" + item.id + '">兑换</button>';
  } else {
    action = worn
      ? '<button type="button" class="hut-shop-feed is-worn" data-gear-wear="' + kind + ":" + item.id + '">已佩戴</button>'
      : '<button type="button" class="hut-shop-feed" data-gear-wear="' + kind + ":" + item.id + '">佩戴</button>';
  }
  const priceLine = shop
    ? item.price + " 金币"
    : (worn ? "佩戴中" : "已拥有");
  const ownedLine = shop
    ? '<span class="hut-shop-owned">' + (owned ? "已拥有" : "未拥有") + " · +" + item.intimacy + " 亲密</span>"
    : '<span class="hut-shop-owned">+' + item.intimacy + " 亲密</span>";
  return (
    '<div class="hut-shop-itemWrap">' +
      '<div class="hut-shop-item' + (short ? " is-short" : "") + (owned ? " is-owned" : "") + (worn ? " is-worn" : "") + '">' +
        '<span class="hut-shop-pix"><img src="' + item.src + '" alt="" width="64" height="64" draggable="false" /></span>' +
        '<span class="hut-shop-item-name">' + item.name + "</span>" +
        '<span class="hut-shop-price">' + priceLine + "</span>" +
        ownedLine +
        '<div class="hut-shop-actions">' + action + "</div>" +
      "</div>" +
    "</div>"
  );
}

function renderHutShopGear(kind) {
  const grid = $("hut-shop-" + kind + "-grid");
  if (!grid) return;
  grid.innerHTML = hutGearList(kind).map((item) => hutGearCardHtml(item, kind, { shop: true })).join("");
}

function renderHutPackGear(kind) {
  const grid = $("hut-pack-" + kind + "-grid");
  if (!grid) return;
  const owned = hutGearList(kind).filter((item) => hutHasGear(kind, item.id));
  if (!owned.length) {
    grid.innerHTML = '<p class="hut-shop-empty">背包里还没有' + (kind === "ride" ? "交通工具" : "形象") + "，去金币商城兑换吧。</p>";
    return;
  }
  grid.innerHTML = owned.map((item) => hutGearCardHtml(item, kind, { shop: false })).join("");
}

function renderHutGearAll() {
  ["skin", "ride"].forEach((kind) => {
    renderHutShopGear(kind);
    renderHutPackGear(kind);
  });
}

function buyHutGear(kind, id) {
  const item = hutGearFind(kind, id);
  if (!item || hutHasGear(kind, id)) return;
  if (!hutTrySpendCoins(item.price)) {
    renderHutShopGear(kind);
    showHutShopNotice("金币不够，还差 " + (item.price - arcadeProgress.coins) + " 枚");
    return;
  }
  hutGear[kind][id] = true;
  saveHutGear();
  syncHutCoins();
  renderHutShopGear(kind);
  renderHutPackGear(kind);
  showHutShopNotice("已获得" + item.name + "，去背包里佩戴");
}

function equipHutWear(kind, id) {
  const item = hutGearFind(kind, id);
  if (!item || !hutHasGear(kind, id)) return;
  /* 再点一次同一件就是脱下来，不需要确认 */
  if (hutWorn[kind] === id) {
    applyHutWear(kind, "");
    return;
  }
  /* 形象和交通工具只能戴一个：另一类身上有东西，先问要不要换 */
  const otherKind = kind === "skin" ? "ride" : "skin";
  if (hutWorn[otherKind]) {
    openHutWearSwapConfirm(kind, id);
    return;
  }
  /* 同类只能戴一件：身上已经有别的，先弹确认框问一句 */
  if (hutWorn[kind]) {
    openHutWearConfirm(kind, id);
    return;
  }
  applyHutWear(kind, id);
}

/* 真正落库 + 刷界面。确认框点「确认更换」后走这里，空 id 表示脱下。 */
function applyHutWear(kind, id) {
  const item = hutGearFind(kind, id);
  hutWorn[kind] = id || "";
  saveHutWorn();
  if (hutWorn[kind] && item) grantEquipIntimacy(kind, item);
  applyHutWornLook();
  applyPetWornLook();
  /* 两类互斥，卸下另一类时它自己的卡片也要跟着变回「佩戴」 */
  renderHutShopGear("skin");
  renderHutShopGear("ride");
  renderHutPackGear("skin");
  renderHutPackGear("ride");
  if (hutWorn[kind] && item) showHutShopNotice("看山戴上了" + item.name);
  else if (item) showHutShopNotice("已脱下" + item.name);
}

let hutWearPending = null;

function openHutWearConfirm(kind, id) {
  const item = hutGearFind(kind, id);
  const current = hutWornItem(kind);
  const box = $("hut-wear-confirm");
  if (!item || !current || !box) return;
  hutWearPending = { kind: kind, id: id, clear: "" };
  setText($("hut-wear-confirm-text"),
    "看山现在佩戴的是「" + current.name + "」，确定换成「" + item.name + "」吗？同类只能佩戴一件。");
  const ok = $("hut-wear-confirm-ok");
  if (ok) setText(ok, "确认更改");
  box.hidden = false;
  box.classList.add("is-on");
  if (ok) ok.focus({ preventScroll: true });
}

/* 形象 ⇄ 交通工具 不能同时佩戴，换的那一件会把另一类卸下来 */
function openHutWearSwapConfirm(kind, id) {
  const item = hutGearFind(kind, id);
  const otherKind = kind === "skin" ? "ride" : "skin";
  const other = hutWornItem(otherKind);
  const box = $("hut-wear-confirm");
  if (!item || !other || !box) return;
  hutWearPending = { kind: kind, id: id, clear: otherKind };
  const otherLabel = otherKind === "ride" ? "交通工具" : "形象";
  setText($("hut-wear-confirm-text"),
    "形象和交通工具不能同时佩戴。看山现在佩戴的是「" + other.name + "」（" + otherLabel +
    "），要换成「" + item.name + "」吗？");
  const ok = $("hut-wear-confirm-ok");
  if (ok) setText(ok, "确认更换");
  box.hidden = false;
  box.classList.add("is-on");
  if (ok) ok.focus({ preventScroll: true });
}

function closeHutWearConfirm() {
  hutWearPending = null;
  const box = $("hut-wear-confirm");
  if (!box) return;
  box.classList.remove("is-on");
  box.hidden = true;
}

function confirmHutWearChange() {
  const pending = hutWearPending;
  closeHutWearConfirm();
  if (!pending) return;
  if (pending.clear) hutWorn[pending.clear] = "";
  applyHutWear(pending.kind, pending.id);
}

/* ---------- 穿戴上身：小屋 ---------- */
function setWearImg(el, src, left, top, width) {
  if (!el) return;
  if (el.dataset.src !== src) {
    el.dataset.src = src;
    el.setAttribute("src", src);
  }
  el.hidden = false;
  el.style.left = left + "%";
  el.style.top = top + "%";
  el.style.width = width + "%";
  el.style.transform = "translateX(-50%)";
}


function hutBodySkinSpec() {
  const skin = hutWornItem("skin");
  const ride = hutWornItem("ride");
  if (!skin) return null;
  if (ride && HUT_RIDE_SIDE[ride.id]) return null;
  return HUT_BODY_SKINS[skin.id] || null;
}

function hutAnimName(kind) {
  const body = hutBodySkinSpec();
  if (!body) return kind;
  if (body.noAct && (kind === "jump" || kind === "sway" || kind === "blink" || kind === "tail" || kind === "hop" || kind === "breathe")) {
    return body.breath || body.rest;
  }
  return body[kind] || body.breath || body.rest || kind;
}

function applyHutRideSheetAnim(wrap, sheet, side) {
  const n = Math.max(1, (side && side.frames) || 1);
  const play = !!(side && n > 1 && (side.pedal || side.play));
  if (wrap) wrap.classList.toggle("is-pedal", play);
  if (!sheet) return;
  sheet.style.setProperty("--hut-ride-frames", String(n));
  sheet.style.animation = "none";
  if (play && typeof prefersUiMotionReduce === "function" && !prefersUiMotionReduce()) {
    const dur = side.duration || Math.round(1000 * n / (side.fps || 8));
    void sheet.offsetWidth;
    sheet.style.animation = "hut-ride-play " + dur + "ms steps(" + n + ", end) infinite";
  }
}

function hutRefreshFoxSkin() {
  if (typeof hutIdleLocked !== "undefined" && hutIdleLocked) return;
  if (typeof state !== "undefined" && state.view !== "hut") return;
  if (typeof prefersUiMotionReduce === "function" && prefersUiMotionReduce()) {
    setHutFoxSheet(hutAnimName("rest"), 0);
    return;
  }
  if (typeof hutIdleOn !== "undefined" && hutIdleOn) playHutBreathLoop();
  else setHutFoxSheet(hutAnimName("rest"), 0);
}

function applyHutWornLook() {
  const fox = $("hut-fox");
  if (!fox) return;
  const skin = hutWornItem("skin");
  const ride = hutWornItem("ride");
  const side = ride && HUT_RIDE_SIDE[ride.id] ? HUT_RIDE_SIDE[ride.id] : null;

  /* 侧视骑乘：整只狐换成烘焙好的骑乘 sprite（原正面帧只用来做气泡锚点） */
  const wrap = $("hut-ride-wrap");
  const sheet = $("hut-ride-sheet");
  fox.classList.toggle("is-riding", !!side);
  if (side) {
    if (wrap) {
      wrap.hidden = false;
      /* 骑乘图里刘看山的头比画布中心偏右，往左补回来，站的位置才不变 */
      const headPx = side.ax + 24 * 8;
      wrap.style.setProperty("--hut-ride-shift", (9.55 - ((headPx - 200) / 288) * 100).toFixed(2) + "%");
    }
    if (sheet) {
      if (sheet.dataset.src !== side.src) {
        sheet.dataset.src = side.src;
        sheet.setAttribute("src", side.src);
      }
    }
    applyHutRideSheetAnim(wrap, sheet, side);
  } else if (wrap) {
    wrap.hidden = true;
    wrap.classList.remove("is-pedal");
    const sheetOff = $("hut-ride-sheet");
    if (sheetOff) sheetOff.style.animation = "none";
  }

  /* 正面骑乘（滑板 / 小汽车）：贴图压在刘看山身上 */
  const rideEl = $("hut-wear-ride");
  if (rideEl) {
    const box = ride && !side ? HUT_WEAR_FRONT[ride.id] : null;
    if (box) setWearImg(rideEl, ride.src, 50 + (box.cx / 288) * 100, (box.y / 344) * 100, (box.w / 288) * 100);
    else rideEl.hidden = true;
  }

  /* 形象：正面按 sprite 像素摆；侧视时按骑乘图的锚点换算 */
  const skinEl = $("hut-wear-skin");
  if (skinEl) {
    if (!skin) {
      skinEl.hidden = true;
    } else if (side) {
      const s = HUT_SKIN_SIDE[skin.id];
      if (!s) {
        skinEl.hidden = true;
      } else {
        const px = side.ax + s.gx * 8;
        const py = side.ay + s.gy * 8;
        /* 和骑乘图用同一个水平补偿，帽子才跟得上头 */
        const shift = 9.55 - (((side.ax + 24 * 8) - 200) / 288) * 100;
        setWearImg(
          skinEl,
          skin.src,
          50 + shift + (px + s.size / 2 - 200) / 288 * 100,
          (py - 65) / 344 * 100,
          (s.size / 288) * 100
        );
      }
    } else {
      const box = HUT_WEAR_FRONT[skin.id];
      if (!box) skinEl.hidden = true;
      else setWearImg(skinEl, skin.src, 50 + (box.cx / 288) * 100, (box.y / 344) * 100, (box.w / 288) * 100);
    }
  }
  hutRefreshFoxSkin();
}

/* ---------- 穿戴上身：桌宠 ---------- */
function applyPetWornLook() {
  const skin = hutWornItem("skin");
  const ride = hutWornItem("ride");
  const skinEl = $("pet-wear-skin");
  const rideEl = $("pet-wear-ride");
  const canvas = $("pet-canvas");
  const bodyEl = $("pet-body");
  const place = function (el, item) {
    if (!el) return;
    const box = item ? HUT_PET_WEAR[item.id] : null;
    if (!box) {
      el.hidden = true;
      el.style.animation = "none";
      return;
    }
    const src = box.src || item.src;
    if (el.dataset.src !== src) {
      el.dataset.src = src;
      el.setAttribute("src", src);
    }
    el.hidden = false;
    el.classList.remove("is-pet-sheet");
    el.style.animation = "none";
    el.style.left = box.x + "%";
    el.style.top = box.y + "%";
    el.style.width = box.w + "%";
    el.style.height = "auto";
    el.style.transform = "translateX(-50%)";
  };
  const showPetSheet = function (el, src, frames, fps, duration, freeze, fit) {
    if (!el) return;
    const n = Math.max(1, frames || 1);
    if (el.dataset.src !== src) {
      el.dataset.src = src;
      el.setAttribute("src", src);
    }
    el.hidden = false;
    el.classList.add("is-pet-sheet");
    el.style.setProperty("--hut-ride-frames", String(n));
    /* 整身形象的帧尺寸不统一，不能写死：
         rest / breath = 288×344，jump = 296×424，sway = 312×336
       而不透明内容都在帧内 8px 处开始（实测 8,8 .. 279,335 = 272×328），
       即四周各留 8px 空白。object-fit:fill 把整帧塞进 96×117 后，
       狐狸只有盒子的 272/288 = 94.4%、还整体偏右下约 2.67px ——
       这是「佩戴后表情位置不对」的一半来源（另一半是脸在贴图里的偏移，见 PET_FACE_ANCHOR）。
       修法：按**实际帧尺寸**算出显示尺寸与偏移，一次缩放到位：
         k = 96 / (fw - 16)      → 内容宽正好 96
         显示宽 = fw * k，左移 = 8 * k（把内容左边界推到 0）
       高度同 k 缩放，保持横竖等比（不做非等比拉伸，否则脸会被压扁）。
       不要用「object-fit 缩到 96 + transform scale」——那是两次重采样，
       会出现 2px/3px 交替的不均匀像素。 */
    const applyFitBox = function () {
      const fw = (el.naturalWidth && n > 0) ? el.naturalWidth / n : 288;
      const fh = el.naturalHeight || 344;
      const PAD = 8;
      const k = 96 / Math.max(1, fw - PAD * 2);
      el.style.left = (-PAD * k).toFixed(2) + "px";
      el.style.top = (-PAD * k).toFixed(2) + "px";
      el.style.bottom = "auto";
      el.style.width = (fw * k * n).toFixed(2) + "px";
      el.style.height = (fh * k).toFixed(2) + "px";
    };
    if (fit) {
      applyFitBox();
      /* 图片还没 decode 完时 naturalWidth 是 0，会先按 288×344 兜底算一遍。
         缓存命中时 src 赋值后通常同一 tick 就有值，但首次加载要等事件；
         两种路径都补一次校正，避免首帧错位。 */
      if (el.complete && el.naturalWidth) {
        applyFitBox();
      } else if (!el.dataset.fitBound) {
        el.dataset.fitBound = "1";
        el.addEventListener("load", function () { applyFitBox(); }, { once: true });
      }
      /* 兜底：下一帧再算一次（缓存命中但 complete 尚未更新的情况） */
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(function () { if (el.naturalWidth) applyFitBox(); });
      }
    } else {
      el.style.left = "0";
      el.style.top = "auto";
      el.style.bottom = "0";
      el.style.width = "calc(100% * " + n + ")";
      el.style.height = "100%";
    }
    el.style.transform = "none";
    el.style.transformOrigin = "";
    el.style.animation = "none";
    /* freeze：桌宠上的整身形象定格在第一帧。
       呼吸帧每帧身体会上下位移，而表情叠加层是静态的，
       两套帧一起放就会看起来「脸和身体分开晃」。 */
    if (!freeze && n > 1 && typeof prefersUiMotionReduce === "function" && !prefersUiMotionReduce()) {
      const dur = duration || Math.round(1000 * n / (fps || 8));
      void el.offsetWidth;
      el.style.animation = "hut-ride-play " + dur + "ms steps(" + n + ", end) infinite";
    }
  };
  const side = ride && HUT_RIDE_SIDE[ride.id] ? HUT_RIDE_SIDE[ride.id] : null;
  const body = skin && HUT_BODY_SKINS[skin.id] ? HUT_BODY_SKINS[skin.id] : null;
  if (side && side.petSheet && side.src) {
    if (bodyEl) bodyEl.classList.add("is-pet-sheet");
    if (canvas) canvas.style.visibility = "hidden";
    showPetSheet(rideEl, side.src, side.frames, side.fps, side.duration);
    if (skinEl) {
      skinEl.hidden = true;
      skinEl.style.animation = "none";
    }
    refreshPetFacePose();
    return;
  }
  if (body && !side) {
    if (bodyEl) bodyEl.classList.add("is-pet-sheet");
    if (canvas) canvas.style.visibility = "hidden";
    const anim = HUT_ANIMS[body.breath || body.rest];
    /* fit = true：把贴图里的狐狸撑满 96×117，和不佩戴时的原生 canvas 同大 */
    if (anim) showPetSheet(skinEl, anim.src, anim.frames, anim.fps, 0, true, true);
    else if (skinEl) skinEl.hidden = true;
    place(rideEl, ride);
    refreshPetFacePose();
    return;
  }
  if (bodyEl) bodyEl.classList.remove("is-pet-sheet");
  if (canvas) canvas.style.visibility = "";
  place(rideEl, ride);
  place(skinEl, skin);
  refreshPetFacePose();
}

function showHutShopTab(name) {
  hutShopTab = name === "skin" || name === "ride" ? name : "food";
  document.querySelectorAll("#hut-shop .hut-shop-tab").forEach((tab) => {
    tab.setAttribute("aria-selected", tab.getAttribute("data-shop-tab") === hutShopTab ? "true" : "false");
  });
  document.querySelectorAll("#hut-shop .hut-shop-pane").forEach((pane) => {
    const on = pane.getAttribute("data-shop-pane") === hutShopTab;
    pane.hidden = !on;
  });
  /* 形象/交通工具页不需要「投喂拖拽」那段提示，让出高度给卡片 */
  const panel = document.querySelector("#hut-shop .hut-shop-panel");
  if (panel) panel.dataset.tab = hutShopTab;
}

function showHutPackTab(name) {
  hutPackTab = name === "skin" || name === "ride" ? name : "food";
  document.querySelectorAll("#hut-pack .hut-shop-tab").forEach((tab) => {
    tab.setAttribute("aria-selected", tab.getAttribute("data-pack-tab") === hutPackTab ? "true" : "false");
  });
  document.querySelectorAll("#hut-pack .hut-shop-pane").forEach((pane) => {
    const on = pane.getAttribute("data-pack-pane") === hutPackTab;
    pane.hidden = !on;
  });
  const panel = document.querySelector("#hut-pack .hut-shop-panel");
  if (panel) panel.dataset.tab = hutPackTab;
}

function openHutShop() {
  const shop = $("hut-shop");
  const room = document.querySelector("#view-hut .hut-room");
  const btn = $("hut-shop-open");
  if (!shop || hutShopOpen || hutShopBusy) return;
  if (hutPackOpen || hutPackBusy) closeHutPack({ instant: true });
  stopHutWander();
  clearHutWanderResume();
  hutShopOpen = true;
  shop.hidden = false;
  shop.setAttribute("aria-hidden", "false");
  shop.classList.add("is-open");
  if (room) room.classList.add("is-shop");
  if (btn) btn.setAttribute("aria-expanded", "true");
  showHutShopTab("food");
  renderHutShopFoods();
  renderHutGearAll();
  syncHutCoins();
  if (prefersUiMotionReduce()) return;
  hutShopAnims = playHutSideOpen(shop, "100%");
}

function closeHutShop(opts) {
  const shop = $("hut-shop");
  const room = document.querySelector("#view-hut .hut-room");
  const btn = $("hut-shop-open");
  if (!shop || !hutShopOpen) {
    if (shop) {
      shop.hidden = true;
      shop.classList.remove("is-open");
      shop.setAttribute("aria-hidden", "true");
    }
    if (room) room.classList.remove("is-shop");
    hutShopOpen = false;
    hutShopBusy = false;
    return hutShopCloseWait || Promise.resolve();
  }
  const instant = (opts && opts.instant) || prefersUiMotionReduce();
  const finish = function () {
    cancelSideAnims(hutShopAnims);
    hutShopAnims = [];
    resetHutSideMotion(shop);
    hideHutShopNotice();
    shop.hidden = true;
    shop.classList.remove("is-open");
    shop.setAttribute("aria-hidden", "true");
    if (room) room.classList.remove("is-shop");
    if (btn) btn.setAttribute("aria-expanded", "false");
    hutShopOpen = false;
    hutShopBusy = false;
    hutShopCloseWait = null;
    if (state.view === "hut" && !instant) scheduleHutWanderResume(600);
  };
  if (instant) {
    finish();
    return Promise.resolve();
  }
  if (hutShopBusy && hutShopCloseWait) return hutShopCloseWait;
  hutShopBusy = true;
  cancelSideAnims(hutShopAnims);
  hutShopAnims = playHutSideClose(shop, "100%");
  hutShopCloseWait = Promise.all(hutShopAnims.map((anim) => anim.finished.catch(function () {}))).then(finish);
  return hutShopCloseWait;
}

function openHutPack() {
  const pack = $("hut-pack");
  const room = document.querySelector("#view-hut .hut-room");
  const btn = $("hut-pack-open");
  if (!pack || hutPackOpen || hutPackBusy) return;
  if (hutShopOpen || hutShopBusy) closeHutShop({ instant: true });
  stopHutWander();
  clearHutWanderResume();
  hutPackOpen = true;
  pack.hidden = false;
  pack.setAttribute("aria-hidden", "false");
  pack.classList.add("is-open");
  if (room) room.classList.add("is-pack");
  if (btn) btn.setAttribute("aria-expanded", "true");
  showHutPackTab("food");
  renderHutPackFoods();
  renderHutGearAll();
  syncHutIntimacy();
  if (prefersUiMotionReduce()) return;
  hutPackAnims = playHutSideOpen(pack, "-100%");
}

function closeHutPack(opts) {
  const pack = $("hut-pack");
  const room = document.querySelector("#view-hut .hut-room");
  const btn = $("hut-pack-open");
  /* 背包一关，没确认的换装询问就作废，免得下次打开还挂着 */
  closeHutWearConfirm();
  if (!pack || !hutPackOpen) {
    if (pack) {
      pack.hidden = true;
      pack.classList.remove("is-open");
      pack.setAttribute("aria-hidden", "true");
    }
    if (room) room.classList.remove("is-pack");
    hutPackOpen = false;
    hutPackBusy = false;
    return hutPackCloseWait || Promise.resolve();
  }
  const instant = (opts && opts.instant) || prefersUiMotionReduce();
  const finish = function () {
    cancelSideAnims(hutPackAnims);
    hutPackAnims = [];
    resetHutSideMotion(pack);
    pack.hidden = true;
    pack.classList.remove("is-open");
    pack.setAttribute("aria-hidden", "true");
    if (room) room.classList.remove("is-pack");
    if (btn) btn.setAttribute("aria-expanded", "false");
    hutPackOpen = false;
    hutPackBusy = false;
    hutPackCloseWait = null;
    if (state.view === "hut" && !instant) scheduleHutWanderResume(600);
  };
  if (instant) {
    finish();
    return Promise.resolve();
  }
  if (hutPackBusy && hutPackCloseWait) return hutPackCloseWait;
  hutPackBusy = true;
  cancelSideAnims(hutPackAnims);
  hutPackAnims = playHutSideClose(pack, "-100%");
  hutPackCloseWait = Promise.all(hutPackAnims.map((anim) => anim.finished.catch(function () {}))).then(finish);
  return hutPackCloseWait;
}

function buyHutShopFood(id) {
  const item = HUT_SHOP_FOODS.find((row) => row.id === id);
  if (!item) return;
  if (!hutTrySpendCoins(item.price)) {
    renderHutShopFoods();
    return;
  }
  hutInventory[item.id] = hutFoodCount(item.id) + 1;
  saveHutInventory();
  syncHutCoins();
  renderHutShopFoods();
  renderHutPackFoods();
  showHutShopNotice("已兑换" + item.name + " ×1，现在拥有 " + hutFoodCount(item.id));
}

function feedHutFood(id) {
  const item = HUT_SHOP_FOODS.find((row) => row.id === id);
  if (!item || hutFoodCount(item.id) < 1) return;
  hutInventory[item.id] = hutFoodCount(item.id) - 1;
  if (hutInventory[item.id] <= 0) delete hutInventory[item.id];
  saveHutInventory();
  syncHutCoins();
  renderHutShopFoods();
  renderHutPackFoods();
  const needShop = hutShopOpen || hutShopBusy;
  const needPack = hutPackOpen || hutPackBusy;
  const start = function () {
    if (state.view !== "hut") return;
    dropHutFloorFood(item.id);
  };
  if (!needShop && !needPack) {
    start();
    return;
  }
  const jobs = [];
  if (needShop) jobs.push(closeHutShop());
  if (needPack) jobs.push(closeHutPack());
  Promise.all(jobs).then(start);
}

function setHutFoxSheet(name, index) {
  const fox = $("hut-fox");
  if (!fox) return;
  const anim = HUT_ANIMS[name] || HUT_ANIMS.rest;
  const frames = Math.max(1, anim.frames || 1);
  const cols = Math.max(1, anim.cols || frames);
  const i = ((index % frames) + frames) % frames;
  fox.style.setProperty("--hut-fox-fw", String(anim.fw || 288));
  fox.style.setProperty("--hut-fox-fh", String(anim.fh || 344));
  fox.style.setProperty("--hut-fox-cols", String(cols));
  fox.style.setProperty("--hut-fox-i", String(i));
  const src = anim.src;
  const sheet = $("hut-fox-sheet");
  if (fox.dataset.sheet !== src) {
    fox.dataset.sheet = src;
    fox.style.backgroundImage = "none";
    if (sheet) sheet.setAttribute("src", src);
  }
  fox.dataset.anim = name;
}

function setHutFoxFrame(name) {
  setHutFoxSheet(name, 0);
}

function preloadHutIdleFrames() {
  Object.keys(HUT_ANIMS).forEach((name) => {
    const img = new Image();
    img.src = HUT_ANIMS[name].src;
  });
}

function stopHutSheet() {
  if (hutSheetTimer) {
    window.clearTimeout(hutSheetTimer);
    hutSheetTimer = 0;
  }
  if (hutReactTimer) {
    window.clearTimeout(hutReactTimer);
    hutReactTimer = 0;
  }
}

function playHutSheet(name, opts) {
  const anim = HUT_ANIMS[name];
  if (!anim) {
    if (opts && typeof opts.onDone === "function") opts.onDone();
    return;
  }
  stopHutSheet();
  const frames = Math.max(1, anim.frames || 1);
  const fps = (opts && opts.fps) || anim.fps || 10;
  const step = Math.max(16, Math.round(1000 / fps));
  const loop = !!(opts && Object.prototype.hasOwnProperty.call(opts, "loop") ? opts.loop : anim.loop);
  const onDone = opts && opts.onDone;
  hutSheetName = name;
  hutSheetIndex = 0;
  setHutFoxSheet(name, 0);
  if (frames <= 1) {
    if (typeof onDone === "function") {
      hutSheetTimer = window.setTimeout(onDone, step);
    }
    return;
  }
  const tick = function () {
    hutSheetIndex += 1;
    if (hutSheetIndex >= frames) {
      if (loop) {
        hutSheetIndex = 0;
        setHutFoxSheet(name, 0);
        hutSheetTimer = window.setTimeout(tick, step);
        return;
      }
      hutSheetTimer = 0;
      if (typeof onDone === "function") onDone();
      return;
    }
    setHutFoxSheet(name, hutSheetIndex);
    hutSheetTimer = window.setTimeout(tick, step);
  };
  hutSheetTimer = window.setTimeout(tick, step);
}

function stopHutIdle() {
  hutIdleOn = false;
  if (hutIdleTimer) {
    window.clearTimeout(hutIdleTimer);
    hutIdleTimer = 0;
  }
  if (!hutIdleLocked) {
    stopHutSheet();
    setHutFoxSheet(hutAnimName("rest"), 0);
  }
}

function hutIdlePickLoop() {
  const total = HUT_IDLE_LOOPS.reduce((sum, loop) => sum + loop.weight, 0);
  let n = Math.random() * total;
  for (let i = 0; i < HUT_IDLE_LOOPS.length; i += 1) {
    n -= HUT_IDLE_LOOPS[i].weight;
    if (n <= 0) return HUT_IDLE_LOOPS[i];
  }
  return HUT_IDLE_LOOPS[0];
}

function playHutBreathLoop() {
  if (!hutIdleOn || hutIdleLocked) return;
  playHutSheet(hutAnimName("breath"), { loop: true });
  const cycleMs = 8 * 100;
  const cycles = 3 + Math.floor(Math.random() * 4);
  hutIdleTimer = window.setTimeout(function () {
    if (!hutIdleOn || hutIdleLocked) return;
    playHutIdleAccent();
  }, cycles * cycleMs);
}

function playHutIdleAccent() {
  if (!hutIdleOn || hutIdleLocked) return;
  if (hutWanderMode === "walk") {
    playHutBreathLoop();
    return;
  }
  const body = hutBodySkinSpec();
  if (body && body.noAct) {
    playHutBreathLoop();
    return;
  }
  const loop = hutIdlePickLoop();
  const resume = function () {
    if (!hutIdleOn || hutIdleLocked) return;
    playHutBreathLoop();
  };
  if (loop && loop.sheet === "breath") {
    playHutBreathLoop();
    return;
  }
  if (loop && loop.sheet) {
    playHutSheet(hutAnimName(loop.sheet), { loop: false, onDone: resume });
    return;
  }
  if (loop && loop.frames && loop.frames.length) {
    let index = 0;
    const tick = function () {
      if (!hutIdleOn || hutIdleLocked) return;
      if (index >= loop.frames.length) {
        hutIdleTimer = 0;
        resume();
        return;
      }
      const step = loop.frames[index];
      index += 1;
      /* 同上：眨眼 / 甩尾这类逐帧小动作也要过 hutAnimName，
         否则佩戴形象待机时会周期性地闪一下没穿衣服的看山。 */
      setHutFoxSheet(hutAnimName(step[0]), 0);
      hutIdleTimer = window.setTimeout(tick, step[1]);
    };
    stopHutSheet();
    tick();
    return;
  }
  resume();
}

function hutIdleSchedule(immediate) {
  if (!hutIdleOn || hutIdleLocked) return;
  const pause = immediate ? 120 : 400 + Math.floor(Math.random() * 800);
  hutIdleTimer = window.setTimeout(function () {
    playHutBreathLoop();
  }, pause);
}

function startHutIdle() {
  preloadHutIdleFrames();
  hutIdleLocked = false;
  stopHutIdle();
  if (prefersUiMotionReduce()) {
    setHutFoxSheet(hutAnimName("rest"), 0);
    return;
  }
  hutIdleOn = true;
  hutIdleSchedule(true);
}

/* ⚠️ 死代码：没有任何地方调用它，它依赖的 #hut-feed / #hut-feed-food 层在
   index.html 里也已经不存在了。真正的投喂走 feedHutFood → dropHutFloorFood →
   eatHutFloorFood（markHutFed 就在那里调）。**别再把投喂相关的记账加到这个函数里**，
   加了不会生效 —— 「投喂后 2 小时不喊饿」这条规则就是因为只有这里调 markHutFed，
   一直没生效过。留着只是为了不删掉那段跳跃动画的参考实现。 */
function playHutFeed(item) {
  const layer = $("hut-feed");
  const img = $("hut-feed-food");
  const pop = $("hut-feed-pop");
  /* 记下这一口的时刻，2 小时内会不定时冒「刚吃完…」 */
  markHutFed(item);
  if (hutFeedTimer) {
    window.clearTimeout(hutFeedTimer);
    hutFeedTimer = 0;
  }
  if (img) {
    img.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    img.src = item.src;
    img.style.transform = "";
    img.style.opacity = "";
  }
  if (pop) pop.textContent = "+" + item.intimacy;
  if (layer) {
    layer.hidden = false;
    layer.setAttribute("aria-hidden", "false");
  }
  hutIdleLocked = true;
  if (hutIdleTimer) {
    window.clearTimeout(hutIdleTimer);
    hutIdleTimer = 0;
  }
  if (!prefersUiMotionReduce()) {
    playHutSheet(hutAnimName("jump"), { loop: false });
  } else {
    setHutFoxSheet(hutAnimName("rest"), 0);
  }
  if (img && !prefersUiMotionReduce()) {
    img.animate(
      [
        { transform: "translateY(8px)", opacity: 0 },
        { transform: "translateY(0px)", opacity: 1 },
        { transform: "translateY(-10px)", opacity: 1 },
        { transform: "translateY(0px)", opacity: 1 },
        { transform: "translateY(-6px)", opacity: 1 },
        { transform: "translateY(2px)", opacity: 1 },
        { transform: "translateY(6px)", opacity: 0 }
      ],
      { duration: 920, easing: "steps(7, end)", fill: "forwards" }
    );
  }
  hutFeedTimer = window.setTimeout(function () {
    hutFeedTimer = 0;
    if (layer) {
      layer.hidden = true;
      layer.setAttribute("aria-hidden", "true");
    }
    if (img) {
      img.style.transform = "";
      img.style.opacity = "";
    }
    hutIdleLocked = false;
    if (state.view === "hut" && !prefersUiMotionReduce()) {
      hutIdleOn = true;
      playHutBreathLoop();
    } else {
      setHutFoxSheet(hutAnimName("rest"), 0);
    }
  }, 1000);
}

function hideHutShopNotice() {
  const el = $("hut-shop-notice");
  if (hutShopNoticeTimer) {
    window.clearTimeout(hutShopNoticeTimer);
    hutShopNoticeTimer = 0;
  }
  if (!el) return;
  el.getAnimations().forEach((anim) => {
    try { anim.cancel(); } catch (err) {}
  });
  el.hidden = true;
  el.style.transform = "";
  el.style.opacity = "";
}

function showHutShopNotice(text) {
  const el = $("hut-shop-notice");
  const span = $("hut-shop-notice-text");
  if (!el || !span || !text) return;
  span.textContent = text;
  el.hidden = false;
  el.getAnimations().forEach((anim) => {
    try { anim.cancel(); } catch (err) {}
  });
  el.style.transform = "";
  el.style.opacity = "";
  if (!prefersUiMotionReduce()) {
    el.animate(
      [
        { transform: "translateY(-100%)", opacity: 0 },
        { transform: "translateY(0)", opacity: 1 }
      ],
      { duration: 420, easing: HUT_SHOP_EASE_OUT, fill: "forwards" }
    );
  }
  if (hutShopNoticeTimer) window.clearTimeout(hutShopNoticeTimer);
  hutShopNoticeTimer = window.setTimeout(function () {
    hutShopNoticeTimer = 0;
    const hide = function () {
      el.hidden = true;
      el.style.transform = "";
      el.style.opacity = "";
    };
    if (prefersUiMotionReduce()) {
      hide();
      return;
    }
    const anim = el.animate(
      [
        { transform: "translateY(0)", opacity: 1 },
        { transform: "translateY(-100%)", opacity: 0 }
      ],
      { duration: 280, easing: HUT_SHOP_EASE_IN, fill: "forwards" }
    );
    anim.finished.then(hide, hide);
  }, 1800);
}

function hideHutSpeech() {
  const box = $("hut-speech");
  if (hutSpeechTimer) {
    window.clearTimeout(hutSpeechTimer);
    hutSpeechTimer = 0;
  }
  if (!box) return;
  box.hidden = true;
  box.setAttribute("aria-hidden", "true");
}

function showHutSpeech(text, ms) {
  const box = $("hut-speech");
  const span = $("hut-speech-text");
  if (!box || !span || !text) return false;
  span.textContent = text;
  box.hidden = false;
  box.setAttribute("aria-hidden", "false");
  if (hutSpeechTimer) window.clearTimeout(hutSpeechTimer);
  hutSpeechTimer = window.setTimeout(function () {
    hutSpeechTimer = 0;
    box.hidden = true;
    box.setAttribute("aria-hidden", "true");
  }, ms || 2800);
  return true;
}

function playHutFoxAct(act) {
  if (!act) return;
  stopHutWander();
  clearHutWanderResume();
  stopHutSheet();
  if (hutIdleTimer) {
    window.clearTimeout(hutIdleTimer);
    hutIdleTimer = 0;
  }
  hutIdleLocked = true;
  const finish = function () {
    hutIdleLocked = false;
    if (state.view === "hut" && !prefersUiMotionReduce()) {
      hutIdleOn = true;
      playHutBreathLoop();
      scheduleHutWanderResume();
    } else {
      setHutFoxSheet(hutAnimName("rest"), 0);
    }
  };
  if (prefersUiMotionReduce()) {
    setHutFoxSheet(hutAnimName("rest"), 0);
    window.setTimeout(finish, 200);
    return;
  }
  /* ★ 必须走 hutAnimName：佩戴整身形象时它把 jump/sway 换成 skin-*-jump/sway，
     没有对应动作的形象则退回自己的 rest/breath。
     直接 playHutSheet(act.sheet) 会播未换装的原生帧 —— 表现就是「点一下看山，
     它光着身子几秒，然后才穿回衣服」。 */
  if (act.sheet && HUT_ANIMS[hutAnimName(act.sheet)]) {
    playHutSheet(hutAnimName(act.sheet), { loop: false, onDone: finish });
    return;
  }
  const steps = act.frames && act.frames.length ? act.frames : [["blink", 160], ["rest", 200]];
  let index = 0;
  const tick = function () {
    if (index >= steps.length) {
      hutReactTimer = 0;
      finish();
      return;
    }
    const step = steps[index];
    index += 1;
    setHutFoxSheet(hutAnimName(step[0]), 0);
    hutReactTimer = window.setTimeout(tick, step[1]);
  };
  if (hutReactTimer) {
    window.clearTimeout(hutReactTimer);
    hutReactTimer = 0;
  }
  tick();
}

function hutClickLine(act) {
  const lines = (act && act.lines) || [];
  if (!lines.length) return "我在呢。";
  return lines[Math.floor(Math.random() * lines.length)];
}

function onHutFoxClick() {
  if (state.view !== "hut") return;
  if (hutIdleLocked || hutEating || hutShopOpen || hutPackOpen || hutShopBusy || hutPackBusy) return;
  const act = HUT_CLICK_ACTS[hutClickSeq % HUT_CLICK_ACTS.length] || HUT_CLICK_ACTS[0];
  hutClickSeq += 1;
  let line = hutClickLine(act);
  if (hutWeather && isWeatherNotable(hutWeather)) {
    const weather = weatherLine(hutWeather, "hut-click");
    if (weather && Date.now() - hutWeatherSpoke.clickAt > 120000 && Math.random() < 0.45) {
      line = weather;
      hutWeatherSpoke.clickAt = Date.now();
      saveHutWeatherSpoke();
    }
  }
  showHutSpeech(line, 2800);
  playHutFoxAct(act);
}

function formatWeatherTemp(temp) {
  const n = Number(temp);
  if (!isFinite(n)) return "";
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function isWeatherRain(w) {
  if (!w) return false;
  const code = Number(w.code);
  const precip = Number(w.precip);
  return (code >= 51 && code <= 99) || (isFinite(precip) && precip > 0.2);
}

function isWeatherCold(w) {
  return !!(w && (w.temp <= 16 || w.apparent <= 15));
}

function isWeatherVeryCold(w) {
  return !!(w && (w.temp <= 12 || w.apparent <= 11));
}

function isWeatherHot(w) {
  return !!(w && (w.temp >= 30 || w.apparent >= 32));
}

function isWeatherHighUv(w) {
  return !!(w && w.uv != null && Number(w.uv) >= 6);
}

function isWeatherDrop(w) {
  if (!w || w.prevTemp == null || !isFinite(Number(w.prevTemp)) || !w.prevFetchedAt) return false;
  const age = (w.fetchedAt || 0) - w.prevFetchedAt;
  if (age > 12 * 60 * 60 * 1000) return false;
  return w.temp <= Number(w.prevTemp) - 3;
}

function isWeatherNotable(w) {
  return !!(w && (isWeatherCold(w) || isWeatherHot(w) || isWeatherHighUv(w) || isWeatherRain(w) || isWeatherDrop(w)));
}

function weatherLine(w, reason) {
  if (!w || !isFinite(Number(w.temp)) || w.place !== "香港") return "";
  const t = formatWeatherTemp(w.temp);
  if (!t) return "";
  const drop = isWeatherDrop(w);
  const veryCold = isWeatherVeryCold(w);
  const cold = isWeatherCold(w);
  const hot = isWeatherHot(w);
  const uv = isWeatherHighUv(w);
  const rain = isWeatherRain(w);
  if (drop && (veryCold || cold)) return "降温了，香港现在 " + t + " 度。阿秋，好冷，想要加衣服。";
  if (veryCold) return "阿秋，好冷，想要加衣服。香港现在 " + t + " 度。";
  if (drop) return "降温了，香港现在 " + t + " 度，记得添件衣服。";
  if (cold && rain) return "香港现在 " + t + " 度，还在下雨，出门添衣，别忘了带伞。";
  if (cold) return "香港现在 " + t + " 度，有点凉，记得增添衣物，注意保暖。";
  if (hot && uv) return "好热，香港已经 " + t + " 度了，紫外线也高，记得防晒。";
  if (hot) return "好热，香港已经 " + t + " 度了，记得防晒，别晒着。";
  if (uv) return "今天紫外线有点高，出门记得防晒。";
  if (rain) return "外面在下雨，记得带伞。";
  if (reason === "hut-enter") {
    if (w.isDay) return "香港现在 " + t + " 度，天气还好。";
    return "香港现在 " + t + " 度，晚上还好。";
  }
  return "";
}

function loadHutWeatherSpoke() {
  try {
    const raw = JSON.parse(localStorage.getItem(HUT_WEATHER_SPOKE_KEY) || "null");
    if (raw && typeof raw === "object") {
      hutWeatherSpoke = {
        hutEnterAt: Math.max(0, Number(raw.hutEnterAt) || 0),
        petAt: Math.max(0, Number(raw.petAt) || 0),
        clickAt: Math.max(0, Number(raw.clickAt) || 0)
      };
    }
  } catch (err) {
    hutWeatherSpoke = { hutEnterAt: 0, petAt: 0, clickAt: 0 };
  }
}

function saveHutWeatherSpoke() {
  try {
    localStorage.setItem(HUT_WEATHER_SPOKE_KEY, JSON.stringify(hutWeatherSpoke));
  } catch (err) {
    /* ignore quota */
  }
}

function requestHkWeather() {
  return new Promise(function (resolve) {
    try {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
        resolve(null);
        return;
      }
      chrome.runtime.sendMessage({ type: "zhtan-hk-weather" }, function (res) {
        if ((typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) || !res || !res.ok || !res.weather) {
          resolve(null);
          return;
        }
        resolve(res.weather);
      });
    } catch (err) {
      resolve(null);
    }
  });
}

function ensureHkWeather() {
  return requestHkWeather().then(function (w) {
    if (w && isFinite(Number(w.temp))) hutWeather = w;
    return hutWeather;
  });
}

function maybeSpeakHutWeather(reason) {
  if (state.view !== "hut") return;
  const line = weatherLine(hutWeather, reason || "hut-enter");
  if (!line) return;
  const now = Date.now();
  if (reason !== "hut-click" && now - hutWeatherSpoke.hutEnterAt < 20 * 60 * 1000) return;
  hutWeatherSpoke.hutEnterAt = now;
  saveHutWeatherSpoke();
  showHutSpeech(line, 3600);
}

function speakPetTemporarily(text, ms) {
  if (!text) return false;
  if (document.documentElement.dataset.surface !== "app") return false;
  if (state.view === "hut" || state.view === "questionnaire") return false;
  if (pet.mode === "goHome" || pet.mode === "held" || pet.mode === "falling") return false;
  if (typeof isPetPanelOpen === "function" && isPetPanelOpen()) return false;
  setBubble(text);
  if (hutPetBubbleTimer) window.clearTimeout(hutPetBubbleTimer);
  hutPetBubbleTimer = window.setTimeout(function () {
    hutPetBubbleTimer = 0;
    if (state.view === "hut" || document.documentElement.dataset.surface !== "app") return;
    if (pet.mode === "goHome" && pet.sad) return;
    if (typeof isPetPanelOpen === "function" && isPetPanelOpen()) return;
    if (pet.mode === "idle" || pet.mode === "stare") setBubble(bubbleForView(state.view));
  }, ms || 5000);
  return true;
}

/* ===== 投喂后 / 饿了 的头顶弹窗 =====
   时间线（按用户口径）：
     · 投喂后 0 ~ 15 分钟：不定时冒「X 真好吃 / 吃饱了」这类，最多 3 句
     · 15 分钟 ~ 2 小时：安静，什么都不冒
     · 超过 2 小时没投喂：才开始「好饿啊… / 要饿晕了…」
   小屋走 .hut-speech，桌宠走 pet-bubble，文案跟着主题走（样式由 CSS 接管）。 */
const HUT_FED_HAPPY_MS = 15 * 60 * 1000;
const HUT_HUNGRY_MS = 2 * 60 * 60 * 1000;
/* 两句之间至少隔 100s：情绪轮询是 45s 一轮、45% 命中，不设间隔会连着刷屏 */
const HUT_MOOD_GAP_MS = 100 * 1000;
const HUT_FED_HAPPY_MAX = 3;

/* %s 会替换成食物名（胡萝卜 / 拉面 / 生日蛋糕…），没有名字时退回「这顿」 */
const HUT_FED_HAPPY_LINES = [
  "%s真好吃",
  "%s太好吃了，谢谢你",
  "刚吃完%s，吃饱了",
  "吃饱了，好满足",
  "还想再来一份%s",
];
const HUT_HUNGRY_LINES = ["好饿啊…", "要饿晕了…", "肚子在叫了…"];

function hutPickLine(lines) {
  return lines[Math.floor(Math.random() * lines.length)];
}

function hutMoodLine() {
  const since = hutLastFedAt ? Date.now() - hutLastFedAt : Infinity;
  if (since > HUT_HUNGRY_MS) return hutPickLine(HUT_HUNGRY_LINES);
  if (hutLastFedAt && since < HUT_FED_HAPPY_MS) {
    if (hutFedHappySpoke >= HUT_FED_HAPPY_MAX) return "";
    const food = hutFedName() || "这顿";
    return hutPickLine(HUT_FED_HAPPY_LINES).replace("%s", food);
  }
  return "";
}

function hutMoodTick() {
  if (document.documentElement.dataset.surface !== "app") return;
  if (state.view === "questionnaire") return;
  const now = Date.now();
  if (now - hutMoodSpokeAt < HUT_MOOD_GAP_MS) return;
  const line = hutMoodLine();
  if (!line) return;
  let shown = false;
  if (state.view === "hut") {
    if (hutShopOpen || hutPackOpen || hutShopBusy || hutPackBusy || hutIdleLocked || hutEating) return;
    shown = showHutSpeech(line, 3400);
  } else {
    shown = speakPetTemporarily(line, 4200);
  }
  if (!shown) return;
  hutMoodSpokeAt = now;
  if (hutLastFedAt && now - hutLastFedAt < HUT_FED_HAPPY_MS) hutFedHappySpoke += 1;
}

/* 吃完立刻夸一句，剩下的两句交给 15 分钟窗口里的随机轮询。
   不然纯靠 45s 轮询，用户刚喂完半天没反应，会以为没做这个功能。 */
function scheduleHutFedPraise() {
  if (hutFedPraiseTimer) {
    window.clearTimeout(hutFedPraiseTimer);
    hutFedPraiseTimer = 0;
  }
  hutFedPraiseTimer = window.setTimeout(function () {
    hutFedPraiseTimer = 0;
    if (state.view !== "hut") return;
    if (!hutLastFedAt) return;
    if (Date.now() - hutLastFedAt >= HUT_FED_HAPPY_MS) return;
    if (hutFedHappySpoke >= HUT_FED_HAPPY_MAX) return;
    if (hutIdleLocked || hutEating) return;
    const line = hutMoodLine();
    if (!line) return;
    if (!showHutSpeech(line, 3200)) return;
    hutFedHappySpoke += 1;
    hutMoodSpokeAt = Date.now();
  }, 1600 + Math.floor(Math.random() * 900));
}

function startHutMoodLoop() {
  if (hutMoodTimer) return;
  hutMoodTimer = window.setInterval(function () {
    if (Math.random() < 0.45) hutMoodTick();
  }, 45000);
}

function maybeSpeakPetWeather() {  if (document.documentElement.dataset.surface !== "app") return;
  if (state.view === "hut" || state.view === "questionnaire") return;
  if (!isWeatherNotable(hutWeather)) return;
  const now = Date.now();
  if (now - hutWeatherSpoke.petAt < 30 * 60 * 1000) return;
  const line = weatherLine(hutWeather, "pet");
  if (!line) return;
  hutWeatherSpoke.petAt = now;
  saveHutWeatherSpoke();
  speakPetTemporarily(line, 5200);
}

function noteHutWeatherView(view) {
  const now = Date.now();
  const last = noteHutWeatherView._last;
  const lastAt = noteHutWeatherView._at || 0;
  if (last === view && now - lastAt < 2000) return;
  const changed = last !== view;
  noteHutWeatherView._last = view;
  noteHutWeatherView._at = now;
  if (!changed && view !== "hut") return;
  if (hutWeatherTalkTimer) window.clearTimeout(hutWeatherTalkTimer);
  hutWeatherTalkTimer = window.setTimeout(function () {
    hutWeatherTalkTimer = 0;
    ensureHkWeather().then(function (w) {
      if (!w) return;
      if (view === "hut" && state.view === "hut") {
        maybeSpeakHutWeather("hut-enter");
        return;
      }
      if (view !== "hut" && state.view === view) maybeSpeakPetWeather();
    });
  }, 700);
}


const HUT_FOOD_IDLE_MS = 8000;
const HUT_WANDER_RESUME_MS = 3000;
const HUT_WANDER_SPEED = 11;
const HUT_WANDER_MIN_X = 36;
const HUT_WANDER_MAX_X = 90;
/* 进屋时的站位。以前是 77，几乎贴着右墙 —— 一开口说话，气泡（以狐狸为中心左右
   各展开半个身位以上）右半边就被 .hut-room 的 overflow:hidden 裁掉了。
   往左挪到 68，默认位置说话时右侧还留 100 多 px，看着才不挤。 */
const HUT_WANDER_START_X = 68;
/* 气泡最大宽度，必须和 styles.css 里 `.hut-fox-slot .hut-speech` 的
   `max-width: min(220px, 58vw)` 保持一致。游走边界要按它来收，否则狐狸走到
   右边缘时气泡会捅出房间。 */
const HUT_SPEECH_MAX_W = 220;

let hutFloorFoods = [];
let hutFloorFoodSeq = 0;
let hutFloorFoodDrag = null;
let hutEating = false;
let hutRoomHintTimer = 0;
let hutFoodPalette = Object.create(null);
let hutCrumbRaf = 0;
let hutCrumbsLive = [];
let hutWanderMode = "off";
let hutWanderDir = 1;
let hutWanderX = HUT_WANDER_START_X;
let hutWanderRaf = 0;
let hutWanderTimer = 0;
let hutWanderResumeTimer = 0;
let hutWanderLast = 0;
let hutWanderTargetX = HUT_WANDER_START_X;
let hutKwScrollLock = null;

function hutFoxSlotEl() {
  return $("hut-fox-slot") || document.querySelector("#view-hut .hut-fox-slot");
}

function applyHutFoxX() {
  const slot = hutFoxSlotEl();
  if (!slot) return;
  slot.style.setProperty("--hut-fox-x", hutWanderX.toFixed(2) + "%");
  slot.classList.toggle("is-flip", hutWanderDir < 0);
}

function hutWanderBounds() {
  const floor = document.querySelector("#view-hut .hut-floor");
  const cabinet = document.querySelector("#view-hut .hut-cabinet");
  let minX = HUT_WANDER_MIN_X;
  let maxX = HUT_WANDER_MAX_X;
  if (floor) {
    const floorRect = floor.getBoundingClientRect();
    if (floorRect.width > 8) {
      const slot = hutFoxSlotEl();
      const half = slot ? (slot.getBoundingClientRect().width * 0.5 / floorRect.width) * 100 : 5;
      /* 气泡是「以狐狸为中心」左右展开的，比狐狸本体宽得多（220px vs 72px）。
         只按狐狸半宽算边界，狐狸走到右边缘时气泡必然被房间裁掉 —— 用户截图里
         右侧那半句就是这么没的。所以**房间左右墙**要按两者里更宽的那个留边。
         柜子不算：气泡 z-index 5 压在柜子前面，遮住不算被裁，按狐狸本体留边就行，
         不然狐狸的走动范围会被气泡白吃掉一大截。 */
      const speechHalf = (HUT_SPEECH_MAX_W * 0.5 / floorRect.width) * 100;
      const edge = Math.max(half, speechHalf);
      minX = Math.max(8 + edge, edge + 3);
      maxX = 100 - edge - 3;
      if (cabinet) {
        const cab = cabinet.getBoundingClientRect();
        if (cab.width > 4) {
          const cabRight = ((cab.right - floorRect.left) / floorRect.width) * 100;
          minX = Math.max(minX, cabRight + half + 2);
        }
      }
    }
  }
  if (maxX - minX < 10) {
    /* 房间太窄，气泡本身就快占满了。别退回写死的老范围（那会把气泡顶出去），
       改成围着房间中线给一条窄带，至少保证气泡还在屋里。 */
    const mid = Math.min(80, Math.max(20, (minX + maxX) / 2));
    minX = Math.max(4, mid - 5);
    maxX = Math.min(96, mid + 5);
  }
  return { min: minX, max: maxX };
}

function stopHutWander() {
  hutWanderMode = "stopped";
  if (hutWanderRaf) {
    window.cancelAnimationFrame(hutWanderRaf);
    hutWanderRaf = 0;
  }
  if (hutWanderTimer) {
    window.clearTimeout(hutWanderTimer);
    hutWanderTimer = 0;
  }
}

function clearHutWanderResume() {
  if (hutWanderResumeTimer) {
    window.clearTimeout(hutWanderResumeTimer);
    hutWanderResumeTimer = 0;
  }
}

function hutWanderMayRun() {
  return state.view === "hut"
    && !prefersUiMotionReduce()
    && !hutIdleLocked
    && !hutEating
    && !hutShopOpen
    && !hutPackOpen
    && !hutShopBusy
    && !hutPackBusy;
}

function scheduleHutWanderResume(ms) {
  clearHutWanderResume();
  const wait = typeof ms === "number" ? ms : HUT_WANDER_RESUME_MS;
  hutWanderResumeTimer = window.setTimeout(function () {
    hutWanderResumeTimer = 0;
    startHutWanderCycle();
  }, wait);
}

function startHutWanderCycle() {
  if (!hutWanderMayRun()) {
    stopHutWander();
    return;
  }
  clearHutWanderResume();
  if (hutWanderMode === "walk" || hutWanderMode === "pause") return;
  applyHutFoxX();
  beginHutWanderPause(700 + Math.floor(Math.random() * 900));
}

function beginHutWanderPause(ms) {
  if (!hutWanderMayRun()) {
    stopHutWander();
    return;
  }
  stopHutWander();
  hutWanderMode = "pause";
  applyHutFoxX();
  const wait = typeof ms === "number" ? ms : (2400 + Math.floor(Math.random() * 2600));
  hutWanderTimer = window.setTimeout(function () {
    hutWanderTimer = 0;
    beginHutWanderWalk();
  }, wait);
}

function beginHutWanderWalk() {
  if (!hutWanderMayRun()) {
    stopHutWander();
    return;
  }
  if (hutWanderTimer) {
    window.clearTimeout(hutWanderTimer);
    hutWanderTimer = 0;
  }
  const bounds = hutWanderBounds();
  hutWanderX = Math.max(bounds.min, Math.min(bounds.max, hutWanderX));
  const maxStep = Math.max(8, Math.min(18, bounds.max - bounds.min - 2));
  const minStep = Math.min(8, maxStep);
  let step = minStep + Math.random() * (maxStep - minStep);
  let next = hutWanderX + hutWanderDir * step;
  if (next >= bounds.max) {
    next = bounds.max;
    if (hutWanderX >= bounds.max - 0.4) hutWanderDir = -1;
  } else if (next <= bounds.min) {
    next = bounds.min;
    if (hutWanderX <= bounds.min + 0.4) hutWanderDir = 1;
  }
  hutWanderTargetX = next;
  hutWanderMode = "walk";
  hutWanderLast = 0;
  applyHutFoxX();
  hutWanderRaf = window.requestAnimationFrame(hutWanderTick);
}

function hutWanderTick(now) {
  if (hutWanderMode !== "walk") return;
  if (!hutWanderMayRun()) {
    stopHutWander();
    applyHutFoxX();
    return;
  }
  if (!hutWanderLast) hutWanderLast = now;
  const dt = Math.min(0.05, (now - hutWanderLast) / 1000);
  hutWanderLast = now;
  const bounds = hutWanderBounds();
  hutWanderX += hutWanderDir * HUT_WANDER_SPEED * dt;
  let turn = false;
  if (hutWanderX >= bounds.max) {
    hutWanderX = bounds.max;
    hutWanderDir = -1;
    turn = true;
  } else if (hutWanderX <= bounds.min) {
    hutWanderX = bounds.min;
    hutWanderDir = 1;
    turn = true;
  }
  const arrived = hutWanderDir > 0
    ? hutWanderX >= hutWanderTargetX
    : hutWanderX <= hutWanderTargetX;
  applyHutFoxX();
  if (turn || arrived) {
    hutWanderX = turn ? hutWanderX : hutWanderTargetX;
    applyHutFoxX();
    beginHutWanderPause();
    return;
  }
  hutWanderRaf = window.requestAnimationFrame(hutWanderTick);
}

function hideHutRoomHint() {
  const box = $("hut-room-hint");
  if (hutRoomHintTimer) {
    window.clearTimeout(hutRoomHintTimer);
    hutRoomHintTimer = 0;
  }
  if (!box) return;
  box.hidden = true;
}

function showHutRoomHint(text) {
  const box = $("hut-room-hint");
  const span = $("hut-room-hint-text");
  if (!box || !span || !text) return;
  span.textContent = text;
  box.hidden = false;
  if (hutRoomHintTimer) window.clearTimeout(hutRoomHintTimer);
  if (prefersUiMotionReduce()) {
    box.style.opacity = "1";
    box.style.transform = "none";
  } else {
    box.getAnimations().forEach(function (anim) { try { anim.cancel(); } catch (err) {} });
    box.animate(
      [
        { opacity: 0, transform: "translateY(-8px)" },
        { opacity: 1, transform: "translateY(0)" }
      ],
      { duration: 280, easing: "ease-out", fill: "forwards" }
    );
  }
  hutRoomHintTimer = window.setTimeout(function () {
    hutRoomHintTimer = 0;
    box.hidden = true;
  }, 2200);
}

function hutFloorRect() {
  const floor = document.querySelector("#view-hut .hut-floor");
  return floor ? floor.getBoundingClientRect() : null;
}

function hutFloorFoodClamp(left, bottom, size) {
  const floor = document.querySelector("#view-hut .hut-floor");
  const cabinet = document.querySelector("#view-hut .hut-cabinet");
  const w = floor ? floor.clientWidth : 0;
  const h = floor ? floor.clientHeight : 0;
  const pad = 8;
  const foodW = size || 32;
  const foodH = size || 32;
  let minL = pad;
  let maxL = Math.max(pad, w - foodW - pad);
  let minB = pad;
  let maxB = Math.max(pad, Math.floor(h * 0.62) - foodH);
  if (cabinet && floor && w > 0) {
    const floorRect = floor.getBoundingClientRect();
    const cab = cabinet.getBoundingClientRect();
    const cabRight = cab.right - floorRect.left;
    minL = Math.max(minL, cabRight + 6);
  }
  if (minL > maxL) {
    minL = pad;
    maxL = Math.max(pad, w - foodW - pad);
  }
  return {
    left: Math.max(minL, Math.min(maxL, left)),
    bottom: Math.max(minB, Math.min(maxB, bottom))
  };
}

function hutDefaultFoodPos() {
  const floor = document.querySelector("#view-hut .hut-floor");
  const slot = hutFoxSlotEl();
  if (!floor || !slot) return hutFloorFoodClamp(floor ? floor.clientWidth * 0.5 : 200, 18);
  const floorRect = floor.getBoundingClientRect();
  const slotRect = slot.getBoundingClientRect();
  const beside = hutWanderDir >= 0 ? 18 : -(32 + 18);
  const left = slotRect.left - floorRect.left + slotRect.width / 2 + beside;
  const bottom = Math.max(10, floorRect.bottom - slotRect.bottom + 8);
  return hutFloorFoodClamp(left, bottom);
}

function clearHutFloorFoodTimer(item) {
  if (item && item.timer) {
    window.clearTimeout(item.timer);
    item.timer = 0;
  }
}

function armHutFloorFoodTimer(item) {
  clearHutFloorFoodTimer(item);
  if (!item || item.eating || item.dragging) return;
  item.timer = window.setTimeout(function () {
    item.timer = 0;
    returnHutFloorFood(item, true);
  }, HUT_FOOD_IDLE_MS);
}

function pauseHutFloorFoodTimers() {
  hutFloorFoods.forEach(function (item) {
    if (!item.dragging) clearHutFloorFoodTimer(item);
  });
}

function resumeHutFloorFoodTimers() {
  hutFloorFoods.forEach(function (item) {
    if (!item.dragging && !item.eating) armHutFloorFoodTimer(item);
  });
}

function hutFoodById(id) {
  return HUT_SHOP_FOODS.filter(function (food) { return food.id === id; })[0] || null;
}

function returnHutFloorFood(item, showHint) {
  if (!item || item.eating) return;
  clearHutFloorFoodTimer(item);
  if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
  hutFloorFoods = hutFloorFoods.filter(function (other) { return other !== item; });
  hutInventory[item.id] = (hutInventory[item.id] || 0) + 1;
  saveHutInventory();
  renderHutShopFoods();
  renderHutPackFoods();
  if (showHint) {
    const name = item.name || "食物";
    showHutRoomHint(name + "收回背包了。拖到看山身边才能喂。");
  }
}

function dropHutFloorFood(id) {
  const food = hutFoodById(id);
  const layer = $("hut-floor-foods");
  if (!food || !layer) return;
  hutFloorFoodSeq += 1;
  const token = "floor-food-" + hutFloorFoodSeq;
  const pos = hutDefaultFoodPos();
  const el = document.createElement("button");
  el.type = "button";
  el.className = "hut-floor-food";
  el.id = token;
  el.setAttribute("data-floor-food", id);
  el.setAttribute("aria-label", food.name);
  el.style.left = pos.left + "px";
  el.style.bottom = pos.bottom + "px";
  const img = document.createElement("img");
  img.src = food.src;
  img.alt = "";
  img.width = 32;
  img.height = 32;
  img.draggable = false;
  el.appendChild(img);
  layer.appendChild(el);
  const item = {
    token: token,
    id: food.id,
    name: food.name,
    src: food.src,
    intimacy: food.intimacy,
    el: el,
    left: pos.left,
    bottom: pos.bottom,
    timer: 0,
    dragging: false,
    eating: false
  };
  hutFloorFoods.push(item);
  if (!prefersUiMotionReduce()) {
    el.animate(
      [
        { transform: "translateY(-10px)", opacity: 0.4 },
        { transform: "translateY(2px)", opacity: 1, offset: 0.7 },
        { transform: "translateY(0)", opacity: 1 }
      ],
      { duration: 320, easing: "ease-out" }
    );
  }
  armHutFloorFoodTimer(item);
  return item;
}

function hutPointerOnFox(clientX, clientY) {
  const fox = $("hut-fox");
  if (!fox) return false;
  const rect = fox.getBoundingClientRect();
  const pad = 8;
  return clientX >= rect.left - pad
    && clientX <= rect.right + pad
    && clientY >= rect.top - pad
    && clientY <= rect.bottom + pad;
}

function setHutFloorFoodPos(item, left, bottom, settle) {
  const next = hutFloorFoodClamp(left, bottom);
  item.left = next.left;
  item.bottom = next.bottom;
  if (!item.el) return;
  item.el.style.left = next.left + "px";
  item.el.style.bottom = next.bottom + "px";
  if (settle && !prefersUiMotionReduce()) {
    item.el.animate(
      [
        { transform: "translateY(-6px)" },
        { transform: "translateY(1px)", offset: 0.7 },
        { transform: "translateY(0)" }
      ],
      { duration: 180, easing: "ease-out" }
    );
  }
}

function onHutFloorFoodPointerDown(event) {
  const el = event.target.closest && event.target.closest(".hut-floor-food");
  if (!el || hutEating) return;
  const item = hutFloorFoods.filter(function (row) { return row.el === el; })[0];
  if (!item || item.eating) return;
  event.preventDefault();
  event.stopPropagation();
  clearHutFloorFoodTimer(item);
  item.dragging = true;
  el.classList.add("is-dragging");
  const floor = hutFloorRect();
  hutFloorFoodDrag = {
    item: item,
    offsetX: event.clientX - el.getBoundingClientRect().left,
    offsetY: floor ? floor.bottom - event.clientY - item.bottom : 0
  };
  try { el.setPointerCapture(event.pointerId); } catch (err) {}
}

function onHutFloorFoodPointerMove(event) {
  if (!hutFloorFoodDrag) return;
  const item = hutFloorFoodDrag.item;
  const floor = hutFloorRect();
  if (!item || !floor) return;
  event.preventDefault();
  const left = event.clientX - floor.left - hutFloorFoodDrag.offsetX;
  const bottom = floor.bottom - event.clientY - hutFloorFoodDrag.offsetY;
  setHutFloorFoodPos(item, left, bottom, false);
}

function onHutFloorFoodPointerUp(event) {
  if (!hutFloorFoodDrag) return;
  const item = hutFloorFoodDrag.item;
  const drag = hutFloorFoodDrag;
  hutFloorFoodDrag = null;
  if (!item) return;
  item.dragging = false;
  if (item.el) {
    item.el.classList.remove("is-dragging");
    try { item.el.releasePointerCapture(event.pointerId); } catch (err) {}
  }
  const floor = hutFloorRect();
  if (floor) {
    const left = event.clientX - floor.left - drag.offsetX;
    const bottom = floor.bottom - event.clientY - drag.offsetY;
    setHutFloorFoodPos(item, left, bottom, true);
  }
  if (hutPointerOnFox(event.clientX, event.clientY)) {
    eatHutFloorFood(item);
    return;
  }
  armHutFloorFoodTimer(item);
}

function showHutIntimacyPop(amount) {
  const pop = $("hut-feed-pop");
  if (!pop) return;
  pop.textContent = "+" + amount;
  pop.hidden = false;
  window.setTimeout(function () {
    pop.hidden = true;
  }, 900);
}

function sampleHutFoodColors(src, done) {
  if (hutFoodPalette[src]) {
    done(hutFoodPalette[src]);
    return;
  }
  const img = new Image();
  img.onload = function () {
    try {
      const canvas = document.createElement("canvas");
      const w = Math.max(1, img.naturalWidth || 16);
      const h = Math.max(1, img.naturalHeight || 16);
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, w, h).data;
      const colors = [];
      const seen = Object.create(null);
      for (let i = 0; i < data.length; i += 16) {
        const a = data[i + 3];
        if (a < 180) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > 245 && g > 245 && b > 245) continue;
        const key = (r >> 4) + "," + (g >> 4) + "," + (b >> 4);
        if (seen[key]) continue;
        seen[key] = 1;
        colors.push([r, g, b]);
      }
      hutFoodPalette[src] = colors.length ? colors : [[196, 92, 54], [226, 177, 74], [255, 248, 230]];
    } catch (err) {
      hutFoodPalette[src] = [[196, 92, 54], [226, 177, 74], [255, 248, 230]];
    }
    done(hutFoodPalette[src]);
  };
  img.onerror = function () {
    hutFoodPalette[src] = [[196, 92, 54], [226, 177, 74], [255, 248, 230]];
    done(hutFoodPalette[src]);
  };
  img.src = src;
}

function spawnHutCrumbs(origin, colors) {
  if (prefersUiMotionReduce()) return;
  const layer = $("hut-crumbs");
  if (!layer || !origin) return;
  const palette = colors && colors.length ? colors : [[196, 92, 54], [226, 177, 74]];
  const count = 12 + Math.floor(Math.random() * 6);
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "hut-crumb";
    const size = 3 + Math.floor(Math.random() * 4);
    const col = palette[Math.floor(Math.random() * palette.length)];
    el.style.width = size + "px";
    el.style.height = size + "px";
    el.style.background = "rgb(" + col[0] + "," + col[1] + "," + col[2] + ")";
    const crumb = {
      el: el,
      x: origin.x - size / 2,
      y: origin.y - size / 2,
      vx: (Math.random() * 2 - 1) * 160,
      vy: -80 - Math.random() * 160,
      life: 0.55 + Math.random() * 0.4,
      age: 0,
      bounced: 0,
      size: size
    };
    el.style.left = crumb.x + "px";
    el.style.top = crumb.y + "px";
    layer.appendChild(el);
    hutCrumbsLive.push(crumb);
  }
  if (!hutCrumbRaf) hutCrumbRaf = window.requestAnimationFrame(tickHutCrumbs);
}

function tickHutCrumbs(now) {
  if (!tickHutCrumbs.last) tickHutCrumbs.last = now;
  const dt = Math.min(0.04, (now - tickHutCrumbs.last) / 1000);
  tickHutCrumbs.last = now;
  const floor = document.querySelector("#view-hut .hut-floor");
  const ground = floor ? floor.clientHeight - 6 : 80;
  const next = [];
  hutCrumbsLive.forEach(function (crumb) {
    crumb.age += dt;
    crumb.vy += 620 * dt;
    crumb.x += crumb.vx * dt;
    crumb.y += crumb.vy * dt;
    if (crumb.y > ground - crumb.size && crumb.vy > 0) {
      crumb.y = ground - crumb.size;
      crumb.vy *= -0.38;
      crumb.vx *= 0.72;
      crumb.bounced += 1;
      if (crumb.bounced > 2 || Math.abs(crumb.vy) < 30) crumb.vy = 0;
    }
    const remain = 1 - crumb.age / crumb.life;
    if (remain <= 0 || !crumb.el) {
      if (crumb.el && crumb.el.parentNode) crumb.el.parentNode.removeChild(crumb.el);
      return;
    }
    crumb.el.style.left = crumb.x + "px";
    crumb.el.style.top = crumb.y + "px";
    crumb.el.style.opacity = String(Math.max(0, remain));
    next.push(crumb);
  });
  hutCrumbsLive = next;
  if (hutCrumbsLive.length) {
    hutCrumbRaf = window.requestAnimationFrame(tickHutCrumbs);
  } else {
    hutCrumbRaf = 0;
    tickHutCrumbs.last = 0;
  }
}

function finishHutEat(item) {
  if (item && item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
  hutFloorFoods = hutFloorFoods.filter(function (other) { return other !== item; });
  hutEating = false;
  hutIdleLocked = false;
  if (state.view === "hut" && !prefersUiMotionReduce()) {
    hutIdleOn = true;
    playHutBreathLoop();
    scheduleHutWanderResume();
  } else {
    setHutFoxSheet(hutAnimName("rest"), 0);
  }
  scheduleHutFedPraise();
}

function eatHutFloorFood(item) {
  if (!item || item.eating || hutEating) return;
  item.eating = true;
  hutEating = true;
  /* ★ 真正的投喂时刻在这里记。以前只有 playHutFeed 里调 markHutFed，而 playHutFeed
     早就是死代码（它依赖的 #hut-feed 层早就没了），于是 hutLastFedAt 永远是 0，
     「投喂后 N 小时不喊饿」这条规则从来没生效过，看山一直在喊「好饿啊」。 */
  markHutFed(item);
  clearHutFloorFoodTimer(item);
  stopHutWander();
  clearHutWanderResume();
  hutIdleLocked = true;
  hutInventory[item.id] = hutInventory[item.id] || 0;
  hutIntimacy += item.intimacy || 0;
  saveHutIntimacy();
  syncHutIntimacy();
  showHutIntimacyPop(item.intimacy || 0);
  const floor = hutFloorRect();
  const fox = $("hut-fox");
  if (floor && fox && item.el) {
    const foxRect = fox.getBoundingClientRect();
    const side = hutWanderDir >= 0 ? foxRect.right - floor.left + 4 : foxRect.left - floor.left - 36;
    const bottom = Math.max(10, floor.bottom - foxRect.bottom + 4);
    setHutFloorFoodPos(item, side, bottom, false);
  }
  const origin = { x: item.left + 16, y: (floor ? floor.height : 120) - item.bottom - 16 };
  const chew = function (colors) {
    if (!prefersUiMotionReduce()) spawnHutCrumbs(origin, colors);
    if (item.el && !prefersUiMotionReduce()) {
      item.el.classList.add("is-eating");
      item.el.animate(
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(0.72)", opacity: 1, offset: 0.35 },
          { transform: "scale(0.4)", opacity: 0.7, offset: 0.7 },
          { transform: "scale(0.15)", opacity: 0 }
        ],
        { duration: 720, easing: "ease-in", fill: "forwards" }
      );
    }
    /* 必须走 hutAnimName("jump")：佩戴整身形象时它返回 skin-*-jump，
       否则会播未佩戴的原生跳跃帧，看山会在吃到东西后「脱掉衣服」跳一下。 */
    const jumpName = hutAnimName("jump");
    if (!prefersUiMotionReduce() && HUT_ANIMS[jumpName]) {
      playHutSheet(jumpName, {
        loop: false,
        onDone: function () {
          window.setTimeout(function () { finishHutEat(item); }, 80);
        }
      });
    } else {
      window.setTimeout(function () { finishHutEat(item); }, prefersUiMotionReduce() ? 200 : 760);
    }
  };
  sampleHutFoodColors(item.src, chew);
}

function kwDragBoundsRect() {
  const block = document.querySelector("#view-results .query-block") || $("kw-bar");
  const view = $("view-results");
  if (!block) return null;
  const rect = block.getBoundingClientRect();
  const pad = 20;
  let left = rect.left - pad;
  let top = rect.top - pad;
  let right = rect.right + pad;
  let bottom = rect.bottom + pad;
  if (view) {
    const box = view.getBoundingClientRect();
    left = Math.max(left, box.left + 8);
    top = Math.max(top, box.top + 8);
    right = Math.min(right, box.right - 8);
    bottom = Math.min(bottom, box.bottom - 8);
  }
  left = Math.max(8, left);
  top = Math.max(8, top);
  right = Math.min(window.innerWidth - 8, right);
  bottom = Math.min(window.innerHeight - 8, bottom);
  if (right - left < 40 || bottom - top < 24) return null;
  return { left: left, top: top, right: right, bottom: bottom };
}

function lockKwDragScroll() {
  if (hutKwScrollLock) return;
  const block = function (event) {
    if (!kwDrag || !kwDrag.ghost) return;
    event.preventDefault();
  };
  window.addEventListener("wheel", block, { passive: false, capture: true });
  window.addEventListener("touchmove", block, { passive: false, capture: true });
  hutKwScrollLock = block;
  document.documentElement.classList.add("is-kw-dragging");
}

function unlockKwDragScroll() {
  if (!hutKwScrollLock) return;
  window.removeEventListener("wheel", hutKwScrollLock, { capture: true });
  window.removeEventListener("touchmove", hutKwScrollLock, { capture: true });
  hutKwScrollLock = null;
  document.documentElement.classList.remove("is-kw-dragging");
}

function bumpKwGhost(hitX, hitY) {
  if (!kwDrag || !kwDrag.ghost || prefersUiMotionReduce()) return;
  const ghost = kwDrag.ghost;
  const sx = hitX ? 0.86 : 1;
  const sy = hitY ? 0.86 : 1;
  ghost.getAnimations().forEach(function (anim) {
    if (anim.effect && String(anim.effect.target || anim) && anim._kwBump) {
      try { anim.cancel(); } catch (err) {}
    }
  });
  const anim = ghost.animate(
    [
      { filter: "brightness(1)" },
      { filter: "brightness(1.08)" },
      { filter: "brightness(1)" }
    ],
    { duration: 140, easing: "ease-out" }
  );
  anim._kwBump = true;
  kwDrag.bump = { sx: sx, sy: sy, until: performance.now() + 140 };
}

function bindHutShop() {
  loadHutInventory();
  loadHutIntimacy();
  loadHutGear();
  loadHutWorn();
  loadHutFedAt();
  saveHutInventory();
  renderHutShopFoods();
  renderHutPackFoods();
  renderHutGearAll();
  applyHutWornLook();
  applyPetWornLook();
  startHutMoodLoop();
  syncHutCoins();
  syncHutIntimacy();
  preloadHutIdleFrames();
  loadHutWeatherSpoke();
  ensureHkWeather();
  const fox = $("hut-fox");
  if (fox) fox.addEventListener("click", function (event) {
    event.preventDefault();
    event.stopPropagation();
    onHutFoxClick();
  });
  const floorFoods = $("hut-floor-foods");
  if (floorFoods && floorFoods.dataset.bound !== "1") {
    floorFoods.dataset.bound = "1";
    floorFoods.addEventListener("pointerdown", onHutFloorFoodPointerDown);
    floorFoods.addEventListener("pointermove", onHutFloorFoodPointerMove);
    floorFoods.addEventListener("pointerup", onHutFloorFoodPointerUp);
    floorFoods.addEventListener("pointercancel", onHutFloorFoodPointerUp);
  }
  const openBtn = $("hut-shop-open");
  if (openBtn) openBtn.addEventListener("click", function (event) {
    event.preventDefault();
    event.stopPropagation();
    openHutShop();
  });
  const closeBtn = $("hut-shop-close");
  if (closeBtn) closeBtn.addEventListener("click", function (event) {
    event.preventDefault();
    closeHutShop();
  });
  const backdrop = $("hut-shop-backdrop");
  if (backdrop) backdrop.addEventListener("click", function () {
    closeHutShop();
  });
  document.querySelectorAll("#hut-shop .hut-shop-tab").forEach((tab) => {
    tab.addEventListener("click", function () {
      showHutShopTab(tab.getAttribute("data-shop-tab"));
    });
  });
  const grid = $("hut-shop-food-grid");
  if (grid) grid.addEventListener("click", function (event) {
    const buy = event.target.closest("[data-shop-buy]");
    if (buy) {
      event.preventDefault();
      buyHutShopFood(buy.getAttribute("data-shop-buy"));
      return;
    }
    const feed = event.target.closest("[data-shop-feed]");
    if (feed) {
      event.preventDefault();
      feedHutFood(feed.getAttribute("data-shop-feed"));
    }
  });
  const packOpen = $("hut-pack-open");
  if (packOpen) packOpen.addEventListener("click", function (event) {
    event.preventDefault();
    event.stopPropagation();
    openHutPack();
  });
  const packClose = $("hut-pack-close");
  if (packClose) packClose.addEventListener("click", function (event) {
    event.preventDefault();
    closeHutPack();
  });
  const packBack = $("hut-pack-backdrop");
  if (packBack) packBack.addEventListener("click", function () {
    closeHutPack();
  });
  document.querySelectorAll("#hut-pack .hut-shop-tab").forEach((tab) => {
    tab.addEventListener("click", function () {
      showHutPackTab(tab.getAttribute("data-pack-tab"));
    });
  });
  const packGrid = $("hut-pack-food-grid");
  if (packGrid) packGrid.addEventListener("click", function (event) {
    const feed = event.target.closest("[data-shop-feed]");
    if (!feed) return;
    event.preventDefault();
    feedHutFood(feed.getAttribute("data-shop-feed"));
  });
  /* 形象 / 交通工具：商城兑换、背包佩戴 */
  ["hut-shop-skin-grid", "hut-shop-ride-grid"].forEach(function (id) {
    const el = $(id);
    if (!el) return;
    el.addEventListener("click", function (event) {
      const btn = event.target.closest("[data-gear-buy]");
      if (!btn) return;
      event.preventDefault();
      const parts = btn.getAttribute("data-gear-buy").split(":");
      buyHutGear(parts[0], parts[1]);
    });
  });
  ["hut-pack-skin-grid", "hut-pack-ride-grid"].forEach(function (id) {
    const el = $(id);
    if (!el) return;
    el.addEventListener("click", function (event) {
      const btn = event.target.closest("[data-gear-wear]");
      if (!btn) return;
      event.preventDefault();
      const parts = btn.getAttribute("data-gear-wear").split(":");
      equipHutWear(parts[0], parts[1]);
    });
  });
  const wearOk = $("hut-wear-confirm-ok");
  if (wearOk) wearOk.addEventListener("click", function (event) {
    event.preventDefault();
    confirmHutWearChange();
  });
  const wearCancel = $("hut-wear-confirm-cancel");
  if (wearCancel) wearCancel.addEventListener("click", function (event) {
    event.preventDefault();
    closeHutWearConfirm();
  });
}

function debateWheelScroller(start) {
  const modal = typeof debateModal === "function" ? debateModal() : $("debate-modal");
  if (!modal || modal.hidden) return null;
  if (start && modal.contains(start)) return null;
  return modal.querySelector(".ds-chat-log, .ds-msgs, .dm-panel, .ds-stage") || modal;
}

function openAccountReveal() {
  if (isArcadeTheme()) {
    openAccountGlitch();
    return;
  }
  const origin = accountRevealOrigin();
  const account = $("view-account");
  if (!origin || !account) {
    showView("account", { skipReveal: true });
    return;
  }
  cancelAccountReveal(false);
  const seq = navSeq;
  const fromView = rememberAccountFrom(state.view);
  syncAccountBackLabel();
  const prev = document.querySelector('.view[data-view="' + fromView + '"]');
  const radius = accountRevealRadius(origin.x, origin.y);
  if (prev) {
    prev.classList.add("is-under-reveal");
    prev.classList.remove("is-leaving", "is-expand-enter");
  }
  account.classList.add("is-active", "is-reveal");
  account.classList.remove("is-leaving", "is-under-expand", "is-under-reveal", "is-expand-enter");
  /* 行内先写**终值**，动画只负责播「从 0 长到 radius」的过程。
     这样任何一次 cancel（新导航插进来、组件被销毁）之后，元素落回的是「完整可见」，
     而不是停在起点 circle(0px) 上变成整屏空白。 */
  applyAccountClip(account, origin.x, origin.y, radius);
  const items = accountRevealItems();
  items.forEach((el) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.classList.add("is-reveal-item");
  });
  state.view = "account";
  setBubble(bubbleForView("account"));
  closePetMenu();
  closePetMood();
  onPetViewChange("account");
  document.querySelectorAll(".view").forEach((el) => {
    el.inert = el.dataset.view !== "account";
  });
  const anim = account.animate(
    [
      { clipPath: "circle(0px at " + origin.x + "px " + origin.y + "px)" },
      { clipPath: "circle(" + radius + "px at " + origin.x + "px " + origin.y + "px)" },
    ],
    { duration: REVEAL_MS, easing: REVEAL_EASE, fill: "forwards" },
  );
  accountReveal = { x: origin.x, y: origin.y, r: radius, anim, fromView };
  const itemDelay = REVEAL_MS * 0.85;
  items.forEach((el, i) => {
    const itemAnim = el.animate(
      [
        { opacity: 0, transform: "translateY(14px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      {
        duration: 420,
        delay: itemDelay + i * REVEAL_ITEM_STAGGER,
        easing: "ease-out",
        fill: "both",
      },
    );
    const clear = function () {
      try { itemAnim.cancel(); } catch (err) {}
      el.classList.remove("is-reveal-item");
      el.style.opacity = "";
      el.style.transform = "";
    };
    itemAnim.finished.then(clear).catch(clear);
  });
  anim.finished.then(function () {
    if (!accountReveal || accountReveal.anim !== anim) return;
    /* 播完就收掉动画，只留行内终值。留着 fill:"forwards" 的动画，下一次
       currentAccountClipRadius 读到的是动画值而不是行内值，容易读到过期的圆。 */
    try { anim.cancel(); } catch (err) {}
    account.style.clipPath = "none";
    if (seq !== navSeq) return;
    setSurface("account");
  }).catch(function () {});
}

function closeAccountReveal(name, opts) {
  if (isArcadeTheme() || (accountReveal && accountReveal.kind === "glitch")) {
    closeAccountGlitch(name, opts);
    return;
  }
  const account = $("view-account");
  const dest = name || "results";
  if (!account) {
    showView(dest, Object.assign({}, opts || {}, { skipReveal: true }));
    return;
  }
  const saved = accountReveal;
  const seq = navSeq;
  const origin = saved && saved.x != null
    ? { x: saved.x, y: saved.y, r: saved.r }
    : (accountRevealOrigin() || { x: window.innerWidth - 48, y: 28 });
  if (origin.r == null) origin.r = accountRevealRadius(origin.x, origin.y);
  const fromView = (saved && saved.fromView) || "results";
  /* ★ 顺序很关键：先 cancel 上一次的裁切动画，再读「当前半径」。
     fill:"forwards" 的终值会盖住行内样式 —— 如果上一次收尾的动画正停在 circle(0px)，
     这里就会读到一个 0，然后拿它当起点生成 0 → 0 的动画，把 circle(0px) 钉成新终值，
     账户页从此永久隐身（用户看到的纯背景空白页就是这么来的）。 */
  if (saved && saved.anim) {
    try { saved.anim.cancel(); } catch (err) {}
  }
  cancelClipAnims(account);
  let startR = currentAccountClipRadius(account, origin.r);
  if (!(startR > 0.5)) startR = origin.r;
  clearAccountRevealItems();
  showRevealUnderlay(dest);
  account.classList.add("is-reveal", "is-reveal-out", "is-active");
  applyAccountClip(account, origin.x, origin.y, startR);
  const anim = account.animate(
    [
      { clipPath: "circle(" + startR + "px at " + origin.x + "px " + origin.y + "px)" },
      { clipPath: "circle(0px at " + origin.x + "px " + origin.y + "px)" },
    ],
    { duration: REVEAL_MS, easing: REVEAL_EASE, fill: "forwards" },
  );
  accountReveal = { x: origin.x, y: origin.y, r: origin.r, anim, fromView, closing: true };
  const finish = function () {
    /* 统一的三件套清理：cancel 本次动画 → cancel 元素上其余裁切动画 → 清行内。
       少了任何一步，fill:"forwards" 的终值 circle(0px) 都会留下来，账户页就永久隐身。 */
    const purge = function () {
      try { anim.cancel(); } catch (err) {}
      cancelClipAnims(account);
      account.style.clipPath = "";
      account.style.removeProperty("clip-path");
    };
    /* 收尾已经过期（用户在这 560ms 里又切去别的视图了）：不要动视图状态，
       但**必须把这次动画自己挂着的裁切收掉** —— fill:"forwards" 的终值是 circle(0px)，
       直接 return 会把账户页永久钉在「裁成 0」上，下次进来就是纯背景空白页。 */
    if (seq !== navSeq) {
      purge();
      account.classList.remove("is-reveal", "is-reveal-out");
      if (state.view !== "account") account.classList.remove("is-active");
      return;
    }
    if (accountReveal && accountReveal.anim === anim) accountReveal = null;
    account.classList.remove("is-active", "is-reveal", "is-reveal-out", "is-leaving");
    purge();
    state.view = dest;
    setSurface(dest);
    setBubble(bubbleForView(dest));
    closePetMenu();
    closePetMood();
    onPetViewChange(dest);
    const stay = document.querySelector('.view[data-view="' + dest + '"]');
    if (stay) {
      stay.classList.add("is-active");
      stay.classList.remove("is-under-reveal", "is-leaving", "is-expand-enter");
    }
    finishAccountUnderlay();
    document.querySelectorAll(".view").forEach((el) => {
      el.inert = el.dataset.view !== dest;
    });
    if (dest === "results") {
      syncRankKeywords(state.query);
      renderKwBar();
    }
  };
  anim.finished.then(finish).catch(finish);
}

function openAccountGlitch() {
  const origin = accountRevealOrigin();
  const account = $("view-account");
  if (!account) {
    showView("account", { skipReveal: true });
    return;
  }
  cancelAccountReveal(false);
  const fromView = rememberAccountFrom(state.view);
  syncAccountBackLabel();
  let session = null;
  function settleTearOpen() {
    if (!session || accountReveal !== session || session.settled) return;
    session.settled = true;
    try {
      account.getAnimations().forEach((anim) => {
        try { anim.cancel(); } catch (err) {}
      });
    } catch (err) {}
    account.style.clipPath = "";
    account.style.removeProperty("clip-path");
    account.classList.add("is-active", "is-reveal");
    account.classList.remove("is-arcade-glitch-view", "is-reveal-out", "is-leaving");
    document.documentElement.classList.add("is-arcade-account-open");
    clearArcadeGlitch(false);
    setSurface("account");
    accountReveal = {
      kind: "tear",
      anim: null,
      fx: [],
      fromView: fromView,
      x: session.x,
      y: session.y,
    };
  }
  startArcadeAccountTear({ closing: false, onDone: settleTearOpen });
  const prev = document.querySelector('.view[data-view="' + fromView + '"]');
  if (prev) {
    prev.classList.add("is-under-reveal");
    prev.classList.remove("is-leaving", "is-expand-enter");
  }
  account.classList.add("is-active", "is-reveal");
  account.classList.remove("is-leaving", "is-under-expand", "is-under-reveal", "is-expand-enter", "is-reveal-out", "is-arcade-glitch-view");
  account.style.clipPath = "";
  account.style.removeProperty("clip-path");
  void account.offsetWidth;
  state.view = "account";
  setBubble(bubbleForView("account"));
  closePetMenu();
  closePetMood();
  onPetViewChange("account");
  document.querySelectorAll(".view").forEach((el) => {
    el.inert = el.dataset.view !== "account";
  });
  session = {
    kind: "tear",
    anim: null,
    fx: [],
    fromView: fromView,
    x: origin ? origin.x : 0,
    y: origin ? origin.y : 0,
    settled: false,
  };
  accountReveal = session;
  session.failSafeTimer = window.setTimeout(settleTearOpen, ARCADE_TEAR_MS + 80);
}

function closeAccountGlitch(name, opts) {
  const account = $("view-account");
  const dest = name || "results";
  if (!account) {
    showView(dest, Object.assign({}, opts || {}, { skipReveal: true }));
    return;
  }
  const saved = accountReveal;
  const fromView = (saved && saved.fromView) || "results";
  if (saved && saved.blockTimer) window.clearTimeout(saved.blockTimer);
  if (saved && saved.waveTimer) window.clearTimeout(saved.waveTimer);
  if (saved && saved.settleTimer) window.clearTimeout(saved.settleTimer);
  if (saved && saved.failSafeTimer) window.clearTimeout(saved.failSafeTimer);
  if (saved && saved.anim) {
    try { saved.anim.cancel(); } catch (err) {}
  }
  if (saved && saved.fx) {
    saved.fx.forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
  }
  clearAccountRevealItems();
  document.documentElement.classList.remove("is-arcade-account-open");
  showRevealUnderlay(dest);
  account.classList.add("is-reveal", "is-reveal-out", "is-active");
  account.classList.remove("is-arcade-glitch-view");
  account.style.clipPath = "";
  account.style.removeProperty("clip-path");
  void account.offsetWidth;
  const session = {
    kind: "tear",
    anim: null,
    fx: [],
    fromView: fromView,
    closing: true,
    settled: false,
  };
  accountReveal = session;
  const finish = function () {
    if (accountReveal !== session || session.settled) return;
    session.settled = true;
    account.classList.remove("is-active", "is-reveal", "is-reveal-out", "is-leaving", "is-arcade-glitch-view");
    account.style.clipPath = "";
    account.style.visibility = "";
    account.style.removeProperty("clip-path");
    clearArcadeGlitch(false);
    state.view = dest;
    setSurface(dest);
    setBubble(bubbleForView(dest));
    closePetMenu();
    closePetMood();
    onPetViewChange(dest);
    const stay = document.querySelector('.view[data-view="' + dest + '"]');
    if (stay) {
      stay.classList.add("is-active");
      stay.classList.remove("is-under-reveal", "is-leaving", "is-expand-enter");
    }
    finishAccountUnderlay();
    document.querySelectorAll(".view").forEach((el) => {
      el.inert = el.dataset.view !== dest;
    });
    if (dest === "results") {
      syncRankKeywords(state.query);
      renderKwBar();
    }
  };
  startArcadeAccountTear({ closing: true, destView: dest, onDone: finish });
  account.style.visibility = "hidden";
  session.failSafeTimer = window.setTimeout(finish, ARCADE_TEAR_MS + 80);
}

function clearArcadeGlitch(keepLayer) {
  const root = document.documentElement;
  root.classList.remove("is-arcade-glitch", "is-arcade-glitch-burst", "is-arcade-glitch-out");
  document.body.classList.remove("is-arcade-glitch", "is-arcade-glitch-burst", "is-arcade-glitch-out");
  if (accountReveal) {
    if (accountReveal.blockTimer) window.clearTimeout(accountReveal.blockTimer);
    if (accountReveal.waveTimer) window.clearTimeout(accountReveal.waveTimer);
    if (accountReveal.settleTimer) window.clearTimeout(accountReveal.settleTimer);
    if (accountReveal.failSafeTimer) window.clearTimeout(accountReveal.failSafeTimer);
    if (accountReveal.fx) {
      accountReveal.fx.forEach((anim) => {
        try { anim.cancel(); } catch (err) {}
      });
    }
  }
  const layer = document.getElementById("zhtan-arcade-glitch");
  if (layer && !keepLayer) layer.remove();
  if (!keepLayer && !arcadeTear) cancelArcadeAccountTear();
}

function arcadeGlitchLayer() {
  let layer = document.getElementById("zhtan-arcade-glitch");
  if (layer) return layer;
  layer = document.createElement("div");
  layer.id = "zhtan-arcade-glitch";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = '<div class="zhtan-glitch-noise"></div>'
    + '<div class="zhtan-glitch-scan"></div>'
    + '<div class="zhtan-glitch-rgb"></div>'
    + '<div class="zhtan-glitch-blocks"></div>'
    + '<div class="zhtan-glitch-wave"></div>';
  document.body.appendChild(layer);
  return layer;
}

function spawnArcadeGlitchBlocks(layer) {
  const holder = layer && layer.querySelector(".zhtan-glitch-blocks");
  if (!holder) return;
  holder.replaceChildren();
  const colors = ["#00F0FF", "#FF2BD6", "#FFE600", "#2F6BFF", "#E8F0FF"];
  const w = window.innerWidth || 0;
  const h = window.innerHeight || 0;
  const count = ARCADE_GLITCH_BLOCKS;
  let sliceCount = 0;
  for (let i = 0; i < count; i += 1) {
    const el = document.createElement("span");
    const slice = sliceCount < 2 && Math.random() < 0.1;
    if (slice) sliceCount += 1;
    let bw;
    let bh;
    let x;
    let y;
    if (slice) {
      bw = w;
      bh = (1 + Math.floor(Math.random() * 4)) * 8;
      x = 0;
      y = Math.floor(Math.random() * Math.max(8, h - bh) / 8) * 8;
    } else {
      bw = (3 + Math.floor(Math.random() * 10)) * 8;
      bh = (1 + Math.floor(Math.random() * 4)) * 8;
      x = Math.floor(Math.random() * Math.max(8, w - bw) / 8) * 8;
      y = Math.floor(Math.random() * Math.max(8, h - bh) / 8) * 8;
    }
    const color = colors[i % colors.length];
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.width = bw + "px";
    el.style.height = bh + "px";
    el.style.background = color;
    el.style.color = color;
    el.style.animationDelay = Math.floor(Math.random() * 80) + "ms";
    holder.appendChild(el);
  }
}

function startArcadeGlitchBlocks(layer, session) {
  const tick = function () {
    if (accountReveal !== session) return;
    spawnArcadeGlitchBlocks(layer);
    session.blockTimer = window.setTimeout(tick, 120);
  };
  tick();
}

function applyAccountWaveClip(el, hiddenPercent) {
  el.style.clipPath = "inset(0% 0% " + Math.max(0, Math.min(100, hiddenPercent)) + "% 0%)";
}

function playAccountItemGlitch(delayMs) {
  const items = accountRevealItems();
  items.forEach((el, i) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.classList.add("is-reveal-item");
    const itemAnim = el.animate(
      [
        { opacity: 0, transform: "translate(12px, 0)" },
        { opacity: 1, transform: "translate(-4px, 0)", offset: 0.62 },
        { opacity: 1, transform: "translate(0, 0)" },
      ],
      {
        duration: 320,
        delay: delayMs + i * REVEAL_ITEM_STAGGER,
        easing: "steps(3, end)",
        fill: "both",
      },
    );
    const clear = function () {
      try { itemAnim.cancel(); } catch (err) {}
      el.classList.remove("is-reveal-item");
      el.style.opacity = "";
      el.style.transform = "";
    };
    itemAnim.finished.then(clear).catch(clear);
  });
}


function showView(name, opts) {
  /* 先把导航序号推进，再把「小屋遮罩」对齐到目标视图。
     这两件事必须放在所有 return 之前：下面每个分支都会 return（问卷未完成、
     同视图、小屋/账户的圆形展开…），漏掉任何一个，is-hut-open 就会停在上一次的值，
     把账户页整块 visibility:hidden 掉。 */
  navSeq += 1;
  setHutCoverOpen(name === "hut");
  if (name !== "results" && kwDrag) finishKwSort(false);
  if ((name === "results" || name === "workbench") && !questionnaireFlow?.complete) {
    if (state.view !== "questionnaire") void startQuestionnaire(state.query);
    return;
  }
  // 离开工作台即视为「连续阅读」中断，宝箱重新计时
  if (name !== "workbench") disarmArcadeChest();
  if (name === state.view) {
    setSurface(name);
    return;
  }
  if (name === "account" && state.view !== "account") {
    rememberAccountFrom(state.view);
    syncAccountBackLabel();
    void refreshZhihuStatus({ quiet: true }).then(() => {
      if (state.zhihuUser) return refreshZhihuFavlists();
      renderZhihuAccountChrome();
      renderZhihuFavlists();
      return null;
    });
  }
  /* 目标视图可能还挂着上一次「圆形展开」的残留：is-reveal 让它变成 position:fixed 的整层，
     clipPath 停在 circle(0px) 则整页看不见（账户页最容易被这么搞成空白）。
     进新视图前先清掉这两样；下面各个展开分支会按需要重新加。 */
  const targetView = document.querySelector('.view[data-view="' + name + '"]');
  if (targetView) {
    /* ★ 光清行内样式不够：fill:"forwards" 的裁切动画终值优先级高于行内，
       只清 style.clipPath 的话元素会一直停在 circle(0px)（账户页最容易被这么搞成空白）。
       必须把这个元素上的裁切动画一并 cancel。 */
    cancelClipAnims(targetView);
    targetView.classList.remove("is-reveal", "is-reveal-out", "is-arcade-glitch-view");
    targetView.style.clipPath = "";
    targetView.style.removeProperty("clip-path");
  }
  if (arcadeTear && !arcadeTear.settled) {
    const stay = arcadeTear.destView || (arcadeTear.closing ? "results" : "account");
    if (name !== stay) cancelArcadeAccountTear();
  }
  if (!(opts && opts.skipReveal)) {
    if (name === "hut" && canAccountReveal()) {
      openHutReveal();
      return;
    }
    if (state.view === "hut" && canAccountReveal()) {
      closeHutReveal(name, opts);
      return;
    }
    if (name === "account" && canAccountReveal()) {
      openAccountReveal();
      return;
    }
    if (state.view === "account" && canAccountReveal()) {
      closeAccountReveal(name, opts);
      return;
    }
  }
  if (isArcadeSharedElementRunning() && !(opts && opts.sharedFrom)) {
    cancelArcadeSharedElement();
  }
  if (arcadeSnow || arcadeDissolve) {
    cancelArcadePixelDissolve();
  }
  if (name === "results" && state.view === "workbench" && !(opts && (opts.skipExpand || opts.sharedFrom || opts.expandFrom || opts.holdExpand))) {
    if (expandMotion) return;
    if (playCollapseFromWorkbench(opts)) return;
  }
  const expand = opts && opts.expandFrom;
  const holdExpand = opts && opts.holdExpand;
  const shared = opts && opts.sharedFrom;
  if (!(opts && opts.skipDissolve) && !expand && !shared && !holdExpand && canArcadePixelDissolve(state.view, name)) {
    opts = Object.assign({}, opts || {}, { instant: true });
  }
  const instant = opts && opts.instant;
  const next = document.querySelector(`.view[data-view="${name}"]`);
  const prev = document.querySelector(`.view[data-view="${state.view}"]`);
  if (!next) return;
  /* 走无转场分支进小屋时，先把上次退出留下的裁切动画清掉，否则整屏空白。 */
  if (name === "hut") resetHutRevealClip(next);

  if (!expand && !holdExpand) cancelExpandToWorkbench();
  if (!shared) cancelArcadeSharedElement();
  if (!(opts && opts.skipReveal)) cancelAccountReveal(false);
  const keepUnder = expand || shared || holdExpand;
  if (prev) {
    prev.classList.remove("is-active", "is-expand-enter");
    prev.classList.toggle("is-under-expand", !!keepUnder);
    if (instant) {
      prev.classList.remove("is-leaving", "is-under-reveal");
    } else if (!keepUnder) prev.classList.add("is-leaving");
    else prev.classList.remove("is-leaving");
  }
  if (instant) {
    next.style.transition = "none";
    next.classList.add("is-active");
    void next.offsetWidth;
    next.style.transition = "";
  } else {
    next.classList.add("is-active");
  }
  next.classList.remove("is-leaving", "is-under-expand", "is-under-reveal");
  next.classList.toggle("is-expand-enter", !!expand);
  state.view = name;
  if (name !== "results") clearArcadeBayerHovers();
  if (name === "workbench") {
    if (!(opts && (opts.skipDissolve || opts.expandFrom || opts.skipTitleType)) && !isArcadePixelDissolveRunning() && !isArcadeSharedElementRunning() && !expandMotion) startPendingArcadeTitleType();
  } else {
    cancelArcadeTitleType(true);
  }
  setSurface(name);
  if (name === "results") {
    syncRankKeywords(state.query);
    renderKwBar();
    revealQueryTitle(state.query, true);
    revealBrandChars(true);
    if (!(opts && opts.skipCascade)) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          window.setTimeout(() => playResultsEnterCascade(true), 80);
        });
      });
    }
  }
  setBubble(bubbleForView(name));
  closePetMenu();
  closePetMood();
  onPetViewChange(name);
  syncHutLive(name);
  document.querySelectorAll(".view").forEach((el) => {
    el.inert = el.dataset.view !== name;
  });

  clearTimeout(viewTimer);
  viewTimer = window.setTimeout(() => {
    document.querySelectorAll(".view.is-leaving, .view.is-under-expand, .view.is-under-reveal").forEach((el) => {
      if (expandMotion && el.classList.contains("is-size-expand")) return;
      el.classList.remove("is-leaving", "is-under-expand", "is-under-reveal");
    });
    next.classList.remove("is-expand-enter");
  }, expand || holdExpand ? EXPAND_MS : (shared ? ARCADE_SHARED_MS : (instant ? 0 : VIEW_MS)));
  if (!(opts && opts.skipScroll) && !expand) resetPageScroll();
  window.requestAnimationFrame(() => {
    syncResultsCompact();
    syncChromeHeight();
  });
}

function enterZhiTan() {
  const input = $("search-input");
  const typed = String(input ? input.value : "").trim();
  void startQuestionnaire(typed || state.query);
}

function coverAvailable() {
  return Boolean(window.ZhtanCover);
}

function playCoverIfNeeded(fromPage) {
  if (!coverAvailable()) return Promise.resolve();
  return window.ZhtanCover.play({ fromPage: !!fromPage, markSeen: true });
}

function replayCover() {
  if (!coverAvailable()) {
    showView("entry");
    return;
  }
  void window.ZhtanCover.play({ fromPage: false, markSeen: true, replay: true }).then(() => {
    enterZhiTan();
  });
}

async function enterZhiTanFromPage() {
  await playCoverIfNeeded(true);
  enterZhiTan();
}


function extensionRuntime() {
  const api = globalThis.chrome;
  return api && api.runtime && api.runtime.id ? api.runtime : null;
}

function fallbackOpenOriginal(href, keep) {
  const win = window.open(href, keep ? "_blank" : "zhtan-original");
  if (win) {
    try { win.focus(); } catch (err) { /* ignore */ }
  }
}

function openOriginalInBrowser(href, keep) {
  const safe = safeHttpUrl(href);
  if (!safe) return;
  const runtime = extensionRuntime();
  if (runtime && runtime.sendMessage) {
    try {
      runtime.sendMessage({ type: "zhtan-open-original", url: safe, keep: !!keep }, () => {
        const message = runtime.lastError && runtime.lastError.message;
        if (!message) return;
        if (/Receiving end does not exist|Extension context invalidated/i.test(message)) {
          fallbackOpenOriginal(safe, keep);
        }
      });
    } catch (err) {
      fallbackOpenOriginal(safe, keep);
    }
    return;
  }
  fallbackOpenOriginal(safe, keep);
}

function bindOriginalButton(btn, href, keep) {
  if (!btn || !href) return btn;
  btn.type = "button";
  btn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const extraKeep = event.metaKey || event.ctrlKey || event.shiftKey;
    openOriginalInBrowser(href, !!keep || extraKeep);
  });
  return btn;
}

function appendOriginalActions(parent, href, openLabel, options) {
  if (!parent || !href) return;
  const wrap = document.createElement("span");
  wrap.className = "open-origin-group";
  const openBtn = makeEl("button", "open-origin");
  setText(openBtn, openLabel || "打开原帖");
  bindOriginalButton(openBtn, href, false);
  wrap.append(openBtn);
  if (!options || options.keep !== false) {
    const keepBtn = makeEl("button", "open-origin-keep");
    setText(keepBtn, "保留上一篇");
    keepBtn.title = "不覆盖当前原帖，再开一个新标签";
    bindOriginalButton(keepBtn, href, true);
    wrap.append(keepBtn);
  }
  parent.append(wrap);
}

function openOriginal(url, event) {
  if (event) event.stopPropagation();
  const href = safeHttpUrl(url);
  if (!href) {
    if (event) event.preventDefault();
    return;
  }
  if (event && event.currentTarget && event.currentTarget.tagName === "A") return;
  const keep = !!(event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey));
  openOriginalInBrowser(href, keep);
}

function tagCounts(posts) {
  const counts = new Map();
  (posts || []).forEach((post) => {
    (post.tags || []).forEach((tag) => {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    });
  });
  return counts;
}

function deriveFiltersFromQuery(query, kind, posts) {
  const q = String(query || "");
  const counts = tagCounts(posts);
  const has = (tag) => (counts.get(tag) || 0) > 0;
  const isNews = kind === "news" || /进展|停运|暴雨|新闻|通报|最新/.test(q);
  const isFood = kind === "food" || /美食|探店|小笼|排队|避坑/.test(q);
  const isAdvice = kind === "advice" || /开店|转专业|辞职|建议/.test(q);
  const general = GENERAL_TAGS.filter((tag) => {
    if (!has(tag)) return false;
    if (tag === "事实与进展" && !isNews) return false;
    return true;
  });
  const extra = [];
  if (isNews && has("最新进展")) extra.push("最新进展");
  if (isFood && has("亲身探店")) extra.push("亲身探店");
  if (isFood && has("避坑")) extra.push("避坑");
  if (isAdvice && has("风险与代价")) extra.push("风险与代价");
  return { general, extra };
}

function planFiltersForTopic(topic) {
  if (topic && topic.filterPlan && (topic.filterPlan.general || topic.filterPlan.extra)) {
    return {
      general: Array.isArray(topic.filterPlan.general) ? topic.filterPlan.general.slice() : [],
      extra: Array.isArray(topic.filterPlan.extra) ? topic.filterPlan.extra.slice() : [],
    };
  }
  return deriveFiltersFromQuery(topic?.query || state.query, topic?.kind || state.topicKind, topic?.posts || state.posts);
}

function visibleFilterLayers() {
  const counts = tagCounts(state.posts);
  const plan = planFiltersForTopic({
    query: state.query,
    kind: state.topicKind,
    posts: state.posts,
    filterPlan: state.filterPlan,
  });
  const used = new Set();
  const take = (list) =>
    (list || []).filter((tag) => {
      if (!tag || used.has(tag) || !(counts.get(tag) > 0)) return false;
      used.add(tag);
      return true;
    });
  const general = take(plan.general);
  const extra = take(plan.extra);
  return { general, extra, all: general.concat(extra) };
}

function topicHasLivedSignal() {
  return (state.posts || []).some((post) => Number(post.experienceWeight) > 0);
}

function applyTopic(id, opts) {
  const topics = state.topics || [];
  const topic = topics.find((item) => item.id === id) || topics[0];
  if (!topic) return;
  setStanceBatch(null);
  state.topicId = topic.id;
  state.topicKind = topic.kind || "";
  state.query = topic.query || state.query;
  state.note = topic.note || state.note;
  state.filterPlan = topic.filterPlan || null;
  state.dataMode = "sample";
  state.posts = Array.isArray(topic.posts) ? topic.posts.map(decoratePostTags) : [];
  state.contrasts = Array.isArray(topic.contrasts) ? topic.contrasts : [];
  state.contrastDim = "";
  state.selectedTags.clear();
  state.preferLived = false;
  if (opts && opts.render === false) return;
  renderEntry();
  renderResults();
}

function normalizeTopic(raw, fallback) {
  const base = raw && typeof raw === "object" ? raw : {};
  const fb = fallback && typeof fallback === "object" ? fallback : {};
  return {
    id: String(base.id || fb.id || "topic"),
    kind: String(base.kind || fb.kind || ""),
    query: String(base.query || fb.query || ""),
    note: String(base.note || fb.note || ""),
    filterPlan: base.filterPlan || fb.filterPlan || null,
    contrasts: Array.isArray(base.contrasts) ? base.contrasts : Array.isArray(fb.contrasts) ? fb.contrasts : [],
    posts: Array.isArray(base.posts) ? base.posts : Array.isArray(fb.posts) ? fb.posts : [],
  };
}

function normalizeTopics(data) {
  const root = {
    id: "shop",
    kind: "advice",
    query: data.query,
    note: data.note,
    filterPlan: data.filterPlan,
    contrasts: data.contrasts,
    posts: data.posts,
  };
  if (Array.isArray(data.topics) && data.topics.length) {
    return data.topics.map((item) => normalizeTopic(item, root));
  }
  return [normalizeTopic(root)];
}

function visiblePosts(sort = state.sort) {
  let list = state.posts.slice();
  if (state.selectedTags.size) {
    list = list.filter(post => state.selectedTags.has(postCategory(post)));
  }
  if (state.savedOnly) list = list.filter(post => savedComparisons.has(comparisonKey(post)));
  if (sort === "time") {
    list.sort((a, b) => postTime(b) - postTime(a) || compareKeywordRank(a, b));
  } else if (sort === "votes") {
    list.sort((a, b) => (b.voteUpCount || 0) - (a.voteUpCount || 0) || compareKeywordRank(a, b));
  } else {
    list.sort((a, b) => (sort === "match" ? (b.matching?.match_score ?? (b.matching?.rating || 0) * 20) - (a.matching?.match_score ?? (a.matching?.rating || 0) * 20) : 0)
      || compareKeywordRank(a, b) || mixedScore(b) - mixedScore(a));
  }
  return list;
}

const contentCategories = ["事实经过", "原因分析", "责任讨论"];
function postCategory(post) {
  if (contentCategories.includes(post.category)) return post.category;
  const text = (post.tags || []).join(" ") + " " + (post.summary || "");
  if (/问责|追责|责任/.test(text)) return "责任讨论";
  return /原因|因为|分析|因素/.test(text) ? "原因分析" : "事实经过";
}
function comparisonKey(post) { return sourceKeyFromUrl(post.url) || post.contentId; }
const comparisonStore = "zhitan-result-comparisons-v1";
function loadComparisons() {
  try { const values = JSON.parse(localStorage.getItem(comparisonStore) || "[]"); return new Set(Array.isArray(values) ? values : []); }
  catch { return new Set(); }
}
let savedComparisons = loadComparisons();
window.addEventListener("storage", event => {
  if (event.key !== comparisonStore) return;
  savedComparisons = loadComparisons();
  if (state.view === "results") renderResults();
});
function toggleComparison(post) {
  const key = comparisonKey(post);
  if (savedComparisons.has(key)) savedComparisons.delete(key);
  else savedComparisons.add(key);
  try { localStorage.setItem(comparisonStore, JSON.stringify([...savedComparisons])); } catch {}
  renderResults();
}
function toggleTag(tag) {
  const clear = !tag || state.selectedTags.has(tag);
  state.selectedTags.clear();
  if (!clear) state.selectedTags.add(tag);
  renderResults();
}

function renderEntry() {
  $("entry-query").textContent = state.query;
  const input = $("search-input");
  if (input) input.value = state.query;
  renderEntryFollow();
  const hits = $("entry-hits");
  hits.replaceChildren();
  if (!(state.posts || []).length) {
    const empty = makeEl("p", "zhihu-empty");
    setText(empty, state.dataMode === "official" ? "没有找到相关结果。" : "没有找到示意回答。");
    hits.append(empty);
    return;
  }
  state.posts.forEach((post) => {
    const hi = extractHighlights(state.query, post);
    const article = makeEl("article", "zhihu-card");
    const author = makeEl("div", "zhihu-author");
    const avatar = makeEl("span", "zhihu-avatar");
    avatar.style.background = avatarColor(post.authorName);
    setText(avatar, String(post.authorName || "示").slice(-1));
    const name = makeEl("span");
    setText(name, post.authorName || "");
    author.append(avatar, name);
    const excerpt = makeEl("p", "zhihu-excerpt");
    setHighlighted(excerpt, hi.snippet || post.headline || post.title || "", hi.keywords);
    const meta = makeEl("p", "zhihu-meta");
    setText(meta, `${formatCount(post.voteUpCount)} 赞同 · ${formatCount(post.commentCount)} 条评论`);
    article.append(author, excerpt, meta);
    hits.append(article);
  });
}

function renderDemoTopics() {
  const box = $("demo-topics");
  if (!box) return;
  // Demo topic chips stay off the formal results page.
  box.replaceChildren();
  box.hidden = true;
  box.classList.add("hidden");
}

function isFilterPopoverOpen() {
  const el = $("filter-popover");
  return !!(el && !el.hidden && !el.classList.contains("hidden"));
}

function closeFilterPopover() {
  const el = $("filter-popover");
  const btn = $("filter-entry");
  if (el) {
    el.hidden = true;
    el.classList.add("hidden");
  }
  if (btn) btn.setAttribute("aria-expanded", "false");
  document.documentElement.classList.remove("is-filter-open");
}

function setFilterPopover(open) {
  const el = $("filter-popover");
  const btn = $("filter-entry");
  if (!el) return;
  const show = !!open
    && state.view === "results"
    && document.documentElement.classList.contains("is-results-compact");
  el.hidden = !show;
  el.classList.toggle("hidden", !show);
  if (btn) btn.setAttribute("aria-expanded", show ? "true" : "false");
  document.documentElement.classList.toggle("is-filter-open", show);
}

function syncFilterEntry() {
  const btn = $("filter-entry");
  if (!btn) return;
  const n = state.selectedTags.size + Number(state.savedOnly);
  btn.textContent = n ? "筛选 " + n : "筛选";
  btn.classList.toggle("is-active", n > 0);
  btn.setAttribute("aria-expanded", isFilterPopoverOpen() ? "true" : "false");
}

function fillTagBox(tagBox) {
  if (!tagBox) return;
  tagBox.replaceChildren();
  const appendLayer = (tags, layer) => {
    if (!tags.length) return;
    const row = makeEl("div", "bubble-row tag-layer");
    row.dataset.layer = layer;
    tags.forEach((tag) => {
      const btn = makeEl("button", "bubble");
      btn.type = "button";
      btn.dataset.tag = tag;
      btn.setAttribute("aria-pressed", String(tag ? state.selectedTags.has(tag) : !state.selectedTags.size));
      setText(btn, tag || "全部");
      btn.addEventListener("click", () => toggleTag(tag));
      row.append(btn);
    });
    tagBox.append(row);
  };
  appendLayer(["", ...contentCategories], "category");
}

function fillSortBox(sortBox, short) {
  if (!sortBox) return;
  const sorts = questionnaireFlow?.personalized ? [{id: "match", label: "按视角匹配度", short: "匹配度"}, ...SORTS] : SORTS;
  sortBox.innerHTML = sorts.map((item) => {
    const on = state.sort === item.id;
    const label = short ? (item.short || item.label) : item.label;
    return `<button type="button" class="chip" data-sort="${item.id}" aria-pressed="${on}">${label}</button>`;
  }).join("");
  sortBox.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sort = btn.dataset.sort;
      renderResults();
    });
  });
}

function fillLivedBox(livedBox) {
  if (!livedBox) return;
  const count = state.posts.filter(p => savedComparisons.has(comparisonKey(p))).length;
  const button = makeEl("button", "chip");
  button.type = "button";
  button.textContent = "已收藏 (" + count + ")";
  button.setAttribute("aria-pressed", String(state.savedOnly));
  button.onclick = () => { state.savedOnly = !state.savedOnly; renderResults(); };
  livedBox.replaceChildren(button);
}

function renderFilters() {
  const allowed = new Set(contentCategories);
  [...state.selectedTags].forEach((tag) => {
    if (!allowed.has(tag)) state.selectedTags.delete(tag);
  });
  fillTagBox($("tag-filters"));
  fillTagBox($("filter-popover-tags"));
  fillSortBox($("sort-options"), false);
  fillSortBox($("filter-popover-sort"), false);
  fillSortBox($("chrome-sort"), true);
  fillLivedBox($("lived-toggle"));
  fillLivedBox($("filter-popover-lived"));
  syncFilterEntry();
}


const WARM_SORT_MS = 420;
let warmResultMotions = [];

function isWarmTheme() {
  return isSoftMotionTheme();
}

function isSoftMotionTheme() {
  const theme = document.documentElement.getAttribute("data-theme");
  return theme === "warm" || theme === "dark";
}

function isArcadeTheme() {
  return document.documentElement.getAttribute("data-theme") === "arcade";
}

function staggerCharDelay(index, total) {
  if (total <= 1) return 0;
  const span = Math.min(45, 800 / Math.max(total - 1, 1));
  return Math.round(index * span);
}

function fillCharSpans(el, text) {
  el.replaceChildren();
  const chars = Array.from(String(text || ""));
  chars.forEach((ch, i) => {
    const span = document.createElement("span");
    span.className = ch.trim() ? "zhtan-ch" : "zhtan-ch is-space";
    span.textContent = ch === " " ? "\u00A0" : ch;
    span.style.setProperty("--ch-i", String(staggerCharDelay(i, chars.length)));
    el.append(span);
  });
}

function revealBrandChars(replay) {
  const el = $("brand");
  if (!el) return;
  const text = "知探";
  const canPlay = isSoftMotionTheme() && !prefersUiMotionReduce()
    && document.documentElement.dataset.surface === "app";
  if (!canPlay) {
    el.textContent = text;
    delete el.dataset.chText;
    return;
  }
  if (!replay && el.dataset.chText === text && el.querySelector(".zhtan-ch")) return;
  el.setAttribute("aria-label", text);
  fillCharSpans(el, text);
  el.dataset.chText = text;
}

function revealQueryTitle(text, replay) {
  const el = $("results-query");
  if (!el) return;
  const next = String(text || "");
  const canPlay = isSoftMotionTheme() && !prefersUiMotionReduce()
    && document.documentElement.dataset.surface === "app";
  if (!canPlay) {
    el.textContent = next;
    delete el.dataset.chText;
    return;
  }
  if (!replay && el.dataset.chText === next && el.querySelector(".zhtan-ch")) return;
  if (next) el.setAttribute("aria-label", next);
  else el.removeAttribute("aria-label");
  fillCharSpans(el, next);
  el.dataset.chText = next;
}



function prefersUiMotionReduce() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const CASCADE_MS = 520;
const CASCADE_STAGGER = 100;
const CASCADE_EASE = "cubic-bezier(0.22, 1.85, 0.36, 1)";
const CONTRAST_SIDE_STAGGER = 150;
const POST_ENTER_MOTION = { dx: 0, dy: 44, stagger: 140 };
const EXPAND_MS = 420;
const EXPAND_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const REVEAL_MS = 560;
const REVEAL_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const REVEAL_ITEM_STAGGER = Math.round(1000 / 60 * 4);
const ARCADE_GLITCH_LEAD_MS = 60;
const ARCADE_GLITCH_BURST_MS = 320;
const ARCADE_GLITCH_WAVE_MS = 600;
const ARCADE_GLITCH_HOLD_MS = 80;
const ARCADE_GLITCH_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const ARCADE_GLITCH_BLOCKS = 20;
let accountReveal = null;
let lastCascadeAt = 0;
let expandMotion = null;

const UI_FRAME_MS = 1000 / 60;
const ARCADE_DISSOLVE_MS = 720;
const ARCADE_DISSOLVE_FRAMES = 43;
const ARCADE_DISSOLVE_CELL = 16;
const ARCADE_BAYER_HOLD_FRAMES = 12;
/* t541: set true to restore hover Bayer dissolve to white paper */
const ARCADE_BAYER_HOVER_ENABLED = false;
const ARCADE_BAYER_CLASSES = ["", "is-bayer-25", "is-bayer-50", "is-bayer-75", "is-bayer-100"];
let arcadeDissolve = null;
let arcadeBayerMap = new Map();
let arcadeEdgeGlitchMap = new Map();
let uiFrameRaf = 0;
let uiFrameAcc = 0;
let uiFrameLast = 0;

const ARCADE_TEAR_MS = 1060;
const ARCADE_TEAR_FRAMES = 62;
const ARCADE_TEAR_BAND = 8;
/* t534: longer arcade snow, still ~60 logical fps */
const ARCADE_SNOW_MS = 1100;
const ARCADE_SNOW_FRAMES = 66;
const ARCADE_FX_CYAN = "#00F0FF";
const ARCADE_FX_RED = "#FF3B30";
const ARCADE_FX_BG = "#0B0B0F";
const ARCADE_FX_WHITE = "#E8F0FF";
let arcadeTear = null;
let arcadeSnow = null;

/* t545-theme-fx-start */
const THEME_CIRCLE_MS = 700;
const THEME_CIRCLE_EASE = "ease-out";
const THEME_ARC_MS = 1000;
let themeFx = null;

function themeFxPoint(event) {
  const x = event && Number.isFinite(event.clientX) ? event.clientX : (window.innerWidth || 0) / 2;
  const y = event && Number.isFinite(event.clientY) ? event.clientY : (window.innerHeight || 0) / 2;
  return { x: x, y: y };
}

function themeFxRadius(x, y) {
  const w = window.innerWidth || 0;
  const h = window.innerHeight || 0;
  return Math.ceil(Math.max(
    Math.hypot(x, y),
    Math.hypot(w - x, y),
    Math.hypot(x, h - y),
    Math.hypot(w - x, h - y),
  )) + 2;
}

function removeThemeRevealLayer() {
  const el = document.getElementById("zhtan-theme-reveal");
  if (el) el.remove();
}

function removeThemeArcLayer() {
  const el = document.getElementById("zhtan-theme-arc");
  if (el) {
    try { if (el.matches(":popover-open")) el.hidePopover(); } catch (err) {}
    el.remove();
  }
  const root = document.documentElement;
  root.classList.remove("is-theme-arc-reveal");
  root.style.removeProperty("--theme-arc-x");
  root.style.removeProperty("--theme-arc-y");
  root.style.removeProperty("--theme-arc-r");
}

function clearThemeRevealVars() {
  const root = document.documentElement;
  root.classList.remove("is-theme-circle-reveal");
  root.style.removeProperty("--theme-reveal-x");
  root.style.removeProperty("--theme-reveal-y");
  root.style.removeProperty("--theme-reveal-r");
}

function cancelThemeFx(runDone) {
  const session = themeFx;
  themeFx = null;
  if (!session) {
    clearThemeRevealVars();
    removeThemeRevealLayer();
    removeThemeArcLayer();
    return;
  }
  if (session.raf) {
    window.cancelAnimationFrame(session.raf);
    session.raf = 0;
  }
  if (session.failSafeTimer) {
    window.clearTimeout(session.failSafeTimer);
    session.failSafeTimer = 0;
  }
  if (session.vt && typeof session.vt.skipTransition === "function") {
    try { session.vt.skipTransition(); } catch (err) {}
  }
  if (session.anim) {
    try { session.anim.cancel(); } catch (err) {}
  }
  clearThemeRevealVars();
  removeThemeRevealLayer();
  removeThemeArcLayer();
  if (runDone && typeof session.onDone === "function") session.onDone();
}

function buildThemeRevealVeil() {
  const veil = document.createElement("div");
  veil.id = "zhtan-theme-reveal";
  veil.className = "zhtan-theme-reveal";
  veil.setAttribute("aria-hidden", "true");
  const root = document.documentElement;
  const body = document.body;
  const bg = getComputedStyle(root).backgroundColor || getComputedStyle(body).backgroundColor || "transparent";
  veil.style.background = bg;
  const skip = "#zhtan-theme-reveal, #zhtan-theme-arc, #zhtan-arcade-tear, #zhtan-arcade-snow, #zhtan-arcade-glitch, #zhtan-arcade-dissolve-bg";
  const nodes = document.querySelectorAll(".chrome, .stage, #arcade-hud, .arcade-fx, #pet, .pet, .pet-bubble, .pet-menu, .pet-mood");
  nodes.forEach((el) => {
    if (el.closest(skip)) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const clone = el.cloneNode(true);
    clone.querySelectorAll("script, video, iframe").forEach((node) => node.remove());
    clone.style.position = "fixed";
    clone.style.left = r.left + "px";
    clone.style.top = r.top + "px";
    clone.style.width = r.width + "px";
    clone.style.height = r.height + "px";
    clone.style.right = "auto";
    clone.style.bottom = "auto";
    clone.style.margin = "0";
    clone.style.transform = "none";
    clone.style.pointerEvents = "none";
    veil.append(clone);
  });
  return veil;
}

function setThemeRevealHole(el, x, y, r) {
  const hole = "radial-gradient(circle at " + x + "px " + y + "px, transparent " + r + "px, #000 " + Math.max(r, r + 1) + "px)";
  el.style.webkitMaskImage = hole;
  el.style.maskImage = hole;
  el.style.webkitMaskRepeat = "no-repeat";
  el.style.maskRepeat = "no-repeat";
  el.style.webkitMaskSize = "100% 100%";
  el.style.maskSize = "100% 100%";
}

function playThemeCircleRevealFallback(mode, persist, x, y, radius) {
  const veil = buildThemeRevealVeil();
  document.body.append(veil);
  setThemeRevealHole(veil, x, y, 0);
  applyTheme(mode, persist);
  const started = performance.now();
  const session = {
    kind: "circle",
    veil: veil,
    raf: 0,
    failSafeTimer: 0,
  };
  themeFx = session;
  const tick = function (now) {
    if (themeFx !== session) return;
    const t = Math.min(1, (now - started) / THEME_CIRCLE_MS);
    const eased = 1 - Math.pow(1 - t, 3);
    setThemeRevealHole(veil, x, y, radius * eased);
    if (t >= 1) {
      themeFx = null;
      if (session.failSafeTimer) {
        window.clearTimeout(session.failSafeTimer);
        session.failSafeTimer = 0;
      }
      removeThemeRevealLayer();
      clearThemeRevealVars();
      return;
    }
    session.raf = window.requestAnimationFrame(tick);
  };
  session.raf = window.requestAnimationFrame(tick);
  session.failSafeTimer = window.setTimeout(function () {
    if (themeFx === session) {
      themeFx = null;
      removeThemeRevealLayer();
      clearThemeRevealVars();
    }
  }, THEME_CIRCLE_MS + 80);
}

function playThemeCircleReveal(mode, persist, event) {
  cancelThemeFx(false);
  const pt = themeFxPoint(event);
  const radius = themeFxRadius(pt.x, pt.y);
  const root = document.documentElement;
  root.style.setProperty("--theme-reveal-x", pt.x + "px");
  root.style.setProperty("--theme-reveal-y", pt.y + "px");
  root.style.setProperty("--theme-reveal-r", radius + "px");
  root.classList.add("is-theme-circle-reveal");
  const cleanup = function () {
    if (themeFx && themeFx.kind === "circle") themeFx = null;
    clearThemeRevealVars();
    removeThemeRevealLayer();
  };
  if (typeof document.startViewTransition === "function") {
    let vt;
    try {
      vt = document.startViewTransition(function () {
        applyTheme(mode, persist);
      });
    } catch (err) {
      playThemeCircleRevealFallback(mode, persist, pt.x, pt.y, radius);
      return;
    }
    themeFx = { kind: "circle", vt: vt };
    vt.finished.then(cleanup).catch(cleanup);
    return;
  }
  playThemeCircleRevealFallback(mode, persist, pt.x, pt.y, radius);
}

function paintThemeArcFrame(session, p) {
  const ctx = session.ctx;
  if (!ctx) return;
  const w = session.w;
  const h = session.h;
  const x = session.x;
  const y = session.y;
  ctx.setTransform(session.dpr, 0, 0, session.dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // 半径必须和 clip-path 那个圆完全一致：两边都用同一个 eased 进度算，
  // 否则环会和"旧页/新页"的分界线错开，看着像两道边。
  const r = Math.max(6, p * session.r);
  const flicker = 0.82 + hash01(session.seed, Math.floor(p * 48)) * 0.18;

  const ring = function (radius, width, color, alpha, additive) {
    // arc() 传负半径会直接抛错，起手那几帧 r 很小，必须夹一下
    const rr = Math.max(0.5, radius);
    ctx.globalCompositeOperation = additive ? "lighter" : "source-over";
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  };

  // 这道环现在压在「旧主题页 / 街机页」的分界上，两侧底色一亮一暗：
  // 亮侧（简约米白）additive 会被冲成白，暗侧（街机近黑）source-over 又不够亮。
  // 所以先用中饱和青 + 白色芯做不透明打底保证亮侧可见，再叠 additive 辉光负责暗侧发光。
  ring(r, 18, "rgba(0,132,198,0.40)", 1, false);
  ring(r, 9, "rgba(0,200,238,0.90)", 1, false);
  ring(r, 3, "rgba(232,255,255,0.98)", 1, false);
  ring(r, 54, "rgba(0,240,255,1)", 0.09 * flicker, true);
  ring(r, 26, "rgba(0,240,255,1)", 0.18 * flicker, true);
  ring(r, 12, "rgba(120,250,255,1)", 0.38 * flicker, true);
  // 圆是按整像素裁的，暗底上边界会有肉眼可见的锯齿；内侧补一圈柔光糊过去
  ring(r - 4, 14, "rgba(0,240,255,1)", 0.26 * flicker, true);
  ring(r - 8, 30, "rgba(0,240,255,1)", 0.12 * flicker, true);

  // 抖动电弧：贴着分界线内外跳，加粗到 4.5/1.8，暗侧亮侧都能看见
  const segs = 72;
  ctx.beginPath();
  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    const j = (hash01(session.seed + i, Math.floor(p * 30) + i) - 0.5) * 18;
    const rr = r + j;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.globalCompositeOperation = "source-over";
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = "rgba(0,240,255,1)";
  ctx.globalAlpha = 0.45 * flicker;
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "rgba(236,252,255,1)";
  ctx.globalAlpha = 0.95 * flicker;
  ctx.stroke();

  // 闪电分叉：短促、折角更硬，多数朝外，避免在圈内的街机页上留下"划痕"感
  const frame = Math.floor(p * 20);
  const forks = 16;
  for (let i = 0; i < forks; i += 1) {
    if (hash01(session.seed, i + frame * 13) < 0.18) continue;
    const a = hash01(session.seed + 29, i * 4 + frame) * Math.PI * 2;
    const len = 22 + hash01(session.seed + 7, i) * 58;
    const steps = 3;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const tx = -ny;
    const ty = nx;
    // 4 道朝内、12 道朝外：朝外的分叉落在旧页那一侧，更像电流"咬"出去
    const dir = i % 4 === 0 ? -1 : 1;
    const x0 = x + nx * (r - 4 * dir);
    const y0 = y + ny * (r - 4 * dir);
    const pts = [[x0, y0]];
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const jit = (hash01(session.seed + i, s + frame) - 0.5) * 34;
      pts.push([x0 + nx * len * t * dir + tx * jit, y0 + ny * len * t * dir + ty * jit]);
    }
    const tone = i % 3;
    const color = tone === 0 ? "0,240,255" : tone === 1 ? "236,252,255" : "255,230,0";
    const drawPath = function () {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k += 1) ctx.lineTo(pts[k][0], pts[k][1]);
    };
    drawPath();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(" + color + ",1)";
    ctx.globalAlpha = 0.14 * flicker;
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    drawPath();
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = 0.72 * flicker;
    ctx.stroke();
    drawPath();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(255,255,255,1)";
    ctx.globalAlpha = 0.85 * flicker;
    ctx.stroke();
  }

  // 沿环飞散的火花
  for (let i = 0; i < 26; i += 1) {
    const a = hash01(session.seed + 61, i * 7 + frame) * Math.PI * 2;
    const off = (hash01(session.seed + 67, i * 11 + frame) - 0.2) * 46;
    const px = x + Math.cos(a) * (r + off);
    const py = y + Math.sin(a) * (r + off);
    const sz = 1.2 + hash01(session.seed + 71, i) * 2.6;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = (0.35 + hash01(session.seed + 73, i + frame) * 0.55) * flicker;
    ctx.fillStyle = i % 4 === 0 ? "rgba(255,230,0,1)" : "rgba(210,250,255,1)";
    ctx.fillRect(px, py, sz, sz);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

function playArcadeThemeArc(event, onDone) {
  cancelThemeFx(false);
  const pt = themeFxPoint(event);
  const radius = themeFxRadius(pt.x, pt.y);
  const root = document.documentElement;

  const resetReveal = function () {
    root.classList.remove("is-theme-arc-reveal");
    root.style.removeProperty("--theme-arc-x");
    root.style.removeProperty("--theme-arc-y");
    root.style.removeProperty("--theme-arc-r");
  };

  // 圈里不再压黑幕，而是直接露出真正的街机主题：
  // View Transition 会把"切换后的新页面"拍成一张快照，我们给这张快照一个圆形 clip，
  // 半径从 0 涨到盖满全屏。于是圈内 = 街机页，圈外 = 旧主题页，边界就是电流环。
  if (typeof document.startViewTransition !== "function") {
    resetReveal();
    if (typeof onDone === "function") onDone();
    return;
  }

  root.style.setProperty("--theme-arc-x", pt.x + "px");
  root.style.setProperty("--theme-arc-y", pt.y + "px");
  root.style.setProperty("--theme-arc-r", "0px");
  root.classList.add("is-theme-arc-reveal");

  let vt = null;
  try {
    // onDone 就是 requestThemeChange 传进来的 applyTheme，必须在 update 回调里同步执行，
    // 快照才会拍到街机版本。
    vt = document.startViewTransition(function () {
      if (typeof onDone === "function") onDone();
      else applyTheme("arcade", true);
    });
  } catch (err) {
    resetReveal();
    if (typeof onDone === "function") onDone();
    return;
  }

  const layer = document.createElement("div");
  layer.id = "zhtan-theme-arc";
  layer.className = "zhtan-theme-arc";
  layer.setAttribute("aria-hidden", "true");
  layer.setAttribute("popover", "manual");
  const canvas = document.createElement("canvas");
  canvas.className = "zhtan-theme-arc-canvas";
  layer.append(canvas);
  document.body.append(layer);
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  const dpr = arcadeFxDpr();
  const size = sizeArcadeFxCanvas(canvas, w, h, dpr);
  const session = {
    kind: "arc",
    vt: vt,
    layer: layer,
    canvas: canvas,
    ctx: canvas.getContext("2d"),
    x: pt.x,
    y: pt.y,
    r: radius,
    w: size.w,
    h: size.h,
    dpr: size.dpr,
    seed: Math.floor(Math.random() * 99991) + 1,
    start: 0,
    raf: 0,
    failSafeTimer: 0,
  };
  themeFx = session;
  // 电流环要盖在 View Transition 的快照之上，普通 z-index 压不过 top layer，
  // 所以这一层用 popover 进 top layer。
  try { layer.showPopover(); } catch (err) {}
  paintThemeArcFrame(session, 0);

  const stopRaf = function () {
    if (session.raf) {
      window.cancelAnimationFrame(session.raf);
      session.raf = 0;
    }
  };
  const teardown = function () {
    stopRaf();
    if (session.failSafeTimer) {
      window.clearTimeout(session.failSafeTimer);
      session.failSafeTimer = 0;
    }
    if (themeFx === session) themeFx = null;
    // removeThemeArcLayer 里会一并清掉 is-theme-arc-reveal 和 --theme-arc-*
    removeThemeArcLayer();
  };
  const begin = function () {
    if (themeFx !== session) return;
    // 计时从 vt.ready 才开始：旧页快照要拍一两百毫秒，这段时间主题还没切，
    // 圈要是提前跑起来，前几帧圈内会露着旧页，和"圈里是街机"矛盾。
    session.start = performance.now();
    const tick = function (now) {
      if (themeFx !== session) return;
      const t = Math.min(1, (now - session.start) / THEME_ARC_MS);
      const eased = 1 - Math.pow(1 - t, 2);
      root.style.setProperty("--theme-arc-r", Math.max(6, eased * radius).toFixed(1) + "px");
      paintThemeArcFrame(session, eased);
      if (t >= 1) {
        // 圈扩满了就停 rAF，但转场层和 class 必须等 View Transition 真正结束再撤：
        // 提前撤 class 会让快照退回 UA 默认的交叉淡入，闪出一帧发灰的画面。
        stopRaf();
        return;
      }
      session.raf = window.requestAnimationFrame(tick);
    };
    session.raf = window.requestAnimationFrame(tick);
  };

  if (vt && vt.ready && typeof vt.ready.then === "function") {
    vt.finished.then(teardown).catch(teardown);
    vt.ready.then(begin).catch(begin);
  } else {
    begin();
  }
  session.failSafeTimer = window.setTimeout(function () {
    if (themeFx === session) teardown();
  }, THEME_ARC_MS + 1200);
}

function requestThemeChange(mode, persist, event) {
  const next = mode === "arcade" ? "arcade" : mode === "dark" ? "dark" : "warm";
  const current = document.documentElement.getAttribute("data-theme") || state.theme;
  if (next === current && next === state.theme) {
    cancelThemeFx(false);
    applyTheme(next, persist);
    return;
  }
  if (prefersUiMotionReduce() || document.documentElement.dataset.surface === "zhihu") {
    cancelThemeFx(false);
    applyTheme(next, persist);
    return;
  }
  if (next === "arcade") {
    playArcadeThemeArc(event, function () {
      applyTheme(next, persist);
    });
    return;
  }
  playThemeCircleReveal(next, persist, event);
}
/* t545-theme-fx-end */

function hash01(a, b) {
  let x = (Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x165667b1, 0xc2b2ae35)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb9d19) >>> 0;
  return (x >>> 0) / 4294967296;
}

function arcadeFxDpr() {
  return Math.max(1, Math.min(2, window.devicePixelRatio || 1));
}

function sizeArcadeFxCanvas(canvas, cssW, cssH, dpr) {
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  canvas.style.width = cssW + "px";
  canvas.style.height = cssH + "px";
  return { w: cssW, h: cssH, pw: w, ph: h, dpr: dpr };
}

function cloneVisibleArcade() {
  const wrap = document.createElement("div");
  wrap.className = "zhtan-tear-live";
  wrap.setAttribute("aria-hidden", "true");
  wrap.style.cssText = "position:fixed;inset:0;overflow:hidden;pointer-events:none;background:" + ARCADE_FX_BG + ";";
  const nodes = document.querySelectorAll(".chrome, .stage, #arcade-hud, .arcade-fx");
  nodes.forEach((el) => {
    if (el.closest("#zhtan-arcade-tear, #zhtan-arcade-snow, #zhtan-arcade-glitch, #zhtan-arcade-dissolve-bg")) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const clone = el.cloneNode(true);
    // 快照只需要"当前这一屏"：把隐藏视图整棵剪掉。
    // 以前 .stage 会把 5 个视图全克隆一遍（连账户页卡带一起），首帧样式重算和收尾销毁都很重，
    // 点击后要等几十毫秒才动、结尾还会顿一下。剪掉后克隆体量大幅下降，画面完全一样。
    // 过渡中的可见视图（雪融 is-dissolve-in / 展开 is-expand-enter）要留着，否则快照会少一层。
    const keepView = function (view) {
      return view.classList.contains("is-active")
        || view.classList.contains("is-dissolve-in")
        || view.classList.contains("is-expand-enter");
    };
    const views = Array.from(clone.querySelectorAll(".view"));
    if (views.some(keepView)) {
      views.forEach((view) => {
        if (!keepView(view)) view.remove();
      });
    }
    clone.querySelectorAll("script, video, iframe, canvas").forEach((node) => node.remove());
    clone.style.position = "fixed";
    clone.style.left = r.left + "px";
    clone.style.top = r.top + "px";
    clone.style.width = r.width + "px";
    clone.style.height = r.height + "px";
    clone.style.right = "auto";
    clone.style.bottom = "auto";
    clone.style.margin = "0";
    clone.style.transform = "none";
    clone.style.animation = "none";
    clone.style.pointerEvents = "none";
    wrap.append(clone);
  });
  return wrap;
}

function inlineCloneStyles(src, dst) {
  if (!src || !dst || src.nodeType !== 1 || dst.nodeType !== 1) return;
  try {
    const cs = getComputedStyle(src);
    if (cs.cssText) dst.style.cssText = cs.cssText;
    else {
      for (let i = 0; i < cs.length; i += 1) {
        const prop = cs[i];
        dst.style.setProperty(prop, cs.getPropertyValue(prop), cs.getPropertyPriority(prop));
      }
    }
  } catch (err) {}
  const kids = src.children;
  const copies = dst.children;
  const n = Math.min(kids.length, copies.length);
  for (let i = 0; i < n; i += 1) inlineCloneStyles(kids[i], copies[i]);
}

function canvasLooksPainted(canvas) {
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return false;
    const sample = ctx.getImageData(0, 0, Math.min(w, 48), Math.min(h, 48)).data;
    let colored = 0;
    for (let i = 0; i < sample.length; i += 16) {
      const r = sample[i];
      const g = sample[i + 1];
      const b = sample[i + 2];
      const a = sample[i + 3];
      if (a > 8 && (r > 20 || g > 20 || b > 24)) colored += 1;
    }
    return colored > 8;
  } catch (err) {
    return true;
  }
}

function captureArcadeViewport(done) {
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  const dpr = arcadeFxDpr();
  const live = cloneVisibleArcade();
  const srcNodes = document.querySelectorAll(".chrome, .stage, #arcade-hud, .arcade-fx");
  const clones = live.children;
  let si = 0;
  srcNodes.forEach((el) => {
    if (el.closest("#zhtan-arcade-tear, #zhtan-arcade-snow, #zhtan-arcade-glitch, #zhtan-arcade-dissolve-bg")) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (si < clones.length) inlineCloneStyles(el, clones[si]);
    si += 1;
  });
  const holder = document.createElement("div");
  holder.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  holder.setAttribute("style", "width:" + w + "px;height:" + h + "px;background:" + ARCADE_FX_BG + ";margin:0;padding:0;overflow:hidden;");
  holder.append(live);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '">'
    + '<foreignObject x="0" y="0" width="100%" height="100%">' + holder.outerHTML + "</foreignObject></svg>";
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  let settled = false;
  const finish = function (canvas) {
    if (settled) return;
    settled = true;
    URL.revokeObjectURL(url);
    done(canvas || null);
  };
  const timer = window.setTimeout(function () { finish(null); }, 220);
  img.onload = function () {
    window.clearTimeout(timer);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      finish(null);
      return;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = ARCADE_FX_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    finish(canvasLooksPainted(canvas) ? canvas : null);
  };
  img.onerror = function () {
    window.clearTimeout(timer);
    finish(null);
  };
  img.src = url;
}

function ensureArcadeTearLayer() {
  let layer = document.getElementById("zhtan-arcade-tear");
  if (layer && layer.querySelector(".zhtan-tear-lives") && layer.querySelector("#zhtan-tear-clip-base")) {
    return layer;
  }
  if (layer) layer.remove();
  layer = document.createElement("div");
  layer.id = "zhtan-arcade-tear";
  layer.setAttribute("aria-hidden", "true");
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "zhtan-tear-defs");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  const defs = document.createElementNS(ns, "defs");
  ["base", "red", "cyan"].forEach((name) => {
    const cp = document.createElementNS(ns, "clipPath");
    cp.setAttribute("id", "zhtan-tear-clip-" + name);
    cp.setAttribute("clipPathUnits", "userSpaceOnUse");
    defs.appendChild(cp);
  });
  svg.appendChild(defs);
  const lives = document.createElement("div");
  lives.className = "zhtan-tear-lives";
  const glow = document.createElement("canvas");
  glow.className = "zhtan-tear-glow";
  glow.setAttribute("aria-hidden", "true");
  const scan = document.createElement("div");
  scan.className = "zhtan-tear-scan";
  layer.append(svg, lives, glow, scan);
  document.body.appendChild(layer);
  return layer;
}

function removeArcadeTearLayer() {
  const layer = document.getElementById("zhtan-arcade-tear");
  if (layer) layer.remove();
  document.documentElement.classList.remove("is-arcade-tear");
}

function cancelArcadeAccountTear() {
  if (!arcadeTear) {
    removeArcadeTearLayer();
    return;
  }
  if (arcadeTear.failSafeTimer) {
    window.clearTimeout(arcadeTear.failSafeTimer);
    arcadeTear.failSafeTimer = 0;
  }
  arcadeTear = null;
  removeArcadeTearLayer();
}

function finishArcadeAccountTear() {
  const session = arcadeTear;
  if (!session || session.settled) return;
  session.settled = true;
  if (session.failSafeTimer) {
    window.clearTimeout(session.failSafeTimer);
    session.failSafeTimer = 0;
  }
  arcadeTear = null;
  removeArcadeTearLayer();
  if (typeof session.onDone === "function") session.onDone();
}

function makeArcadeTearCopy(kind, source) {
  const wrap = document.createElement("div");
  wrap.className = "zhtan-tear-copy is-" + kind;
  const live = source ? source.cloneNode(true) : cloneVisibleArcade();
  wrap.append(live);
  if (kind === "red" || kind === "cyan") {
    const tint = document.createElement("div");
    tint.className = "zhtan-tear-tint";
    wrap.append(tint);
  }
  return wrap;
}

function tearClipPath(rects) {
  let d = "";
  for (let i = 0; i < rects.length; i += 1) {
    const r = rects[i];
    d += "M" + r.x + " " + r.y + "h" + r.w + "v" + r.h + "h" + (-r.w) + "z";
  }
  // 空集合必须给出零面积路径，否则 path("") 非法、元素会整块漏出来
  if (!d) return 'path("M0 0h0v0h0z")';
  return 'path("' + d + '")';
}

function applyTearClip(el, rects) {
  if (!el) return;
  const value = tearClipPath(rects);
  el.style.clipPath = value;
  el.style.webkitClipPath = value;
}

/* t552-tear-edge-start
   故障转场 v3（预览调参版）
   - 条纹更长更粗，纵向厚度与横向长度都放宽
   - 颜色饱和度提高，亮度/不透明度整体上抬
   - 覆盖范围更密，整体更明显
*/
function tearClamp(v, a, b) {
  if (v < a) return a;
  if (v > b) return b;
  return v;
}

function tearRand(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TEAR_CY = "rgba(0,255,255,";
const TEAR_MG = "rgba(255,0,235,";
const TEAR_WT = "rgba(240,248,255,";
const TEAR_YL = "rgba(255,255,0,";
const TEAR_BL = "rgba(0,96,255,";

// 越靠左右两侧权重越高，中间接近 0
function tearEdgeWeight(x, w, total) {
  const cx = (x + w / 2) / Math.max(1, total);
  return Math.pow(Math.min(1, Math.abs(cx - 0.5) * 2), 1.5);
}

// 贴边取一段短条纹：宽窄随机，偶尔允许落在中间
function tearEdgeRect(rnd, total, tall) {
  const maxW = total * (tall ? 0.32 : 0.46);
  let w = 24 + Math.pow(rnd(), 1.6) * maxW;
  if (w > maxW) w = maxW;
  const side = rnd() < 0.5 ? -1 : 1;
  const t = Math.pow(rnd(), 1.5);
  const room = Math.max(0, total * 0.46 - w);
  let x = side < 0 ? t * room : total - w - t * room;
  if (rnd() < 0.08) x = total * 0.2 + rnd() * Math.max(1, total * 0.6 - w);
  return { x: Math.round(x), w: Math.round(w) };
}

// 每条转场只生成一次候选条纹，逐帧只做显隐与轻微抖动，避免逐帧乱闪
function buildArcadeTearSpec(w, h, seed) {
  const rnd = tearRand(seed);
  const items = [];
  let idx = 0;
  const clusters = 34;
  for (let ci = 0; ci < clusters; ci += 1) {
    const cy = (0.04 + rnd() * 0.93) * h;
    const spread = 6 + rnd() * 40;
    const segs = 3 + Math.floor(rnd() * 8);
    for (let s = 0; s < segs; s += 1) {
      const tall = rnd() < 0.22;
      const bh = tall ? 14 + rnd() * 46 : 3 + rnd() * 15;
      const r = tearEdgeRect(rnd, w, tall);
      const y = cy + (rnd() - 0.5) * spread;
      items.push({
        i: idx,
        x: r.x,
        y: tearClamp(y, 0, h - 2),
        w: r.w,
        h: Math.max(1, Math.round(bh)),
        edge: tearEdgeWeight(r.x, r.w, w),
        shard: false,
        hot: rnd() < 0.5,
      });
      idx += 1;
    }
  }
  // 挑 18 条作为「错位碎片」，让一部分条纹整段横向滑出去
  const order = items.map(function (it) { return it.i; });
  for (let k = order.length - 1; k > 0; k -= 1) {
    const j = Math.floor(rnd() * (k + 1));
    const tmp = order[k];
    order[k] = order[j];
    order[j] = tmp;
  }
  const shardCount = Math.min(items.length, 18);
  for (let k = 0; k < shardCount; k += 1) items[order[k]].shard = true;
  return items;
}

// 反向裁剪：外框顺时针 + 每个洞逆时针，nonzero 规则下洞里变透明
function tearHoleClipPath(rects, w, h) {
  let d = "M0 0H" + w + "V" + h + "H0Z";
  for (let i = 0; i < rects.length; i += 1) {
    const r = rects[i];
    const x = Math.max(0, Math.round(r.x));
    const y = Math.max(0, Math.round(r.y));
    const rw = Math.round(Math.min(r.w, w - x));
    const rh = Math.round(Math.min(r.h, h - y));
    if (rw < 1 || rh < 1) continue;
    d += "M" + x + " " + y + "V" + (y + rh) + "H" + (x + rw) + "V" + y + "Z";
  }
  return 'path("' + d + '")';
}

function applyTearHoleClip(el, rects, w, h) {
  if (!el) return;
  const value = tearHoleClipPath(rects, w, h);
  el.style.clipPath = value;
  el.style.webkitClipPath = value;
}
/* t552-tear-edge-end */

function paintArcadeLiveTear(session) {
  if (!session || session.settled) return;
  const w = session.w;
  const h = session.h;
  const frame = session.frame;
  const p = Math.min(1, frame / Math.max(1, ARCADE_TEAR_FRAMES - 1));

  if (!session.spec) session.spec = buildArcadeTearSpec(w, h, session.seed);
  const spec = session.spec;

  // 强度曲线：起手拉起，收尾落下。开关两个方向共用一套，保证都是"整屏 → 撕开 → 整屏"
  let amt = p < 0.1 ? 0.62 + 0.38 * (p / 0.1) : 1;
  if (p > 0.86) amt = Math.max(0, 1 - (p - 0.86) / 0.14);

  // 撕开程度：0→1，条纹从无到有把上层快照撕开，露出下层目标页
  const reveal = tearClamp((p - 0.04) / 0.74, 0, 1);

  const density = 0.32 + 0.68 * amt;
  const flick = frame >> 1;
  const holes = [];
  const shards = [];

  for (let k = 0; k < spec.length; k += 1) {
    const it = spec[k];
    const base = it.edge * (0.2 + 0.8 * reveal) * (0.6 + 0.4 * density);
    const roll = hash01(it.i, 17);
    const live = roll <= base || (roll <= base + 0.16 * it.edge && hash01(it.i, flick) < 0.45);
    if (!live) continue;

    const bh = Math.max(1, Math.round(it.h * (0.5 + 0.85 * reveal)));
    const dy = Math.round((hash01(it.i, flick) - 0.5) * 4);
    const y = tearClamp(it.y + dy, 0, h - bh);
    holes.push({ x: it.x, y: y, w: it.w, h: bh, hot: it.hot });
    if (it.shard) shards.push({ x: it.x, y: y, w: it.w, h: bh });
  }

  const copies = session.copies || {};

  // 收尾淡出，避免最后一帧像硬切。起手必须直接是 1：
  // 打开方向如果从 0 淡入，第一帧会先把账户页整屏露出来再倒回去，观感就是"闪一下再撕"
  const fade = p < 0.8 ? 1 : Math.max(0, 1 - (p - 0.8) / 0.2);
  if (copies.base) copies.base.style.opacity = fade.toFixed(3);
  if (copies.shards) copies.shards.style.opacity = fade.toFixed(3);
  if (session.glow) session.glow.style.opacity = fade.toFixed(3);

  applyTearHoleClip(copies.base, holes, w, h);

  if (copies.shards) {
    if (!shards.length) {
      copies.shards.style.display = "none";
    } else {
      copies.shards.style.display = "";
      applyTearClip(copies.shards, shards);
      const swing = Math.sin(p * Math.PI) * (22 + 118 * reveal);
      const dir = hash01(session.seed, 3) < 0.5 ? -1 : 1;
      copies.shards.style.transform =
        "translate3d(" + (dir * swing).toFixed(1) + "px,0,0)";
    }
  }

  paintArcadeTearGlow(session, holes, reveal, amt, density);
}

function paintArcadeTearGlow(session, holes, reveal, amt, density) {
  const canvas = session.glow;
  if (!canvas) return;
  const w = session.w;
  const h = session.h;
  const dpr = arcadeFxDpr();
  sizeArcadeFxCanvas(canvas, w, h, dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";

  const frame = session.frame;
  const flick = frame >> 1;
  const strength = 0.62 + 0.38 * amt;

  // 1) 撕口细边光：只画在条纹自身宽度上，不横贯
  for (let i = 0; i < holes.length; i += 1) {
    const o = holes[i];
    if (o.h < 1) continue;
    ctx.fillStyle = o.hot ? TEAR_CY + "0.62)" : TEAR_MG + "0.55)";
    ctx.fillRect(o.x, o.y, o.w, 1);
    ctx.fillStyle = TEAR_WT + "0.32)";
    ctx.fillRect(o.x, o.y + o.h - 1, o.w, 1);
    if (o.h > 8) {
      ctx.fillStyle = TEAR_CY + "0.09)";
      ctx.fillRect(o.x, o.y + 1, o.w, o.h - 2);
    }
  }

  // 2) 贴边细亮条：越靠边越密
  for (let i = 0; i < 120; i += 1) {
    if (hash01(i, 31) > 0.34 + 0.66 * amt) continue;
    const left = hash01(i, 41) < 0.5;
    const y = (0.04 + hash01(i, 43) * 0.94) * h;
    const bw = 16 + Math.pow(hash01(i, 47), 1.5) * 130;
    const bh = 1 + Math.pow(hash01(i, 53), 1.4) * 4;
    const x = left ? hash01(i, 59) * w * 0.13 : w - bw - hash01(i, 61) * w * 0.13;
    const a = (0.2 + hash01(i, 63) * 0.4) * strength;
    const pick = hash01(i, 67);
    ctx.fillStyle =
      pick < 0.45
        ? TEAR_CY + a.toFixed(3) + ")"
        : pick < 0.8
        ? TEAR_MG + a.toFixed(3) + ")"
        : TEAR_WT + a.toFixed(3) + ")";
    ctx.fillRect(x, y, bw, bh);
  }

  // 3) 短亮条：宽窄长短不一，绝不横贯
  for (let i = 0; i < 130; i += 1) {
    const y = (0.04 + hash01(i, 71) * 0.94) * h;
    const bh = hash01(i, 73) < 0.6 ? 1 : 2 + Math.floor(hash01(i, 79) * 4);
    const bw = 18 + Math.pow(hash01(i, 83), 1.5) * w * 0.26;
    const left = hash01(i, 89) < 0.5;
    const t = Math.pow(hash01(i, 97), 1.4);
    const room = Math.max(0, w * 0.5 - bw);
    const x = left ? t * room : w - bw - t * room;
    const e = tearEdgeWeight(x, bw, w);
    if (hash01(i, 101) > e * (0.3 + 0.7 * reveal) * (0.45 + 0.55 * density)) continue;
    const a = (0.18 + hash01(i, 103) * 0.4) * strength;
    ctx.fillStyle = hash01(i, 107) < 0.55 ? TEAR_CY + a.toFixed(3) + ")" : TEAR_MG + a.toFixed(3) + ")";
    ctx.fillRect(x, y, bw, bh);
    if (hash01(i, 109) < 0.32) {
      ctx.fillStyle = TEAR_WT + (a * 0.5).toFixed(3) + ")";
      ctx.fillRect(x, y - 1, bw * (0.35 + hash01(i, 113) * 0.5), 1);
    }
  }

  // 4) 横向拉伸糊条：故障最典型的特征
  for (let i = 0; i < 20; i += 1) {
    const left = hash01(i, 127) < 0.5;
    const y = (0.05 + hash01(i, 131) * 0.9) * h;
    const bh = 4 + Math.pow(hash01(i, 137), 1.6) * 16;
    const bw = 80 + hash01(i, 139) * 260;
    const x = left ? hash01(i, 149) * w * 0.3 : w - bw - hash01(i, 151) * w * 0.3;
    const a = (0.12 + hash01(i, 157) * 0.16) * strength;
    const g = ctx.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, TEAR_CY + "0)");
    g.addColorStop(0.35, TEAR_CY + a.toFixed(3) + ")");
    g.addColorStop(0.62, TEAR_MG + (a * 0.9).toFixed(3) + ")");
    g.addColorStop(1, TEAR_MG + "0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, bw, bh);
  }

  // 5) 竖向 datamosh 拖影，只出现在两侧；左右也要淡出，避免出现硬边灰块
  for (let i = 0; i < 12; i += 1) {
    const left = hash01(i, 163) < 0.5;
    const x = left ? hash01(i, 167) * w * 0.3 : w - hash01(i, 173) * w * 0.3 - 70;
    const y = (0.06 + hash01(i, 179) * 0.8) * h;
    const bw = 24 + hash01(i, 181) * 120;
    const bh = 14 + hash01(i, 191) * 60;
    const peak = 0.16 * strength;
    const g = ctx.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, TEAR_WT + "0)");
    g.addColorStop(0.45, TEAR_WT + peak.toFixed(3) + ")");
    g.addColorStop(1, TEAR_WT + "0)");
    ctx.fillStyle = g;
    const slices = 7;
    for (let k = 0; k < slices; k += 1) {
      const t = k / slices;
      ctx.globalAlpha = 1 - t;
      ctx.fillRect(x, y + (bh * k) / slices, bw, bh / slices + 1);
    }
    ctx.globalAlpha = 1;
  }

  // 6) 漂浮小像素块，集中在两侧
  const pal = [TEAR_CY, TEAR_MG, TEAR_YL, TEAR_BL, TEAR_WT];
  for (let i = 0; i < 30; i += 1) {
    const s = hash01(i, 193) < 0.78 ? 6 : 10;
    const left = hash01(i, 197) < 0.5;
    const x = left ? hash01(i, 199) * w * 0.34 : w - hash01(i, 211) * w * 0.34 - s;
    const y = Math.floor(((0.04 + hash01(i, 223) * 0.92) * h) / 8) * 8;
    const a = (0.26 + hash01(i, 227) * 0.4) * strength;
    const tint = pal[Math.floor(hash01(i, 229) * pal.length)];
    ctx.fillStyle = tint + a.toFixed(3) + ")";
    ctx.fillRect(Math.floor(x / 8) * 8, y, s, s);
  }

  // 7) 极少量逐帧噪点，避免画面太干净
  for (let i = 0; i < 40; i += 1) {
    if (hash01(i, flick) < 0.55) continue;
    const left = hash01(i, 233) < 0.5;
    const x = left ? hash01(i, 239) * w * 0.4 : w - hash01(i, 241) * w * 0.4;
    const y = Math.floor(hash01(i, 251) * h);
    ctx.fillStyle = TEAR_WT + "0.2)";
    ctx.fillRect(x, y, 2, 1);
  }
}

function stepArcadeAccountTear() {
  const session = arcadeTear;
  if (!session || session.settled) return;
  session.frame += 1;
  paintArcadeLiveTear(session);
  if (session.frame >= ARCADE_TEAR_FRAMES) finishArcadeAccountTear();
}

function startArcadeAccountTear(opts) {
  cancelArcadeAccountTear();
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  const layer = ensureArcadeTearLayer();
  const lives = layer.querySelector(".zhtan-tear-lives");
  lives.replaceChildren();
  const copies = {
    base: makeArcadeTearCopy("base"),
  };
  // 错位碎片层：复用 base 的克隆，省一次全页克隆
  copies.shards = makeArcadeTearCopy("shards", copies.base.querySelector(".zhtan-tear-live"));
  lives.append(copies.base, copies.shards);
  const session = {
    closing: !!(opts && opts.closing),
    destView: (opts && opts.destView) || (opts && opts.closing ? "results" : "account"),
    frame: 0,
    settled: false,
    seed: Math.floor(Math.random() * 99991) + 1,
    w: w,
    h: h,
    copies: copies,
    glow: layer.querySelector(".zhtan-tear-glow"),
    clips: {
      base: layer.querySelector("#zhtan-tear-clip-base"),
      red: layer.querySelector("#zhtan-tear-clip-red"),
      cyan: layer.querySelector("#zhtan-tear-clip-cyan"),
    },
    onDone: opts && opts.onDone,
    failSafeTimer: 0,
  };
  arcadeTear = session;
  document.documentElement.classList.add("is-arcade-tear");
  layer.classList.add("is-on");
  paintArcadeLiveTear(session);
  session.failSafeTimer = window.setTimeout(function () {
    if (arcadeTear === session) finishArcadeAccountTear();
  }, ARCADE_TEAR_MS + 80);
  startUiFrameClock();
}

function ensureArcadeSnowLayer() {
  let layer = document.getElementById("zhtan-arcade-snow");
  if (layer) return layer;
  layer = document.createElement("div");
  layer.id = "zhtan-arcade-snow";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = '<canvas class="zhtan-snow-canvas"></canvas>';
  document.body.appendChild(layer);
  return layer;
}

function removeArcadeSnowLayer() {
  const layer = document.getElementById("zhtan-arcade-snow");
  if (layer) layer.remove();
  document.documentElement.classList.remove("is-arcade-snow");
}

function cancelArcadeSnow() {
  if (!arcadeSnow) {
    removeArcadeSnowLayer();
    return;
  }
  if (arcadeSnow.failSafeTimer) {
    window.clearTimeout(arcadeSnow.failSafeTimer);
    arcadeSnow.failSafeTimer = 0;
  }
  const prev = arcadeSnow.prev;
  const next = arcadeSnow.next;
  arcadeSnow = null;
  if (prev) prev.classList.remove("is-dissolve-out", "is-leaving", "is-under-expand");
  if (next) next.classList.remove("is-dissolve-in", "is-expand-enter");
  removeArcadeSnowLayer();
}

function finishArcadeSnow() {
  const session = arcadeSnow;
  if (!session) return;
  if (session.failSafeTimer) {
    window.clearTimeout(session.failSafeTimer);
    session.failSafeTimer = 0;
  }
  arcadeSnow = null;
  if (session.prev) session.prev.classList.remove("is-dissolve-out", "is-leaving", "is-under-expand");
  if (session.next) session.next.classList.remove("is-dissolve-in", "is-expand-enter");
  removeArcadeSnowLayer();
  window.requestAnimationFrame(function () {
    syncResultsCompact();
    syncChromeHeight();
  });
  const destView = session.next && session.next.getAttribute("data-view");
  if (destView === "workbench") startPendingArcadeTitleType();
}

function paintArcadeSnowFrame(session) {
  const ctx = session.ctx;
  const buf = session.bufCtx;
  if (!ctx || !buf) return;
  const cw = session.cw;
  const ch = session.ch;
  const p = Math.min(1, session.frame / Math.max(1, ARCADE_SNOW_FRAMES - 1));
  let cover;
  if (p < 0.16) cover = p / 0.16;
  else if (p < 0.46) cover = 1;
  else cover = Math.max(0, 1 - (p - 0.46) / 0.54);
  const img = session.image;
  const data = img.data;
  const seed = session.seed;
  const frame = session.frame;
  for (let y = 0; y < ch; y += 1) {
    const rowShift = ((y + frame * 3) % 11 === 0) ? (Math.floor(hash01(y, seed) * 17) - 8) : 0;
    const scan = ((y + frame) % 6 === 0);
    for (let x = 0; x < cw; x += 1) {
      const i = (y * cw + x) * 4;
      const patch = hash01((x >> 3) + seed, (y >> 3) + (seed << 1));
      let local = cover;
      if (p > 0.46) local = cover * (patch > (1 - cover) * 0.85 ? 1 : patch * cover);
      if (local < 0.04 || hash01(x * 13 + y, seed + frame) > local) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
        continue;
      }
      let sx = x + rowShift;
      if (sx < 0) sx += cw;
      if (sx >= cw) sx -= cw;
      const v = hash01(sx + frame * 17, y + seed) > 0.5 ? 255 : 0;
      if (scan && v) {
        data[i] = 232;
        data[i + 1] = 240;
        data[i + 2] = 255;
      } else {
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
      }
      data[i + 3] = 255;
    }
  }
  buf.putImageData(img, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, session.pw, session.ph);
  ctx.drawImage(session.buf, 0, 0, session.pw, session.ph);
  if (cover > 0.12) {
    const split = Math.max(1, Math.round(2 * session.dpr));
    if (!session.rgb) {
      session.rgb = document.createElement("canvas");
      session.rgb.width = session.pw;
      session.rgb.height = session.ph;
      session.rgbCtx = session.rgb.getContext("2d");
    }
    const rgb = session.rgbCtx;
    if (rgb) {
      rgb.clearRect(0, 0, session.pw, session.ph);
      rgb.imageSmoothingEnabled = false;
      rgb.globalCompositeOperation = "source-over";
      rgb.drawImage(session.buf, 0, 0, session.pw, session.ph);
      rgb.globalCompositeOperation = "source-atop";
      rgb.fillStyle = "rgba(255,59,48,0.9)";
      rgb.fillRect(0, 0, session.pw, session.ph);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.18 + 0.2 * cover;
      ctx.drawImage(session.rgb, -split, 0);
      rgb.globalCompositeOperation = "source-over";
      rgb.clearRect(0, 0, session.pw, session.ph);
      rgb.drawImage(session.buf, 0, 0, session.pw, session.ph);
      rgb.globalCompositeOperation = "source-atop";
      rgb.fillStyle = "rgba(0,240,255,0.9)";
      rgb.fillRect(0, 0, session.pw, session.ph);
      ctx.drawImage(session.rgb, split, 0);
      ctx.restore();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
  }
}

function stepArcadeSnow() {
  const session = arcadeSnow;
  if (!session) return;
  session.frame += 1;
  paintArcadeSnowFrame(session);
  if (session.frame >= ARCADE_SNOW_FRAMES) finishArcadeSnow();
}

function startArcadeSnow(prev, next, opts) {
  cancelArcadeSnow();
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  const dpr = arcadeFxDpr();
  const layer = ensureArcadeSnowLayer();
  const canvas = layer.querySelector(".zhtan-snow-canvas");
  const size = sizeArcadeFxCanvas(canvas, w, h, dpr);
  const scale = 2;
  const cw = Math.max(80, Math.ceil(w / scale));
  const ch = Math.max(45, Math.ceil(h / scale));
  const buf = document.createElement("canvas");
  buf.width = cw;
  buf.height = ch;
  const bufCtx = buf.getContext("2d");
  const session = {
    prev: prev,
    next: next,
    opts: opts || {},
    frame: 0,
    seed: Math.floor(Math.random() * 99991) + 1,
    w: w,
    h: h,
    pw: size.pw,
    ph: size.ph,
    dpr: dpr,
    cw: cw,
    ch: ch,
    canvas: canvas,
    ctx: canvas ? canvas.getContext("2d") : null,
    buf: buf,
    bufCtx: bufCtx,
    image: bufCtx ? bufCtx.createImageData(cw, ch) : null,
    failSafeTimer: 0,
  };
  arcadeSnow = session;
  document.documentElement.classList.add("is-arcade-snow");
  layer.classList.add("is-on");
  paintArcadeSnowFrame(session);
  session.failSafeTimer = window.setTimeout(function () {
    if (arcadeSnow === session) finishArcadeSnow();
  }, ARCADE_SNOW_MS + 80);
  startUiFrameClock();
}

function isArcadePixelDissolveRunning() {
  return Boolean(arcadeSnow || arcadeDissolve);
}

function canArcadePixelDissolve(from, to) {
  /* t545: do not use snow between results and workbench */
  return false;
}

function wantsArcadeBayerHover() {
  return isArcadeAppTheme() && !prefersUiMotionReduce();
}

function needsUiFrameClock() {
  if (arcadeTear) return true;
  if (arcadeSnow) return true;
  if (arcadeDissolve) return true;
  if (arcadeTitleType) return true;
  let busy = false;
  arcadeBayerMap.forEach((item) => {
    if (item && item.dir) busy = true;
  });
  return busy;
}

function startUiFrameClock() {
  if (uiFrameRaf) return;
  uiFrameAcc = 0;
  uiFrameLast = 0;
  const loop = function (now) {
    if (!uiFrameLast) uiFrameLast = now;
    uiFrameAcc += now - uiFrameLast;
    uiFrameLast = now;
    let steps = 0;
    while (uiFrameAcc >= UI_FRAME_MS && steps < 5) {
      uiFrameAcc -= UI_FRAME_MS;
      steps += 1;
      stepArcadeAccountTear();
      stepArcadeSnow();
      stepArcadePixelDissolve();
      stepArcadeBayerHovers();
      stepArcadeTitleType();
    }
    if (uiFrameAcc >= UI_FRAME_MS) uiFrameAcc %= UI_FRAME_MS;
    if (needsUiFrameClock()) {
      uiFrameRaf = window.requestAnimationFrame(loop);
    } else {
      uiFrameRaf = 0;
      uiFrameAcc = 0;
      uiFrameLast = 0;
    }
  };
  uiFrameRaf = window.requestAnimationFrame(loop);
}

function shuffleIndexList(count) {
  const list = [];
  for (let i = 0; i < count; i += 1) list.push(i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function visibleArcadeDissolveClip() {
  const stage = document.querySelector(".stage");
  const chromeH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chrome-height")) || 0;
  const box = stage ? stage.getBoundingClientRect() : {
    left: 0,
    right: window.innerWidth,
    top: chromeH,
    width: window.innerWidth,
  };
  const left = box.left;
  const width = box.width || window.innerWidth;
  const top = Math.max(box.top, chromeH, 0);
  const height = Math.max(0, window.innerHeight - top);
  return { left: left, top: top, width: width, height: height };
}

function paintDissolveMask(canvas, cols, rows, visible) {
  if (canvas.width !== cols) canvas.width = cols;
  if (canvas.height !== rows) canvas.height = rows;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(cols, rows);
  const data = img.data;
  for (let i = 0; i < visible.length; i += 1) {
    const o = i * 4;
    data[o] = 255;
    data[o + 1] = 255;
    data[o + 2] = 255;
    data[o + 3] = visible[i] ? 255 : 0;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

function applyDissolveMask(el, url, sizeX, sizeY, posX, posY) {
  if (!el) return;
  const size = sizeX + "px " + sizeY + "px";
  const pos = posX + "px " + posY + "px";
  el.style.maskImage = "url(" + url + ")";
  el.style.webkitMaskImage = "url(" + url + ")";
  el.style.maskSize = size;
  el.style.webkitMaskSize = size;
  el.style.maskPosition = pos;
  el.style.webkitMaskPosition = pos;
  el.style.maskRepeat = "no-repeat";
  el.style.webkitMaskRepeat = "no-repeat";
}

function clearDissolveMask(el) {
  if (!el) return;
  [
    "maskImage", "webkitMaskImage", "maskSize", "webkitMaskSize",
    "maskPosition", "webkitMaskPosition", "maskRepeat", "webkitMaskRepeat",
  ].forEach((key) => {
    el.style[key] = "";
  });
}

function freezeDissolveView(el, full, clip, z) {
  if (!el || !full) return;
  const width = Math.max(1, full.width);
  const height = Math.max(1, full.height);
  el.style.position = "fixed";
  el.style.left = full.left + "px";
  el.style.top = full.top + "px";
  el.style.width = width + "px";
  el.style.height = height + "px";
  el.style.margin = "0";
  el.style.overflow = "visible";
  el.style.zIndex = String(z);
  el.style.transition = "none";
  el.style.opacity = "1";
  el.style.transform = "none";
  el.style.visibility = "visible";
  el.style.pointerEvents = "none";
  const insetTop = Math.max(0, clip.top - full.top);
  const insetLeft = Math.max(0, clip.left - full.left);
  const insetRight = Math.max(0, (full.left + width) - (clip.left + clip.width));
  const insetBottom = Math.max(0, (full.top + height) - (clip.top + clip.height));
  el.style.clipPath = "inset(" + insetTop + "px " + insetRight + "px " + insetBottom + "px " + insetLeft + "px)";
}

function clearDissolveViewLock(el) {
  if (!el) return;
  clearDissolveMask(el);
  [
    "position", "left", "top", "width", "height", "margin", "overflow", "zIndex",
    "transition", "opacity", "transform", "visibility", "pointerEvents", "clipPath",
  ].forEach((key) => {
    el.style[key] = "";
  });
}

function syncDissolveMasks(session) {
  if (!session) return;
  const oldUrl = paintDissolveMask(session.oldCanvas, session.cols, session.rows, session.oldVisible);
  const newUrl = paintDissolveMask(session.newCanvas, session.cols, session.rows, session.newVisible);
  const sizeX = session.cols * ARCADE_DISSOLVE_CELL;
  const sizeY = session.rows * ARCADE_DISSOLVE_CELL;
  if (session.prev) {
    applyDissolveMask(
      session.prev,
      oldUrl,
      sizeX,
      sizeY,
      session.clip.left - session.oldFull.left,
      session.clip.top - session.oldFull.top,
    );
  }
  if (session.next) {
    applyDissolveMask(
      session.next,
      newUrl,
      sizeX,
      sizeY,
      session.clip.left - session.newFull.left,
      session.clip.top - session.newFull.top,
    );
  }
}

function ensureDissolveBackdrop(clip) {
  let el = document.getElementById("zhtan-arcade-dissolve-bg");
  if (!el) {
    el = document.createElement("div");
    el.id = "zhtan-arcade-dissolve-bg";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
  el.style.left = clip.left + "px";
  el.style.top = clip.top + "px";
  el.style.width = Math.max(0, clip.width) + "px";
  el.style.height = Math.max(0, clip.height) + "px";
  return el;
}

function removeDissolveBackdrop() {
  const el = document.getElementById("zhtan-arcade-dissolve-bg");
  if (el) el.remove();
}

function cancelArcadePixelDissolve() {
  cancelArcadeSnow();
  if (!arcadeDissolve) return;
  if (arcadeDissolve.failSafeTimer) {
    window.clearTimeout(arcadeDissolve.failSafeTimer);
    arcadeDissolve.failSafeTimer = 0;
  }
  const prev = arcadeDissolve.prev;
  const next = arcadeDissolve.next;
  arcadeDissolve = null;
  clearDissolveViewLock(prev);
  clearDissolveViewLock(next);
  if (prev) prev.classList.remove("is-dissolve-out", "is-leaving", "is-under-expand");
  if (next) next.classList.remove("is-dissolve-in", "is-expand-enter");
  document.documentElement.classList.remove("is-arcade-dissolve");
  removeDissolveBackdrop();
}

function finishArcadePixelDissolve() {
  const session = arcadeDissolve;
  if (!session) return;
  if (session.failSafeTimer) {
    window.clearTimeout(session.failSafeTimer);
    session.failSafeTimer = 0;
  }
  arcadeDissolve = null;
  clearDissolveViewLock(session.prev);
  clearDissolveViewLock(session.next);
  if (session.prev) session.prev.classList.remove("is-dissolve-out", "is-leaving", "is-under-expand");
  if (session.next) session.next.classList.remove("is-dissolve-in", "is-expand-enter");
  document.documentElement.classList.remove("is-arcade-dissolve");
  removeDissolveBackdrop();
  window.requestAnimationFrame(() => {
    syncResultsCompact();
    syncChromeHeight();
  });
  const destView = session.next && session.next.getAttribute("data-view");
  if (destView === "workbench") startPendingArcadeTitleType();
}

function stepArcadePixelDissolve() {
  const session = arcadeDissolve;
  if (!session) return;
  const budget = session.perFrame;
  let i;
  for (i = 0; i < budget && session.hideAt < session.hideOrder.length; i += 1) {
    session.oldVisible[session.hideOrder[session.hideAt]] = 0;
    session.hideAt += 1;
  }
  for (i = 0; i < budget && session.showAt < session.showOrder.length; i += 1) {
    session.newVisible[session.showOrder[session.showAt]] = 1;
    session.showAt += 1;
  }
  session.frame += 1;
  syncDissolveMasks(session);
  if (session.hideAt >= session.hideOrder.length && session.showAt >= session.showOrder.length) {
    finishArcadePixelDissolve();
  }
}

function playArcadePixelDissolve(name, opts) {
  const prev = document.querySelector('.view[data-view="' + state.view + '"]');
  const next = document.querySelector('.view[data-view="' + name + '"]');
  if (!prev || !next) {
    showView(name, Object.assign({}, opts || {}, { skipDissolve: true, instant: true }));
    return;
  }
  clearArcadeBayerHovers();
  cancelExpandToWorkbench();
  if (!(opts && opts.skipReveal)) cancelAccountReveal(false);
  cancelArcadePixelDissolve();
  cancelArcadeSnow();
  showView(name, Object.assign({}, opts || {}, {
    skipDissolve: true,
    instant: true,
    skipScroll: true,
  }));
  if (prev) prev.classList.remove("is-leaving");
  if (!(opts && opts.skipScroll)) resetPageScroll();
  startArcadeSnow(prev, next, opts);
}

function syncArcadeBayerClass(card, item) {
  if (!card) return;
  card.classList.remove("is-bayer-25", "is-bayer-50", "is-bayer-75", "is-bayer-100", "is-bayer-invert");
  if (!item || item.level <= 0) return;
  const name = ARCADE_BAYER_CLASSES[item.level];
  if (name) card.classList.add(name);
  if (item.level >= 3) card.classList.add("is-bayer-invert");
}

function clearArcadeBayerHovers() {
  arcadeBayerMap.forEach((item, card) => {
    if (card) syncArcadeBayerClass(card, null);
  });
  arcadeBayerMap.clear();
  clearArcadeEdgeGlitches();
}

function setArcadeBayerDir(card, dir) {
  if (!ARCADE_BAYER_HOVER_ENABLED) return;
  let item = arcadeBayerMap.get(card);
  if (!item) {
    item = { level: 0, dir: 0, hold: 0 };
    arcadeBayerMap.set(card, item);
  }
  if (item.dir !== dir) {
    item.dir = dir;
    item.hold = 0;
  }
  if (dir > 0 && item.level === 0) {
    item.level = 1;
    item.hold = 0;
    syncArcadeBayerClass(card, item);
  }
  startUiFrameClock();
}

function stepArcadeBayerHovers() {
  if (!arcadeBayerMap.size) return;
  if (!wantsArcadeBayerHover()) {
    clearArcadeBayerHovers();
    return;
  }
  const stale = [];
  arcadeBayerMap.forEach((item, card) => {
    if (!card || !card.isConnected) {
      stale.push(card);
      return;
    }
    if (!item.dir) return;
    item.hold += 1;
    if (item.hold < ARCADE_BAYER_HOLD_FRAMES) return;
    item.hold = 0;
    item.level = Math.max(0, Math.min(4, item.level + item.dir));
    if ((item.level === 0 && item.dir < 0) || (item.level === 4 && item.dir > 0)) {
      item.dir = 0;
    }
    syncArcadeBayerClass(card, item);
    if (item.level === 0 && item.dir === 0) stale.push(card);
  });
  stale.forEach((card) => {
    if (card) syncArcadeBayerClass(card, null);
    arcadeBayerMap.delete(card);
  });
}

function bindArcadeBayerHovers() {
  if (document.documentElement.dataset.arcadeBayer === "on") return;
  document.documentElement.dataset.arcadeBayer = "on";
  document.addEventListener("pointerover", (event) => {
    if (!wantsArcadeBayerHover()) return;
    if (event.pointerType === "touch") return;
    const card = event.target.closest(".post-preview");
    if (!card) return;
    if (event.relatedTarget && card.contains(event.relatedTarget)) return;
    if (ARCADE_BAYER_HOVER_ENABLED) setArcadeBayerDir(card, 1);
    startArcadeEdgeGlitch(card);
  });
  document.addEventListener("pointerout", (event) => {
    const card = event.target.closest(".post-preview");
    if (!card) return;
    if (event.relatedTarget && card.contains(event.relatedTarget)) return;
    if (ARCADE_BAYER_HOVER_ENABLED && arcadeBayerMap.has(card)) setArcadeBayerDir(card, -1);
    stopArcadeEdgeGlitch(card);
  });
}


/* t531/t533: 1s continuous edge+text tear, 2s paper pause, loop while hovered */
const ARCADE_GLITCH_ON_MS = 1000;
const ARCADE_GLITCH_OFF_MS = 1000;
const ARCADE_EDGE_GLITCH_MS = 32;
const ARCADE_EDGE_GLITCH_MAX = 12;
const ARCADE_EDGE_OUTSET = 8;
const ARCADE_EDGE_BAND = 6;
const ARCADE_EDGE_COLORS = ["#0D1018", "#0B0B0F", "#1B2334", "#E8F0FF", "#A9B8D4", "#5B6B8A", "#00F0FF", "#FF3B30"];
const ARCADE_TEXT_TEAR_KINDS = ["shift", "red", "shift", "cyan", "shift"];
const ARCADE_TEXT_TEAR_SEL = "h3, .summary, .summary-points, .post-meta, .search-match";

function clearArcadeEdgeGlitches() {
  Array.from(arcadeEdgeGlitchMap.keys()).forEach((card) => stopArcadeEdgeGlitch(card));
}

function clearArcadeTextTear(state) {
  if (!state) return;
  if (state.tearWrap && state.tearWrap.parentNode) state.tearWrap.parentNode.removeChild(state.tearWrap);
  state.tearWrap = null;
  state.tearSlices = null;
}

function stopArcadeEdgeGlitch(card) {
  const state = arcadeEdgeGlitchMap.get(card);
  if (!state) {
    if (card) {
      card.classList.remove("is-glitch-pause", "is-glitch-on");
    }
    return;
  }
  if (state.timer) {
    window.clearTimeout(state.timer);
    state.timer = 0;
  }
  clearArcadeTextTear(state);
  if (state.wrap && state.wrap.parentNode) state.wrap.parentNode.removeChild(state.wrap);
  if (card) card.classList.remove("is-glitch-pause", "is-glitch-on");
  arcadeEdgeGlitchMap.delete(card);
}

function sizeArcadeEdgeGlitch(card, state) {
  const outset = ARCADE_EDGE_OUTSET;
  const width = Math.max(1, Math.round(card.offsetWidth + outset * 2));
  const height = Math.max(1, Math.round(card.offsetHeight + outset * 2));
  if (state.canvas.width !== width || state.canvas.height !== height) {
    state.canvas.width = width;
    state.canvas.height = height;
  }
  state.w = width;
  state.h = height;
  state.outset = outset;
}

function paintArcadeEdgeGlitch(card, state) {
  if (!state || !state.ctx) return;
  sizeArcadeEdgeGlitch(card, state);
  const ctx = state.ctx;
  const w = state.w;
  const h = state.h;
  const band = state.outset + ARCADE_EDGE_BAND;
  ctx.clearRect(0, 0, w, h);
  const count = 8 + Math.floor(Math.random() * (ARCADE_EDGE_GLITCH_MAX - 7));
  for (let i = 0; i < count; i += 1) {
    const side = Math.floor(Math.random() * 4);
    let bw;
    let bh;
    let x;
    let y;
    if (side === 0 || side === 2) {
      bw = 8 + Math.floor(Math.random() * 28);
      bh = 2 + Math.floor(Math.random() * 5);
      x = Math.floor(Math.random() * Math.max(1, w - bw));
      if (side === 0) {
        y = Math.floor(Math.random() * Math.max(1, band - bh + 1));
      } else {
        y = h - band + Math.floor(Math.random() * Math.max(1, band - bh + 1));
      }
    } else {
      bw = 2 + Math.floor(Math.random() * 5);
      bh = 8 + Math.floor(Math.random() * 24);
      y = Math.floor(Math.random() * Math.max(1, h - bh));
      if (side === 3) {
        x = Math.floor(Math.random() * Math.max(1, band - bw + 1));
      } else {
        x = w - band + Math.floor(Math.random() * Math.max(1, band - bw + 1));
      }
    }
    ctx.fillStyle = ARCADE_EDGE_COLORS[(Math.random() * ARCADE_EDGE_COLORS.length) | 0];
    ctx.fillRect(x, y, bw, bh);
    if (Math.random() < 0.45) {
      const split = (Math.random() < 0.5 ? -1 : 1) * (1 + ((Math.random() * 3) | 0));
      ctx.fillStyle = Math.random() < 0.5 ? "#FF3B30" : "#00F0FF";
      ctx.fillRect(x + split, y, Math.max(2, bw - 2), bh);
    }
  }
}

function ensureArcadeTextTear(card, state) {
  if (state.tearWrap && state.tearWrap.parentNode === card && state.tearSlices && state.tearSlices.length) {
    return;
  }
  clearArcadeTextTear(state);
  const wrap = document.createElement("div");
  wrap.className = "zhtan-text-tear";
  if (!ARCADE_BAYER_HOVER_ENABLED) wrap.classList.add("is-on-dark");
  wrap.setAttribute("aria-hidden", "true");
  const sources = Array.from(card.querySelectorAll(ARCADE_TEXT_TEAR_SEL)).filter((el) => {
    return !el.closest(".zhtan-text-tear, .zhtan-edge-glitch");
  });
  const slices = [];
  ARCADE_TEXT_TEAR_KINDS.forEach((kind) => {
    const layer = document.createElement("div");
    layer.className = "zhtan-text-tear-layer is-" + kind;
    sources.forEach((el) => {
      const clone = el.cloneNode(true);
      clone.removeAttribute("id");
      if (clone.tagName === "DETAILS") clone.open = el.open;
      layer.appendChild(clone);
    });
    wrap.appendChild(layer);
    slices.push(layer);
  });
  card.appendChild(wrap);
  state.tearWrap = wrap;
  state.tearSlices = slices;
}

function paintArcadeTextTear(card, state) {
  if (!state.tearSlices || !state.tearSlices.length) return;
  const h = Math.max(1, card.offsetHeight);
  state.tearSlices.forEach((layer) => {
    const band = 3 + Math.floor(Math.random() * 6);
    const y = Math.floor(Math.random() * Math.max(1, h - band));
    const bottom = Math.max(0, h - y - band);
    const dx = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.floor(Math.random() * 10));
    const clip = "inset(" + y + "px 0 " + bottom + "px 0)";
    layer.style.clipPath = clip;
    layer.style.webkitClipPath = clip;
    layer.style.transform = "translateX(" + dx + "px)";
  });
}

function scheduleArcadeGlitchTick(card, state, delay) {
  if (state.timer) {
    window.clearTimeout(state.timer);
    state.timer = 0;
  }
  state.timer = window.setTimeout(() => tickArcadeGlitchCycle(card, state), delay);
}

function enterArcadeGlitchOn(card, state) {
  state.phase = "on";
  state.phaseAt = performance.now();
  card.classList.remove("is-glitch-pause");
  card.classList.add("is-glitch-on");
  if (state.wrap) state.wrap.style.display = "";
  ensureArcadeTextTear(card, state);
  paintArcadeEdgeGlitch(card, state);
  paintArcadeTextTear(card, state);
  scheduleArcadeGlitchTick(card, state, ARCADE_EDGE_GLITCH_MS);
}

function enterArcadeGlitchOff(card, state) {
  state.phase = "off";
  state.phaseAt = performance.now();
  card.classList.remove("is-glitch-on", "is-glitch-pause");
  clearArcadeTextTear(state);
  if (state.ctx && state.canvas) state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);
  if (state.wrap) state.wrap.style.display = "none";
  scheduleArcadeGlitchTick(card, state, ARCADE_GLITCH_OFF_MS);
}

function tickArcadeGlitchCycle(card, state) {
  if (arcadeEdgeGlitchMap.get(card) !== state) return;
  if (!card.isConnected || !wantsArcadeBayerHover()) {
    stopArcadeEdgeGlitch(card);
    return;
  }
  const now = performance.now();
  if (state.phase === "on") {
    if (now - state.phaseAt >= ARCADE_GLITCH_ON_MS) {
      enterArcadeGlitchOff(card, state);
      return;
    }
    if (!document.hidden) {
      paintArcadeEdgeGlitch(card, state);
      paintArcadeTextTear(card, state);
    }
    const remain = ARCADE_GLITCH_ON_MS - (now - state.phaseAt);
    scheduleArcadeGlitchTick(card, state, Math.max(0, Math.min(ARCADE_EDGE_GLITCH_MS, remain)));
    return;
  }
  enterArcadeGlitchOn(card, state);
}

function startArcadeEdgeGlitch(card) {
  if (!card || !wantsArcadeBayerHover()) return;
  if (arcadeEdgeGlitchMap.has(card)) return;
  const wrap = document.createElement("div");
  wrap.className = "zhtan-edge-glitch";
  wrap.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  wrap.appendChild(canvas);
  card.appendChild(wrap);
  const ctx = canvas.getContext("2d");
  const state = {
    wrap: wrap,
    canvas: canvas,
    ctx: ctx,
    timer: 0,
    w: 0,
    h: 0,
    outset: ARCADE_EDGE_OUTSET,
    phase: "on",
    phaseAt: 0,
    tearWrap: null,
    tearSlices: null,
  };
  arcadeEdgeGlitchMap.set(card, state);
  enterArcadeGlitchOn(card, state);
}

const ARCADE_TITLE_BLINK_FRAMES = 8;
const ARCADE_TITLE_CHAR_FRAMES = 2;
let arcadeTitleType = null;

function arcadeTitleKeywords(text) {
  const words = [];
  const seen = new Set();
  const add = function (word) {
    const w = String(word || "").trim();
    if (!w) return;
    const key = w.toLocaleLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    words.push(w);
  };
  (state.rankKeywords || []).forEach(add);
  if (!words.length && typeof extractHighlights === "function") {
    try {
      const hi = extractHighlights(state.query, { title: text, summary: "" });
      ((hi && hi.keywords) || []).forEach(add);
    } catch (err) {}
  }
  if (!words.length) {
    String(state.query || "").split(/[\s,，、]+/).forEach(add);
  }
  return words;
}

function keywordMarkAt(index, ranges) {
  for (let i = 0; i < ranges.length; i += 1) {
    if (index >= ranges[i][0] && index < ranges[i][1]) return true;
  }
  return false;
}

function titleKeywordRanges(text, keywords) {
  const ranges = [];
  const lower = String(text || "").toLocaleLowerCase();
  (keywords || []).forEach((word) => {
    const needle = String(word || "").toLocaleLowerCase();
    if (!needle) return;
    let from = 0;
    while (from <= lower.length - needle.length) {
      const at = lower.indexOf(needle, from);
      if (at < 0) break;
      ranges.push([at, at + needle.length]);
      from = at + Math.max(1, needle.length);
    }
  });
  return ranges;
}

function paintArcadeWorkbenchTitle(el, text, count, keywords, showCursor) {
  if (!el) return;
  const full = String(text || "");
  const n = Math.max(0, Math.min(full.length, count));
  const ranges = titleKeywordRanges(full, keywords);
  el.replaceChildren();
  if (full) el.setAttribute("aria-label", full);
  else el.removeAttribute("aria-label");
  let run = "";
  let runKw = false;
  const flush = function () {
    if (!run) return;
    if (runKw) {
      const mark = document.createElement("mark");
      mark.className = "kw zhtan-title-kw";
      mark.textContent = run;
      el.append(mark);
    } else {
      el.append(document.createTextNode(run));
    }
    run = "";
  };
  for (let i = 0; i < n; i += 1) {
    const kw = keywordMarkAt(i, ranges);
    if (run && kw !== runKw) flush();
    runKw = kw;
    run += full.charAt(i);
  }
  flush();
  if (showCursor) {
    const caret = document.createElement("span");
    caret.className = "zhtan-title-cursor";
    caret.setAttribute("aria-hidden", "true");
    el.append(caret);
  }
}

function workbenchTitleEl() {
  return document.querySelector("#post-card > h2, #post-card h2");
}

function wantsArcadeTitleType() {
  return isArcadeAppTheme() && !prefersUiMotionReduce() && state.view === "workbench";
}

function cancelArcadeTitleType(showFull) {
  const session = arcadeTitleType;
  arcadeTitleType = null;
  if (!session) return;
  if (showFull && session.el && session.el.isConnected) {
    paintArcadeWorkbenchTitle(session.el, session.text, (session.text || "").length, session.keywords, false);
  }
}

function startPendingArcadeTitleType() {
  const session = arcadeTitleType;
  if (!session || session.mode !== "pending") return;
  if (!wantsArcadeTitleType()) {
    cancelArcadeTitleType(true);
    return;
  }
  session.mode = "blink";
  session.phase = 0;
  session.hold = 0;
  session.count = 0;
  session.cursorOn = true;
  paintArcadeWorkbenchTitle(session.el, session.text, 0, session.keywords, true);
  startUiFrameClock();
}

function scheduleArcadeTitleType(text) {
  const full = String(text || "");
  const el = workbenchTitleEl();
  const keywords = arcadeTitleKeywords(full);
  cancelArcadeTitleType(false);
  if (!el) return;
  if (!isArcadeAppTheme() || document.documentElement.dataset.surface === "zhihu") return;
  el.dataset.rawTitle = full;
  if (prefersUiMotionReduce()) {
    paintArcadeWorkbenchTitle(el, full, full.length, keywords, false);
    return;
  }
  arcadeTitleType = {
    el: el,
    text: full,
    keywords: keywords,
    mode: "pending",
    phase: 0,
    hold: 0,
    count: 0,
    cursorOn: true,
  };
  paintArcadeWorkbenchTitle(el, full, 0, keywords, false);
  if (state.view === "workbench" && !isArcadePixelDissolveRunning() && !isArcadeSharedElementRunning()) startPendingArcadeTitleType();
}

function stepArcadeTitleType() {
  const session = arcadeTitleType;
  if (!session || session.mode === "pending") return;
  if (!session.el || !session.el.isConnected || !wantsArcadeTitleType()) {
    cancelArcadeTitleType(true);
    return;
  }
  session.hold += 1;
  if (session.mode === "blink") {
    if (session.hold < ARCADE_TITLE_BLINK_FRAMES) return;
    session.hold = 0;
    session.phase += 1;
    session.cursorOn = session.phase % 2 === 0;
    if (session.phase >= 4) {
      session.mode = "type";
      session.cursorOn = true;
      session.count = 0;
      session.hold = 0;
      if (!session.text) {
        cancelArcadeTitleType(true);
        return;
      }
    }
    paintArcadeWorkbenchTitle(session.el, session.text, session.count, session.keywords, session.cursorOn);
    return;
  }
  if (session.mode === "type") {
    if (session.hold < ARCADE_TITLE_CHAR_FRAMES) return;
    session.hold = 0;
    session.count += 1;
    if (session.count >= session.text.length) {
      paintArcadeWorkbenchTitle(session.el, session.text, session.text.length, session.keywords, false);
      arcadeTitleType = null;
      return;
    }
    paintArcadeWorkbenchTitle(session.el, session.text, session.count, session.keywords, true);
  }
}

function playSpringCascade(elements, startIndex, motion) {
  if (!isSoftMotionTheme() || prefersUiMotionReduce()) return;
  const els = (elements || []).filter(Boolean);
  if (!els.length) return;
  lastCascadeAt = performance.now();
  const start = startIndex || 0;
  const dx = motion && motion.dx != null ? motion.dx : 0;
  const dy = motion && motion.dy != null ? motion.dy : (motion && motion.dx != null ? 0 : 16);
  const stagger = motion && motion.stagger != null ? motion.stagger : CASCADE_STAGGER;
  const duration = motion && motion.duration != null ? motion.duration : CASCADE_MS;
  const ease = (motion && motion.easing) || CASCADE_EASE;
  const baseDelay = motion && motion.delay != null ? motion.delay : start * stagger;
  const from = "translate(" + dx + "px, " + dy + "px)";
  els.forEach((el, i) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.classList.add("is-reordering");
    const anim = el.animate(
      [
        { opacity: 0, transform: from },
        { opacity: 1, transform: "translate(0, 0)" },
      ],
      {
        duration: duration,
        delay: baseDelay + i * stagger,
        easing: ease,
        fill: "both",
      },
    );
    const clear = function () {
      try { anim.cancel(); } catch (err) {}
      el.classList.remove("is-reordering");
    };
    anim.finished.then(clear).catch(clear);
  });
}

function playFadeCascade(elements, startIndex) {
  if (!isSoftMotionTheme() || prefersUiMotionReduce()) return;
  const els = (elements || []).filter(Boolean);
  if (!els.length) return;
  lastCascadeAt = performance.now();
  const start = startIndex || 0;
  els.forEach((el, i) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    el.classList.add("is-reordering");
    const anim = el.animate(
      [
        { opacity: 0 },
        { opacity: 1 },
      ],
      {
        duration: 420,
        delay: (start + i) * CASCADE_STAGGER,
        easing: "ease-out",
        fill: "both",
      },
    );
    const clear = function () {
      try { anim.cancel(); } catch (err) {}
      el.classList.remove("is-reordering");
    };
    anim.finished.then(clear).catch(clear);
  });
}

function resultsViewIsVisible() {
  const view = document.querySelector("#view-results");
  return !!(
    view
    && view.classList.contains("is-active")
    && document.documentElement.dataset.surface === "app"
    && document.body.dataset.view === "results"
  );
}

function playContrastCascade(delayMs) {
  const sides = Array.from(document.querySelectorAll("#contrast-sides .contrast-side"));
  const base = delayMs || 0;
  sides.forEach((el, i) => {
    playSpringCascade([el], 0, {
      dx: i === 0 ? -56 : 56,
      dy: 0,
      delay: base,
      stagger: 0,
    });
  });
}

function wantsSoftAppMotion() {
  return isSoftMotionTheme()
    && document.documentElement.dataset.surface === "app"
    && !prefersUiMotionReduce();
}

const SOFT_SCROLL_LERP = 0.24;
const SOFT_SCROLL_STOP = 0.35;
let softScrollMap = new Map();
let softScrollBound = false;

function bindSoftScrollInertia() {
  if (softScrollBound) return;
  softScrollBound = true;
  window.addEventListener("wheel", onSoftScrollWheel, { passive: false, capture: true });
  window.addEventListener("keydown", onSoftScrollCancelKeys, { passive: true });
  window.addEventListener("pointerdown", cancelSoftScrollInertia, { passive: true });
}

function onSoftScrollCancelKeys(event) {
  if (!event) return;
  const key = event.key;
  if (key === "PageUp" || key === "PageDown" || key === "Home" || key === "End" || key === "ArrowUp" || key === "ArrowDown" || key === " ") {
    cancelSoftScrollInertia();
  }
}

function cancelSoftScrollInertia() {
  softScrollMap.forEach((session) => {
    if (session && session.raf) {
      window.cancelAnimationFrame(session.raf);
      session.raf = 0;
    }
  });
  softScrollMap.clear();
}

function syncSoftScrollInertia() {
  if (!wantsSoftAppMotion()) cancelSoftScrollInertia();
}

function softScrollMax(el, axis) {
  if (axis === "x") return Math.max(0, el.scrollWidth - el.clientWidth);
  return Math.max(0, el.scrollHeight - el.clientHeight);
}

function softOverflowAllows(el, axis) {
  const style = window.getComputedStyle(el);
  const overflow = axis === "x" ? style.overflowX : style.overflowY;
  const root = el === document.scrollingElement || el === document.documentElement || el === document.body;
  if (!root && overflow !== "auto" && overflow !== "scroll" && overflow !== "overlay") return false;
  return softScrollMax(el, axis) > 1;
}

function softCanScroll(el, dx, dy) {
  const useY = Math.abs(dy) >= Math.abs(dx);
  if (useY) {
    if (!softOverflowAllows(el, "y")) return false;
    if (dy > 0 && el.scrollTop < softScrollMax(el, "y") - 0.5) return true;
    if (dy < 0 && el.scrollTop > 0.5) return true;
    return false;
  }
  if (!softOverflowAllows(el, "x")) return false;
  if (dx > 0 && el.scrollLeft < softScrollMax(el, "x") - 0.5) return true;
  if (dx < 0 && el.scrollLeft > 0.5) return true;
  return false;
}

function softScrollParent(start, dx, dy) {
  let node = start;
  if (node && node.nodeType === 3) node = node.parentElement;
  while (node && node !== document) {
    if (node === document.body) {
      node = document.documentElement;
      continue;
    }
    if (softCanScroll(node, dx, dy)) return node;
    if (node === document.documentElement || node === document.scrollingElement) break;
    node = node.parentElement;
  }
  const root = document.scrollingElement || document.documentElement;
  if (root && softCanScroll(root, dx, dy)) return root;
  return null;
}

function softWheelDelta(event) {
  let dx = event.deltaX;
  let dy = event.deltaY;
  if (event.shiftKey && dx === 0 && dy !== 0) {
    dx = dy;
    dy = 0;
  }
  const line = 16;
  if (event.deltaMode === 1) {
    dx *= line;
    dy *= line;
  } else if (event.deltaMode === 2) {
    dx *= window.innerWidth;
    dy *= window.innerHeight;
  }
  return { dx: dx, dy: dy };
}

function isSoftScrollRoot(el) {
  if (!el) return false;
  const root = document.scrollingElement || document.documentElement;
  return el === root || el === document.documentElement || el === document.body;
}

function isOwnerOrDebateWheelTarget(target) {
  if (!target || !target.closest) return false;
  return Boolean(target.closest("#author-slot, .owner-root, .owner-chat-log, .owner-reading-text, .debate-root, .ds-stage, .ds-msgs, .ds-chat-log, .dm-panel, #debate-modal"));
}

function onSoftScrollWheel(event) {
  if (!wantsSoftAppMotion()) return;
  if (event.ctrlKey || event.defaultPrevented) return;
  if (event.target && event.target.closest && event.target.closest("input, textarea, select, [contenteditable], [contenteditable='true']")) return;
  if (isOwnerOrDebateWheelTarget(event.target)) {
    cancelSoftScrollInertia();
    return;
  }
  if (typeof kwDrag !== "undefined" && kwDrag && kwDrag.moved) return;
  if (document.body && document.body.classList.contains("is-pet-drag")) return;
  if (document.querySelector(".kw-pill.is-dragging")) return;
  const delta = softWheelDelta(event);
  if (!delta.dx && !delta.dy) return;
  let wheelStart = event.target;
  if (typeof isDebateModalOpen === "function" && isDebateModalOpen()) {
    const forced = debateWheelScroller(event.target);
    if (forced) wheelStart = forced;
  }
  const scroller = softScrollParent(wheelStart, delta.dx, delta.dy);
  if (!scroller) return;
  if (typeof isDebateModalOpen === "function" && isDebateModalOpen()) {
    const modal = typeof debateModal === "function" ? debateModal() : $("debate-modal");
    if (modal && scroller !== modal && !modal.contains(scroller)) return;
  }
  if (!isSoftScrollRoot(scroller)) {
    cancelSoftScrollInertia();
    return;
  }
  event.preventDefault();
  let session = softScrollMap.get(scroller);
  if (!session) {
    session = {
      el: scroller,
      tx: scroller.scrollLeft,
      ty: scroller.scrollTop,
      raf: 0,
    };
    softScrollMap.set(scroller, session);
  }
  session.tx = Math.max(0, Math.min(softScrollMax(scroller, "x"), session.tx + delta.dx));
  session.ty = Math.max(0, Math.min(softScrollMax(scroller, "y"), session.ty + delta.dy));
  if (!session.raf) session.raf = window.requestAnimationFrame(function step(now) {
    if (softScrollMap.get(scroller) !== session) return;
    const el = session.el;
    const nx = el.scrollLeft + (session.tx - el.scrollLeft) * SOFT_SCROLL_LERP;
    const ny = el.scrollTop + (session.ty - el.scrollTop) * SOFT_SCROLL_LERP;
    const dx = session.tx - nx;
    const dy = session.ty - ny;
    el.scrollLeft = Math.abs(dx) < SOFT_SCROLL_STOP ? session.tx : nx;
    el.scrollTop = Math.abs(dy) < SOFT_SCROLL_STOP ? session.ty : ny;
    if (Math.abs(session.tx - el.scrollLeft) < SOFT_SCROLL_STOP && Math.abs(session.ty - el.scrollTop) < SOFT_SCROLL_STOP) {
      el.scrollLeft = session.tx;
      el.scrollTop = session.ty;
      session.raf = 0;
      softScrollMap.delete(el);
      return;
    }
    session.raf = window.requestAnimationFrame(step);
  });
}

let softEnterObserver = null;

function softCardInView(el) {
  if (!el || !el.getBoundingClientRect) return false;
  const box = el.getBoundingClientRect();
  const vh = window.innerHeight || 0;
  const vw = window.innerWidth || 0;
  const slop = 12;
  return box.bottom > slop && box.top < vh - slop && box.right > slop && box.left < vw - slop && box.width > 0 && box.height > 0;
}

function collectSoftEnterCards() {
  const posts = Array.from(document.querySelectorAll("#result-list .post-preview[data-id]"));
  const facts = Array.from(document.querySelectorAll("#web-facts-list .web-fact"));
  return posts.concat(facts);
}

function markSoftEnterDone(el) {
  if (!el) return;
  el.classList.remove("is-enter-pending");
  el.dataset.softEnter = "done";
  if (softEnterObserver) {
    try { softEnterObserver.unobserve(el); } catch (err) {}
  }
}

function clearSoftEnterPending(el) {
  if (!el) return;
  el.classList.remove("is-enter-pending");
  if (softEnterObserver) {
    try { softEnterObserver.unobserve(el); } catch (err) {}
  }
}

function ensureSoftEnterObserver() {
  if (softEnterObserver || typeof IntersectionObserver !== "function") return softEnterObserver;
  softEnterObserver = new IntersectionObserver(function (entries) {
    if (!wantsSoftAppMotion() || !resultsViewIsVisible()) return;
    const batch = [];
    entries.forEach((entry) => {
      if (!entry.isIntersecting || !entry.target) return;
      const el = entry.target;
      if (el.dataset.softEnter === "done") {
        try { softEnterObserver.unobserve(el); } catch (err) {}
        return;
      }
      batch.push(el);
    });
    if (!batch.length) return;
    batch.sort(function (a, b) {
      return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
    });
    batch.forEach((el) => markSoftEnterDone(el));
    playSpringCascade(batch, 0, POST_ENTER_MOTION);
  }, {
    root: null,
    rootMargin: "0px 0px -8% 0px",
    threshold: 0.15,
  });
  return softEnterObserver;
}

function playSoftEnterCards(elements, motion) {
  const els = (elements || []).filter(Boolean);
  if (!els.length) return;
  if (!isSoftMotionTheme() || prefersUiMotionReduce()) {
    els.forEach((el) => {
      clearSoftEnterPending(el);
      el.dataset.softEnter = "done";
    });
    return;
  }
  const now = [];
  const later = [];
  const visible = resultsViewIsVisible();
  els.forEach((el) => {
    if (el.dataset.softEnter === "done") return;
    if (visible && softCardInView(el)) now.push(el);
    else later.push(el);
  });
  const obs = ensureSoftEnterObserver();
  if (!obs) {
    now.push.apply(now, later);
    later.length = 0;
  } else {
    later.forEach((el) => {
      el.classList.add("is-enter-pending");
      obs.observe(el);
    });
  }
  if (now.length) {
    now.forEach((el) => markSoftEnterDone(el));
    playSpringCascade(now, 0, motion || POST_ENTER_MOTION);
  }
}

function bindSoftEnterObserver() {
  ensureSoftEnterObserver();
}

function syncSoftEnterMotion() {
  if (wantsSoftAppMotion()) return;
  collectSoftEnterCards().forEach((el) => clearSoftEnterPending(el));
  if (softEnterObserver) {
    softEnterObserver.disconnect();
    softEnterObserver = null;
  }
}

function playResultsEnterCascade(force) {
  if (!isSoftMotionTheme() || prefersUiMotionReduce()) {
    collectSoftEnterCards().forEach((el) => {
      clearSoftEnterPending(el);
      el.dataset.softEnter = "done";
    });
    return;
  }
  if (!force && !resultsViewIsVisible()) return;
  if (!force && performance.now() - lastCascadeAt < 200) return;
  playContrastCascade(40);
  playSoftEnterCards(collectSoftEnterCards(), POST_ENTER_MOTION);
}

function cancelWarmResultMotions() {
  warmResultMotions.forEach((item) => {
    try { item.cancel(); } catch (err) {}
  });
  warmResultMotions = [];
  document.querySelectorAll(".zhtan-card-ghost").forEach((el) => el.remove());
}

function captureWarmResultCards(list) {
  const firstRects = new Map();
  const oldNodes = [];
  if (!list || !isWarmTheme() || prefersUiMotionReduce()) {
    return { firstRects, oldNodes };
  }
  list.querySelectorAll(".post-preview[data-id]").forEach((el) => {
    firstRects.set(el.dataset.id, el.getBoundingClientRect());
    oldNodes.push(el);
  });
  return { firstRects, oldNodes };
}

function playWarmResultListMotion(list, firstRects, oldNodes) {
  cancelWarmResultMotions();
  if (!list || !isWarmTheme() || prefersUiMotionReduce()) return;
  if (!resultsViewIsVisible()) return;
  const next = [...list.querySelectorAll(".post-preview[data-id]")];
  const nextIds = new Set(next.map((el) => el.dataset.id));
  if (!firstRects.size || !next.some((el) => firstRects.has(el.dataset.id))) {
    playSoftEnterCards(next, POST_ENTER_MOTION);
    return;
  }

  oldNodes.forEach((el) => {
    if (nextIds.has(el.dataset.id)) return;
    const rect = firstRects.get(el.dataset.id);
    if (!rect) return;
    const ghost = el;
    ghost.classList.add("zhtan-card-ghost", "is-reordering");
    ghost.style.left = rect.left + "px";
    ghost.style.top = rect.top + "px";
    ghost.style.width = rect.width + "px";
    document.body.append(ghost);
    const anim = ghost.animate(
      [
        { opacity: 1, transform: "translateY(0px)" },
        { opacity: 0, transform: "translateY(-10px)" },
      ],
      { duration: 320, easing: "ease-out", fill: "forwards" },
    );
    warmResultMotions.push(anim);
    anim.finished.then(function () { ghost.remove(); }).catch(function () { ghost.remove(); });
  });

  const entering = [];
  next.forEach((el) => {
    const first = firstRects.get(el.dataset.id);
    const last = el.getBoundingClientRect();
    let anim;
    if (first) {
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      el.classList.add("is-reordering");
      anim = el.animate(
        [
          { transform: "translate(" + dx + "px, " + dy + "px)" },
          { transform: "translate(0, 0)" },
        ],
        { duration: WARM_SORT_MS, easing: "ease-out", fill: "backwards" },
      );
    } else {
      entering.push(el);
      return;
    }
    warmResultMotions.push(anim);
    const clear = function () { el.classList.remove("is-reordering"); };
    anim.finished.then(clear).catch(clear);
  });
  next.forEach((el) => {
    if (firstRects.has(el.dataset.id)) el.dataset.softEnter = "done";
  });
  playSoftEnterCards(entering, POST_ENTER_MOTION);
}

function resultFields(item) {
  return Object.fromEntries(["category", "summary_title", "bullets", "excerpt", "source_question", "is_historical_case", "event_relation"]
    .filter(key => item[key] !== undefined).map(key => [key, item[key]]));
}

function selectedAngles(flow) {
  const choices = [];
  for (const q of flow?.result?.questionnaire?.questions || []) {
    for (const o of q.options) if (flow.selections?.[q.id]?.includes(o.id)) {
      choices.push({ key: q.id, id: o.id, questionId: q.id, label: o.label, text: (q.title === "关注重点" ? "关注" : q.title || q.text) + "：" + o.label });
    }
  }
  return [...choices, ...(flow?.custom_angles || []).map((text, index) => ({ key: null, id: text, questionId: "custom:" + index, label: text, text: "补充：" + text }))];
}

function renderResultAngles() {
  const box = $("result-angles");
  const flow = questionnaireFlow;
  const angles = selectedAngles(flow);
  box.replaceChildren();
  if (!angles.length) {
    const hint = makeEl("span");
    hint.textContent = flow?.saved ? "未选择视角条件，当前展示综合观点" : "已跳过视角定制，当前展示综合观点";
    box.append(hint);
  }
  for (const angle of angles) {
    const chip = makeEl("button", "bubble");
    chip.type = "button";
    chip.textContent = angle.text + " ×";
    chip.setAttribute("aria-label", "移除" + angle.text);
    chip.onclick = () => void removeResultAngle(flow, angle);
    box.append(chip);
  }
  const edit = makeEl("button", "chip");
  edit.type = "button";
  edit.textContent = angles.length ? "调整视角" : "补充筛选条件";
  edit.onclick = () => void startQuestionnaire(state.query, { view: "results" });
  box.append(edit);
  /* 卡带来源提示：只提示，不写 custom_angles、不自动重筛。
     用户点「当作补充视角」才并入并重新筛选；也可以直接叉掉。 */
  const source = state.cardSource;
  if (source && !source.dismissed && flow && flow.query === source.title) {
    const used = (flow.custom_angles || []).includes(source.keyword);
    const wrap = makeEl("span", "card-source" + (used ? " is-used" : ""));
    const tag = makeEl("span", "card-source-tag");
    tag.textContent = "来自卡带：" + source.keyword;
    wrap.append(tag);
    if (!used) {
      const use = makeEl("button", "card-source-use");
      use.type = "button";
      use.textContent = "当作补充视角";
      use.onclick = () => void applyCardSourceAngle(flow, source);
      wrap.append(use);
    }
    const drop = makeEl("button", "card-source-drop");
    drop.type = "button";
    drop.textContent = "×";
    drop.setAttribute("aria-label", "移除卡带来源提示");
    drop.onclick = () => {
      source.dismissed = true;
      renderResultAngles();
    };
    wrap.append(drop);
    box.append(wrap);
  }
  box.inert = Boolean(flow?.updating);
}

/* 「当作补充视角」：把卡带第一关键词并进 custom_angles，然后走现有重新筛选。 */
async function applyCardSourceAngle(previous, source) {
  if (previous !== questionnaireFlow || previous.updating || !source) return;
  const custom_angles = (previous.custom_angles || []).slice();
  if (!custom_angles.includes(source.keyword)) custom_angles.push(source.keyword);
  const flow = { ...previous, custom_angles, updating: true, complete: false, launch: { view: "results" } };
  questionnaireFlow = flow;
  renderResultAngles();
  setResultsNote("正在按卡带关键词重新筛选…");
  try {
    const { topic, questionnaire } = flow.result;
    flow.saved = await questionnaireRequest("answers", "PUT", {
      topicKey: topic.key, questionnaireVersion: questionnaire.version, expectedRevision: previous.saved.revision,
      selections: flow.selections, custom_angles, skipped: false,
    }, flow);
    if (questionnaireFlow !== flow) return;
    await showQuestionnaireResults(flow);
  } catch (error) {
    if (questionnaireFlow !== flow) return;
    flow.failed = true;
    showView("questionnaire");
    questionnaireError(flow, error.message, () => void startQuestionnaire(flow.query, flow.launch));
  } finally {
    flow.updating = false;
    if (questionnaireFlow === flow) renderResultAngles();
  }
}

async function removeResultAngle(previous, angle) {
  if (previous !== questionnaireFlow || previous.updating) return;
  const selections = { ...previous.selections };
  let custom_angles = previous.custom_angles || [];
  if (angle.key) selections[angle.key] = selections[angle.key].filter(id => id !== angle.id);
  else custom_angles = custom_angles.filter(a => a !== angle.id);
  const flow = { ...previous, selections, custom_angles, updating: true, complete: false, launch: { view: "results" } };
  questionnaireFlow = flow;
  renderResultAngles();
  setResultsNote("正在按新的视角重新筛选…");
  try {
    const { topic, questionnaire } = flow.result;
    flow.saved = await questionnaireRequest("answers", "PUT", {
      topicKey: topic.key, questionnaireVersion: questionnaire.version, expectedRevision: previous.saved.revision,
      selections, custom_angles, skipped: false,
    }, flow);
    if (questionnaireFlow !== flow) return;
    await showQuestionnaireResults(flow);
  } catch (error) {
    if (questionnaireFlow !== flow) return;
    flow.failed = true;
    showView("questionnaire");
    questionnaireError(flow, error.message, () => void startQuestionnaire(flow.query, flow.launch));
  } finally {
    flow.updating = false;
    if (questionnaireFlow === flow) renderResultAngles();
  }
}

/* 卡带模块（cardtape.js）只负责渲染卡面，抽词和跳转都从这里拿，
   免得两套关键词规则各写一遍。 */
window.ZhitanCardBridge = {
  extract(card) {
    return extractCardKeywords(card);
  },
  replay(payload) {
    return replayFromCard(payload);
  },
  openWorkbench(card) {
    return openWorkbenchFromCard(card);
  },
};

function matchedAngles(post) {
  const match = post?.matching;
  if (!match || !questionnaireFlow?.personalized || questionnaireFlow.query !== state.query) return [];
  const angles = selectedAngles(questionnaireFlow);
  const factors = match.matchedFactors || [];
  return angles.flatMap(angle => {
    const sameLabel = angles.filter(other => other.label === angle.label).length;
    const candidates = factors.filter(f => f.value === angle.label);
    const factor = candidates.find(f => {
      if (f.questionId && f.questionId !== angle.questionId) return false;
      if (f.factorId) return f.factorId === angle.questionId || f.factorId === angle.questionId + ":" + angle.id;
      return f.questionId === angle.questionId || sameLabel === 1;
    });
    // Older responses may only carry labels. An ambiguous label cannot identify a dimension.
    if (!factor && !(sameLabel === 1 && !candidates.length && match.matched_dimensions?.includes(angle.label))) return [];
    return [{ ...angle, factor, displayLabel: sameLabel > 1 ? angle.text : angle.label }];
  });
}

function appendAngleEvidence(container, post, promotion = 0) {
  if (!post?.matching || !questionnaireFlow?.personalized || questionnaireFlow.query !== state.query) return;
  const hits = matchedAngles(post);
  const box = makeEl("div", "result-hit");
  if (!hits.length) {
    box.textContent = "现有摘要与所选关注点联系较弱，保留作背景参考。";
  } else {
    if (promotion > 0) box.append(setText(makeEl("strong"), "比综合排序提前 " + promotion + " 位"));
    for (const angle of hits) {
      const factor = angle.factor;
      const line = makeEl("div");
      line.append(setText(makeEl("strong"), angle.displayLabel));
      if (factor?.evidenceQuote) {
        const source = factor.evidenceField === "title" ? "标题" : factor.evidenceField === "summary" ? "摘要" : "来源";
        line.append(document.createTextNode(" · " + source + (factor.method === "lexical" ? "提到" : "依据") + "「" + factor.evidenceQuote + "」"));
      }
      box.append(line);
    }
  }
  container.append(box);
}

function renderCards() {
  clearArcadeBayerHovers();
  const list = $("result-list");
  const posts = visiblePosts();
  const impact = $("angle-impact");
  const personal = questionnaireFlow?.personalized && questionnaireFlow.query === state.query;
  const byMatch = personal && state.sort === "match";
  const baseline = byMatch ? visiblePosts("default") : [];
  if (impact) {
    impact.hidden = !personal;
    if (personal) {
      const labels = selectedAngles(questionnaireFlow).map(a => a.label);
      const matched = posts.filter(p => matchedAngles(p).length);
      const promoted = matched.filter(p => baseline.indexOf(p) > posts.indexOf(p)).length;
      const sortLabel = SORTS.find(s => s.id === state.sort)?.label || "综合";
      const effect = byMatch
        ? (promoted ? "按匹配度查看时，" + promoted + " 篇比综合排序更靠前" : "按匹配度查看时，命中帖子的名次没有提前")
        : "当前按「" + sortLabel + "」展示，可切换到「按视角匹配度」";
      impact.textContent = "你关注" + labels.slice(0, 2).map(s => "「" + s + "」").join("、") +
        (labels.length > 2 ? "等 " + labels.length + " 项" : "") + "，当前列表有 " + matched.length + " 篇命中。" + effect + "。";
    }
  }
  const empty = $("empty-filter");
  empty.classList.toggle("hidden", posts.length > 0);
  if (!state.posts.length) {
    empty.textContent = state.dataMode === "official" ? "没有找到相关帖子。" : "暂无可展示的问答。";
  } else {
    empty.textContent = state.dataMode === "official" ? "没有符合当前筛选的问答。" : "没有符合当前筛选的示意问答。";
  }
  const warmMotion = captureWarmResultCards(list);
  list.replaceChildren();
  posts.forEach((post, position) => {
    const article = makeEl("article", "post-preview");
    article.id = `post-${post.contentId}`;
    article.dataset.id = String(post.contentId);
    const hi = extractHighlights(state.query, post);
    const category = postCategory(post);
    const index = visiblePostNumber(post, posts);
    const info = makeEl("div", "result-card-info");
    const meta = makeEl("span", "post-meta");
    const when = formatDate(post.createTime || post.editTime);
    meta.textContent = [post.authorName || "作者未提供", when, formatCount(post.voteUpCount) + " 赞同", formatCount(post.commentCount) + " 评论"].filter(Boolean).join(" · ");
    const badges = makeEl("div", "post-tags");
    const match = post.matching;
    if (questionnaireFlow?.personalized && (match?.match_score != null || match?.rating)) {
      const score = match.match_score ?? match.rating * 20;
      const level = match.match_level || (score >= 75 ? "high" : score >= 35 ? "medium" : "reference");
      const badge = makeEl("span", "match-badge match-" + level);
      badge.textContent = {high: "高度契合", medium: "部分契合", reference: "延伸参考"}[level];
      badge.title = "视角匹配度 " + score + "/100" + (match.rating ? " · " + match.rating + "/5 星" : "") + (match.matchMethod === "lexical" ? " · 根据原文词语命中计算" : "");
      badge.tabIndex = 0;
      badge.setAttribute("aria-label", badge.textContent + "，" + badge.title);
      badges.append(badge);
    }
    const tag = makeEl("button", "bubble");
    tag.type = "button";
    tag.textContent = category;
    tag.dataset.tag = category;
    tag.setAttribute("aria-pressed", String(state.selectedTags.has(category)));
    tag.onclick = e => { e.stopPropagation(); toggleTag(category); };
    const rank = makeEl("small");
    rank.textContent = "#" + index;
    badges.append(tag, rank);
    info.append(meta, badges);
    const title = makeEl("h3");
    const excerpt = post.excerpt ?? post.summary ?? "";
    const points = post.bullets || hi.points;
    const heading = post.summary_title || match?.brief || points[0] || post.headline || "查看来源了解详情";
    highlightField(title, heading);
    article.append(info, title);
    const listEl = makeEl("ul", "summary-points");
    for (const point of points.filter(p => p !== heading).slice(0, 3)) {
      const li = makeEl("li");
      highlightField(li, point);
      listEl.append(li);
    }
    if (listEl.childElementCount) article.append(listEl);
    appendAngleEvidence(article, post, byMatch ? baseline.indexOf(post) - position : 0);
    const foot = makeEl("div", "result-actions");
    const source = makeEl("span", "result-source");
    source.textContent = "来源：" + (post.source_question || post.title || "知乎");
    source.title = source.textContent;
    foot.append(source);
    const original = makeEl("p", "result-excerpt");
    original.hidden = true;
    original.id = "excerpt-" + post.contentId;
    highlightField(original, excerpt);
    if (excerpt) {
      const expand = makeEl("button", "chip");
      expand.type = "button";
      expand.textContent = "展开原文";
      expand.setAttribute("aria-expanded", "false");
      expand.setAttribute("aria-controls", original.id);
      expand.onclick = e => { e.stopPropagation(); original.hidden = !original.hidden; expand.textContent = original.hidden ? "展开原文" : "收起原文"; expand.setAttribute("aria-expanded", String(!original.hidden)); };
      foot.append(expand);
    }
    const save = makeEl("button", "chip open-origin-keep");
    save.type = "button";
    const kept = savedComparisons.has(comparisonKey(post));
    save.setAttribute("aria-pressed", String(kept));
    save.textContent = kept ? "已收藏对比" : "收藏对比";
    save.onclick = e => { e.stopPropagation(); toggleComparison(post); };
    foot.append(save);
    const href = safeHttpUrl(post.url);
    if (href) appendOriginalActions(foot, href, "打开原帖");
    article.append(foot, original);
    article.addEventListener("click", () => openWorkbench(post, article));
    list.append(article);
  });
  playWarmResultListMotion(list, warmMotion.firstRects, warmMotion.oldNodes);
}

function contrastSignature(box) {
  const root = box || $("contrast-sides");
  if (!root) return "";
  return Array.from(root.querySelectorAll(".contrast-side")).map((col) => {
    const heading = col.querySelector("h3");
    const label = heading ? heading.textContent || "" : "";
    const ids = Array.from(col.querySelectorAll(".source-btn")).map((btn) => btn.dataset.id || "");
    return label + ":" + ids.join(",");
  }).join("|");
}

function fillWideContrast() {
  $("compare-dialog-title").textContent = "宽屏对照 · " + ($("contrast-dims").querySelector('[aria-pressed="true"]')?.textContent || "新旧对照");
  const body = $("compare-wide-sides");
  const source = $("contrast-sides");
  body.replaceChildren(...Array.from(source.children, side => side.cloneNode(true)));
  body.classList.toggle("is-single", source.classList.contains("is-single"));
  if (!body.childElementCount) body.textContent = $("contrast-reason").textContent;
}
function contrastSnippet(post, side, current) {
  const argument = side.items?.find((item) => item.id === post.contentId);
  if (argument?.stance_reason && argument?.quote) {
    return argument.stance_reason + " · “" + argument.quote + "”";
  }
  const axis = current && current.keywordAxis;
  const quote = argument?.quote || preferredEvidenceQuote(post, axis ? [axis] : []);
  const hay = postSituationText(post) || compactText(post && post.summary);
  let snippet = quote;
  if (axis) {
    const hasAxis = (text) => compactText(text).toLocaleLowerCase().includes(axis.toLocaleLowerCase());
    if (!snippet || !hasAxis(snippet)) snippet = pickSnippet(hay, [axis]) || extractHighlights(state.query, post).snippet;
  } else if (!snippet) {
    snippet = extractHighlights(state.query, post).snippet;
  }
  if (argument?.cue) return argument.cue + (snippet ? " · “" + snippet + "”" : "");
  return snippet || "";
}
function renderContrast() {
  const box = $("contrast-sides");
  const tags = $("contrast-dims");
  const reasonEl = $("contrast-reason");
  const visible = visiblePosts();
  const dims = availableContrastDims(visible);
  const current = applyKeywordAxis(selectedContrastDim(dims));
  const byId = Object.fromEntries((state.posts || []).map((post) => [post.contentId, post]));

  if (tags) {
    tags.replaceChildren();
    dims.forEach((dim) => {
      const btn = makeEl("button", "bubble");
      btn.type = "button";
      btn.dataset.dim = dim.id;
      btn.setAttribute("aria-pressed", current && current.id === dim.id ? "true" : "false");
      setText(btn, dim.label);
      btn.addEventListener("click", () => {
        state.contrastDim = dim.id;
        if (questionnaireFlow) questionnaireFlow.manualTab = true;
        if (dim.id === "stance") { if (stanceBatch?.data?.status === "unavailable") stanceBatch.data = null; void requestStance(); }
        renderContrast();
      });
      tags.append(btn);
    });
    tags.hidden = !dims.length;
    tags.classList.toggle("is-empty", !dims.length);
  }

  if (reasonEl) {
    setText(reasonEl, current ? current.reason : "这批结果里还没有足够清楚的对照点，所以没有硬切成两侧。");
  }

  const lead = $("compare-default");
  if (lead) {
    const showLead = situationFlowActive(questionnaireFlow) && !questionnaireFlow.manualTab && current && current.id === "situation";
    lead.hidden = !showLead;
    if (showLead) {
      const picked = situationPickedLabels(questionnaireFlow);
      const sideIds = (current.sides || []).map((side) => side.id);
      if ((current.sides || []).length >= 2) {
        lead.textContent = `已按你选的${picked || "条件"}，对照贴合你处境的说法和条件不同的说法。`;
      } else if (sideIds.includes("situation-diff") && !sideIds.includes("situation-fit")) {
        lead.textContent = `已按你选的${picked || "条件"}默认展开。下面只列出条件不同的说法。`;
      } else {
        lead.textContent = `已按你选的${picked || "条件"}，先列出贴合你处境的说法。`;
      }
    }
  }
  const prevSig = contrastSignature(box);
  box.replaceChildren();
  box.classList.toggle("is-single", !current || (current.sides || []).length < 2);
  if (!current) return;
  current.sides.forEach((side) => {
    const col = makeEl("div", "contrast-side");
    const heading = makeEl("h3");
    setText(heading, side.label || "");
    col.append(heading);
    if (side.cue) {
      const cue = makeEl("p", "contrast-cue");
      setText(cue, side.cue);
      col.append(cue);
    }
    (side.sourceIds || []).forEach((id) => {
      const post = byId[id];
      if (!post) return;
      const btn = makeEl("button", "source-btn");
      btn.type = "button";
      btn.dataset.id = post.contentId;
      const argument = side.items?.find(i => i.id === id);
      if (argument?.bothSides) {
        const badge = makeEl("span", "both-sides-badge");
        badge.textContent = "两侧都有";
        btn.append(badge);
      }
      const name = makeEl("span", "source-name");
      const number = visiblePostNumber(post, visible);
      setText(name, (post.authorName || "知乎来源") + (number ? " · 定位 #" + number + " ↗" : " ↗"));
      if (post.is_historical_case) { const badge = makeEl("span", "history-badge"); badge.textContent = "历史同类事件"; btn.append(badge); }
      btn.append(name);
      const when = formatDate(post.createTime || post.editTime);
      if (when) {
        const timeEl = makeEl("span", "source-date");
        setText(timeEl, when);
        btn.append(timeEl);
      }
      const small = makeEl("small");
      small.textContent = contrastSnippet(post, side, current);
      btn.append(small);
      btn.addEventListener("click", () => highlightPost(post.contentId));
      col.append(btn);
    });
    box.append(col);
  });
  if ($("compare-dialog").open) fillWideContrast();
  if (resultsViewIsVisible() && contrastSignature(box) !== prevSig) playContrastCascade();
}

function highlightPost(contentId) {
  if (!$(`post-${contentId}`)) {
    state.selectedTags.clear();
    state.savedOnly = false;
    renderResults();
  }
  const needEnter = state.view !== "results";
  if (needEnter) showView("results");
  window.setTimeout(() => {
    const target = $(`post-${contentId}`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.add("is-flash");
    clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => target.classList.remove("is-flash"), 1600);
  }, needEnter ? VIEW_MS : 40);
}

function cycleHighlight() {
  const posts = visiblePosts();
  if (!posts.length) return;
  pet.cycle = (pet.cycle + 1) % posts.length;
  highlightPost(posts[pet.cycle].contentId);
}

function renderResults() {
    revealQueryTitle(state.query, false);
  syncRankKeywords(state.query);
  renderKwBar();
  const input = $("search-input");
  if (input && document.activeElement !== input) input.value = state.query;
  const note = $("sample-note");
  if (state.dataMode === "official") {
    note.textContent = "";
    note.hidden = true;
  } else {
    note.hidden = false;
    note.textContent = state.note || SAMPLE_NOTE;
  }
  renderDemoTopics();
  renderResultAngles();
  renderFilters();
  renderCards();
  renderContrast();
  renderWebFactsIfChanged();
  applyTheme(state.theme, false);
  syncArcadeDecor();
  window.requestAnimationFrame(() => syncColumnStick({ reclamp: true }));
}

function fillPreservedSummary(el, value) {
  const raw = String(value || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  el.replaceChildren();
  if (!raw) return;
  raw.split("\n").forEach((line) => {
    const row = makeEl("span", "post-summary-line");
    setText(row, line);
    el.append(row);
  });
}

function fillWorkbench(post) {
  cancelArcadeTitleType(false);
  const card = $("post-card");
  card.replaceChildren();
  if (!post) return;
  const title = makeEl("h2");
  const titleText = post.title || "";
    setText(title, titleText);
  // 工作台左栏说明白这段是什么：官方摘要，不是原帖正文
  const summaryLabel = makeEl("p", "post-summary-label");
  // 拿不到这一篇的摘要时用的是同问题其他回答的摘要，标题要说清楚
  setText(summaryLabel, post.summaryFrom === "siblings" ? "观点概括 · 同一问题下的其他回答" : "观点概括");
  const summary = makeEl("div", "post-summary");
  const hasSummary = Boolean(String(post.summary || "").trim());
  fillPreservedSummary(summary, post.summary || "");
  if (!hasSummary) {
    const blank = makeEl("span", "post-summary-line post-summary-blank");
    setText(blank, "这条没拿到官方摘要，可以点下面的原帖查看。");
    summary.append(blank);
  }
  const authorWrap = makeEl("p");
  const author = makeEl("strong");
  setText(author, post.authorName || "");
  if (post.authorName) authorWrap.append(author);
  card.append(title);
  const resultPost = state.posts.find(item => item.contentId === post.contentId);
  if (resultPost?.matching && questionnaireFlow?.personalized && questionnaireFlow.query === state.query) {
    const focus = selectedAngles(questionnaireFlow).map(angle => angle.label).join("、");
    card.append(setText(makeEl("p", "post-summary-label"), "按你的问卷读这篇 · " + focus));
    appendAngleEvidence(card, resultPost);
  }
  card.append(summaryLabel, summary);
  if (post.authorName) card.append(authorWrap);
  const href = safeHttpUrl(post.url);
  if (href) {
    const linkP = makeEl("p");
    appendOriginalActions(linkP, href);
    card.append(linkP);
  }
  const hint = makeEl("p", "hint");
  if (post.isSample || state.dataMode === "sample") {
    setText(hint, `示意数据 · ${post.contentId || ""}`);
    card.append(hint);
  } else {
    // 回答列表只回摘要时没有作者和互动数据，别把「未知」显示成 0 赞同
    const when = formatDate(post.editTime || post.createTime);
    const bits = [];
    if (Number(post.voteUpCount) > 0) bits.push(`${formatCount(post.voteUpCount)} 赞同`);
    if (Number(post.commentCount) > 0) bits.push(`${formatCount(post.commentCount)} 评论`);
    if (when) bits.push(when);
    if (bits.length) {
      setText(hint, bits.join(" · "));
      card.append(hint);
    }
  }
  const back = makeEl("button", "text-link post-end-back js-back-results");
  back.type = "button";
  setText(back, "返回结果页");
  card.append(back);
  renderWebFacts();
  if (typeof titleText !== "undefined") scheduleArcadeTitleType(titleText);
}

// 兜底轮次：后端固定 16 轮（ROUND_TOTAL）。以前这里写 8，
// 于是任何一次「后端没带 roundTotal」都会在界面上显示 CROSS 08/08 —— 用户反复看到的旧版界面。
const DEBATE_ROUND_TOTAL = 16;
const DEBATE_MAX_GROUPS = 4;

// 一局多少轮由后端排期决定（混战按跨派对 + 加时算），别再写死 8
function debateRoundTotal(debate) {
  // 优先后端 roundTotal；没有就用排期长度；再没有才用兜底 16（绝不再退回 8）
  const total = Number(debate && debate.roundTotal);
  if (Number.isFinite(total) && total > 0) return total;
  const plan = Array.isArray(debate && debate.roundPlan) ? debate.roundPlan.length : 0;
  return plan > 0 ? plan : DEBATE_ROUND_TOTAL;
}
const DEBATE_AUTOPLAY_GAP = 900;
const DEBATE_PERSONA_COLORS = {
  p1: "#9C31FF",
  p2: "#98E63C",
  p3: "#FF25F5",
  p4: "#5DCA62",
};
const DEBATE_COLOR_LIST = ["#9C31FF", "#98E63C", "#FF25F5", "#5DCA62"];
const DEBATE_DRIFT_SLOTS = [
  { top: "8%", left: "6%" },
  { top: "14%", left: "68%" },
  { top: "28%", left: "22%" },
  { top: "38%", left: "78%" },
  { top: "52%", left: "10%" },
  { top: "64%", left: "58%" },
  { top: "76%", left: "30%" },
  { top: "86%", left: "74%" },
];

const debateCtl = {
  seq: 0,
  debate: null,
  posts: [],
  sourceContentId: "",
  nextIndex: 1,
  total: DEBATE_ROUND_TOTAL,
  busy: false,
  finished: false,
  sides: {},
  autoplay: false,
  autoplayTimer: 0,
  prefetch: null,
  modalBound: false,
  lastFocus: null,
};

function resetDebateCtl() {
  stopDebateAutoplay();
  debateCtl.debate = null;
  debateCtl.posts = [];
  debateCtl.sourceContentId = "";
  debateCtl.nextIndex = 1;
  debateCtl.total = DEBATE_ROUND_TOTAL;
  debateCtl.busy = false;
  debateCtl.finished = false;
  debateCtl.sides = {};
  debateCtl.prefetch = null;
}

function debateIsCurrent(seq) {
  return seq === workbenchSeq;
}

function debateFromResponse(data) {
  if (!data || typeof data !== "object") return null;
  if (data.debate && typeof data.debate === "object" && (data.debate.debateId || Array.isArray(data.debate.personas))) {
    return data.debate;
  }
  if (data.debateId || Array.isArray(data.personas)) return data;
  return null;
}

function packDebatePost(post) {
  if (!post || typeof post !== "object") return null;
  const contentId = String(post.contentId || "").trim();
  if (!contentId) return null;
  return {
    contentId,
    title: post.title || "",
    summary: post.summary || "",
    url: post.url || "",
    authorName: post.authorName || "",
    voteUpCount: Number(post.voteUpCount) || 0,
  };
}

function collectDebatePosts(sourcePost, relatedPosts) {
  const list = [];
  const seen = new Set();
  const push = (post) => {
    const packed = packDebatePost(post);
    if (!packed || seen.has(packed.contentId)) return;
    seen.add(packed.contentId);
    list.push(packed);
  };
  push(sourcePost);
  (relatedPosts || []).forEach(push);
  const activeId = String((sourcePost && sourcePost.contentId) || state.activePostId || "");
  if (activeId) {
    const fromList = (state.posts || []).find((item) => String(item.contentId) === activeId);
    push(fromList);
  }
  (state.posts || []).forEach(push);
  return list;
}

function debatePersonaById(debate, personaId) {
  return ((debate && debate.personas) || []).find((item) => item && item.personaId === personaId) || null;
}

function debateErrorText(res) {
  const code = res && res.code;
  if (code === "invalid_params") return (res.message && String(res.message).trim()) || "参数有误，请稍后再试。";
  if (code === "timeout") return "模型还在组织论点，本轮没有推进；可以重试这一轮。";
  if (code === "model_unavailable" || code === "model_invalid_response") return "模型暂时没能完成发言，本轮没有推进；可以重试这一轮。";
  if (code === "rate_limited") return "模型接口正在限流；可以稍后重试，或跳过本轮。";
  if (code === "budget_exhausted") return "当天额度用完，本轮按降级处理";
  if (code === "client_timeout" || code === "network_error") {
    return "连不上本地中转站，请确认已运行 node backend/server.js";
  }
  return (res && res.message && String(res.message).trim()) || "这一轮没有完成";
}

function debateIsOffline(res) {
  const code = res && res.code;
  return code === "client_timeout" || code === "network_error";
}

function debateRoot() {
  const slot = $("debate-slot");
  return slot ? slot.querySelector(".debate-root") : null;
}

function debateModal() {
  return $("debate-modal");
}

function debateStageEl() {
  const modal = ensureDebateModal();
  return modal ? modal.querySelector(".dm-stage") : null;
}

function debateStreamEl() {
  return debateStageEl();
}

function debatePrefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function debateNowClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm} · CH-02`;
}

function debateIsArcadeTheme() {
  return document.documentElement.getAttribute("data-theme") === "arcade";
}

// 四个分身的身份色：街机主题用霓虹四色；简约/深色主题只用主界面已有的 4 个 token，
// 否则整块辩驳会像"另一个产品"贴在页面上。
const DEBATE_THEME_COLORS = ["var(--accent)", "var(--text)", "var(--muted)", "var(--line)"];

function debatePersonaColor(persona, index) {
  if (!debateIsArcadeTheme()) {
    const idx = Number.isFinite(index) ? index : 0;
    return DEBATE_THEME_COLORS[((idx % 4) + 4) % 4];
  }
  const id = String((persona && persona.personaId) || "").toLowerCase();
  if (DEBATE_PERSONA_COLORS[id]) return DEBATE_PERSONA_COLORS[id];
  const name = String((persona && (persona.name || persona.stanceLabel)) || "");
  if (name.includes("甲")) return "#9C31FF";
  if (name.includes("乙")) return "#98E63C";
  if (name.includes("丙")) return "#FF25F5";
  if (name.includes("丁")) return "#5DCA62";
  const idx = Number.isFinite(index) ? index : 0;
  return DEBATE_COLOR_LIST[((idx % 4) + 4) % 4];
}

function debateStampColor(fallacy) {
  const text = String(fallacy || "");
  if (!debateIsArcadeTheme()) {
    // 非街机：越界类用正文色（最重的那个），其余用强调色
    return text.includes("人身攻击") ? "var(--text)" : "var(--accent)";
  }
  if (text.includes("人身攻击")) return "#FF25F5";
  return "#9C31FF";
}

function padDebateIndex(value) {
  const n = Math.max(0, Number(value) || 0);
  return String(n).padStart(2, "0");
}

function assignDebateSides(debate) {
  const sides = Object.assign({}, debateCtl.sides);
  const personas = debate && Array.isArray(debate.personas) ? debate.personas : [];
  personas.forEach((persona, i) => {
    const id = persona && persona.personaId;
    if (!id || sides[id]) return;
    sides[id] = i % 2 === 0 ? "left" : "right";
  });
  debateCtl.sides = sides;
  return sides;
}

function debateExpectedAttacker(debate, index) {
  const personas = ((debate && debate.personas) || []).filter(Boolean);
  const count = personas.length;
  if (!count) return null;
  // 有混战排期就按排期来（同派不互打，跨派轮着上），别再自己推环
  const plan = debate && Array.isArray(debate.roundPlan) ? debate.roundPlan : null;
  if (plan && plan.length) {
    const slot = plan[(Math.max(1, Number(index) || 1) - 1) % plan.length];
    return personas.find((persona) => persona.personaId === slot.attacker) || null;
  }
  if (count === 1) return personas[0];
  const n = Math.max(1, Number(index) || 1);
  const pairIndex = Math.floor((n - 1) / 2);
  const first = personas[pairIndex % count];
  const second = personas[(pairIndex + 1) % count];
  return (n % 2 === 1 ? first : second) || first;
}

function makeDebateChip(color) {
  const chip = makeEl("span", "debate-chip");
  const top = makeEl("span", "debate-chip-pins");
  const bottom = makeEl("span", "debate-chip-pins");
  for (let i = 0; i < 4; i += 1) {
    top.append(makeEl("i", "debate-chip-pin"));
    bottom.append(makeEl("i", "debate-chip-pin"));
  }
  const die = makeEl("span", "debate-chip-die");
  die.style.background = color;
  chip.append(top, die, bottom);
  return chip;
}

function makeDebatePersonaCard(persona, index, withTags) {
  const color = debatePersonaColor(persona, index);
  const card = makeEl("article", withTags ? "dm-card" : "debate-persona");
  card.style.setProperty("--persona", color);
  if (persona && persona.personaId) card.dataset.persona = persona.personaId;
  card.append(makeDebateChip(color));
  const body = makeEl("div", withTags ? "dm-card-body" : "debate-persona-body");
  const head = makeEl("div", "debate-persona-head");
  const name = makeEl("strong", "debate-persona-name");
  setText(name, (persona && (persona.name || persona.personaId)) || "分身");
  const stance = makeEl("span", "debate-persona-stance");
  setText(stance, (persona && persona.stanceLabel) || "");
  head.append(name, stance);
  const hex = makeEl("span", "debate-persona-hex");
  setText(hex, color);
  const source = makeEl("p", "debate-persona-source");
  appendDebateSource(source, persona && persona.source);
  body.append(head, hex, source);
  card.append(body);
  return card;
}

function renderDebatePersonas(debate) {
  const personas = (debate && Array.isArray(debate.personas) ? debate.personas : []).filter(Boolean).slice(0, DEBATE_MAX_GROUPS);
  const fill = (box, withTags) => {
    if (!box) return;
    box.replaceChildren();
    personas.forEach((persona, index) => {
      box.append(makeDebatePersonaCard(persona, index, withTags));
    });
  };
  const root = debateRoot();
  if (root) {
    let box = root.querySelector(".debate-personas");
    if (!box) {
      box = makeEl("div", "debate-personas");
      const toolbar = root.querySelector(".debate-toolbar");
      if (toolbar) root.insertBefore(box, toolbar);
      else root.append(box);
    }
    fill(box, false);
  }
  const modal = ensureDebateModal();
  if (modal) fill(modal.querySelector(".dm-cards"), true);
  updateDebateChrome();
}

function markDebateFighters(attackerId, targetId) {
  const modal = ensureDebateModal();
  if (!modal) return;
  const cards = Array.from(modal.querySelectorAll(".dm-card"));
  cards.forEach((card) => {
    card.classList.remove("is-atk", "is-hit", "is-flash");
    Array.from(card.querySelectorAll(".dm-tag")).forEach((tag) => tag.remove());
    const id = card.dataset.persona;
    if (attackerId && id === attackerId) {
      card.classList.add("is-atk");
      const tag = makeEl("span", "dm-tag is-atk");
      setText(tag, "ATK");
      card.append(tag);
    } else if (targetId && id === targetId) {
      card.classList.add("is-hit");
      const tag = makeEl("span", "dm-tag is-hit");
      setText(tag, "HIT");
      card.append(tag);
    }
  });
  if (!debatePrefersReducedMotion()) {
    const fighters = cards.filter((card) => card.classList.contains("is-atk") || card.classList.contains("is-hit"));
    fighters.forEach((card) => {
      card.classList.remove("is-flash");
      void card.offsetWidth;
      card.classList.add("is-flash");
      window.setTimeout(() => card.classList.remove("is-flash"), 160);
    });
  }
}

function appendDebateSource(parent, source) {
  const href = safeHttpUrl(source && source.url);
  const title = ((source && source.title) || "").trim() || "原帖";
  if (!href) {
    const span = makeEl("span", "debate-source-text");
    setText(span, title);
    parent.append(span);
    return;
  }
  const btn = makeEl("button", "debate-source");
  btn.type = "button";
  setText(btn, title);
  bindOriginalButton(btn, href, false);
  parent.append(btn);
}

function highlightDebateUtterance(text, stamps) {
  const el = makeEl("p", "debate-utterance");
  const raw = String(text || "");
  const ranges = [];
  (stamps || []).forEach((stamp) => {
    const ev = String((stamp && stamp.evidenceText) || "");
    if (!ev) return;
    const start = raw.indexOf(ev);
    if (start < 0) return;
    ranges.push({ start, end: start + ev.length });
  });
  ranges.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const picked = [];
  ranges.forEach((range) => {
    if (picked.some((item) => !(range.end <= item.start || range.start >= item.end))) return;
    picked.push(range);
  });
  if (!picked.length) {
    setText(el, raw);
    return el;
  }
  let cursor = 0;
  picked.forEach((range) => {
    if (range.start > cursor) el.append(document.createTextNode(raw.slice(cursor, range.start)));
    const mark = makeEl("mark", "debate-evidence");
    setText(mark, raw.slice(range.start, range.end));
    el.append(mark);
    cursor = range.end;
  });
  if (cursor < raw.length) el.append(document.createTextNode(raw.slice(cursor)));
  return el;
}

function debateWaveSegments(completeness) {
  const value = Number(completeness);
  if (!Number.isFinite(value) || value <= 0.1) return 8;
  if (value <= 0.2) return 6;
  if (value <= 0.3) return 4;
  if (value <= 0.4) return 2;
  return 1;
}

function makeDebateWave(completeness) {
  const wrap = makeEl("span", "debate-signal-wave");
  wrap.setAttribute("aria-hidden", "true");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 120 16");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "16");
  svg.setAttribute("preserveAspectRatio", "none");
  const base = document.createElementNS("http://www.w3.org/2000/svg", "line");
  base.setAttribute("x1", "0");
  base.setAttribute("y1", "14");
  base.setAttribute("x2", "120");
  base.setAttribute("y2", "14");
  base.setAttribute("stroke", "#3A3366");
  base.setAttribute("stroke-width", "1");
  base.setAttribute("stroke-dasharray", "2 2");
  base.setAttribute("shape-rendering", "crispEdges");
  svg.append(base);
  const segs = debateWaveSegments(completeness);
  const total = 120;
  const gap = segs > 1 ? 4 : 0;
  const usable = total - gap * Math.max(0, segs - 1);
  const width = usable / segs;
  let x = 0;
  for (let i = 0; i < segs; i += 1) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    const x1 = x;
    const x2 = x + width;
    const mid = (x1 + x2) / 2;
    const yA = i % 2 === 0 ? 3 : 11;
    const yB = i % 2 === 0 ? 11 : 3;
    line.setAttribute("points", `${x1.toFixed(1)},8 ${mid.toFixed(1)},${yA} ${x2.toFixed(1)},8`);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "#5DCA62");
    line.setAttribute("stroke-width", "1");
    line.setAttribute("shape-rendering", "crispEdges");
    svg.append(line);
    x = x2 + gap;
  }
  wrap.append(svg);
  return wrap;
}

function collectDebateDriftWords(debate) {
  const words = [];
  const push = (text) => {
    const raw = String(text || "").replace(/\s+/g, "");
    if (raw.length < 2 || raw.length > 4) return;
    if (words.includes(raw)) return;
    words.push(raw);
  };
  (((debate && debate.rounds) || [])).forEach((round) => {
    const tactic = round && round.utterance && round.utterance.tactic;
    push(tactic);
    const fragments = round && round.received && Array.isArray(round.received.fragments) ? round.received.fragments : [];
    fragments.forEach(push);
  });
  return words.slice(0, 8);
}

function renderDebateDrift(debate) {
  const stage = debateStageEl();
  if (!stage) return;
  let layer = stage.querySelector(".dm-drift");
  if (!layer) {
    layer = makeEl("div", "dm-drift");
    stage.prepend(layer);
  }
  const words = collectDebateDriftWords(debate);
  layer.replaceChildren();
  words.forEach((word, i) => {
    const slot = DEBATE_DRIFT_SLOTS[i] || DEBATE_DRIFT_SLOTS[0];
    const el = makeEl("span", "dm-drift-word");
    setText(el, word);
    el.style.top = slot.top;
    el.style.left = slot.left;
    if (debatePrefersReducedMotion()) el.style.animation = "none";
    layer.append(el);
  });
}

function updateDebateChrome() {
  const personas = ((debateCtl.debate && debateCtl.debate.personas) || []).filter(Boolean);
  const count = personas.length || 0;
  const clock = debateNowClock();
  const current = Math.min(Math.max((debateCtl.nextIndex || 1) - 1, debateCtl.finished ? debateCtl.total : 0), debateCtl.total);
  const shown = debateCtl.finished ? debateCtl.total : current;
  const cross = `CROSS ${padDebateIndex(shown)}/${padDebateIndex(debateCtl.total)}`;
  const root = debateRoot();
  if (root) {
    const mid = root.querySelector("[data-role='debate-clock']");
    const chips = root.querySelector("[data-role='debate-chips']");
    if (mid) setText(mid, clock);
    if (chips) setText(chips, `${count} CHIPS`);
  }
  const modal = debateModal();
  if (modal) {
    const counter = modal.querySelector(".dm-counter");
    const clockEl = modal.querySelector("[data-role='debate-clock']");
    if (clockEl) setText(clockEl, clock);
    // 共识局（数据不支持开打）：没有回合可数，顶部不该再挂「CROSS 16/16」。
    // 两边都看：万一 debateCtl 与舞台挂载的那份不同步，也不会显示成正常对局。
    const ctlStance = debateCtl.debate && debateCtl.debate.stance;
    const stageStance = window.stage && window.stage.debate && window.stage.debate.stance;
    const fusedNow = Boolean((ctlStance && ctlStance.ok === false) || (stageStance && stageStance.ok === false));
    if (counter) {
      if (fusedNow) {
        counter.classList.add("is-consensus");
        if (counter.textContent !== "共识局") setText(counter, "共识局");
      } else if (counter.classList.contains("is-consensus")) {
        counter.classList.remove("is-consensus");
      }
    }
    if (fusedNow) return syncDebateControls();

    if (counter && counter.textContent !== cross) {
      setText(counter, cross);
      if (!debatePrefersReducedMotion()) {
        counter.classList.remove("is-jump");
        void counter.offsetWidth;
        counter.classList.add("is-jump");
        window.setTimeout(() => counter.classList.remove("is-jump"), 180);
      }
    } else if (counter) {
      setText(counter, cross);
    }
  }
  syncDebateControls();
}

function scrollDebateLatest(el) {
  const stage = debateStageEl();
  if (!stage) return;
  // 舞台挂载后：滚动完全交给舞台自己管（贴底才跟随；用户往上翻历史时绝不抢视角）。
  // 这里以前还会 stage.scrollTop = scrollHeight + el.scrollIntoView()，
  // 那两句会把整个弹窗往上顶，标题/轴条/血条就被滚出屏幕了（用户实测过）。
  const dstage = stage.querySelector(".ds-stage");
  const api = window.stage;
  if (dstage && api && api.root === dstage && typeof api.updateJumpLatest === "function") {
    api.updateJumpLatest();
    return;
  }
  stage.scrollTop = stage.scrollHeight;
  if (el && typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ block: "end", inline: "nearest" });
  }
}

function shakeDebatePanel() {
  const panel = ensureDebateModal() && ensureDebateModal().querySelector(".dm-panel");
  if (!panel || debatePrefersReducedMotion()) return;
  panel.classList.remove("is-shake");
  void panel.offsetWidth;
  panel.classList.add("is-shake");
  window.setTimeout(() => panel.classList.remove("is-shake"), 140);
}

function markDebateStampHistory() {
  const stage = debateStageEl();
  if (!stage) return;
  const rounds = Array.from(stage.querySelectorAll(".dm-bubble[data-round], .debate-round[data-round]"));
  const last = rounds[rounds.length - 1];
  rounds.forEach((round) => {
    const stamps = Array.from(round.querySelectorAll(".debate-stamp"));
    stamps.forEach((stamp) => {
      if (round === last) stamp.classList.remove("is-history");
      else stamp.classList.add("is-history");
    });
  });
}

function renderDebateRoundContent(article, round, debate) {
  const total = debateCtl.total || DEBATE_ROUND_TOTAL;
  const attacker = debatePersonaById(debate, round.attacker);
  const target = debatePersonaById(debate, round.target);
  const color = debatePersonaColor(attacker, 0);
  article.replaceChildren();
  article.classList.add("dm-bubble");
  article.style.setProperty("--persona", color);
  const line = makeEl("span", "dm-bubble-line");
  article.append(line);

  const indexNum = Number(round.index) || debateCtl.nextIndex;
  const head = makeEl("div", "debate-round-head");
  const index = makeEl("span", "debate-round-index");
  setText(index, `CROSS ${padDebateIndex(indexNum)}`);
  head.append(index);
  const vs = makeEl("span", "debate-round-vs");
  setText(vs, `${(attacker && attacker.name) || "分身"} → ${(target && target.name) || "对方"}`);
  head.append(vs);
  const tacticName = round.utterance && round.utterance.tactic;
  if (tacticName) {
    const tactic = makeEl("span", "debate-tactic");
    setText(tactic, `战术 · ${tacticName}`);
    head.append(tactic);
  }
  if (Array.isArray(round.degraded) ? round.degraded.length : round.degraded) {
    const deg = makeEl("span", "debate-degraded");
    setText(deg, "DEGRADED");
    head.append(deg);
  }
  article.append(head);

  const stamps = Array.isArray(round.stamps) ? round.stamps : [];
  article.append(highlightDebateUtterance(round.utterance && round.utterance.text, stamps));

  // 「他听成 · …」这一行删掉了（D11）：数据里 guessedClaim 还在，但不上屏——
  // 用户实测那句话读起来像替对方做阅读理解，和「接住他的话」正好相反。

  const received = round.received || {};
  const fragments = Array.isArray(received.fragments) ? received.fragments.map((item) => String(item || "")).filter(Boolean) : [];
  if (fragments.length) {
    const row = makeEl("p", "debate-fragments");
    // 文案改成人话：这几片是被删出来的残句，不是对方的完整意思（碎片 3 片、占比 0.6）
    setText(row, `对方这句话，你只听到这几片 · ${fragments.join(" ")}`);
    article.append(row);
  }

  const signal = makeEl("div", "debate-signal");
  const signalLabel = makeEl("span", "debate-signal-label");
  setText(signalLabel, "信号残缺");
  signal.append(signalLabel, makeDebateWave(received.completeness));
  article.append(signal);

  const stampRow = makeEl("div", "debate-stamps");
  if (!stamps.length) {
    const empty = makeEl("span", "debate-stamp-empty");
    setText(empty, "本轮无判定");
    stampRow.append(empty);
  } else {
    stamps.forEach((stamp) => {
      const chip = makeEl("span", "debate-stamp");
      const fallacy = stamp.fallacy || "谬误";
      chip.dataset.fallacy = fallacy;
      chip.style.setProperty("--stamp", debateStampColor(fallacy));
      setText(chip, fallacy);
      stampRow.append(chip);
    });
  }
  if (round.stampsBy === "rule") {
    Array.from(stampRow.querySelectorAll(".debate-stamp")).forEach((chip) => chip.classList.add("is-history"));
    const by = makeEl("span", "debate-stamp-by");
    setText(by, "规则判");
    stampRow.append(by);
  }
  article.append(stampRow);
}

function appendDebateRound(round, debate, existing) {
  const stream = debateStageEl();
  if (!stream || !round) return null;
  clearDebateStageHint();
  const index = Number(round.index) || debateCtl.nextIndex;
  const key = String(index);
  let article = existing || stream.querySelector(`[data-round="${key}"]`);
  const isNew = !article;
  if (!article) {
    article = makeEl("article", "dm-bubble debate-round");
    stream.append(article);
  }
  article.dataset.round = key;
  article.classList.remove("is-pending");
  renderDebateRoundContent(article, round, debate);
  if (debatePrefersReducedMotion()) article.style.animation = "none";
  markDebateFighters(round.attacker, round.target);
  markDebateStampHistory();
  const latestStamps = article.querySelectorAll(".debate-stamp:not(.is-history)");
  if (latestStamps.length && !debatePrefersReducedMotion()) {
    latestStamps.forEach((stamp) => {
      stamp.classList.remove("is-smash");
      void stamp.offsetWidth;
      stamp.classList.add("is-smash");
    });
    shakeDebatePanel();
  }
  renderDebateDrift(debate);
  updateDebateChrome();
  scrollDebateLatest(article);
  return article;
}

function appendDebateMessage(kind, text) {
  const stream = debateStageEl();
  if (!stream) return null;
  clearDebateStageHint();
  const box = makeEl("div", kind === "error" ? "dm-error debate-error" : "debate-note");
  const p = makeEl("p");
  setText(p, text);
  box.append(p);
  stream.append(box);
  scrollDebateLatest(box);
  return box;
}

function showDebateOffline() {
  const stage = debateStageEl();
  if (!stage) return;
  clearDebateStageHint();
  if (stage.querySelector(".dm-offline")) return;
  const box = makeEl("div", "dm-offline");
  const title = makeEl("strong");
  setText(title, "连不上本地中转站");
  const hint = makeEl("p");
  setText(hint, "node backend/server.js");
  box.append(title, hint);
  stage.append(box);
}

function clearDebateStageHint() {
  const stage = debateStageEl();
  if (!stage) return;
  const hint = stage.querySelector(".dm-stage-hint");
  if (hint) hint.remove();
  const offline = stage.querySelector(".dm-offline");
  if (offline && ((debateCtl.debate && debateCtl.debate.personas) || []).length) offline.remove();
}

function showDebateStageHint(text) {
  const stage = debateStageEl();
  if (!stage) return;
  let hint = stage.querySelector(".dm-stage-hint");
  if (!hint) {
    hint = makeEl("p", "dm-stage-hint");
    stage.append(hint);
  }
  setText(hint, text);
}

function ensureDebateModal() {
  let modal = $("debate-modal");
  if (!modal) {
    modal = makeEl("div", "dm");
    modal.id = "debate-modal";
    modal.hidden = true;
    document.body.append(modal);
  }
  if (!modal.querySelector(".dm-panel")) {
    modal.classList.add("dm");
    const mask = makeEl("div", "dm-mask");
    const panel = makeEl("section", "dm-panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "AI 辩驳");
    const bar = makeEl("header", "dm-bar");
    const title = makeEl("span");
    setText(title, "DEBATE");
    const clock = makeEl("span");
    clock.dataset.role = "debate-clock";
    setText(clock, debateNowClock());
    const counter = makeEl("span", "dm-counter");
    setText(counter, `CROSS ${padDebateIndex(0)}/${padDebateIndex(debateCtl.total || DEBATE_ROUND_TOTAL)}`);
    const close = makeEl("button", "dm-close");
    close.type = "button";
    close.setAttribute("aria-label", "关闭");
    setText(close, "×");
    close.addEventListener("click", closeDebateModal);
    bar.append(title, clock, counter, close);
    const cards = makeEl("div", "dm-cards");
    const stage = makeEl("div", "dm-stage");
    const ctl = makeEl("footer", "dm-ctl");
    const next = makeEl("button", "dm-next");
    next.type = "button";
    setText(next, "下一轮");
    next.addEventListener("click", () => {
      void playDebateRound(debateCtl.seq || workbenchSeq);
    });
    const auto = makeEl("button", "dm-auto");
    auto.type = "button";
    setText(auto, "自动播放");
    auto.addEventListener("click", () => toggleDebateAutoplay(debateCtl.seq || workbenchSeq));
    const digest = makeEl("button", "dm-digest");
    digest.type = "button";
    digest.hidden = true;
    setText(digest, "收藏卡带");
    digest.addEventListener("click", () => {
      void window.ZhitanTapes?.debate(digest);
    });
    const tapeAccount = makeEl("button", "dm-tape-account");
    tapeAccount.type = "button";
    tapeAccount.hidden = true;
    setText(tapeAccount, "查看我的卡带");
    tapeAccount.addEventListener("click", () => {
      closeDebateModal();
      showView("account");
    });
    const tapeStatus = makeEl("span", "dm-tape-status");
    tapeStatus.setAttribute("role", "status");
    const hint = makeEl("span", "dm-hint");
    setText(hint, "ESC 关闭");
    ctl.append(next, auto, digest, tapeAccount, tapeStatus, hint);
    panel.append(bar, cards, stage, ctl);
    modal.append(mask, panel);
  }
  if (!debateCtl.modalBound) {
    debateCtl.modalBound = true;
    document.addEventListener("keydown", onDebateModalKeydown);
  }
  return modal;
}

function onDebateModalKeydown(event) {
  if (event.key !== "Escape" || $("tape-dialog")?.open) return;
  const modal = debateModal();
  if (!modal || modal.hidden) return;
  const connect = $("connect-dialog");
  if (connect && !connect.classList.contains("hidden")) return;
  event.preventDefault();
  closeDebateModal();
}

function openDebateModal() {
  const modal = ensureDebateModal();
  debateCtl.lastFocus = document.activeElement;
  modal.hidden = false;
  document.documentElement.classList.add("is-debate-open");
  if (debateCtl.debate) renderDebatePersonas(debateCtl.debate);
  updateDebateChrome();
  const stage = debateStageEl();
  // 舞台已经渲染出东西了（新舞台的散场卡/群聊/街机四框都算），就别再挂「信号接入中」——
  // 散场卡永远不会产生对话气泡，旧判断会让提示一直卡在弹窗里（用户实测就是卡在这里）。
  const mountedStage = stage && !!stage.querySelector(".ds-stage");
  const hasContent = stage && stage.querySelector(".dm-bubble, .dm-error, .dm-offline, .debate-round, .ds-stage");
  if (stage && hasContent && (mountedStage || stage.querySelector(".dm-bubble, .debate-round"))) {
    clearDebateStageHint();
  } else if (stage && !hasContent) {
    showDebateStageHint("信号接入中");
  } else if (stage && hasContent) {
    clearDebateStageHint();
  }
  const close = modal.querySelector(".dm-close");
  if (close) close.focus();
}

function closeDebateModal() {
  stopDebateAutoplay();
  const modal = debateModal();
  if (modal) modal.hidden = true;
  document.documentElement.classList.remove("is-debate-open");
  const back = debateCtl.lastFocus;
  if (back && typeof back.focus === "function") {
    try { back.focus(); } catch (err) { /* ignore */ }
  }
  syncDebateControls();
}

function isDebateModalOpen() {
  const modal = debateModal();
  return !!(modal && !modal.hidden);
}

function stopDebateAutoplay() {
  debateCtl.autoplay = false;
  if (debateCtl.autoplayTimer) {
    window.clearTimeout(debateCtl.autoplayTimer);
    debateCtl.autoplayTimer = 0;
  }
  syncDebateControls();
}

function toggleDebateAutoplay(seq) {
  if (debateCtl.autoplay) {
    stopDebateAutoplay();
    return;
  }
  debateCtl.autoplay = true;
  syncDebateControls();
  if (!debateCtl.busy && !debateCtl.finished) void playDebateRound(seq);
}

function scheduleDebateAutoplay(seq) {
  if (!debateCtl.autoplay || debateCtl.finished) return;
  if (debateCtl.autoplayTimer) window.clearTimeout(debateCtl.autoplayTimer);
  debateCtl.autoplayTimer = window.setTimeout(() => {
    debateCtl.autoplayTimer = 0;
    if (debateCtl.autoplay && debateIsCurrent(seq) && !debateCtl.finished) {
      void playDebateRound(seq);
    }
  }, DEBATE_AUTOPLAY_GAP);
}

function maybeRefineCamps(debate, seq) {
  const stance = debate && debate.stance;
  if (!stance || !stance.ok || stance.refined) return null;
  if ((stance.camps || []).length < 2) return null;
  if (debate.refineTried) return debateCtl.refinePromise || null;
  debate.refineTried = true;
  // 异步打磨：模型读正文抽真实观点替换规则阵营名；挂到 debateCtl.refinePromise，
  // 这样如果用户在打磨完成前就点第一轮，第一轮会先短等它落地，避免并发抢额度和丢弃提炼结果。
  const task = gatewayPost("/api/debate/refine", { debate }).then((res) => {
    if (!res || !res.ok || !res.data || !res.data.refined) return;
    if (!debateIsCurrent(seq) || !debateCtl.debate) return;
    if ((debateCtl.debate.rounds || []).length > 0) return; // 已经开打就别换名字
    const fresh = res.data.debate;
    // 观点抽取会重排阵营：血条、排期、轮次总数都要一起换掉，
    // 否则会出现「卡面是三派、血条还是两派」的对不上（这一局还没开打，重置是安全的）。
    debateCtl.debate = Object.assign({}, debateCtl.debate, {
      stance: fresh.stance,
      personas: fresh.personas,
      hp: fresh.hp || debateCtl.debate.hp,
      roundPlan: fresh.roundPlan || debateCtl.debate.roundPlan,
      roundTotal: fresh.roundTotal || debateCtl.debate.roundTotal,
    });
    debateCtl.total = debateRoundTotal(debateCtl.debate);
    assignDebateSides(debateCtl.debate);
    renderDebatePersonas(debateCtl.debate); // 舞台 key 会因 refined 变化而重建
    updateDebateChrome();
    syncDebateControls();
  }).catch(() => { /* 打磨失败不影响任何东西 */ }).finally(() => {
    if (debateCtl.refinePromise === task) debateCtl.refinePromise = null;
  });
  debateCtl.refinePromise = task;
  return task;
}

function syncDebateControls() {
  const busy = !!debateCtl.busy;
  const finished = !!debateCtl.finished;
  const ready = !!debateCtl.debate;
  // 散场（数据不支持开打）：没有轮次可打，直接把「下一轮 / 自动播放」按住，
  // 否则用户点下去接口还会真的跑一轮，白烧一次模型调用。
  const fused = !!(ready && debateCtl.debate.stance && debateCtl.debate.stance.ok === false);
  const root = debateRoot();
  if (root) {
    const start = root.querySelector(".debate-start");
    if (start) {
      start.disabled = busy && !isDebateModalOpen();
      if (!busy) setText(start.querySelector(":scope > .zhtan-magnet__inner") || start, ready && ((debateCtl.nextIndex || 1) > 1 || finished) ? "查看辩驳" : "发起辩驳");
    }
  }
  const modal = debateModal();
  if (!modal) return;
  const next = modal.querySelector(".dm-next");
  const auto = modal.querySelector(".dm-auto");
  const digest = modal.querySelector(".dm-digest");
  // 共识局没有回合可推进：两个按钮直接收起来，而不是留个灰的点不动
  if (next) {
    next.hidden = fused;
    next.disabled = busy || finished || !ready || fused;
    setText(next, busy ? "推理中" : "下一轮");
  }
  if (auto) {
    auto.hidden = fused;
    auto.disabled = ((!ready || finished) && !debateCtl.autoplay) || fused;
    setText(auto, debateCtl.autoplay ? "暂停" : "自动播放");
  }
  if (digest) {
    digest.hidden = !debateCtl.debate?.rounds?.length;
    digest.disabled = Boolean(digest.dataset.loading);
  }
}

function setDebateBusy(busy, label) {
  debateCtl.busy = !!busy;
  const root = debateRoot();
  const btn = root && root.querySelector(".debate-start");
  if (btn) {
    if (label && !isDebateModalOpen()) setText(btn.querySelector(":scope > .zhtan-magnet__inner") || btn, label);
    if (!isDebateModalOpen()) btn.disabled = !!busy;
  }
  syncDebateControls();
}

function setDebateStatus(text) {
  const root = debateRoot();
  if (!root) return;
  const toolbar = root.querySelector(".debate-toolbar");
  if (!toolbar) return;
  let status = toolbar.querySelector(".debate-status");
  if (!text) {
    if (status) status.remove();
    return;
  }
  if (!status) {
    status = makeEl("p", "debate-status");
    toolbar.append(status);
  }
  setText(status, text);
}

function buildDebateShell(slot, statusText) {
  slot.replaceChildren();
  slot.classList.add("is-filled");
  const root = makeEl("div", "debate-root");
  const bar = makeEl("div", "debate-statusbar");
  const left = makeEl("span");
  setText(left, "STATUS");
  const mid = makeEl("span");
  mid.dataset.role = "debate-clock";
  setText(mid, debateNowClock());
  const chips = makeEl("span");
  chips.dataset.role = "debate-chips";
  setText(chips, "0 CHIPS");
  bar.append(left, mid, chips);
  const label = makeEl("span", "debate-label");
  setText(label, "AI 辩驳");
  const personas = makeEl("div", "debate-personas");
  const toolbar = makeEl("div", "debate-toolbar");
  const startBtn = makeEl("button", "debate-start");
  startBtn.type = "button";
  setText(startBtn, "发起辩驳");
  startBtn.addEventListener("click", () => {
    void playDebate(debateCtl.seq || workbenchSeq);
  });
  toolbar.append(startBtn);
  root.append(bar, label, personas, toolbar);
  if (statusText) {
    const status = makeEl("p", "debate-status");
    setText(status, statusText);
    toolbar.append(status);
  }
  slot.append(root);
  ensureDebateModal();
  return root;
}

function resetDebateSlot() {
  const slot = $("debate-slot");
  if (!slot) return;
  closeDebateModal();
  const modal = debateModal();
  if (modal) {
    const stage = modal.querySelector(".dm-stage");
    const cards = modal.querySelector(".dm-cards");
    if (stage) stage.replaceChildren();
    if (cards) cards.replaceChildren();
  }
  resetDebateCtl();
  window.ZhitanTapes?.reset();
  slot.classList.remove("is-filled");
  slot.replaceChildren();
  setText(slot, "AI 辩驳");
}

function fillDebateSlot(posts, sourcePost, seq, options) {
  const slot = $("debate-slot");
  if (!slot) return;
  const currentSeq = seq == null ? workbenchSeq : seq;
  debateCtl.seq = currentSeq;
  const source = sourcePost || (state.posts || []).find((item) => String(item.contentId) === String(state.activePostId || "")) || null;
  // exclusive：只用这一批（「换个话题」就是这样），否则会把工作台上一盘的帖子也拼进来，
  // 混着两个话题的回答又会被判「跨题」，换个话题等于白换。
  const pool = options && options.exclusive
    ? (posts || []).map(packDebatePost).filter(Boolean)
    : collectDebatePosts(source, posts);
  debateCtl.posts = pool;
  debateCtl.sourceContentId = String((source && source.contentId) || (pool[0] && pool[0].contentId) || "");
  debateCtl.debate = null;
  debateCtl.nextIndex = 1;
  debateCtl.finished = false;
  debateCtl.sides = {};
  debateCtl.prefetch = null;
  stopDebateAutoplay();
  const modal = debateModal();
  if (modal) {
    const stage = modal.querySelector(".dm-stage");
    if (stage) stage.replaceChildren();
  }
  if (pool.length < 2) {
    buildDebateShell(slot, "至少还需要一篇相关帖，才能组成一场辩驳。");
    const btn = slot.querySelector(".debate-start");
    if (btn) btn.disabled = true;
    return;
  }
  buildDebateShell(slot, "正在准备分身…");
  const btn = slot.querySelector(".debate-start");
  if (btn) btn.disabled = true;
  void prepareDebate(currentSeq);
}

async function prepareDebate(seq) {
  const started = await requestDebateStart(seq);
  if (!debateIsCurrent(seq)) return started;
  const btn = debateRoot() && debateRoot().querySelector(".debate-start");
  if (!started) {
    if (btn) btn.disabled = false;
    setDebateBusy(false, "发起辩驳");
    return false;
  }
  setDebateStatus("");
  if (btn) btn.disabled = false;
  setDebateBusy(false, "发起辩驳");
  return true;
}

async function requestDebateStart(seq) {
  const posts = debateCtl.posts || [];
  const sourceContentId = debateCtl.sourceContentId;
  if (posts.length < 2 || !sourceContentId) {
    setDebateStatus("至少还需要一篇相关帖，才能组成一场辩驳。");
    return false;
  }
  const res = await gatewayPost("/api/debate/start", {
    posts,
    sourceContentId,
    maxGroups: DEBATE_MAX_GROUPS,
    scenarioText: questionnaireFlow?.saved?.summary || "",
  });
  if (!debateIsCurrent(seq)) return false;
  if (!res.ok) {
    setDebateStatus(debateErrorText(res));
    if (debateIsOffline(res)) showDebateOffline();
    else {
      const box = appendDebateMessage("error", debateErrorText(res));
      if (box) {
        const retry = makeEl("button", "debate-retry");
        retry.type = "button";
        setText(retry, "重新准备分身");
        retry.addEventListener("click", () => {
          if (debateCtl.busy) return;
          box.remove();
          setDebateStatus("正在准备分身…");
          void prepareDebate(seq);
        });
        box.append(retry);
      }
    }
    return false;
  }
  const debate = debateFromResponse(res.data);
  if (!debate) {
    appendDebateMessage("error", "分身没有准备好，请再试一次。");
    return false;
  }
  debateCtl.debate = debate;
  debateCtl.nextIndex = 1;
  debateCtl.finished = false;
  debateCtl.ownerAuto = false;
  debateCtl.ownerSummary = null;
  debateCtl.total = debateRoundTotal(debate);
  debateCtl.sides = {};
  debateCtl.prefetch = null;
  debateCtl.refinePromise = null;
  assignDebateSides(debate);
  if (debate.hint) console.log("[debate hint]", debate.hint);
  // 散场：数据没形成对立面 → 舞台会渲染散场卡，这里同步把轮次控件按住并说明原因
  if (debate.stance && debate.stance.ok === false) {
    debateCtl.finished = true;
    const reason = ((debate.stance.fuse && debate.stance.fuse.messages) || []).join(" ");
    setDebateStatus(reason || "这几篇回答没形成对立面，这场吵不起来。");
  }
  renderDebatePersonas(debate);
  updateDebateChrome();
  syncDebateControls();
  maybeRefineCamps(debate, seq);
  return true;
}

async function requestDebateRound(seq, index) {
  const res = await gatewayPost("/api/debate/round", {
    debate: debateCtl.debate,
    index,
  });
  if (!debateIsCurrent(seq)) return { ok: false, stale: true, res };
  return { ok: !!res.ok, stale: false, res };
}

function appendRoundRetry(index, seq, message, res) {
  const box = appendDebateMessage("error", message);
  if (!box) return;
  const retry = makeEl("button", "debate-retry");
  retry.type = "button";
  setText(retry, "重试这一轮");
  if (res && res.code === "rate_limited") {
    retry.disabled = true;
    setText(retry, "限流中，10 秒后可重试");
    window.setTimeout(() => {
      if (debateIsCurrent(seq)) {
        retry.disabled = false;
        setText(retry, "重试这一轮");
      }
    }, 10000);
  }
  retry.addEventListener("click", () => {
    if (debateCtl.busy) return;
    // 点重试就把这块大框收起来：只留一行细状态，别继续占着舞台
    retry.disabled = true;
    skip.disabled = true;
    box.remove();
    setDebateStatus(`正在重试第 ${index} 轮…`);
    void playDebateRound(seq, index);
  });
  const skip = makeEl("button", "debate-retry");
  skip.type = "button";
  setText(skip, "跳过本轮");
  skip.addEventListener("click", () => {
    if (debateCtl.busy || !debateIsCurrent(seq) || !debateCtl.debate) return;
    retry.disabled = true;
    skip.disabled = true;
    const current = debateCtl.debate;
    const rounds = Array.isArray(current.rounds) ? current.rounds : [];
    debateCtl.debate = {
      ...current,
      rounds: [...rounds, { index, skipped: true, skipReason: (res && res.code) || "request_failed", utterance: { text: "", skipped: true } }],
    };
    debateCtl.nextIndex = index + 1;
    debateCtl.finished = debateCtl.nextIndex > debateCtl.total;
    // 跳过之后这块框整个收掉，只留一行细状态；不再补一块说明框（那会把舞台又顶满）
    box.remove();
    setDebateStatus(`第 ${index} 轮已跳过。`);
    updateDebateChrome();
    syncDebateControls();
    if (!debateCtl.finished) void playDebateRound(seq, debateCtl.nextIndex);
  });
  box.append(retry, skip);
}

function takeDebatePrefetch(index) {
  const item = debateCtl.prefetch;
  if (!item || Number(item.index) !== Number(index)) return null;
  debateCtl.prefetch = null;
  return item;
}

function startDebatePrefetch(seq, index) {
  if (!debateCtl.debate || index < 1 || index > debateCtl.total) return;
  if (debateCtl.prefetch && Number(debateCtl.prefetch.index) === Number(index)) return;
  const request = requestDebateRound(seq, index);
  debateCtl.prefetch = { index, request };
}

function applyDebateRoundResult(seq, index, result) {
  if (result.stale || !debateIsCurrent(seq)) return "stale";
  if (!result.ok) {
    const code = result.res && result.res.code;
    if (code === "budget_exhausted") {
      appendDebateMessage("note", debateErrorText(result.res));
      const debate = debateFromResponse(result.res && result.res.data);
      if (debate) {
        debateCtl.debate = debate;
        assignDebateSides(debate);
        if (debate.hint) console.log("[debate hint]", debate.hint);
      }
      const round = result.res && result.res.data && result.res.data.round;
      if (round) {
        appendDebateRound(round, debateCtl.debate);
        debateCtl.nextIndex = index + 1;
        if (debateCtl.nextIndex > debateCtl.total) debateCtl.finished = true;
        else startDebatePrefetch(seq, debateCtl.nextIndex);
        updateDebateChrome();
        return "ok";
      }
    }
    // 已经进入某一轮后，无论是模型失败还是本地中转站断开，都保留
    // 「重试这一轮 / 跳过本轮」操作；离线面板只适用于尚未开局的场景。
    appendRoundRetry(index, seq, debateErrorText(result.res), result.res);
    stopDebateAutoplay();
    return "error";
  }
  const debate = debateFromResponse(result.res.data);
  if (debate) {
    debateCtl.debate = debate;
    if (!Object.keys(debateCtl.sides).length) assignDebateSides(debate);
    if (debate.hint) console.log("[debate hint]", debate.hint);
  }
  const round = (result.res.data && result.res.data.round) || ((debateCtl.debate && debateCtl.debate.rounds) || []).slice(-1)[0];
  if (round) appendDebateRound(round, debateCtl.debate);
  debateCtl.nextIndex = index + 1;
  if (debateCtl.nextIndex > debateCtl.total) debateCtl.finished = true;
  else startDebatePrefetch(seq, debateCtl.nextIndex);
  updateDebateChrome();
  return "ok";
}

async function playDebateRound(seq, startIndex) {
  if (!debateIsCurrent(seq)) return;
  if (debateCtl.busy) return;
  if (!debateCtl.debate) {
    setDebateBusy(true, "推理中");
    const ready = await requestDebateStart(seq);
    if (!debateIsCurrent(seq)) return;
    setDebateBusy(false);
    if (!ready) return;
  }
  if (debateCtl.finished) {
    updateDebateChrome();
    return;
  }
  const index = startIndex || debateCtl.nextIndex || 1;
  if (index > debateCtl.total) {
    debateCtl.finished = true;
    updateDebateChrome();
    return;
  }
  setDebateBusy(true, "正在组织论点");
  setDebateStatus("");
  try {
    // 第 1 轮开打前，若开局观点提炼仍在飞，先短等（上限 7 秒）让真实观点标签落地，
    // 既避免和第 1 轮并发撞 429，也让第一轮辩手直接围绕真实观点交锋。
    if (index === 1 && debateCtl.refinePromise && ((debateCtl.debate && debateCtl.debate.rounds) || []).length === 0) {
      setDebateStatus("正在提炼各方核心观点…");
      await Promise.race([
        debateCtl.refinePromise,
        new Promise((resolve) => window.setTimeout(resolve, 7000)),
      ]);
      if (!debateIsCurrent(seq)) return;
      setDebateStatus("");
    }
    const cached = takeDebatePrefetch(index);
    let result = cached ? await cached.request : await requestDebateRound(seq, index);
    if (!debateIsCurrent(seq)) return;
    const status = applyDebateRoundResult(seq, index, result);
    if (status === "ok" && debateCtl.autoplay && !debateCtl.finished) scheduleDebateAutoplay(seq);
  } finally {
    if (debateIsCurrent(seq)) setDebateBusy(false);
  }
}

async function continueDebate(seq, startIndex) {
  await playDebateRound(seq, startIndex);
}

async function playDebate(seq) {
  if (!debateIsCurrent(seq)) return;
  openDebateModal();
  if (!debateCtl.debate) {
    setDebateBusy(true, "推理中");
    const ready = await prepareDebate(seq);
    if (!debateIsCurrent(seq)) return;
    setDebateBusy(false);
    if (!ready) return;
    showDebateStageHint("信号接入中");
  }
  if (!debateCtl.finished && (debateCtl.nextIndex || 1) === 1) {
    debateCtl.autoplay = true;
    syncDebateControls();
    void playDebateRound(seq, 1);
  } else {
    updateDebateChrome();
  }
}

async function hydrateWorkbench(post, seq) {
  const id = String(post.contentId || "");
  if (!id) return;
  const matched = state.posts.filter(item => item.contentId !== id);
  if (matched.length) {
    fillDebateSlot(matched, post, seq);
    return;
  }
  let sourcePost = post;
  try {
    const json = await gatewayGet(`/api/posts/${encodeURIComponent(id)}`);
    if (seq !== workbenchSeq) return;
    const detailed = normalizeGatewayPost(json && json.post);
    if (detailed) {
      sourcePost = decoratePostTags(detailed);
      fillWorkbench(sourcePost);
    }
  } catch (err) {
    /* keep the list card */
  }
  const fallback = (state.posts || [])
    .filter((item) => String(item.contentId) !== id)
    .slice(0, 5);
  try {
    const json = await gatewayGet(
      `/api/posts/related?q=${encodeURIComponent(state.query || "")}&excludeContentId=${encodeURIComponent(id)}&limit=5`,
    );
    if (seq !== workbenchSeq) return;
    const related = (Array.isArray(json && json.posts) ? json.posts : [])
      .map(normalizeGatewayPost)
      .filter(Boolean);
    fillDebateSlot(related.length ? related : fallback, sourcePost, seq);
  } catch (err) {
    if (seq !== workbenchSeq) return;
    fillDebateSlot(fallback, sourcePost, seq);
  }
}

function wantsArcadeReadFx() {
  const root = document.documentElement;
  return root.getAttribute("data-theme") === "arcade" && root.dataset.surface === "app";
}

function isArcadeReadPlaying() {
  return arcadeReadPending;
}

function hideArcadeRead() {
  const el = $("arcade-read");
  if (!el) return;
  el.classList.remove("is-on");
  el.classList.add("hidden");
  el.hidden = true;
}

function finishArcadeRead(enter) {
  clearTimeout(arcadeReadTimer);
  arcadeReadTimer = 0;
  const shouldEnter = enter && arcadeReadPending;
  arcadeReadPending = false;
  hideArcadeRead();
  if (shouldEnter && state.view !== "workbench") showView("workbench");
}

function skipArcadeRead() {
  if (!arcadeReadPending) return;
  finishArcadeRead(true);
}

function playArcadeRead() {
  const el = $("arcade-read");
  if (!el) {
    finishArcadeRead(true);
    return;
  }
  el.hidden = false;
  el.classList.remove("hidden");
  el.classList.remove("is-on");
  void el.offsetWidth;
  el.classList.add("is-on");
  clearTimeout(arcadeReadTimer);
  arcadeReadTimer = window.setTimeout(() => finishArcadeRead(true), ARCADE_READ_MS);
}

function clearExpandWorkbenchStyles(workbench) {
  if (!workbench) return;
  workbench.classList.remove("is-expand-enter", "is-size-expand");
  [
    "position", "left", "top", "width", "height", "margin", "padding",
    "borderRadius", "overflow", "zIndex", "background", "boxShadow",
    "transform", "transition", "pointerEvents", "visibility", "opacity",
    "clipPath", "willChange",
  ].forEach((key) => {
    workbench.style[key] = "";
  });
  const inner = workbench.querySelector(":scope > .zhtan-expand-inner");
  if (inner) {
    while (inner.firstChild) workbench.append(inner.firstChild);
    inner.remove();
  }
}

function cancelExpandToWorkbench() {
  if (expandMotion) {
    try { expandMotion.cancel(); } catch (err) {}
    expandMotion = null;
  }
  document.querySelectorAll(".zhtan-expand-ghost").forEach((el) => el.remove());
  document.querySelectorAll(".is-expand-source").forEach((el) => el.classList.remove("is-expand-source"));
  const workbench = document.querySelector("#view-workbench");
  if (workbench) clearExpandWorkbenchStyles(workbench);
}

function playExpandContentFade(root, duration) {
  if (!root) return;
  const groups = [
    root.querySelector("#workbench-page-bar"),
    root.querySelector(":scope > .hint"),
    root.querySelector(".workbench-main"),
    root.querySelector(".workbench > aside"),
  ].filter(Boolean);
  const targets = groups.length ? groups : [root];
  targets.forEach((el, i) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    const anim = el.animate(
      [
        { opacity: 0 },
        { opacity: 1 },
      ],
      {
        duration: Math.round(duration * 0.7),
        delay: Math.round(duration * 0.16 + i * 50),
        easing: "ease-out",
        fill: "both",
      },
    );
    const clear = function () {
      try { anim.cancel(); } catch (err) {}
      el.style.opacity = "";
    };
    anim.finished.then(clear).catch(clear);
  });
}

function workbenchDestRect() {
  const stage = document.querySelector(".stage");
  if (stage) {
    const box = stage.getBoundingClientRect();
    if (box.width && box.height) return box;
  }
  const chromeH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chrome-height")) || 0;
  return {
    left: 0,
    top: chromeH,
    width: window.innerWidth,
    height: Math.max(0, window.innerHeight - chromeH),
  };
}

function playExpandToWorkbench(sourceEl, post, seq) {
  cancelExpandToWorkbench();
  const fallback = function () {
    if (post) {
      fillWorkbench(post);
      grantArcadeRead(post);
      resetDebateSlot();
      if (seq) void hydrateWorkbench(post, seq);
    }
    showView("workbench");
    resetArcadeWorkbenchScroll();
  };
  if (!sourceEl || !canPlayExpandMotion()) {
    fallback();
    return;
  }
  const workbench = document.querySelector("#view-workbench");
  const src = sourceEl.getBoundingClientRect();
  if (!workbench || !src.width || !src.height) {
    fallback();
    return;
  }
  const radius = getComputedStyle(sourceEl).borderRadius || "16px";
  if (post) {
    fillWorkbench(post);
    grantArcadeRead(post);
    resetDebateSlot();
  }
  if (state.view === "results") arcadeResultsScroll = captureArcadeResultsScroll();
  sourceEl.classList.add("is-expand-source");
  showView("workbench", { expandFrom: true, skipScroll: true });
  resetArcadeWorkbenchScroll();
  const destBox = workbench.getBoundingClientRect();
  const dest = destBox.width && destBox.height ? destBox : workbenchDestRect();
  if (!dest.width || !dest.height) {
    sourceEl.classList.remove("is-expand-source");
    fallback();
    return;
  }
  const insetTop = Math.max(0, src.top - dest.top);
  const insetLeft = Math.max(0, src.left - dest.left);
  const insetRight = Math.max(0, dest.left + dest.width - (src.left + src.width));
  const insetBottom = Math.max(0, dest.top + dest.height - (src.top + src.height));
  const fromClip = "inset(" + insetTop + "px " + insetRight + "px " + insetBottom + "px " + insetLeft + "px round " + radius + ")";
  workbench.classList.add("is-size-expand");
  workbench.classList.remove("is-expand-enter");
  workbench.style.position = "fixed";
  workbench.style.left = dest.left + "px";
  workbench.style.top = dest.top + "px";
  workbench.style.width = dest.width + "px";
  workbench.style.height = dest.height + "px";
  workbench.style.margin = "0";
  workbench.style.overflow = "hidden";
  workbench.style.zIndex = "35";
  workbench.style.background = "var(--bg)";
  workbench.style.boxShadow = "0 10px 24px color-mix(in srgb, var(--text) 12%, transparent)";
  workbench.style.transform = "none";
  workbench.style.transition = "none";
  workbench.style.opacity = "1";
  workbench.style.visibility = "visible";
  workbench.style.pointerEvents = "none";
  workbench.style.willChange = "clip-path";
  workbench.style.clipPath = fromClip;
  const anim = workbench.animate(
    [
      { clipPath: fromClip },
      { clipPath: "inset(0px 0px 0px 0px round 0px)" },
    ],
    { duration: EXPAND_MS, easing: EXPAND_EASE, fill: "forwards" },
  );
  expandMotion = anim;
  playExpandContentFade(workbench, EXPAND_MS);
  const finish = function () {
    if (expandMotion === anim) expandMotion = null;
    try { anim.cancel(); } catch (err) {}
    clearExpandWorkbenchStyles(workbench);
    sourceEl.classList.remove("is-expand-source");
    document.querySelectorAll(".view.is-under-expand").forEach((el) => {
      el.classList.remove("is-under-expand");
    });
    workbench.style.pointerEvents = "";
    resetArcadeWorkbenchScroll();
    startPendingArcadeTitleType();
    if (post && seq) void hydrateWorkbench(post, seq);
  };
  anim.finished.then(finish).catch(finish);
}

/* t545-collapse-start */
function canPlayExpandMotion() {
  return !prefersUiMotionReduce() && document.documentElement.dataset.surface === "app";
}

function findResultsSourceCard() {
  const id = String(state.activePostId || "").trim();
  if (!id) return null;
  return document.querySelector('#view-results .post-preview[data-id="' + CSS.escape(id) + '"]');
}

function pinWorkbenchExpand(workbench, dest) {
  if (!workbench || !dest) return;
  workbench.classList.add("is-size-expand");
  workbench.classList.remove("is-expand-enter");
  workbench.style.position = "fixed";
  workbench.style.left = dest.left + "px";
  workbench.style.top = dest.top + "px";
  workbench.style.width = dest.width + "px";
  workbench.style.height = dest.height + "px";
  workbench.style.margin = "0";
  workbench.style.overflow = "hidden";
  workbench.style.zIndex = "35";
  workbench.style.background = "var(--bg)";
  workbench.style.boxShadow = "0 10px 24px color-mix(in srgb, var(--text) 12%, transparent)";
  workbench.style.transform = "none";
  workbench.style.transition = "none";
  workbench.style.opacity = "1";
  workbench.style.visibility = "visible";
  workbench.style.willChange = "clip-path";
}

function playCollapseFromWorkbench(opts) {
  if (expandMotion) return true;
  cancelArcadeSharedElement();
  cancelArcadeSnow();
  cancelArcadePixelDissolve();
  const workbench = document.querySelector("#view-workbench");
  const finishNow = function () {
    showView("results", Object.assign({}, opts || {}, {
      skipExpand: true,
      skipDissolve: true,
      skipCascade: true,
      skipScroll: true,
      instant: true,
    }));
    restoreArcadeResultsScroll(arcadeResultsScroll);
  };
  if (!workbench || !canPlayExpandMotion()) {
    finishNow();
    return true;
  }
  const destBox = workbench.getBoundingClientRect();
  const dest = destBox.width && destBox.height ? destBox : workbenchDestRect();
  if (!dest.width || !dest.height) {
    finishNow();
    return true;
  }
  pinWorkbenchExpand(workbench, dest);
  workbench.style.pointerEvents = "auto";
  workbench.style.clipPath = "inset(0px 0px 0px 0px round 0px)";
  showView("results", Object.assign({}, opts || {}, {
    skipExpand: true,
    skipDissolve: true,
    skipCascade: true,
    skipScroll: true,
    instant: true,
    holdExpand: true,
  }));
  restoreArcadeResultsScroll(arcadeResultsScroll);
  const sourceEl = findResultsSourceCard();
  const src = sourceEl ? sourceEl.getBoundingClientRect() : null;
  const onscreen = Boolean(
    src
    && src.width >= 8
    && src.height >= 8
    && src.bottom > 8
    && src.top < (window.innerHeight || 0) - 8
    && src.right > 8
    && src.left < (window.innerWidth || 0) - 8,
  );
  if (!sourceEl || !onscreen) {
    clearExpandWorkbenchStyles(workbench);
    document.querySelectorAll(".view.is-under-expand").forEach((el) => {
      el.classList.remove("is-under-expand");
    });
    restoreArcadeResultsScroll(arcadeResultsScroll);
    return true;
  }
  sourceEl.classList.add("is-expand-source");
  const radius = getComputedStyle(sourceEl).borderRadius || "16px";
  const insetTop = Math.max(0, src.top - dest.top);
  const insetLeft = Math.max(0, src.left - dest.left);
  const insetRight = Math.max(0, dest.left + dest.width - (src.left + src.width));
  const insetBottom = Math.max(0, dest.top + dest.height - (src.top + src.height));
  const toClip = "inset(" + insetTop + "px " + insetRight + "px " + insetBottom + "px " + insetLeft + "px round " + radius + ")";
  const anim = workbench.animate(
    [
      { clipPath: "inset(0px 0px 0px 0px round 0px)" },
      { clipPath: toClip },
    ],
    { duration: EXPAND_MS, easing: EXPAND_EASE, fill: "forwards" },
  );
  expandMotion = anim;
  const finish = function () {
    if (expandMotion === anim) expandMotion = null;
    try { anim.cancel(); } catch (err) {}
    clearExpandWorkbenchStyles(workbench);
    sourceEl.classList.remove("is-expand-source");
    document.querySelectorAll(".view.is-under-expand").forEach((el) => {
      el.classList.remove("is-under-expand");
    });
    restoreArcadeResultsScroll(arcadeResultsScroll);
  };
  anim.finished.then(finish).catch(finish);
  return true;
}
/* t545-collapse-end */

const ARCADE_SHARED_MS = 520;
const ARCADE_DOT_GAP = 24;
const ARCADE_DOT_SIZE = 2;
const ARCADE_DOT_PUSH_R = 96;
const ARCADE_DOT_PUSH_MAX = 16;
const ARCADE_DOT_STIFF = 0.22;
const ARCADE_DOT_DAMP = 0.78;
const ARCADE_DOT_REST = [90, 118, 168, 48];
const ARCADE_DOT_HOT = [59, 139, 255, 230];

/* t634: 简约 / 深色复用同一套粒子推开，只换颜色、疏密和圆点 */
const DOT_FIELD_LOOK = {
  arcade: {
    gap: ARCADE_DOT_GAP,
    size: ARCADE_DOT_SIZE,
    rest: ARCADE_DOT_REST,
    hot: ARCADE_DOT_HOT,
    pixelated: true,
    round: false,
  },
  dark: {
    gap: 28,
    size: 2.5,
    rest: [154, 168, 171, 40],
    hot: [226, 130, 92, 210],
    pixelated: false,
    round: true,
  },
  warm: {
    gap: 32,
    size: 2.5,
    /* 简约模式跟主界面换成知乎蓝 #1772f6。
       rest 的 alpha 从 36 提到 76：白底上 alpha 30 出头会被看成「灰点」，
       提上来才认得出是蓝点，又不至于抢正文。 */
    rest: [23, 114, 246, 76],
    hot: [23, 114, 246, 225],
    pixelated: false,
    round: true,
  },
};

let arcadeDotField = null;
let arcadeShared = null;
let arcadeResultsScroll = null;

function isArcadeSharedElementRunning() {
  return Boolean(arcadeShared);
}

function currentDotFieldTheme() {
  const root = document.documentElement;
  if (root.getAttribute("data-surface") !== "app") return "";
  const theme = root.getAttribute("data-theme");
  if (theme === "arcade" || theme === "dark" || theme === "warm") return theme;
  return "";
}

function applyDotFieldLook(session) {
  const theme = currentDotFieldTheme() || "warm";
  const look = DOT_FIELD_LOOK[theme] || DOT_FIELD_LOOK.warm;
  session.theme = theme;
  session.gap = look.gap;
  session.size = look.size;
  session.rest = look.rest;
  session.hot = look.hot;
  session.round = Boolean(look.round);
  if (session.canvas) {
    session.canvas.dataset.dotsTheme = theme;
    session.canvas.style.imageRendering = look.pixelated ? "pixelated" : "auto";
  }
  if (session.ctx) session.ctx.imageSmoothingEnabled = !look.pixelated;
}

function syncArcadeDotField() {
  if (currentDotFieldTheme() && !prefersUiMotionReduce()) startArcadeDotField();
  else stopArcadeDotField();
}

function bindArcadeDotField() {
  if (document.documentElement.dataset.arcadeDots === "on") {
    syncArcadeDotField();
    return;
  }
  document.documentElement.dataset.arcadeDots = "on";
  window.addEventListener("pointermove", onArcadeDotPointer, { passive: true });
  window.addEventListener("pointerdown", onArcadeDotPointer, { passive: true });
  window.addEventListener("pointerleave", onArcadeDotPointerLeave, { passive: true });
  window.addEventListener("blur", onArcadeDotPointerLeave, { passive: true });
  window.addEventListener("resize", onArcadeDotResize, { passive: true });
  syncArcadeDotField();
}

function onArcadeDotPointer(event) {
  if (!arcadeDotField || !arcadeDotField.active) return;
  if (event.pointerType === "touch") return;
  arcadeDotField.px = event.clientX;
  arcadeDotField.py = event.clientY;
  arcadeDotField.hasPointer = true;
  startArcadeDotLoop();
}

function onArcadeDotPointerLeave() {
  if (!arcadeDotField) return;
  arcadeDotField.hasPointer = false;
  startArcadeDotLoop();
}

function onArcadeDotResize() {
  if (!arcadeDotField || !arcadeDotField.active) return;
  layoutArcadeDotField(arcadeDotField);
  paintArcadeDotField(arcadeDotField, true);
}

function startArcadeDotField() {
  if (prefersUiMotionReduce() || !currentDotFieldTheme()) {
    stopArcadeDotField();
    return;
  }
  let session = arcadeDotField;
  if (!session) {
    const canvas = document.createElement("canvas");
    canvas.id = "zhtan-arcade-dots";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d", { alpha: true });
    session = {
      active: true,
      canvas: canvas,
      ctx: ctx,
      dots: [],
      cols: 0,
      rows: 0,
      w: 0,
      h: 0,
      dpr: 1,
      px: 0,
      py: 0,
      hasPointer: false,
      raf: 0,
      last: 0,
      theme: "",
      gap: ARCADE_DOT_GAP,
      size: ARCADE_DOT_SIZE,
      rest: ARCADE_DOT_REST,
      hot: ARCADE_DOT_HOT,
      round: false,
    };
    arcadeDotField = session;
    const body = document.body;
    if (body && body.firstChild) body.insertBefore(canvas, body.firstChild);
    else if (body) body.append(canvas);
    else document.documentElement.append(canvas);
  } else {
    session.active = true;
    if (session.canvas && !session.canvas.isConnected) {
      const body = document.body;
      if (body && body.firstChild) body.insertBefore(session.canvas, body.firstChild);
      else if (body) body.append(session.canvas);
    }
    if (session.canvas) session.canvas.style.display = "";
  }
  applyDotFieldLook(session);
  document.documentElement.classList.add("has-arcade-dots");
  layoutArcadeDotField(session);
  paintArcadeDotField(session, true);
}

function stopArcadeDotField() {
  const session = arcadeDotField;
  document.documentElement.classList.remove("has-arcade-dots");
  if (!session) return;
  session.active = false;
  session.hasPointer = false;
  if (session.raf) {
    window.cancelAnimationFrame(session.raf);
    session.raf = 0;
  }
  if (session.canvas) {
    if (session.canvas.parentNode) session.canvas.parentNode.removeChild(session.canvas);
  }
  arcadeDotField = null;
}

function arcadeDotPixelRatio(theme) {
  const raw = Number(window.devicePixelRatio) || 1;
  const cap = theme === "arcade" ? 2 : 1.5;
  return Math.max(1, Math.min(cap, raw));
}

function paintOneArcadeDot(ctx, session, x, y, heat) {
  const rest = session.rest || ARCADE_DOT_REST;
  const hot = session.hot || ARCADE_DOT_HOT;
  const size = session.size || ARCADE_DOT_SIZE;
  const t = heat || 0;
  let r = rest[0];
  let g = rest[1];
  let b = rest[2];
  let a = rest[3];
  if (t > 0.001) {
    r = Math.round(rest[0] + (hot[0] - rest[0]) * t);
    g = Math.round(rest[1] + (hot[1] - rest[1]) * t);
    b = Math.round(rest[2] + (hot[2] - rest[2]) * t);
    a = Math.round(rest[3] + (hot[3] - rest[3]) * t);
  }
  ctx.fillStyle = "rgba(" + r + "," + g + "," + b + "," + (a / 255) + ")";
  if (session.round) {
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }
}

function sizeArcadeDotSurface(canvas, ctx, session) {
  const w = session.w;
  const h = session.h;
  const dpr = session.dpr;
  if (canvas) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
  }
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = session.theme !== "arcade";
  }
}

function rebuildArcadeDotRestLayer(session) {
  if (!session) return;
  if (!session.restCanvas) {
    session.restCanvas = document.createElement("canvas");
    session.restCtx = session.restCanvas.getContext("2d", { alpha: true });
  }
  const ctx = session.restCtx;
  sizeArcadeDotSurface(session.restCanvas, ctx, session);
  if (!ctx) return;
  ctx.clearRect(0, 0, session.w, session.h);
  const dots = session.dots || [];
  for (let i = 0; i < dots.length; i += 1) {
    const dot = dots[i];
    paintOneArcadeDot(ctx, session, dot.x0, dot.y0, 0);
  }
}

function arcadeDotIsLive(dot) {
  if (!dot) return false;
  const ox = dot.x - dot.x0;
  const oy = dot.y - dot.y0;
  return Math.abs(dot.vx) > 0.02 || Math.abs(dot.vy) > 0.02 || ox * ox + oy * oy > 0.15 || dot.heat > 0.01;
}

function stepOneArcadeDot(dot, dt, tx, ty, heat) {
  const ax = (tx - dot.x) * ARCADE_DOT_STIFF;
  const ay = (ty - dot.y) * ARCADE_DOT_STIFF;
  dot.vx = (dot.vx + ax * dt) * Math.pow(ARCADE_DOT_DAMP, dt);
  dot.vy = (dot.vy + ay * dt) * Math.pow(ARCADE_DOT_DAMP, dt);
  dot.x += dot.vx * dt;
  dot.y += dot.vy * dt;
  if (heat >= dot.heat) dot.heat = heat;
  else dot.heat += (heat - dot.heat) * Math.min(1, 0.12 * dt);
  const dx = dot.x - tx;
  const dy = dot.y - ty;
  return Math.abs(dot.vx) > 0.02 || Math.abs(dot.vy) > 0.02 || dx * dx + dy * dy > 0.15 || Math.abs(dot.heat - heat) > 0.01;
}

function forEachArcadeDotNearPointer(session, fn) {
  const dots = session.dots;
  const gap = session.gap || ARCADE_DOT_GAP;
  const cols = session.cols || 0;
  const rows = session.rows || 0;
  if (!dots || !dots.length || !cols || !rows) return;
  const radius = ARCADE_DOT_PUSH_R + gap;
  const minCol = Math.max(0, Math.floor((session.px - 12 - radius) / gap));
  const maxCol = Math.min(cols - 1, Math.ceil((session.px - 12 + radius) / gap));
  const minRow = Math.max(0, Math.floor((session.py - 12 - radius) / gap));
  const maxRow = Math.min(rows - 1, Math.ceil((session.py - 12 + radius) / gap));
  for (let row = minRow; row <= maxRow; row += 1) {
    const base = row * cols;
    for (let col = minCol; col <= maxCol; col += 1) {
      const index = base + col;
      if (index >= 0 && index < dots.length) fn(dots[index]);
    }
  }
}

function layoutArcadeDotField(session) {
  const w = Math.max(1, window.innerWidth || 1);
  const h = Math.max(1, window.innerHeight || 1);
  const dpr = arcadeDotPixelRatio(session.theme);
  session.w = w;
  session.h = h;
  session.dpr = dpr;
  sizeArcadeDotSurface(session.canvas, session.ctx, session);
  const gap = session.gap || ARCADE_DOT_GAP;
  const cols = Math.ceil(w / gap) + 1;
  const rows = Math.ceil(h / gap) + 1;
  const dots = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x0 = col * gap + 12;
      const y0 = row * gap + 12;
      dots.push({
        x0: x0,
        y0: y0,
        x: x0,
        y: y0,
        vx: 0,
        vy: 0,
        heat: 0,
      });
    }
  }
  session.dots = dots;
  session.cols = cols;
  session.rows = rows;
  session.liveDots = [];
  rebuildArcadeDotRestLayer(session);
}


function startArcadeDotLoop() {
  const session = arcadeDotField;
  if (!session || !session.active || session.raf) return;
  session.last = 0;
  const loop = function (now) {
    if (!arcadeDotField || arcadeDotField !== session || !session.active) {
      session.raf = 0;
      return;
    }
    if (!session.last) session.last = now;
    let dt = (now - session.last) / 16.6667;
    session.last = now;
    if (dt > 3) dt = 3;
    const busy = stepArcadeDotField(session, dt);
    paintArcadeDotField(session, false);
    if (busy) {
      session.raf = window.requestAnimationFrame(loop);
    } else {
      session.raf = 0;
      session.last = 0;
      paintArcadeDotField(session, true);
    }
  };
  session.raf = window.requestAnimationFrame(loop);
}

function stepArcadeDotField(session, dt) {
  const hasPointer = session.hasPointer;
  const px = session.px;
  const py = session.py;
  const r = ARCADE_DOT_PUSH_R;
  const r2 = r * r;
  let busy = false;
  const seen = new Set();
  const live = [];

  function apply(dot, tx, ty, heat) {
    if (seen.has(dot)) return;
    seen.add(dot);
    const unsettled = stepOneArcadeDot(dot, dt, tx, ty, heat);
    if (unsettled) busy = true;
    if (unsettled || arcadeDotIsLive(dot)) live.push(dot);
  }

  if (hasPointer) {
    forEachArcadeDotNearPointer(session, function (dot) {
      const dx = dot.x0 - px;
      const dy = dot.y0 - py;
      const dist2 = dx * dx + dy * dy;
      let tx = dot.x0;
      let ty = dot.y0;
      let heat = 0;
      if (dist2 < r2) {
        const dist = Math.sqrt(dist2) || 0.0001;
        const falloff = 1 - dist / r;
        const push = falloff * falloff * ARCADE_DOT_PUSH_MAX;
        tx = dot.x0 + (dx / dist) * push;
        ty = dot.y0 + (dy / dist) * push;
        heat = falloff;
      }
      apply(dot, tx, ty, heat);
    });
  }

  const prev = session.liveDots || [];
  for (let i = 0; i < prev.length; i += 1) {
    const dot = prev[i];
    if (seen.has(dot)) continue;
    apply(dot, dot.x0, dot.y0, 0);
  }
  session.liveDots = live;
  return busy;
}


function paintArcadeDotField(session, force) {
  const ctx = session.ctx;
  if (!ctx) return;
  const w = session.w;
  const h = session.h;
  const dpr = session.dpr || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, Math.round(w * dpr), Math.round(h * dpr));
  if (session.restCanvas) ctx.drawImage(session.restCanvas, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const live = session.liveDots || [];
  if (!live.length) return;
  const pad = (session.size || ARCADE_DOT_SIZE) + 2;
  const hole = pad * 2;
  for (let i = 0; i < live.length; i += 1) {
    const dot = live[i];
    if (!arcadeDotIsLive(dot)) continue;
    ctx.clearRect(dot.x0 - pad, dot.y0 - pad, hole, hole);
    ctx.clearRect(dot.x - pad, dot.y - pad, hole, hole);
    paintOneArcadeDot(ctx, session, dot.x, dot.y, dot.heat);
  }
}


function cloneArcadeSharedNode(el, className) {
  const node = el.cloneNode(true);
  node.querySelectorAll("[id]").forEach((item) => item.removeAttribute("id"));
  if (node.id) node.removeAttribute("id");
  node.classList.remove(
    "is-shared-source",
    "is-shared-pending",
    "is-expand-source",
    "is-bayer-25",
    "is-bayer-50",
    "is-bayer-75",
    "is-bayer-100",
    "is-glitch-on",
    "is-glitch-pause",
    "is-flash",
  );
  node.classList.add(className);
  node.setAttribute("aria-hidden", "true");
  node.inert = true;
  node.tabIndex = -1;
  return node;
}

function applyArcadeSharedRect(el, box) {
  el.style.left = Math.round(box.left) + "px";
  el.style.top = Math.round(box.top) + "px";
  el.style.width = Math.round(box.width) + "px";
  el.style.height = Math.round(box.height) + "px";
}

function arcadeSharedOnscreen(box) {
  return Boolean(
    box
    && box.width >= 8
    && box.height >= 8
    && box.bottom > 8
    && box.top < (window.innerHeight || 0) - 8
    && box.right > 8
    && box.left < (window.innerWidth || 0) - 8,
  );
}

function cancelArcadeSharedElement() {
  const session = arcadeShared;
  if (!session) {
    document.querySelectorAll(".zhtan-shared-ghost").forEach((el) => el.remove());
    document.querySelectorAll(".is-shared-source").forEach((el) => el.classList.remove("is-shared-source"));
    const pending = document.querySelector("#post-card.is-shared-pending");
    if (pending) pending.classList.remove("is-shared-pending");
    return;
  }
  arcadeShared = null;
  if (session.raf) {
    window.cancelAnimationFrame(session.raf);
    session.raf = 0;
  }
  if (session.motions) {
    session.motions.forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
  }
  if (session.ghost && session.ghost.parentNode) session.ghost.parentNode.removeChild(session.ghost);
  document.querySelectorAll(".zhtan-shared-ghost").forEach((el) => el.remove());
  if (session.sourceEl) session.sourceEl.classList.remove("is-shared-source", "is-expand-source");
  if (session.targetEl) session.targetEl.classList.remove("is-shared-source");
  if (session.postCard) session.postCard.classList.remove("is-shared-pending");
  document.querySelectorAll(".is-shared-source").forEach((el) => el.classList.remove("is-shared-source"));
  document.querySelectorAll("#post-card.is-shared-pending").forEach((el) => el.classList.remove("is-shared-pending"));
  document.querySelectorAll(".view.is-under-expand").forEach((el) => {
    if (!expandMotion) el.classList.remove("is-under-expand");
  });
}

function playArcadeSharedChromeFade(workbench, duration) {
  if (!workbench) return;
  const groups = [
    workbench.querySelector("#workbench-page-bar"),
    workbench.querySelector(":scope > .hint"),
    ...Array.from(workbench.querySelectorAll(".workbench-main > :not(#post-card)")),
    workbench.querySelector(".workbench > aside"),
  ].filter(Boolean);
  groups.forEach((el, i) => {
    el.getAnimations().forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    const anim = el.animate(
      [
        { opacity: 0 },
        { opacity: 1 },
      ],
      {
        duration: Math.round(duration * 0.7),
        delay: Math.round(duration * 0.16 + i * 40),
        easing: "ease-out",
        fill: "both",
      },
    );
    const clear = function () {
      try { anim.cancel(); } catch (err) {}
      el.style.opacity = "";
    };
    anim.finished.then(clear).catch(clear);
  });
}

function copyArcadeSharedBox(box) {
  return { left: box.left, top: box.top, width: box.width, height: box.height };
}

function resetArcadeWorkbenchScroll() {
  const root = document.scrollingElement || document.documentElement;
  if (root) root.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
  window.scrollTo(0, 0);
  const workbench = document.querySelector("#view-workbench");
  if (workbench) workbench.scrollTop = 0;
  const stage = document.querySelector(".stage");
  if (stage) stage.scrollTop = 0;
}

function captureArcadeResultsScroll() {
  const view = document.querySelector("#view-results");
  const root = document.scrollingElement || document.documentElement;
  return {
    root: root ? root.scrollTop : 0,
    win: window.scrollY || 0,
    view: view ? view.scrollTop : 0,
  };
}

function restoreArcadeResultsScroll(saved) {
  if (!saved) return;
  const view = document.querySelector("#view-results");
  const root = document.scrollingElement || document.documentElement;
  if (root) root.scrollTop = saved.root || 0;
  window.scrollTo(0, saved.win || 0);
  if (view) view.scrollTop = saved.view || 0;
}

function cloneArcadeSharedLight(el, className) {
  if (el && el.id === "post-card") {
    const shell = document.createElement("article");
    shell.className = "pane " + className;
    shell.setAttribute("aria-hidden", "true");
    const title = el.querySelector("h2");
    if (title) {
      const copy = title.cloneNode(true);
      copy.removeAttribute("id");
      copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      shell.append(copy);
    }
    return shell;
  }
  return cloneArcadeSharedNode(el, className);
}

function playArcadeSharedMorph(fromEl, toEl, fromBox, toBox, ghost) {
  if (!ghost) {
    ghost = document.createElement("div");
    ghost.className = "zhtan-shared-ghost";
    ghost.setAttribute("aria-hidden", "true");
    document.body.append(ghost);
  }
  const fromRadius = (fromEl && getComputedStyle(fromEl).borderRadius) || "8px";
  const toRadius = (toEl && getComputedStyle(toEl).borderRadius) || fromRadius;
  const destW = Math.max(1, Math.round(toBox.width));
  const destH = Math.max(1, Math.round(toBox.height));
  const srcW = Math.max(1, Math.round(fromBox.width));
  const srcH = Math.max(1, Math.round(fromBox.height));
  const sx = srcW / destW;
  const sy = srcH / destH;
  const tx = Math.round(fromBox.left) - Math.round(toBox.left);
  const ty = Math.round(fromBox.top) - Math.round(toBox.top);
  const fromTx = "translate(" + tx + "px, " + ty + "px) scale(" + sx + ", " + sy + ")";
  ghost.style.left = Math.round(toBox.left) + "px";
  ghost.style.top = Math.round(toBox.top) + "px";
  ghost.style.width = destW + "px";
  ghost.style.height = destH + "px";
  ghost.style.borderRadius = fromRadius;
  ghost.style.transformOrigin = "0 0";
  ghost.style.willChange = "transform";
  ghost.style.transform = fromTx;
  let fromClone = ghost.querySelector(".zhtan-shared-from");
  if (!fromClone) {
    fromClone = cloneArcadeSharedLight(fromEl, "zhtan-shared-from");
    ghost.append(fromClone);
  }
  fromClone.style.position = "absolute";
  fromClone.style.top = "0";
  fromClone.style.left = "0";
  fromClone.style.width = srcW + "px";
  fromClone.style.height = srcH + "px";
  fromClone.style.margin = "0";
  fromClone.style.maxWidth = "none";
  fromClone.style.transformOrigin = "0 0";
  fromClone.style.transform = "scale(" + (destW / srcW) + ", " + (destH / srcH) + ")";
  fromClone.style.opacity = "1";
  let toClone = ghost.querySelector(".zhtan-shared-to");
  if (!toClone) {
    toClone = cloneArcadeSharedLight(toEl, "zhtan-shared-to");
    ghost.append(toClone);
  }
  toClone.style.position = "absolute";
  toClone.style.top = "0";
  toClone.style.left = "0";
  toClone.style.width = destW + "px";
  toClone.style.height = destH + "px";
  toClone.style.margin = "0";
  toClone.style.maxWidth = "none";
  toClone.style.transform = "none";
  toClone.style.opacity = "0";
  const motion = ghost.animate(
    [
      { transform: fromTx, borderRadius: fromRadius },
      { transform: "translate(0px, 0px) scale(1, 1)", borderRadius: toRadius },
    ],
    { duration: ARCADE_SHARED_MS, easing: EXPAND_EASE, fill: "forwards" },
  );
  const fadeFrom = fromClone.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: ARCADE_SHARED_MS, easing: "ease", fill: "forwards" },
  );
  const fadeTo = toClone.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: ARCADE_SHARED_MS, easing: "ease", fill: "forwards" },
  );
  return { ghost: ghost, motions: [motion, fadeFrom, fadeTo] };
}

function playArcadeSharedToWorkbench(sourceEl, post, seq) {
  cancelArcadeSharedElement();
  cancelArcadeSnow();
  cancelArcadePixelDissolve();
  cancelExpandToWorkbench();
  clearArcadeBayerHovers();
  if (sourceEl) stopArcadeEdgeGlitch(sourceEl);
  const fallback = function () {
    if (post) {
      fillWorkbench(post);
      grantArcadeRead(post);
      resetDebateSlot();
      if (seq) void hydrateWorkbench(post, seq);
    }
    showView("workbench");
    resetArcadeWorkbenchScroll();
  };
  if (!sourceEl || !isArcadeAppTheme() || prefersUiMotionReduce()) {
    fallback();
    return;
  }
  const raw = sourceEl.getBoundingClientRect();
  if (!raw.width || !raw.height) {
    fallback();
    return;
  }
  const fromBox = copyArcadeSharedBox(raw);
  arcadeResultsScroll = captureArcadeResultsScroll();
  sourceEl.classList.add("is-shared-source");
  const ghost = document.createElement("div");
  ghost.className = "zhtan-shared-ghost";
  ghost.setAttribute("aria-hidden", "true");
  const fromClone = cloneArcadeSharedLight(sourceEl, "zhtan-shared-from");
  fromClone.style.position = "absolute";
  fromClone.style.top = "0";
  fromClone.style.left = "0";
  fromClone.style.width = Math.round(fromBox.width) + "px";
  fromClone.style.height = Math.round(fromBox.height) + "px";
  fromClone.style.margin = "0";
  fromClone.style.maxWidth = "none";
  ghost.append(fromClone);
  ghost.style.left = Math.round(fromBox.left) + "px";
  ghost.style.top = Math.round(fromBox.top) + "px";
  ghost.style.width = Math.round(fromBox.width) + "px";
  ghost.style.height = Math.round(fromBox.height) + "px";
  ghost.style.borderRadius = getComputedStyle(sourceEl).borderRadius || "8px";
  ghost.style.transformOrigin = "0 0";
  ghost.style.willChange = "transform";
  document.body.append(ghost);
  const session = {
    dir: "in",
    sourceEl: sourceEl,
    postCard: null,
    ghost: ghost,
    motions: [],
    post: post,
    seq: seq,
    raf: 0,
  };
  arcadeShared = session;
  const abortToFallback = function () {
    if (arcadeShared !== session) return;
    arcadeShared = null;
    if (session.raf) {
      window.cancelAnimationFrame(session.raf);
      session.raf = 0;
    }
    sourceEl.classList.remove("is-shared-source");
    if (session.postCard) session.postCard.classList.remove("is-shared-pending");
    if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
    fallback();
  };
  const startFlight = function () {
    if (arcadeShared !== session) return;
    if (post) {
      fillWorkbench(post);
      grantArcadeRead(post);
      resetDebateSlot();
    }
    showView("workbench", {
      sharedFrom: true,
      skipDissolve: true,
      skipScroll: true,
      instant: true,
    });
    resetArcadeWorkbenchScroll();
    const postCard = $("post-card");
    const workbench = document.querySelector("#view-workbench");
    if (!postCard || !workbench) {
      abortToFallback();
      return;
    }
    session.postCard = postCard;
    postCard.classList.add("is-shared-pending");
    session.raf = window.requestAnimationFrame(function () {
      if (arcadeShared !== session) return;
      resetArcadeWorkbenchScroll();
      const toBox = copyArcadeSharedBox(postCard.getBoundingClientRect());
      if (!toBox.width || !toBox.height) {
        abortToFallback();
        return;
      }
      const morph = playArcadeSharedMorph(sourceEl, postCard, fromBox, toBox, ghost);
      session.ghost = morph.ghost;
      session.motions = morph.motions;
      playArcadeSharedChromeFade(workbench, ARCADE_SHARED_MS);
      const finish = function () {
        if (arcadeShared !== session) return;
        arcadeShared = null;
        session.motions.forEach((anim) => {
          try { anim.cancel(); } catch (err) {}
        });
        if (session.ghost && session.ghost.parentNode) session.ghost.parentNode.removeChild(session.ghost);
        sourceEl.classList.remove("is-shared-source");
        postCard.classList.remove("is-shared-pending");
        document.querySelectorAll(".view.is-under-expand").forEach((el) => {
          el.classList.remove("is-under-expand");
        });
        resetArcadeWorkbenchScroll();
        startPendingArcadeTitleType();
        if (post && seq) void hydrateWorkbench(post, seq);
      };
      const lead = morph.motions[0];
      if (lead && lead.finished) lead.finished.then(finish).catch(finish);
      else window.setTimeout(finish, ARCADE_SHARED_MS + 16);
    });
  };
  session.raf = window.requestAnimationFrame(startFlight);
}

function playArcadeSharedToResults(opts) {
  cancelArcadeSnow();
  cancelArcadePixelDissolve();
  cancelExpandToWorkbench();
  if (isArcadeSharedElementRunning()) cancelArcadeSharedElement();
  const postCard = $("post-card");
  const id = String(state.activePostId || (postCard && postCard.dataset.id) || "").trim();
  const target = id
    ? document.querySelector('#view-results .post-preview[data-id="' + CSS.escape(id) + '"]')
    : null;
  if (!postCard || prefersUiMotionReduce() || !isArcadeAppTheme()) {
    return false;
  }
  const fromBox = copyArcadeSharedBox(postCard.getBoundingClientRect());
  if (!fromBox.width || !fromBox.height) {
    return false;
  }
  showView("results", Object.assign({}, opts || {}, {
    sharedFrom: true,
    skipDissolve: true,
    skipCascade: true,
    skipScroll: true,
    instant: true,
  }));
  restoreArcadeResultsScroll(arcadeResultsScroll);
  const dest = target || (id
    ? document.querySelector('#view-results .post-preview[data-id="' + CSS.escape(id) + '"]')
    : null);
  const toBox = dest ? copyArcadeSharedBox(dest.getBoundingClientRect()) : null;
  if (!dest || !arcadeSharedOnscreen(toBox)) {
    document.querySelectorAll(".view.is-under-expand").forEach((el) => {
      el.classList.remove("is-under-expand");
    });
    return true;
  }
  dest.classList.add("is-shared-source");
  postCard.classList.add("is-shared-pending");
  const morph = playArcadeSharedMorph(postCard, dest, fromBox, toBox);
  const session = {
    dir: "out",
    sourceEl: dest,
    targetEl: dest,
    postCard: postCard,
    ghost: morph.ghost,
    motions: morph.motions,
  };
  arcadeShared = session;
  const finish = function () {
    if (arcadeShared !== session) return;
    arcadeShared = null;
    session.motions.forEach((anim) => {
      try { anim.cancel(); } catch (err) {}
    });
    if (session.ghost && session.ghost.parentNode) session.ghost.parentNode.removeChild(session.ghost);
    dest.classList.remove("is-shared-source");
    postCard.classList.remove("is-shared-pending");
    document.querySelectorAll(".view.is-under-expand").forEach((el) => {
      el.classList.remove("is-under-expand");
    });
  };
  const lead = morph.motions[0];
  if (lead && lead.finished) lead.finished.then(finish).catch(finish);
  else window.setTimeout(finish, ARCADE_SHARED_MS + 16);
  return true;
}

function openWorkbench(post, sourceEl) {
  if (!post || !questionnaireFlow?.complete) return;
  if (expandMotion) return;
  if (isArcadeSharedElementRunning()) cancelArcadeSharedElement();
  if (arcadeSnow || arcadeDissolve) cancelArcadePixelDissolve();
  finishArcadeRead(false);
  state.activePostId = String(post.contentId || "");
  const seq = ++workbenchSeq;
  const id = String(post.contentId || "");
  arcadeReadPostId = id;
  arcadeReadAt = Date.now();
  if (state.view === "results") arcadeResultsScroll = captureArcadeResultsScroll();
  /* 从结果页点卡片、或从桌宠面板点「AI 帖主 / AI 辩驳」进来，都走同一个原位展开。
     只排除「已经站在工作台上」——那种情况没有可展开的起点。 */
  const canExpand = Boolean(
    sourceEl
    && state.view !== "workbench"
    && canPlayExpandMotion()
  );
  if (canExpand) {
    playExpandToWorkbench(sourceEl, post, seq);
    return;
  }
  fillWorkbench(post);
  grantArcadeRead(post);
  resetDebateSlot();
  void hydrateWorkbench(post, seq);
  showView("workbench");
  resetArcadeWorkbenchScroll();
}


function zhihuAuthReasonText(reason) {
  switch (String(reason || "")) {
    case "oauth_not_configured":
      return "本机还没配置知乎 OAuth 应用（需要 ZHIHU_OAUTH_APP_ID / APP_KEY / REDIRECT_URI）。配好并重启中转站后即可真实授权；回调地址建议用 http://127.0.0.1:3000/api/auth/zhihu/callback。";
    case "not_authenticated":
      return "尚未连接知乎账户。";
    case "invalid_oauth_state":
      return "登录状态已失效，请重新连接。";
    case "permission_denied":
      return "你取消了授权，或未授予所需权限。";
    case "auth_error":
      return "授权没有完成，请稍后再试。";
    case "missing_credentials":
      return "中转站还缺知乎数据接口密钥，暂时读不到公开收藏。";
    case "rate_or_quota_limited":
    case "quota_exhausted":
      return "知乎接口暂时限流，请稍后再试。";
    case "timeout":
    case "network_error":
      return "连不上知乎开放平台，请检查网络后重试。";
    case "popup_blocked":
      return "浏览器拦截了授权窗口。请允许本页弹窗后重试。";
    default:
      return reason ? "暂时无法连接知乎账户。" : "";
  }
}

function isZhihuWorkbenchType(item) {
  const type = String((item && item.contentType) || "").toLowerCase();
  if (ZHIHU_WORKBENCH_TYPES.has(type)) return true;
  const key = sourceKeyFromUrl((item && item.url) || "");
  return key.startsWith("answer:") || key.startsWith("article:");
}

function setConnectDialogMessage(title, body) {
  const titleEl = $("connect-dialog-title");
  const bodyEl = $("connect-dialog-body");
  if (titleEl) setText(titleEl, title || "连接知乎账户");
  if (bodyEl) setText(bodyEl, body || "");
}

function openConnectDialog(title, body) {
  setConnectDialogMessage(title, body);
  $("connect-dialog").classList.remove("hidden");
  $("connect-dialog-close").focus();
}

function closeConnectDialog() {
  $("connect-dialog").classList.add("hidden");
}

function renderZhihuAccountChrome() {
  const user = state.zhihuUser;
  const connected = Boolean(user);
  const loginBlocked = Boolean(state.zhihuAuthMeta && state.zhihuAuthMeta.loginAvailable === false);
  const name = connected ? String(user.name || "知乎用户") : "演示访客";
  const status = connected
    ? (String(user.headline || "").trim() || "已连接知乎 · 仅读取公开资料与公开收藏")
    : "示意账户 · 未连接知乎";
  const hint = connected
    ? "下方「知乎公开收藏夹」只读。点开回答/文章后可走 AI 辩驳与 AI 帖主；不会写入知乎收藏。"
    : "连接后可只读查看你的公开收藏夹，并从收藏条目进入 AI 辩驳 / AI 帖主。知探不会往知乎收藏夹写入内容。";
  document.querySelectorAll(".js-zhihu-name").forEach((el) => setText(el, name));
  document.querySelectorAll(".js-zhihu-status").forEach((el) => setText(el, status));
  document.querySelectorAll(".js-zhihu-hint").forEach((el) => setText(el, hint));
  document.querySelectorAll(".js-zhihu-avatar").forEach((img) => {
    const avatar = connected ? String(user.avatar || "").trim() : "";
    if (avatar && /^https?:\/\//i.test(avatar)) {
      img.src = avatar;
      img.alt = name;
      img.hidden = false;
    } else {
      img.removeAttribute("src");
      img.alt = "";
      img.hidden = true;
    }
  });
  if (loginBlocked && !connected) {
    document.querySelectorAll(".js-zhihu-status").forEach((el) => setText(el, "示意账户 · 公网未启用知乎登录"));
    document.querySelectorAll(".js-zhihu-hint").forEach((el) => setText(el, "公网域名还没在知乎开放平台登记回调，登录入口暂不开放；下面用示意账户即可完整体验。"));
  }
  document.querySelectorAll(".js-connect-zhihu").forEach((btn) => {
    const hidden = connected || loginBlocked;
    btn.hidden = hidden;
    btn.classList.toggle("hidden", hidden);
    btn.disabled = Boolean(state.zhihuAuthBusy);
    setText(btn, state.zhihuAuthBusy ? "连接中…" : "连接知乎账户");
  });
  document.querySelectorAll(".js-logout-zhihu").forEach((btn) => {
    btn.hidden = !connected;
    btn.classList.toggle("hidden", !connected);
    btn.disabled = Boolean(state.zhihuAuthBusy);
  });
  const panel = $("zhihu-favlists");
  if (panel) {
    panel.hidden = !connected;
    if (!connected) {
      state.zhihuFavlists = [];
      state.zhihuFavlistToken = "";
      state.zhihuFavlistTitle = "";
      state.zhihuFavlistItems = [];
    }
  }
}

function renderZhihuFavlists() {
  const list = document.querySelector(".js-favlists-list");
  const itemsWrap = document.querySelector(".js-favlist-items");
  const itemList = document.querySelector(".js-favlist-item-list");
  const status = document.querySelector(".js-favlists-status");
  const itemStatus = document.querySelector(".js-favlist-items-status");
  const itemsTitle = document.querySelector(".js-favlist-items-title");
  if (!list || !itemsWrap || !itemList) return;

  const showingItems = Boolean(state.zhihuFavlistToken);
  list.hidden = showingItems;
  itemsWrap.hidden = !showingItems;
  if (status) setText(status, showingItems ? "" : (status.dataset.note || ""));
  if (itemStatus) setText(itemStatus, itemStatus.dataset.note || "");
  if (itemsTitle) setText(itemsTitle, state.zhihuFavlistTitle || "收藏夹内容");

  if (!showingItems) {
    list.replaceChildren();
    for (const fav of state.zhihuFavlists || []) {
      const btn = makeEl("button", "zhihu-favlist-card");
      btn.type = "button";
      btn.dataset.favToken = String(fav.urlToken || "");
      const title = makeEl("p", "zhihu-favlist-card-title");
      setText(title, fav.title || "未命名收藏夹");
      const meta = makeEl("p", "zhihu-favlist-card-meta");
      const bits = [];
      if (fav.isPublic === false) bits.push("非公开（接口仍可能只返回公开项）");
      if (fav.itemCount != null) bits.push(`${fav.itemCount} 条`);
      if (fav.description) bits.push(String(fav.description).slice(0, 48));
      setText(meta, bits.join(" · ") || "公开收藏夹");
      btn.append(title, meta);
      btn.addEventListener("click", () => {
        void openZhihuFavlist(fav);
      });
      list.append(btn);
    }
    return;
  }

  itemList.replaceChildren();
  for (const item of state.zhihuFavlistItems || []) {
    const supported = isZhihuWorkbenchType(item);
    const row = makeEl("article", "zhihu-fav-item" + (supported ? "" : " is-disabled"));
    const title = makeEl("p", "zhihu-fav-item-title");
    setText(title, item.title || "无标题");
    const meta = makeEl("p", "zhihu-fav-item-meta");
    const bits = [];
    if (item.contentType) bits.push(String(item.contentType));
    if (item.authorName) bits.push(String(item.authorName));
    if (item.summary) bits.push(String(item.summary).slice(0, 72));
    setText(meta, bits.join(" · "));
    row.append(title, meta);
    if (supported) {
      const actions = makeEl("div", "zhihu-fav-item-actions");
      const go = makeEl("button", "btn-secondary");
      go.type = "button";
      setText(go, "打开并进入辩驳 / 帖主");
      go.addEventListener("click", (event) => {
        event.preventDefault();
        void openZhihuFavItem(item);
      });
      actions.append(go);
      row.append(actions);
      row.addEventListener("click", (event) => {
        if (event.target.closest("button")) return;
        void openZhihuFavItem(item);
      });
    } else {
      const note = makeEl("p", "zhihu-fav-item-meta");
      setText(note, "视频、想法等类型暂不支持直接开辩驳 / 帖主，这里只展示摘要。");
      row.append(note);
    }
    itemList.append(row);
  }
}

async function refreshZhihuFavlists() {
  const status = document.querySelector(".js-favlists-status");
  if (!state.zhihuUser && !state.zhihuSessionId) {
    renderZhihuFavlists();
    return;
  }
  if (status) {
    status.dataset.note = "正在读取公开收藏夹…";
    setText(status, status.dataset.note);
  }
  try {
    const data = await gatewayGet("/api/user/favlists?limit=20");
    const reason = data && data.meta ? data.meta.fallbackReason : "";
    state.zhihuFavlists = Array.isArray(data && data.favlists) ? data.favlists : [];
    if (status) {
      if (!state.zhihuFavlists.length) {
        status.dataset.note = reason
          ? zhihuAuthReasonText(reason)
          : "暂时没有公开收藏夹，或账号未公开它们。";
      } else {
        status.dataset.note = `共 ${state.zhihuFavlists.length} 个公开收藏夹（只读）`;
      }
    }
  } catch (err) {
    state.zhihuFavlists = [];
    if (status) status.dataset.note = "连不上本地中转站，读不了收藏夹。";
  }
  renderZhihuFavlists();
}

async function openZhihuFavlist(fav) {
  const token = String((fav && fav.urlToken) || "").trim();
  if (!token) return;
  state.zhihuFavlistToken = token;
  state.zhihuFavlistTitle = String((fav && fav.title) || "收藏夹内容");
  state.zhihuFavlistItems = [];
  const itemStatus = document.querySelector(".js-favlist-items-status");
  if (itemStatus) {
    itemStatus.dataset.note = "正在读取收藏内容…";
    setText(itemStatus, itemStatus.dataset.note);
  }
  renderZhihuFavlists();
  try {
    const data = await gatewayGet(`/api/user/favlists/${encodeURIComponent(token)}/items?offset=0&limit=20`);
    const reason = data && data.meta ? data.meta.fallbackReason : "";
    state.zhihuFavlistItems = Array.isArray(data && data.items) ? data.items : [];
    if (itemStatus) {
      if (!state.zhihuFavlistItems.length) {
        itemStatus.dataset.note = reason
          ? zhihuAuthReasonText(reason)
          : "这个收藏夹暂时没有可展示的公开内容。";
      } else {
        itemStatus.dataset.note = `共 ${state.zhihuFavlistItems.length} 条（摘要来自知乎收藏接口，点开后会再取原帖）`;
      }
    }
  } catch (err) {
    state.zhihuFavlistItems = [];
    if (itemStatus) itemStatus.dataset.note = "读取收藏内容失败，请稍后重试。";
  }
  renderZhihuFavlists();
}

function backZhihuFavlists() {
  state.zhihuFavlistToken = "";
  state.zhihuFavlistTitle = "";
  state.zhihuFavlistItems = [];
  const itemStatus = document.querySelector(".js-favlist-items-status");
  if (itemStatus) itemStatus.dataset.note = "";
  renderZhihuFavlists();
}

async function openZhihuFavItem(item) {
  if (!item || !isZhihuWorkbenchType(item)) {
    openConnectDialog("暂不支持该类型", "视频、想法等类型目前还不能直接开 AI 辩驳 / AI 帖主，只能先看摘要。");
    return;
  }
  const url = String(item.url || "").trim();
  if (!url) {
    openConnectDialog("缺少原帖链接", "这条收藏没有可用的原文链接，无法取完整原帖。");
    return;
  }
  const title = String(item.title || "").trim();
  const launch = { view: "workbench", url, title, query: title };
  try {
    await openEntryWorkbench(launch);
  } catch (err) {
    openConnectDialog("打不开这篇", "取原帖失败。原帖可能已删除，或中转站暂时读不到官方数据。");
  }
}

async function applyZhihuAuthSuccess(payload) {
  const sessionId = String((payload && payload.sessionId) || "").trim();
  if (!sessionId) return false;
  persistZhihuSessionId(sessionId);
  if (payload.user) state.zhihuUser = payload.user;
  state.zhihuAuthMeta = payload.meta || { authMode: "oauth" };
  renderZhihuAccountChrome();
  await refreshZhihuStatus({ quiet: true });
  await refreshZhihuFavlists();
  return true;
}

async function refreshZhihuStatus(opts) {
  const quiet = Boolean(opts && opts.quiet);
  try {
    const data = await gatewayGet("/api/auth/zhihu/status");
    state.zhihuAuthMeta = data && data.meta ? data.meta : null;
    if (data && data.authenticated && data.user) {
      state.zhihuUser = data.user;
    } else {
      state.zhihuUser = null;
      if (state.zhihuSessionId) persistZhihuSessionId("");
    }
  } catch (err) {
    if (!quiet) {
      /* keep last known chrome; gateway may be down */
    }
  }
  renderZhihuAccountChrome();
}

async function startZhihuConnect() {
  if (state.zhihuAuthBusy) return;
  if (state.zhihuAuthMeta && state.zhihuAuthMeta.loginAvailable === false) {
    openConnectDialog("公网暂不开放登录", "知乎只认开放平台登记的回调地址，公网的 https 地址还没加上白名单，这里先不开放；演示用示意账户即可完整体验。");
    return;
  }
  state.zhihuAuthBusy = true;
  renderZhihuAccountChrome();
  try {
    const data = await gatewayGet("/api/auth/zhihu/login");
    const reason = data && data.meta ? data.meta.fallbackReason : "";
    const authorizeUrl = data && data.authorizeUrl;
    if (!authorizeUrl) {
      openConnectDialog("还不能连接", zhihuAuthReasonText(reason || "oauth_not_configured"));
      return;
    }
    const popup = window.open(authorizeUrl, "zhitan-zhihu-oauth", "popup=yes,width=520,height=720");
    if (!popup) {
      openConnectDialog("需要允许弹窗", zhihuAuthReasonText("popup_blocked"));
      return;
    }
    openConnectDialog("请在新窗口完成授权", "授权成功后会自动回到知探。若一直没有反应，关闭授权窗口后再点一次连接。");
  } catch (err) {
    openConnectDialog("连不上中转站", "请先启动本地中转站（start-backend.cmd），再试连接知乎账户。");
  } finally {
    state.zhihuAuthBusy = false;
    renderZhihuAccountChrome();
  }
}

async function logoutZhihuAccount() {
  if (state.zhihuAuthBusy) return;
  state.zhihuAuthBusy = true;
  renderZhihuAccountChrome();
  try {
    await gatewayPost("/api/auth/zhihu/logout", {});
  } catch (err) {
    /* still clear local session */
  }
  persistZhihuSessionId("");
  state.zhihuUser = null;
  state.zhihuAuthMeta = null;
  state.zhihuFavlists = [];
  state.zhihuFavlistToken = "";
  state.zhihuFavlistTitle = "";
  state.zhihuFavlistItems = [];
  state.zhihuAuthBusy = false;
  renderZhihuAccountChrome();
  renderZhihuFavlists();
}

function onZhihuAuthMessage(event) {
  const data = event && event.data;
  if (!data || data.source !== ZHIHU_AUTH_MESSAGE_SOURCE) return;
  if (event.origin && event.origin !== GATEWAY_ORIGIN && !String(event.origin).startsWith("http://127.0.0.1")) {
    /* 扩展页 opener 收到的 origin 应是中转站；其它来源忽略 */
    if (event.origin !== "http://127.0.0.1:3000" && event.origin !== "http://localhost:3000") return;
  }
  void (async () => {
    if (data.authenticated && data.sessionId) {
      const ok = await applyZhihuAuthSuccess(data);
      if (ok) {
        closeConnectDialog();
        if (state.view !== "account") showView("account");
        openConnectDialog("已连接知乎账户", "可以在账户页查看公开收藏夹；点开回答/文章后就能用 AI 辩驳和 AI 帖主。");
      }
      return;
    }
    openConnectDialog("没有连上", zhihuAuthReasonText(data.fallbackReason || "auth_error"));
  })();
}

async function openWorkbenchFromCard(card) {
  const entries = Array.isArray(card && card.entries) ? card.entries : [];
  let url = "";
  for (const entry of entries) {
    const candidate = String((entry && entry.url) || "").trim();
    const key = sourceKeyFromUrl(candidate);
    if (key.startsWith("answer:") || key.startsWith("article:")) {
      url = candidate;
      break;
    }
  }
  if (!url) {
    openConnectDialog("这张卡没有原帖链接", "当前卡带只保存了摘要片段。可以用「关键词再探一次」，或从知乎公开收藏夹打开原帖后再辩驳 / 找帖主。");
    return;
  }
  const title = String((card && card.title) || "").trim();
  try {
    await openEntryWorkbench({ view: "workbench", url, title, query: title });
  } catch (err) {
    openConnectDialog("打不开原帖", "按卡带里的链接取原帖失败，原帖可能已删除。");
  }
}


function wantsArcadeFoxOutline() {
  const root = document.documentElement;
  const theme = root.getAttribute("data-theme");
  return (theme === "arcade" || theme === "dark") && root.dataset.surface === "app";
}

function drawFox(poseName) {
  const canvas = $("pet-canvas");
  if (!canvas) return;
  const map = FOX_POSES[poseName] || FOX_POSES.idle;
  const rows = map.length;
  const cols = (map[0] || "").length;
  const outline = wantsArcadeFoxOutline();
  const pad = outline ? 1 : 0;
  canvas.width = (cols + pad * 2) * FOX_SCALE;
  canvas.height = (rows + pad * 2) * FOX_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const swinging = pet.mode === "held";
  if (swinging) {
    ctx.save();
    const pivotY = pad * FOX_SCALE + 18;
    ctx.translate(canvas.width / 2, pivotY);
    ctx.rotate(pet.sway);
    ctx.translate(-canvas.width / 2, -pivotY);
  }
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    cells.push(((map[y] || "") + "........................").slice(0, cols));
  }
  const occupied = (x, y) => y >= 0 && y < rows && x >= 0 && x < cols && FOX_PALETTE[cells[y][x]];
  if (outline) {
    ctx.fillStyle = FOX_OUTLINE;
    const painted = new Set();
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        if (!occupied(x, y)) continue;
        for (const [dx, dy] of FOX_OUTLINE_DIRS) {
          const nx = x + dx;
          const ny = y + dy;
          if (occupied(nx, ny)) continue;
          const key = `${nx},${ny}`;
          if (painted.has(key)) continue;
          painted.add(key);
          ctx.fillRect((nx + pad) * FOX_SCALE, (ny + pad) * FOX_SCALE, FOX_SCALE, FOX_SCALE);
        }
      }
    }
  }
  for (let y = 0; y < rows; y += 1) {
    const row = cells[y];
    for (let x = 0; x < cols; x += 1) {
      const color = FOX_PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect((x + pad) * FOX_SCALE, (y + pad) * FOX_SCALE, FOX_SCALE, FOX_SCALE);
    }
  }
  if (swinging) ctx.restore();
  pet.pose = poseName;
  $("pet").classList.add("canvas-ready");
}

function flashBubble(text, ms) {
  setBubble(text);
  clearTimeout(pet.bubbleTimer);
  pet.bubbleTimer = window.setTimeout(() => {
    if (pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "rub" || pet.mode === "goHome") return;
    if (isPetMoodOpen()) {
      $("pet-bubble").classList.add("hidden");
      return;
    }
    setBubble(bubbleForView(state.view));
  }, ms || 1100);
}

function playReact() {
  if (
    pet.dragging ||
    pet.mode === "held" ||
    pet.mode === "falling" ||
    pet.mode === "tumble" ||
    pet.mode === "rub" ||
    pet.mode === "goHome"
  ) {
    return;
  }
  const pose = REACTS[Math.floor(Math.random() * REACTS.length)];
  clearTimeout(reactTimer);
  drawFox(pose);
  reactTimer = window.setTimeout(() => {
    if (pet.mode === "idle" || pet.mode === "stare" || pet.mode === "react") drawFox(restPose());
  }, 180);
}

function startSway() {
  const steps = [-0.16, 0, 0.16, 0, -0.1, 0.12];
  let i = 0;
  clearInterval(swayTimer);
  swayTimer = window.setInterval(() => {
    if (pet.mode !== "held") return;
    pet.sway = steps[i % steps.length];
    i += 1;
    drawFox("held");
  }, 120);
}

function stopSway() {
  clearInterval(swayTimer);
  pet.sway = 0;
}

function petSize() {
  const el = $("pet");
  return { w: el.offsetWidth || 120, h: el.offsetHeight || 120 };
}

function homePos() {
  const { w, h } = petSize();
  return {
    x: window.innerWidth - w - PET_HOME_RIGHT,
    y: window.innerHeight - h - PET_HOME_BOTTOM,
  };
}

function groundY() {
  const { h } = petSize();
  return window.innerHeight - h - PET_HOME_BOTTOM;
}

function ensurePetXY() {
  if (pet.x != null && pet.y != null) return;
  const r = $("pet").getBoundingClientRect();
  pet.x = r.left;
  pet.y = r.top;
  pet.gapBottom = window.innerHeight - r.bottom;
}

function clampPet(x, y) {
  const { w, h } = petSize();
  return {
    x: Math.min(Math.max(PET_PAD, x), Math.max(PET_PAD, window.innerWidth - w - PET_PAD)),
    y: Math.min(Math.max(PET_PAD, y), Math.max(PET_PAD, window.innerHeight - h - PET_PAD)),
  };
}

/* 定位**锚底边**，不用 top。
   #pet 的高度是内容撑出来的（气泡显示 / 换行 / 坐骑贴图），而看山本体是最后一个
   子元素 —— 只要底边钉住，高度怎么变都不会移动看山本体。用 top 定位时高度一变
   就会把本体顶下去（气泡一冒出来掉 43px、关表情面板掉 61px），历史上为此写过
   ResizeObserver 补偿，补偿漏一次就变成「单击桌宠瞬移回右下角」。
   这里直接从根上消掉：left + bottom 定位，底边距记在 pet.gapBottom 里。
   pet.y 仍然缓存「盒子顶边」给跟随 / 边界夹取用，靠 ResizeObserver 同步。 */
function setPetPos(x, y) {
  const el = $("pet");
  const next = clampPet(x, y);
  const { h } = petSize();
  const gap = window.innerHeight - next.y - h;
  el.style.left = `${next.x}px`;
  el.style.right = "auto";
  el.style.top = "auto";
  el.style.bottom = `${gap}px`;
  pet.x = next.x;
  pet.y = next.y;
  pet.gapBottom = gap;
}

function syncPetClass() {
  const el = $("pet");
  const running =
    pet.mode === "goHome" ||
    (pet.mode === "follow" && pet.following && !isPetPanelOpen());
  el.classList.toggle("is-held", pet.mode === "held");
  el.classList.toggle("is-falling", pet.mode === "falling");
  el.classList.toggle("is-tumble", pet.mode === "tumble");
  el.classList.toggle("is-rub", pet.mode === "rub");
  el.classList.toggle("is-running", running);
  el.classList.toggle("is-following", pet.following);
  el.classList.toggle("is-flip", pet.flip);
  el.classList.toggle("is-mood-sleep", pet.mood === "sleep" && pet.mode === "idle");
  document.body.classList.toggle("is-pet-drag", pet.mode === "held");
  el.style.clipPath = "";
  drawPetFaceOverlay();
}

/* ─── 佩戴整身形象后的表情叠加层 ───────────────────────────────────────

   背景：整身形象（连帽衫、毛衣、雨衣…）会把 #pet-canvas 换成一张 8 帧贴图
   （skin-*-sheet-8x.png），原生 canvas 上的狐狸就被盖住了，表情也一起没了。
   所以需要一个透明的 #pet-face 叠在上面。

   做法（2026-12-01 按用户要求重做）：
     ① 抹掉：贴图自己烘焙在脸上的那块鼻子，用脸白色盖掉
     ② 复制：把「不佩戴时那张脸」——FOX_POSES[mood] 里的五官暗像素——
        逐个像素等比点上去（不搬脸白，所以贴图的脸和配件原样保留）
     ③ 锚点：以**鼻子**对齐。裸脸画布上鼻子中心固定在 px(45,30)，
        每个形象贴图自己的鼻子位置实测见 PET_FACE_ANCHOR，两者之差就是平移量

   ★ 为什么不再「按形状重画五官」：
     裸脸本身是有表情的 —— happy 多 5 个嘴角点、angry 额头 3 格、
     sad / sleep 会动鼻子。这些差异格是画师定的，重画永远画不像；
     直接复制原脸才是用户要的「恢复最初的表情」。

   ★ 为什么只复制暗像素、不整块搬脸白：
     整块搬会把贴图的脸一起刷成纯白 —— 插画风那 5 个形象脸上的灰面阴影没了，
     glasses 的镜片也会整块消失（戴了眼镜却看不见）。只点暗像素就两全。

   ★ 为什么必须按形象分别给锚点：
     11 个形象分两族，脸在贴图里的位置不一样 ——
       像素风（bow-small / glasses / raincoat-yellow / scarf-green /
              sweater-brick / sweatshirt-zhtan）→ 比裸脸低 1px
       插画风（hoodie-fog / hoodie-wine / scarf-bow / sweater-apricot /
              vest-black）→ 比裸脸低 5px、右移 2px
     用同一个锚点必然一族对、一族错，这就是之前「怎么调都错位」的根因。

   ★ 坐标口径：叠加层 canvas 的 backing store 与 CSS 尺寸都是 96×117，
     和 #pet-canvas 的显示框 1:1，所以这里可以直接用 px 写死，不用再换算格。 */

/* 裸脸画布（96×117 = 32×39 格 × FOX_SCALE 3）上「脸」的矩形：
   格 x9..23 / y6..15 → px x27..72 / y18..48（宽 45、高 30）。
   四边都贴着黑轮廓留了一格余量：左边避 x8（px24..27）、右边避 x24（px72..75），
   上边避耳朵与额头顶 s 灰（y3），下边避领口（y16 起是衣服）。
   裸脸的全部表情差异格都落在这个框里（鼻子 y9..10、angry 眉 y8、
   happy 嘴角 x19..23 y11..13），框住它就等于框住了整张脸。 */
const PET_FACE_BOX = { x: 27, y: 18, w: 45, h: 30 };

/* 裸脸鼻子的实测包围盒（px）：px x42..47 / y27..32，中心 (45,30)。
   抹除贴图自带鼻子时就用这个 6×6 的框 —— 抹多大、随后就画多大，边上一格白都不留。 */
const PET_NOSE_BOX = { x: 42, y: 27, w: 6, h: 6 };

/* 贴图里的脸相对裸脸的位移（px，正数 = 贴图的脸更靠右下）。
   量法：把贴图按 showPetSheet 的 fit 合成到 96×117，在脸区找最暗的小连通块（鼻子），
   与裸脸 idle 的鼻子中心 px(45,30) 相减 —— 见工作区 nose_probe.js。 */
const PET_FACE_ANCHOR = {
  "bow-small": [0, 1],
  glasses: [0, 1],
  "raincoat-yellow": [0, 1],
  "scarf-green": [0, 1],
  "sweater-brick": [0, 1],
  "sweatshirt-zhtan": [0, 1],
  "hoodie-fog": [2, 5],
  "hoodie-wine": [2, 5],
  "scarf-bow": [2, 5],
  "sweater-apricot": [2, 5],
  "vest-black": [2, 5]
};
/* 没登记过的形象按像素风处理：它的脸和裸脸几乎重合，误差最小 */
const PET_FACE_ANCHOR_FALLBACK = [0, 1];

/* 裸脸离屏缓存：把 FOX_POSES[mood] 渲成 96×117。
   用独立 canvas 而不是直接读 #pet-canvas —— 后者在动画里可能是 held / tumble
   之类的姿势，跟当前表情对不上。 */
const petFaceSrcCache = new Map();
/* 五官暗像素偏移表（相对 PET_FACE_BOX 左上角），每个表情只算一次 */
const petFaceInkCache = new Map();

function petFaceSource(mood) {
  const key = FOX_POSES[mood] ? mood : "idle";
  const cached = petFaceSrcCache.get(key);
  if (cached) return cached;
  const map = FOX_POSES[key];
  const rows = map.length;
  const cols = (map[0] || "").length;
  const cv = document.createElement("canvas");
  cv.width = cols * FOX_SCALE;
  cv.height = rows * FOX_SCALE;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < rows; y += 1) {
    const row = (map[y] || "").padEnd(cols, ".");
    for (let x = 0; x < cols; x += 1) {
      const color = FOX_PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * FOX_SCALE, y * FOX_SCALE, FOX_SCALE, FOX_SCALE);
    }
  }
  petFaceSrcCache.set(key, cv);
  return cv;
}

/* 取「五官」的暗像素。阈值 300 卡在 #141414(60) 与 #9a9a9a(462) 之间，
   所以只会拿到鼻子和表情差异格，脸的灰面阴影不会被当成五官搬走。 */
function petFaceInk(mood) {
  const key = FOX_POSES[mood] ? mood : "idle";
  const cached = petFaceInkCache.get(key);
  if (cached) return cached;
  const src = petFaceSource(key);
  if (!src) return null;
  const box = PET_FACE_BOX;
  const ctx = src.getContext("2d");
  if (!ctx) return null;
  const data = ctx.getImageData(box.x, box.y, box.w, box.h).data;
  const pts = [];
  for (let y = 0; y < box.h; y += 1) {
    for (let x = 0; x < box.w; x += 1) {
      const i = (y * box.w + x) * 4;
      if (data[i + 3] < 128) continue;
      if (data[i] + data[i + 1] + data[i + 2] > 300) continue;
      pts.push(x, y);
    }
  }
  petFaceInkCache.set(key, pts);
  return pts;
}

/* 是否正戴着交通工具（滑板车 / 自行车 / 敞篷车 / 飞机 / 飞碟）。
   骑乘时脸由车辆贴图自己画，情绪只出气泡文案，不再叠表情层。 */
function petRiding() {
  return !!String(hutWorn.ride || "");
}

function drawPetFaceOverlay() {
  const el = $("pet-face");
  const bodyEl = $("pet-body");
  if (!el || !bodyEl) return;
  /* 戴着交通工具时表情层整个让位：车辆贴图（或原生 canvas）自己那张脸就够了，
     再按裸脸坐标往上点五官只会和车身、坐姿对不上。 */
  if (petRiding()) {
    bodyEl.classList.remove("is-face-overlay");
    return;
  }
  const sheetMode = bodyEl.classList.contains("is-pet-sheet");
  if (!sheetMode || !hutWorn.skin) {
    bodyEl.classList.remove("is-face-overlay");
    return;
  }
  const pts = petFaceInk(pet.mood);
  if (!pts || !pts.length) {
    bodyEl.classList.remove("is-face-overlay");
    return;
  }
  const size = FOX_POSES.idle;
  const wantW = size[0].length * FOX_SCALE;
  const wantH = size.length * FOX_SCALE;
  if (el.width !== wantW) el.width = wantW;
  if (el.height !== wantH) el.height = wantH;
  const ctx = el.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, el.width, el.height);

  const anchor = PET_FACE_ANCHOR[hutWorn.skin] || PET_FACE_ANCHOR_FALLBACK;
  const dx = anchor[0];
  const dy = anchor[1];

  /* ① 抹掉贴图烘焙在脸上的鼻子。框和随后画上去的鼻子一样大（6×6），
     所以不会在镜片或脸上留出一圈白边。 */
  ctx.fillStyle = FOX_PALETTE.w;
  ctx.fillRect(PET_NOSE_BOX.x + dx, PET_NOSE_BOX.y + dy, PET_NOSE_BOX.w, PET_NOSE_BOX.h);

  /* ② 把裸脸的五官逐像素搬过来。1px 一格，所以永远落在整数像素上，
     不会被抗锯齿糊成半格 —— 之前的「错位」有一半就是半格造成的。 */
  ctx.fillStyle = FOX_PALETTE.n;
  const bx = PET_FACE_BOX.x + dx;
  const by = PET_FACE_BOX.y + dy;
  for (let i = 0; i < pts.length; i += 2) {
    ctx.fillRect(bx + pts[i], by + pts[i + 1], 1, 1);
  }

  bodyEl.classList.add("is-face-overlay");
}

function closePetMenu() {
  $("pet-menu").classList.add("hidden");
}

function syncFollowLabels() {
  const menu = $("pet-menu-follow");
  if (menu) menu.textContent = pet.following ? "取消跟随" : "跟着我";
}

function closePetMood() {
  const el = $("pet-mood");
  if (el) el.classList.add("hidden");
  if (pet.mode === "idle" || pet.mode === "stare") setBubble(bubbleForView(state.view));
}

function positionPetMood() {
  const panel = $("pet-mood");
  if (!panel) return;
  panel.style.bottom = "100%";
  panel.style.top = "auto";
  panel.style.marginBottom = "8px";
  panel.style.marginTop = "0";
  requestAnimationFrame(() => {
    const r = panel.getBoundingClientRect();
    if (r.top < 8) {
      panel.style.bottom = "auto";
      panel.style.top = "100%";
      panel.style.marginBottom = "0";
      panel.style.marginTop = "8px";
    }
  });
}

function openPetMood() {
  if (state.view === "entry") return;
  if (pet.mode === "held" || pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "rub") return;
  interruptPet("mood");
  closePetMenu();
  syncFollowLabels();
  $("pet-mood").classList.remove("hidden");
  $("pet-bubble").classList.add("hidden");
  document.querySelectorAll("#pet-mood [data-mood]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.mood === pet.mood ? "true" : "false");
  });
  positionPetMood();
}

function flashWorkbenchSlot(el) {
  document.querySelectorAll(".slot.is-flash").forEach((node) => node.classList.remove("is-flash"));
  el.classList.add("is-flash");
  clearTimeout(slotFlashTimer);
  slotFlashTimer = window.setTimeout(() => el.classList.remove("is-flash"), 1600);
}

function openWorkbenchSlot(key, originEl) {
  const id = PET_WORKBENCH_SLOTS[key];
  if (!id || !questionnaireFlow?.complete) return;
  grantArcadeTool(key);
  /* 面板一关就是 display:none，按钮 rect 立刻归零，原位展开就丢了起点。
     所以先「看不见但保留布局」，等 openWorkbench 同步量完矩形再真正收掉。 */
  const panel = $("pet-mood");
  if (panel) panel.style.visibility = "hidden";
  closePetMenu();
  const reveal = () => {
    const slot = $(id);
    if (!slot) return;
    slot.scrollIntoView({ behavior: "smooth", block: "center" });
    flashWorkbenchSlot(slot);
  };
  const restorePanel = () => {
    closePetMood();
    if (panel) panel.style.visibility = "";
  };
  if (state.view === "workbench") {
    restorePanel();
    reveal();
    return;
  }
  const post = state.posts.find(item => item.contentId === state.activePostId) || state.posts[0];
  if (!post) {
    restorePanel();
    return;
  }
  openWorkbench(post, originEl);
  restorePanel();
  window.setTimeout(reveal, VIEW_MS);
}

function syncPetMenuItems() {
  const menu = $("pet-menu");
  if (!menu) return;
  const build = $("pet-build");
  if (build) build.textContent = `v${PET_BUILD}`;
  const entryOnly = state.view === "entry";
  menu.querySelectorAll("li").forEach((item) => {
    const act = item.querySelector("button[data-act]");
    item.hidden = entryOnly && (!act || (act.dataset.act !== "enter" && act.dataset.act !== "replay"));
  });
}

function openPetMenu() {
  closePetMood();
  interruptPet("menu");
  syncPetMenuItems();
  syncFollowLabels();
  $("pet-menu").classList.remove("hidden");
}

function elementUnderPet(cx, cy) {
  const el = $("pet");
  el.style.pointerEvents = "none";
  const under = document.elementFromPoint(cx, cy);
  el.style.pointerEvents = "";
  return under;
}

function dropNearEnter(cx, cy) {
  if (state.view !== "entry") return false;
  const under = elementUnderPet(cx, cy);
  if (under && (under.closest("#entry-cta") || under.closest("#enter-from-zhihu"))) return true;
  const cta = $("entry-cta");
  if (!cta) return false;
  const r = cta.getBoundingClientRect();
  const pad = 36;
  return cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad;
}

/* 回到 idle 时把气泡换回当前视图的文案。
   例外：飞机 / 飞碟飞回家那 1.6s 内要留着「哼！我生气了」。 */
function restoreViewBubble() {
  if (isPetMoodOpen()) return;
  const left = pet.angryUntil ? pet.angryUntil - performance.now() : 0;
  if (left > 0) {
    clearTimeout(pet.bubbleTimer);
    pet.bubbleTimer = window.setTimeout(() => {
      if (pet.mode === "held" || pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "goHome") return;
      if (!isPetMoodOpen()) setBubble(bubbleForView(state.view));
    }, left);
    return;
  }
  setBubble(bubbleForView(state.view));
}

function settleIdle(ts, delay) {
  pet.mode = "idle";
  pet.sad = false;
  pet.flyHome = false;
  syncPetClass();
  drawFox(restPose());
  restoreViewBubble();
  const wait = delay != null ? delay : 1800 + Math.random() * 3200;
  pet.nextThink = (ts || performance.now()) + wait;
}

function onPetViewChange(name) {
  const locked =
    pet.mode === "held" ||
    pet.mode === "falling" ||
    pet.mode === "tumble" ||
    pet.mode === "rub";
  if (locked) return;
  if (pet.following && name !== "entry") {
    startFollow(performance.now());
    return;
  }
  settleIdle(performance.now(), 2400);
}

function interruptPet(reason) {
  if (reason !== "mood") closePetMood();
  if (reason === "held") {
    clearTimeout(reactTimer);
    pet.mode = "held";
    pet.sad = false;
    syncPetClass();
    return;
  }
  const busyDrop =
    pet.mode === "held" || pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "rub";
  if (busyDrop) return;
  if (
    pet.mode === "follow" ||
    pet.mode === "goHome" ||
    pet.mode === "stare" ||
    pet.mode === "react"
  ) {
    if (reason === "mood" || reason === "menu") {
      pet.mode = "idle";
      syncPetClass();
      drawFox(restPose());
      pet.nextThink = performance.now() + 1600;
      return;
    }
    pet.mode = "idle";
    syncPetClass();
    pet.nextThink = performance.now() + 800 + Math.random() * 1200;
  }
}

function walkPose() {
  pet.walkFrame = pet.walkFrame ? 0 : 1;
  if (pet.sad) return pet.walkFrame ? "sadRunB" : "sadRunA";
  return pet.walkFrame ? "runB" : "runA";
}

function stepToward(tx, ty, speed, ts, poseMs) {
  ensurePetXY();
  const dx = tx - pet.x;
  const dy = ty - pet.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= speed) {
    setPetPos(tx, ty);
    return true;
  }
  if (!(pet.mode === "follow" && pet.following)) {
    if (dx < -1) pet.flip = true;
    else if (dx > 1) pet.flip = false;
  }
  setPetPos(pet.x + (dx / dist) * speed, pet.y + (dy / dist) * speed);
  if (ts - pet.walkAt > (poseMs || 110)) {
    pet.walkAt = ts;
    drawFox(walkPose());
    syncPetClass();
  }
  return false;
}

function startFollow(ts) {
  pet.following = true;
  pet.mode = "follow";
  pet.sad = false;
  pet.followDist = 108 + Math.random() * 28;
  pet.lagX = pet.mouseX || window.innerWidth * 0.5;
  pet.lagY = pet.mouseY || window.innerHeight * 0.5;
  syncFollowLabels();
  syncPetClass();
}

function startGoHome(ts, opts) {
  const home = homePos();
  pet.mode = "goHome";
  pet.sad = !!(opts && opts.sad);
  pet.tx = home.x;
  pet.ty = home.y;
  syncPetClass();
  if (pet.sad) $("pet-bubble").classList.add("hidden");
}

function setFollowing(on) {
  const next = !!on;
  pet.following = next;
  syncFollowLabels();
  closePetMood();
  closePetMenu();
  const busyDrop =
    pet.mode === "held" || pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "rub";
  if (busyDrop) return;
  if (next) {
    startFollow(performance.now());
    flashBubble("我跟着。", 900);
  } else {
    startGoHome(performance.now(), { sad: false });
    flashBubble("我回去了。", 900);
  }
}

/* 换装（戴上 / 脱下交通工具）后重画一次脸：
   骑乘时压回中性，脱下时恢复之前选的表情。只在静止姿态下动手，别打断走 / 跳 / 拖拽。 */
function refreshPetFacePose() {
  if (pet.mode === "idle" || pet.mode === "stare" || pet.mode === "react") {
    drawFox(petRiding() ? "idle" : (pet.mood || "idle"));
  }
  drawPetFaceOverlay();
}

function applyMood(name) {
  if (!MOODS.includes(name)) return;
  pet.mood = name;
  document.querySelectorAll("#pet-mood [data-mood]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.mood === name ? "true" : "false");
  });
  if (pet.mode === "idle" || pet.mode === "stare" || pet.mode === "react") {
    /* 骑着交通工具时只弹气泡，脸保持中性（表情层也已经被 drawPetFaceOverlay 挡掉） */
    drawFox(petRiding() ? "idle" : name);
    syncPetClass();
  }
  const lines = MOOD_LINES[name] || ["嗯"];
  flashBubble(lines[Math.floor(Math.random() * lines.length)], 900);
}

function beginFall() {
  ensurePetXY();
  closePetMood();
  pet.mode = "falling";
  pet.vy = FALL_VY0;
  pet.sad = true;
  pet.flyHome = false;
  drawFox("held");
  syncPetClass();
}

function beginTumble(ts) {
  pet.mode = "tumble";
  pet.actionUntil = ts + 560;
  drawFox("tumble");
  syncPetClass();
  flashBubble("好疼…", 1100);
}

function beginRub(ts) {
  pet.mode = "rub";
  pet.afterRub = pet.following ? "follow" : "goHome";
  pet.actionUntil = ts + 1100 + Math.random() * 420;
  drawFox(Math.random() < 0.5 ? "rubHead" : "rubArm");
  syncPetClass();
}

function isFlyingRide() {
  return PET_FLY_RIDES.includes(String(hutWorn.ride || ""));
}

/* 当前坐骑的跟随速度倍数（查 PET_RIDE_SPEED；没佩戴 / 查不到就是 1）。 */
function petRideSpeedFactor() {
  return PET_RIDE_SPEED[String(hutWorn.ride || "")] || 1;
}

function beginDrop(cx, cy) {
  stopSway();
  pet.dragging = false;
  if (dropNearEnter(cx, cy)) {
    pet.mode = "idle";
    syncPetClass();
    drawFox("land");
    window.setTimeout(() => {
      if (pet.mode === "idle" && pet.pose === "land") drawFox(restPose());
    }, 280);
    void enterZhiTanFromPage();
    return;
  }
  /* 飞机 / 飞碟：松手不会往下掉，而是直接飞回右下角的家，停稳后再气鼓鼓。
     掉落 → 落地 → 「好疼…」那一套只留给地面坐骑（滑板车、自行车这些）。 */
  if (isFlyingRide()) {
    pet.flyHome = true;
    /* 飞回家之后**不再跟随**：要重新右键点「跟着我」才会跟。
       否则刚落到右下角就立刻又去追鼠标，看起来像没停稳。 */
    pet.following = false;
    syncFollowLabels();
    /* 飞行途中先不说话，「哼！我生气了」等停稳了再弹（见 tickPet 的 goHome 分支）。 */
    const bubble = $("pet-bubble");
    if (bubble) bubble.classList.add("hidden");
    startGoHome(performance.now(), { sad: true });
    return;
  }
  beginFall();
}

function beginHeld(event) {
  interruptPet("held");
  pet.dragging = true;
  pet.dragged = true;
  pet.mode = "held";
  closePetMenu();
  ensurePetXY();
  drawFox("held");
  startSway();
  syncPetClass();
  setPetPos(event.clientX - pet.grabX, event.clientY - pet.grabY);
}

/* 跟随中正面向着鼠标：只按鼠标 x 相对看山中心水平翻转，不旋转贴图。 */
function facePetTowardPointer() {
  if (pet.x == null) return;
  const { w } = petSize();
  const mx = pet.mouseX || pet.lagX || 0;
  const cx = pet.x + w / 2;
  let next = pet.flip;
  if (mx < cx - 1) next = true;
  else if (mx > cx + 1) next = false;
  if (next !== pet.flip) {
    pet.flip = next;
    syncPetClass();
  }
}

function followTarget() {
  const { w, h } = petSize();
  const mx = pet.lagX || pet.mouseX || window.innerWidth * 0.5;
  const my = pet.lagY || pet.mouseY || window.innerHeight * 0.5;
  const cx = pet.x + w / 2;
  const cy = pet.y + h / 2;
  const dx = cx - mx;
  const dy = cy - my;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist < pet.followDist * 0.88) return null;
  return clampPet(mx + (dx / dist) * pet.followDist - w / 2, my + (dy / dist) * pet.followDist - h / 2);
}

function thinkPet(ts) {
  if (pet.mode !== "idle") return;
  if (pet.following && state.view !== "entry" && !isPetPanelOpen()) {
    startFollow(ts);
    return;
  }
  if (ts < pet.nextThink) return;
  pet.mode = "stare";
  /* 骑乘时不画情绪脸（含 sleep），只保留眨眼 / 点头这种身体动作 */
  drawFox(!petRiding() && pet.mood === "sleep" ? "sleep" : Math.random() < 0.5 ? "blink" : "nod");
  pet.actionUntil = ts + 480 + Math.random() * 900;
  syncPetClass();
  pet.nextThink = ts + 5000 + Math.random() * 6000;
}

function tickPet(ts) {
  requestAnimationFrame(tickPet);
  const dt = pet.lastTs ? Math.min(48, ts - pet.lastTs) : 16;
  pet.lastTs = ts;
  const lagK = Math.min(1, dt / 240);
  pet.lagX += ((pet.mouseX || pet.lagX) - pet.lagX) * lagK;
  pet.lagY += ((pet.mouseY || pet.lagY) - pet.lagY) * lagK;
  if (pet.mode === "held") return;

  if (pet.mode === "falling") {
    pet.vy = Math.min(FALL_VY_MAX, pet.vy + FALL_GRAVITY * (dt / 1000));
    const g = groundY();
    const nextY = pet.y + pet.vy * (dt / 1000);
    if (nextY >= g) {
      setPetPos(pet.x, g);
      beginTumble(ts);
    } else {
      setPetPos(pet.x, nextY);
      drawFox("held");
    }
    return;
  }

  if (pet.mode === "tumble") {
    if (ts >= pet.actionUntil) beginRub(ts);
    return;
  }

  if (pet.mode === "rub") {
    if (ts >= pet.actionUntil) {
      if (pet.following) startFollow(ts);
      else startGoHome(ts, { sad: true });
    }
    return;
  }

  pet.stepAcc += dt;
  /* 飞回家（飞机 / 飞碟被拖拽后）用更快的一档：间隔更短、步长更大，
     观感是「飞回去」而不是「一瘸一拐走回去」。 */
  const flyHome = pet.mode === "goHome" && pet.flyHome;
  const stepMs = flyHome ? PET_FLY_STEP_MS : pet.sad ? 108 : 64;
  const stepPx = flyHome ? PET_FLY_STEP_PX : pet.sad ? 5.2 : 8.4;
  const takeStep = pet.stepAcc >= stepMs;
  if (takeStep) pet.stepAcc = 0;

  if (pet.mode === "goHome") {
    /* 目标点每帧按当前尺寸重算。佩戴交通工具后骑乘贴图是异步加载的，
       加载完 #pet 会变高，startGoHome 里快照下来的旧 home 坐标就落到
       clampPet 的边界外 —— 于是每一步都被夹回去，永远「差一点到」，
       看山会卡在回家路上不动。 */
    const home = homePos();
    pet.tx = home.x;
    pet.ty = home.y;
    if (takeStep) {
      const arrived = stepToward(home.x, home.y, stepPx, ts);
      if (arrived) {
        setPetPos(home.x, home.y);
        /* 飞机 / 飞碟是「飞回家」：停稳在右下角之后才弹「哼！我生气了」。
           settleIdle 里会把气泡换回视图文案，所以先记下 angryUntil 再结算。 */
        const flewHome = pet.flyHome;
        if (flewHome) pet.angryUntil = performance.now() + 1600;
        settleIdle(ts);
        if (flewHome) flashBubble("哼！我生气了", 1600);
      }
    }
    return;
  }

  if (pet.mode === "follow") {
    if (!pet.following) {
      startGoHome(ts, { sad: false });
      return;
    }
    if (isPetPanelOpen() || state.view === "entry") return;
    facePetTowardPointer();
    const t = followTarget();
    if (t) {
      /* 跟随速率按坐骑分档：不佩戴 1、滑板车 / 自行车 2、敞篷车 2.5、飞机 3、飞碟 4。
         基准仍是 PET_FOLLOW_SPEED（每 64ms 的步长），这里按帧时间 dt 摊平，
         所以倍数只是「同样的步长更频繁」，不会变成一格一格地跳。
         以前这里是 `hutWorn.ride ? 11.2 : 5.6`，一戴就变 2 倍、车越大越离谱。 */
      const factor = petRideSpeedFactor();
      const perFrame = PET_FOLLOW_SPEED * factor * (dt / 64);
      // 腿脚动作跟着变速，否则高速时会像在冰上滑
      stepToward(t.x, t.y, perFrame, ts, Math.max(60, 110 / factor));
    }
    return;
  }

  if (pet.mode === "stare" || pet.mode === "react") {
    if (ts >= pet.actionUntil) settleIdle(ts);
    return;
  }

  thinkPet(ts);
}

function onFoxLeftClick() {
  if (pet.mode === "held" || pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "rub") return;
  if (state.view === "entry") {
    interruptPet("click");
    playReact();
    const lines = CLICK_LINES.entry;
    flashBubble(lines[Math.floor(Math.random() * lines.length)], 1000);
    return;
  }
  holdPetFeet();
  if (isPetMoodOpen()) closePetMood();
  else openPetMood();
}

/* 单击桌宠只该开关表情面板，**不该让它挪窝**。
   面板开关会把气泡 display:none / 显示回来，#pet 高度随之变化，历史上就有过
   跟随中的看山被顶回右下角的 bug（高度差没补、或补错方向都会挪位）。
   ResizeObserver 已经按「保住底边」修过了，这里再兜一层：
   下一帧比对「脚底」坐标，位移超过 12px 且不是在拖拽 / 摔落 / 回家，就放回原处。
   正常跟随时一帧最多走几 px，不会误触。 */
function holdPetFeet() {
  const x = pet.x;
  if (x == null || pet.y == null) return;
  const feet = pet.y + petSize().h;
  requestAnimationFrame(() => {
    if (pet.x == null) return;
    if (pet.dragging || pet.mode === "held" || pet.mode === "falling" ||
        pet.mode === "tumble" || pet.mode === "rub" || pet.mode === "goHome") return;
    const { h } = petSize();
    if (Math.abs(pet.x - x) <= 12 && Math.abs(pet.y + h - feet) <= 12) return;
    setPetPos(x, feet - h);
  });
}

function onBubbleClick() {
  if (state.view === "entry") {
    void enterZhiTanFromPage();
    return;
  }
  if (state.view === "results") {
    cycleHighlight();
  }
}

function drawMoodIcons() {
  document.querySelectorAll("#pet-mood [data-mood] canvas").forEach((canvas) => {
    const name = canvas.closest("[data-mood]")?.dataset.mood;
    const map = MOOD_ICONS[name];
    if (!map) return;
    const scale = 4;
    canvas.width = 8 * scale;
    canvas.height = 8 * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    map.forEach((row, y) => {
      const cells = ((row || "") + "........").slice(0, 8);
      for (let x = 0; x < 8; x += 1) {
        const color = FOX_PALETTE[cells[x]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    });
  });
}

function bindPet() {
  const root = $("pet");
  const body = $("pet-body");
  drawFox("idle");
  drawMoodIcons();
  syncFollowLabels();
  pet.nextThink = performance.now() + 5000;
  requestAnimationFrame(tickPet);
  /* #pet 的高度是内容撑出来的（气泡显示 / 换行 / 坐骑贴图异步加载），定位用的是
     left + bottom（见 setPetPos），所以高度变化**不会**移动看山本体。
     这里只做一件事：把缓存的 pet.y（盒子顶边）跟着高度同步一下，
     否则跟随 / 边界夹取会用到过期的顶边坐标。
     注意：不要在这里写 DOM 位置。以前这里写过「按新尺寸贴回 homePos()」，
     结果跟随中单击桌宠（openPetMood 隐藏气泡 → 盒子变矮）就瞬移回右下角。 */
  if (typeof ResizeObserver === "function" && !root.dataset.homeWatch) {
    root.dataset.homeWatch = "1";
    new ResizeObserver(() => {
      if (pet.gapBottom == null) return;
      pet.y = window.innerHeight - pet.gapBottom - petSize().h;
    }).observe(root);
  }

  root.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    event.stopPropagation();
    pet.guardContext = true;
    if (pet.mode === "held" || pet.dragging) return;
    openPetMenu();
  });

  body.addEventListener("click", (event) => {
    event.stopPropagation();
  });

  $("pet-bubble").addEventListener("click", (event) => {
    event.stopPropagation();
    if (pet.dragged) return;
    holdPetFeet();
    closePetMenu();
    closePetMood();
    onBubbleClick();
  });

  $("pet-mood").addEventListener("click", (event) => {
    event.stopPropagation();
    const slotBtn = event.target.closest("[data-slot]");
    if (slotBtn) {
      /* 第 4 项「看山小屋」直接进小屋，不走工作台槽位 */
      if (slotBtn.dataset.slot === "hut") {
        closePetMood();
        closePetMenu();
        showView("hut");
        return;
      }
      openWorkbenchSlot(slotBtn.dataset.slot, slotBtn);
      return;
    }
    const moodBtn = event.target.closest("[data-mood]");
    if (moodBtn) applyMood(moodBtn.dataset.mood);
  });

  $("pet-menu").addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-act]");
    if (!btn) return;
    const act = btn.dataset.act;
    closePetMenu();
    if (act === "enter") void enterZhiTanFromPage();
    else if (act === "replay") replayCover();
    else if (act === "account") showView("account");
    else if (act === "follow") setFollowing(!pet.following);
    else if (act === "idle") {
      pet.following = false;
      syncFollowLabels();
      settleIdle(performance.now());
    }
  });

  body.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (event.target.closest("#pet-menu") || event.target.closest("#pet-mood")) return;
    event.preventDefault();
    const rect = root.getBoundingClientRect();
    pet.leftDown = true;
    pet.dragging = false;
    pet.dragged = false;
    pet.startX = event.clientX;
    pet.startY = event.clientY;
    pet.grabX = event.clientX - rect.left;
    pet.grabY = event.clientY - rect.top;
    try {
      root.setPointerCapture(event.pointerId);
    } catch (err) {
      /* ignore */
    }
  });

  window.addEventListener("pointermove", (event) => {
    pet.mouseX = event.clientX;
    pet.mouseY = event.clientY;
    if (!pet.leftDown) return;
    const dx = event.clientX - pet.startX;
    const dy = event.clientY - pet.startY;
    if (!pet.dragging && dx * dx + dy * dy >= DRAG_THRESHOLD * DRAG_THRESHOLD) {
      beginHeld(event);
    }
    if (pet.dragging) {
      if (Math.abs(event.movementX) > 1) pet.flip = event.movementX < 0;
      setPetPos(event.clientX - pet.grabX, event.clientY - pet.grabY);
      syncPetClass();
    }
  });

  window.addEventListener("pointerup", (event) => {
    if (!pet.leftDown) return;
    pet.leftDown = false;
    try {
      root.releasePointerCapture(event.pointerId);
    } catch (err) {
      /* ignore */
    }
    if (pet.dragging) {
      pet.dragging = false;
      beginDrop(event.clientX, event.clientY);
      window.setTimeout(() => {
        pet.dragged = false;
      }, 0);
      return;
    }
    closePetMenu();
    onFoxLeftClick();
  });

  window.addEventListener("contextmenu", (event) => {
    if (pet.dragging || pet.dragged || pet.guardContext || event.target.closest("#pet")) {
      event.preventDefault();
      pet.guardContext = false;
    }
  });
  window.addEventListener("auxclick", (event) => {
    if (event.button === 2 && (pet.guardContext || event.target.closest("#pet"))) {
      event.preventDefault();
    }
  });

  document.addEventListener("click", (event) => {
    if (pet.dragged || pet.dragging) return;
    const onPet = event.target.closest("#pet");
    if (!onPet) {
      closePetMenu();
      closePetMood();
    }
  });

  window.addEventListener("resize", () => {
    syncChromeHeight();
    if (pet.x == null) return;
    /* 窗口尺寸变了要按「底边距」重算，不能直接沿用旧的顶边坐标，
       否则贴角的看山会跑到屏幕外面去。 */
    const y = pet.gapBottom != null
      ? window.innerHeight - pet.gapBottom - petSize().h
      : pet.y;
    setPetPos(pet.x, y);
  });

  idleBlinkTimer = window.setInterval(() => {
    if (pet.mode !== "idle" || pet.dragging || isPetMoodOpen()) return;
    if (pet.mood === "sleep") return;
    drawFox("blink");
    window.setTimeout(() => {
      if (pet.mode === "idle" && pet.pose === "blink") drawFox(restPose());
    }, 160);
  }, 4200);
}


const ARCADE_SPARK = {
  colors: ["#00F0FF", "#FF2BD6"],
  size: 11,
  radius: 26,
  count: 6,
  width: 1.6,
  duration: 360,
  ease(t) { return 1 - Math.pow(1 - t, 3); },
};

function isArcadeAppTheme() {
  const root = document.documentElement;
  return root.getAttribute("data-theme") === "arcade" && root.getAttribute("data-surface") === "app";
}

function isArcadeSparkTarget(node) {
  if (!node || !node.closest) return false;
  if (node.closest("#pet, .pet, .pet-menu, .pet-bubble, .pet-mood, .kw-pill, input, textarea, select, a, .post-preview, .zhihu-card, .arcade-read, #connect-dialog")) return false;
  return Boolean(node.closest("button, .chip, #arcade-hud"));
}

function bindArcadeSparks() {
  if (document.documentElement.dataset.arcadeSparks === "on") return;
  document.documentElement.dataset.arcadeSparks = "on";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const layer = document.createElement("div");
  layer.id = "arcade-spark-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  const bursts = [];
  let raf = 0;
  let lastPress = { time: -1e9, x: 0, y: 0 };
  const MAX = 16;

  const remove = (burst) => {
    if (burst.canvas && burst.canvas.parentNode) burst.canvas.remove();
    const i = bursts.indexOf(burst);
    if (i >= 0) bursts.splice(i, 1);
  };

  const drawSpark = (ctx, burst, spark, elapsed) => {
    const s = burst.settings;
    const life = reduced.matches ? 280 : s.duration * spark.life;
    const p = elapsed / life;
    if (p >= 1) return false;
    const e = reduced.matches ? 0.55 : s.ease(Math.min(1, Math.max(0, p)));
    const distance = s.radius * spark.reach * e;
    const width = s.width * spark.scale;
    const fadeStart = 0.55;
    const t = Math.min(1, Math.max(0, (p - fadeStart) / (1 - fadeStart)));
    const fade = 1 - (t * t * (3 - 2 * t));
    if (fade <= 0) return true;
    const length = s.size * spark.scale * (reduced.matches ? 0.5 : Math.pow(1 - p, 1.6));
    const x1 = burst.x + Math.cos(spark.angle) * distance;
    const y1 = burst.y + Math.sin(spark.angle) * distance;
    const reach2 = distance + Math.max(0.01, length);
    const x2 = burst.x + Math.cos(spark.angle) * reach2;
    const y2 = burst.y + Math.sin(spark.angle) * reach2;
    ctx.strokeStyle = spark.color;
    ctx.lineCap = "round";
    ctx.globalAlpha = fade;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    return true;
  };

  const frame = (now) => {
    raf = 0;
    for (const burst of [...bursts]) {
      const elapsed = now - burst.start;
      const ctx = burst.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, burst.canvas.width, burst.canvas.height);
      ctx.setTransform(burst.ratio, 0, 0, burst.ratio, -burst.left * burst.ratio, -burst.top * burst.ratio);
      let alive = false;
      for (const spark of burst.sparks) {
        if (drawSpark(ctx, burst, spark, elapsed)) alive = true;
      }
      ctx.globalAlpha = 1;
      if (!alive) remove(burst);
    }
    if (bursts.length) raf = requestAnimationFrame(frame);
  };

  const spawn = (clientX, clientY) => {
    if (!isArcadeAppTheme()) return;
    const s = ARCADE_SPARK;
    const step = (Math.PI * 2) / s.count;
    const offset = Math.floor(Math.random() * s.colors.length);
    const sparks = Array.from({ length: s.count }, (_, i) => ({
      angle: step * i + (Math.random() - 0.5) * 0.35,
      reach: 1 + (Math.random() - 0.5) * 0.25,
      scale: 1 + (Math.random() - 0.5) * 0.3,
      life: 1 + (Math.random() - 0.5) * 0.2,
      color: s.colors[(i + offset) % s.colors.length],
    }));
    const reach = s.radius * 1.2 + s.size + 8;
    const box = {
      left: Math.max(clientX - reach, 0),
      top: Math.max(clientY - reach, 0),
      right: Math.min(clientX + reach, window.innerWidth),
      bottom: Math.min(clientY + reach, window.innerHeight),
    };
    if (box.right - box.left < 1 || box.bottom - box.top < 1) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((box.right - box.left) * ratio);
    canvas.height = Math.ceil((box.bottom - box.top) * ratio);
    canvas.style.cssText = [
      "position:absolute",
      "left:" + box.left + "px",
      "top:" + box.top + "px",
      "width:" + (box.right - box.left) + "px",
      "height:" + (box.bottom - box.top) + "px",
      "display:block",
      "pointer-events:none",
    ].join(";");
    layer.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      return;
    }
    bursts.push({
      x: clientX,
      y: clientY,
      start: performance.now(),
      sparks,
      settings: s,
      canvas,
      ctx,
      ratio,
      left: box.left,
      top: box.top,
    });
    while (bursts.length > MAX) remove(bursts[0]);
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const onPointerDown = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (!isArcadeSparkTarget(event.target)) return;
    lastPress = { time: performance.now(), x: event.clientX, y: event.clientY };
    spawn(event.clientX, event.clientY);
  };

  const onClick = (event) => {
    if (!isArcadeSparkTarget(event.target)) return;
    if ("pointerType" in event && event.pointerType === "mouse") return;
    const recent =
      performance.now() - lastPress.time < 700 &&
      Math.hypot(event.clientX - lastPress.x, event.clientY - lastPress.y) < 12;
    if (!recent) spawn(event.clientX, event.clientY);
  };

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onClick, true);
}

function bindChrome() {
  syncChromeHeight();
  window.addEventListener("scroll", scheduleResultsCompact, { passive: true });
  window.addEventListener("resize", () => {
    syncChromeHeight();
    syncResultsCompact();
    syncColumnStick({ reclamp: true });
  });
  $("brand").addEventListener("click", (event) => {
    event.preventDefault();
    if (state.view === "entry") void enterZhiTanFromPage();
    else showView("results");
  });
  $("nav-account").addEventListener("click", () => showView("account"));
  const filterEntry = $("filter-entry");
  if (filterEntry) {
    filterEntry.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      setFilterPopover(!isFilterPopoverOpen());
    });
  }
  document.addEventListener("click", (event) => {
    if (!isFilterPopoverOpen()) return;
    if (event.target.closest("#filter-popover, #filter-entry, #chrome-sort")) return;
    closeFilterPopover();
  });
  const hud = $("arcade-hud");
  if (hud) {
    const openAccount = () => showView("account");
    hud.addEventListener("click", openAccount);
    hud.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openAccount();
      }
    });
  }
  bindKeywordDrag();
  $("search-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = $("search-input");
    if (state.view === "entry") {
      await playCoverIfNeeded(true);
    }
    void startQuestionnaire(input ? input.value : state.query);
  });
  const wide = $("compare-dialog");
  $("compare-wide").onclick = () => {
    fillWideContrast();
    wide.showModal();
  };
  $("compare-close").onclick = () => wide.close();
  $("compare-wide-sides").onclick = e => {
    const btn = e.target.closest(".source-btn");
    if (btn) { wide.close(); highlightPost(btn.dataset.id); }
  };
  $("questionnaire-form").addEventListener("submit", submitQuestionnaire);
  $("questionnaire-skip").addEventListener("click", () => void skipQuestionnaire());
  $("enter-from-zhihu").addEventListener("click", () => {
    void enterZhiTanFromPage();
  });
  document.addEventListener("click", (event) => {
    const back = event.target.closest(".js-back-results");
    if (!back) return;
    event.preventDefault();
    if (state.view === "hut" && back.closest("#view-hut")) {
      showView(hutReturnView());
      return;
    }
    if (state.view === "account" && back.closest("#view-account")) {
      showView(accountReturnView());
      return;
    }
    showView("results");
  });
  document.addEventListener("click", (event) => {
    const hutBtn = event.target.closest && event.target.closest("#nav-hut");
    if (!hutBtn) return;
    event.preventDefault();
    event.stopPropagation();
    showView("hut");
  });
  $("replay-entry").addEventListener("click", () => replayCover());
  document.querySelectorAll(".js-connect-zhihu").forEach((btn) => {
    btn.addEventListener("click", () => { void startZhihuConnect(); });
  });
  document.querySelectorAll(".js-logout-zhihu").forEach((btn) => {
    btn.addEventListener("click", () => { void logoutZhihuAccount(); });
  });
  document.querySelectorAll(".js-favlist-back").forEach((btn) => {
    btn.addEventListener("click", () => backZhihuFavlists());
  });
  $("connect-dialog-close").addEventListener("click", closeConnectDialog);
  $("connect-dialog").addEventListener("click", (event) => {
    if (event.target === $("connect-dialog")) closeConnectDialog();
  });
  window.addEventListener("message", onZhihuAuthMessage);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (isArcadeReadPlaying()) {
      skipArcadeRead();
      return;
    }
    /* 卡带是独立一层，Esc 归它自己（先退编辑、再关卡带），这里不要再把视图翻走 */
    if (document.body.classList.contains("ct-locked")) return;
    const hadOverlay =
      !$("connect-dialog").classList.contains("hidden") ||
      !$("pet-menu").classList.contains("hidden") ||
      !$("pet-mood").classList.contains("hidden") ||
      isFilterPopoverOpen();
    closeConnectDialog();
    closePetMenu();
    closePetMood();
    closeFilterPopover();
    /* 刚才有浮层：这一下只关浮层，别顺手把页面也退掉 */
    if (hadOverlay) return;
    if (state.view === "hut") {
      if (isHutShopOpen()) {
        closeHutShop();
        return;
      }
      if (isHutPackOpen()) {
        closeHutPack();
        return;
      }
      showView(hutReturnView());
      return;
    }
    /* 工作台 Esc = 左下角「返回结果页」，按钮保留不动，只是多一个快捷键 */
    if (state.view === "workbench") {
      const target = event.target;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (!typing) showView("results");
      return;
    }
    /* 账户页 Esc = 左上角那颗返回（目标页可能是结果页，也可能是帖子/工作台，
       和按钮共用 accountReturnView()，别在这里另写一套判定） */
    if (state.view === "account") showView(accountReturnView());
  });
  const arcadeRead = $("arcade-read");
  if (arcadeRead) arcadeRead.addEventListener("click", skipArcadeRead);
  document.querySelectorAll(".mode-pick").forEach((btn) => {
    btn.addEventListener("click", (event) => requestThemeChange(btn.dataset.mode, true, event));
  });
  bindArcadeSparks();
  bindArcadeBayerHovers();
  bindArcadeDotField();
  bindSoftScrollInertia();
  bindSoftEnterObserver();
  bindHutShop();
}


function readLaunchIntent() {
  const params = new URLSearchParams(location.search);
  const query = String(params.get("q") || "").trim();
  const requested = String(params.get("view") || "").trim();
  const url = String(params.get("url") || "").trim();
  const title = String(params.get("title") || "").trim();
  let view = "";
  if (requested === "account") view = "account";
  else if (requested === "workbench" || (url && requested !== "results")) view = "workbench";
  else if (requested === "results" || query) view = "results";
  else if (location.hash === "#results") view = "results";
  else if (location.hash === "#account") view = "account";
  return { query, view, url, title };
}

function sourceKeyFromUrl(value) {
  try {
    const parsed = new URL(String(value || ""));
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    const host = parsed.hostname.replace(/^www\./, "");
    if (host !== "zhihu.com" && host !== "zhuanlan.zhihu.com") return "";
    const path = parsed.pathname.replace(/\/$/, "");
    const answer = path.match(/\/(?:question\/\d+\/)?answer\/(\d+)$/);
    if (answer) return "answer:" + answer[1];
    const article = path.match(/\/p\/(\d+)$/);
    if (article) return "article:" + article[1];
    const question = path.match(/\/question\/(\d+)$/);
    if (question) return "question:" + question[1];
    return path ? host + path : "";
  } catch (err) {
    return "";
  }
}

function findPostBySource(url) {
  const key = sourceKeyFromUrl(url);
  if (!key) return null;
  return (state.posts || []).find((post) => sourceKeyFromUrl(post.url) === key) || null;
}

function makeEntryPost(launch) {
  const url = String((launch && launch.url) || "").trim();
  const title = String((launch && launch.title) || (launch && launch.query) || "").trim();
  if (!url && !title) return null;
  const key = sourceKeyFromUrl(url);
  let contentType = "";
  if (key.startsWith("answer:")) contentType = "answer";
  else if (key.startsWith("article:")) contentType = "article";
  else if (key.startsWith("question:")) contentType = "question";
  return {
    contentId: key || "zhihu-entry",
    contentType,
    title,
    headline: "",
    summary: "",
    url,
    authorName: "",
    authorAvatar: "",
    voteUpCount: 0,
    commentCount: 0,
    createTime: "",
    editTime: "",
    tags: [],
    isSample: false,
  };
}

function prepareLaunchView(view) {
  const next = document.querySelector(`.view[data-view="${view}"]`);
  if (!next) return;
  document.querySelectorAll(".view").forEach((el) => {
    const on = el === next;
    el.classList.toggle("is-active", on);
    el.classList.remove("is-leaving");
    el.inert = !on;
  });
  state.view = view;
  setSurface(view);
}

/* ==========================================================================
   入口直达与降级
   ========================================================================== */

// 直接走官方检索接口取帖子，不经过问卷。
// 问卷依赖模型配置，模型没配时这是唯一还能出知乎观点的路。
async function loadDirectPosts(query, flow = questionnaireFlow) {
  const q = String(query || "").trim();
  if (!q) return false;
  try {
    const data = await gatewayGet(`/api/posts/search?q=${encodeURIComponent(q)}&limit=10&sort=default`);
    if (questionnaireFlow !== flow || data.meta?.mode !== "official" || !Array.isArray(data.posts)) return false;
    const posts = data.posts
      .filter(post => post && post.contentId && !post.isSample)
      .map(post => decoratePostTags(post));
    setStanceBatch(data.stance_batch);
    state.posts = posts;
    state.dataMode = "official";
    state.topicId = "";
    state.topicKind = topicKindFromQuery(q);
    state.note = "";
    state.contrasts = [];
    return true;
  } catch (err) {
    console.warn("[知探] 直接检索失败", err);
    return false;
  }
}

// 从知乎地址反推问题地址：回答页和问题页都能拿到 question 链接
function questionUrlFromSource(value) {
  try {
    const parsed = new URL(String(value || ""));
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    if (parsed.hostname.replace(/^www\./, "") !== "zhihu.com") return "";
    const hit = parsed.pathname.match(/\/question\/(\d+)/);
    return hit ? `https://www.zhihu.com/question/${hit[1]}` : "";
  } catch (err) {
    return "";
  }
}

// 把补回来的入口帖塞进结果集，返回结果页时也能看到它
function rememberEntryPost(post) {
  if (!post) return;
  const key = sourceKeyFromUrl(post.url);
  const exists = (state.posts || []).some((item) =>
    item.contentId === post.contentId || (key && sourceKeyFromUrl(item.url) === key));
  if (!exists) state.posts = [post, ...(state.posts || [])];
}

// 入口帖常常不在检索结果里：搜索只会回问题下的其他回答，
// 点进来的那条对不上，摘要就是空的。
// 先让后端按地址精确找（回答 → 问题下的回答列表里对，文章 → 标题搜一次），
// 再退回老的两条路：按问题拉回答列表 / 按标题搜。
// 同一批请求里顺带把「同问题的其他回答」留下来，本篇实在找不回来时用它兜底观点概括。
async function fetchEntryPosts(launch) {
  const key = sourceKeyFromUrl(launch?.url);
  if (!key) return { posts: [], siblings: [] };
  const out = { posts: [], siblings: [] };
  const seen = new Set();
  const addPost = (post) => {
    if (!post || !post.contentId || post.isSample) return;
    const id = `${post.contentId}|${sourceKeyFromUrl(post.url)}`;
    if (seen.has(id)) return;
    seen.add(id);
    out.posts.push(decoratePostTags(post));
  };
  const addSibling = (post) => {
    if (!post || !post.contentId || post.isSample) return;
    if (sourceKeyFromUrl(post.url) === key) return;
    if (!String(post.summary || "").trim()) return;
    if (out.siblings.some((item) => item.contentId === post.contentId)) return;
    out.siblings.push(post);
  };
  const title = String(launch.title || launch.query || "").trim();
  try {
    const res = await fetch(`${GATEWAY_ORIGIN}/api/posts/entry?url=${encodeURIComponent(launch.url)}&title=${encodeURIComponent(title)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.post && sourceKeyFromUrl(data.post.url) === key) addPost(data.post);
      (Array.isArray(data.siblings) ? data.siblings : []).forEach(addSibling);
    }
  } catch (err) {
    console.warn("[知探] 入口帖精确查找失败", err);
  }
  const attempts = [];
  const questionUrl = questionUrlFromSource(launch.url);
  if (questionUrl) {
    attempts.push(`${GATEWAY_ORIGIN}/api/posts/related?q=${encodeURIComponent(questionUrl)}&limit=10`);
  }
  const alreadySearched = title && title === String(launch.query || launch.title || "").trim();
  // 入口标题和检索词是同一个的话，loadDirectPosts 已经搜过一遍了，别再花一次配额
  if (title && !alreadySearched) {
    attempts.push(`${GATEWAY_ORIGIN}/api/posts/search?q=${encodeURIComponent(title)}&limit=10`);
  }
  for (const endpoint of attempts) {
    try {
      const res = await fetch(endpoint);
      if (!res.ok) continue;
      const data = await res.json();
      const posts = (Array.isArray(data.posts) ? data.posts : [])
        .filter(post => post && post.contentId && !post.isSample);
      posts.forEach((post) => {
        if (sourceKeyFromUrl(post.url) === key) addPost(post);
        else addSibling(post);
      });
    } catch (err) {
      console.warn("[知探] 入口帖补摘要失败", err);
    }
  }
  return out;
}

/* 这一篇的官方摘要实在拿不到时，别让「观点概括」空着：
   用同一问题下其他回答的摘要拼一段，并打上 summaryFrom 标记。
   工作台会据此把标题改成「同一问题下的其他回答」，不冒充这一篇的原文。 */
function withSiblingSummary(post, pool) {
  if (!post) return post;
  if (String(post.summary || "").trim()) return post;
  const key = sourceKeyFromUrl(post.url);
  const lines = [];
  const seen = new Set();
  for (const item of pool || []) {
    if (!item || item.isSample) continue;
    if (key && sourceKeyFromUrl(item.url) === key) continue;
    const body = String(item.summary || "").replace(/\s+/g, " ").trim();
    if (!body || seen.has(body)) continue;
    seen.add(body);
    const who = String(item.authorName || "").trim() || "其他答主";
    lines.push(`${who}：${body.length > 90 ? body.slice(0, 90) + "…" : body}`);
    if (lines.length >= 4) break;
  }
  if (!lines.length) return post;
  return { ...post, summary: lines.join("\n"), summaryFrom: "siblings" };
}

function entryScore(post) {
  let score = 0;
  if (String(post?.title || "").trim()) score += 4;
  if (String(post?.summary || "").trim()) score += 2;
  if (String(post?.authorName || "").trim()) score += 1;
  if (Number(post?.voteUpCount) > 0) score += 1;
  return score;
}

// 把几份同一篇帖子按字段拼起来：谁有标题用谁的，谁有摘要用谁的，别让瘦版把标题冲掉
function mergeEntryPost(list, launch) {
  const ranked = [...list].sort((a, b) => entryScore(b) - entryScore(a));
  const base = { ...(ranked[0] || makeEntryPost(launch) || {}) };
  for (const item of ranked.slice(1)) {
    ["title", "headline", "summary", "authorName", "authorAvatar", "createTime", "editTime"].forEach((field) => {
      if (!String(base[field] || "").trim() && String(item[field] || "").trim()) base[field] = item[field];
    });
    if (!Number(base.voteUpCount)) base.voteUpCount = Number(item.voteUpCount) || 0;
    if (!Number(base.commentCount)) base.commentCount = Number(item.commentCount) || 0;
    if (!Array.isArray(base.tags) || !base.tags.length) base.tags = Array.isArray(item.tags) ? item.tags : base.tags;
  }
  // 官方回答列表里的标题可能为空，退回入口带过来的标题
  if (!String(base.title || "").trim()) {
    const fallback = String(launch?.title || launch?.query || "").trim();
    if (fallback) base.title = fallback;
  }
  // 用入口地址看原帖，去掉 utm 尾巴
  const launchUrl = String(launch?.url || "").trim();
  if (launchUrl) base.url = launchUrl;
  return base;
}

// 入口帖：先看检索结果里有没有，没有就按地址精确找一次，最后才退回只有标题的空壳
async function resolveEntryPost(launch) {
  const cached = findPostBySource(launch?.url);
  const matches = [];
  if (cached) matches.push(cached);
  let siblings = [];
  if (!cached || !String(cached.summary || "").trim()) {
    const fetched = await fetchEntryPosts(launch);
    matches.push(...fetched.posts);
    siblings = fetched.siblings;
  }
  // 本篇没找回来时，用同问题下其他回答的摘要兜底（state.posts 里就是这批）
  const pool = siblings.length ? siblings : (state.posts || []);
  if (!matches.length) {
    const stub = makeEntryPost(launch);
    return stub ? withSiblingSummary(stub, pool) : null;
  }
  // 先拼好兜底摘要再记住：从结果页再点回这篇时，工作台拿到的还是这份非空概括
  const post = withSiblingSummary(mergeEntryPost(matches, launch), pool);
  rememberEntryPost(post);
  return post;
}

// 问卷走完或跳过后该落在哪个视图：帖子入口回工作台，其余回结果页
async function settleLaunchView(flow) {
  const launch = flow?.launch;
  if (launch?.view === "workbench") {
    let post = null;
    try {
      post = await resolveEntryPost(launch);
    } catch (err) {
      console.warn("[知探] 入口帖解析失败", err);
      post = makeEntryPost(launch);
    }
    if (post) {
      openWorkbench(post);
      return;
    }
  }
  showView("results");
}

function setResultsNote(text) {
  const el = $("results-scenario");
  if (!el) return;
  setText(el, text);
  el.hidden = false;
}

// 问卷模型没配置时自动降级，别让用户卡在错误页

// 在已经落到结果/工作台后补全网搜索，避免一直停在「暂时不可用」的占位状态。
function attachWebSearch(query, flow) {
  const q = String(query || "").trim();
  if (!q) return Promise.resolve();
  return fetchWebSearch(q).then((payload) => {
    if (flow && questionnaireFlow !== flow) return;
    applyWebSearchPayload(payload);
    renderWebFacts();
  });
}

async function degradeQuestionnaire(flow, message) {
  const raw = String(message || "");
  if (!/尚缺调用地址|模型名|model_not_configured|未配置/i.test(raw)) return false;
  if (questionnaireFlow === flow) await skipQuestionnaire("问卷模型尚未配置，以下为原问题的知乎搜索结果。");
  return true;
}

// 从知乎具体帖子/文章进来：不弹问卷，直接开这一篇的工作台
async function openEntryWorkbench(launch) {
  const query = String(launch.query || launch.title || "").trim();
  questionnaireFlow = { query, complete: true, launch, result: null };
  if (query) {
    commitCurrentQuestion(query);
    const input = $("search-input");
    if (input) input.value = query;
  }
  await loadDirectPosts(query);
  void attachWebSearch(query, questionnaireFlow);
  // 先把这一篇的官方摘要补齐，再渲染，避免工作台先空一下再跳字
  let post = null;
  try {
    post = await resolveEntryPost(launch);
  } catch (err) {
    console.warn("[知探] 入口帖解析失败", err);
    post = makeEntryPost(launch);
  }
  renderEntry();
  renderResults();
  if (post) {
    openWorkbench(post);
    return;
  }
  showView("results");
}

async function applyLaunchIntent(launch) {
  if (!launch || !launch.view) return;
  if (launch.view === "account") {
    showView("account");
    return;
  }
  // 带具体帖子地址的入口直接进工作台，问卷留给「搜索词」入口
  if (launch.view === "workbench" && (launch.url || launch.title)) {
    await openEntryWorkbench(launch);
    return;
  }
  await startQuestionnaire(launch.query || launch.title || state.query, launch);
}

async function loadSamples() {
  const candidates = ["./data/sample-posts.json", "../data/sample-posts.json"];
  let lastErr = null;
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("sample-posts.json 读取失败");
      const data = await res.json();
      state.topics = normalizeTopics(data);
      applyTopic(state.topics[0]?.id, { render: false });
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("sample-posts.json 读取失败");
}

async function init() {
  const saved = localStorage.getItem(THEME_KEY);
  state.theme = saved === "arcade" ? "arcade" : saved === "dark" ? "dark" : "warm";
  loadArcadeProgress();
  const launch = readLaunchIntent();
  if (launch.view === "results" || launch.view === "workbench" || launch.view === "account") {
    prepareLaunchView(launch.view === "account" ? "account" : "questionnaire");
  } else {
    setSurface("entry");
    document.querySelectorAll(".view").forEach((el) => {
      el.inert = el.dataset.view !== "entry";
    });
  }
  bindChrome();
  bindPet();
  persistZhihuSessionId(readStoredZhihuSessionId());
  renderZhihuAccountChrome();
  void refreshZhihuStatus({ quiet: true }).then(() => {
    if (state.zhihuUser) return refreshZhihuFavlists();
    return null;
  });
  try {
    await loadSamples();
  } catch (err) {
    $("entry-note").classList.remove("hidden");
    $("entry-note").textContent =
      "示意数据需要通过本地网页服务打开（项目根目录）。当前未能读取 data/sample-posts.json。";
    console.error(err);
  }
  renderEntry();
  renderResults();
  const pendingCover = document.documentElement.getAttribute("data-cover") === "pending"
    || (Boolean(launch.view) && launch.view !== "account" && coverAvailable());
  if (pendingCover && coverAvailable()) {
    await window.ZhtanCover.play({ fromPage: false, markSeen: true });
  }
  if (launch.view) await applyLaunchIntent(launch);
  else if (location.hash === "#results") showView("results");
  else if (location.hash === "#account") showView("account");
}

init();

/* ==========================================================================
   像素街机舞台 · 接入层（附加在文件末尾，不改动上面任何逻辑）
   做法：包一层全局函数，把辩驳数据转给 window.DebateStage 渲染。
   要回滚：删掉本段 + index.html 里的 <link>/<script> 两行即可。
   ========================================================================== */
(function () {
  if (!window.DebateStage) return;

  var mounted = null;

  function stageHost() {
    var modal = document.getElementById("debate-modal");
    if (!modal) return null;
    var panel = modal.querySelector(".dm-panel") || modal;
    var host = modal.querySelector(".ds-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "ds-host";
      panel.appendChild(host);
    }
    return host;
  }

  function showClassicDebate() {
    if (mounted) mounted.stage.clearTimers();
    mounted = null;
    var modal = document.getElementById("debate-modal");
    if (!modal) return;
    modal.classList.remove("is-stage");
    modal.querySelector(".ds-host")?.remove();
  }

  // 把问卷答案收成一份「用户画像」：下场时推立场、帖主回答时也看得到
  function debateUserProfile() {
    const flow = questionnaireFlow;
    const saved = flow && flow.saved;
    if (!saved) return null;
    const questions = (flow.result && flow.result.questionnaire && flow.result.questionnaire.questions) || [];
    const selections = flow.selections || {};
    // 结构化答案：题干 + 他勾的选项标签（这才是问卷真正的信息量）
    const answers = questions.map((q) => {
      const ids = Array.isArray(selections[q.id]) ? selections[q.id] : [];
      const labels = ids.map((id) => {
        const hit = (q.options || []).find((option) => option.id === id);
        return hit && hit.label ? String(hit.label) : "";
      }).filter(Boolean);
      if (!labels.length) return null;
      return { question: String(q.title || q.text || "").slice(0, 40), options: labels.slice(0, 3) };
    }).filter(Boolean).slice(0, 6);
    const angles = (flow.custom_angles || []).map(String).filter(Boolean).slice(0, 6);
    const facts = (saved.attributes || [])
      .filter((item) => item && item.source && item.source.type === "question_text")
      .map((item) => String(item.value || "")).filter(Boolean).slice(0, 6);
    const profile = {
      topic: String((flow.result && flow.result.topic && flow.result.topic.label) || flow.query || "").slice(0, 40),
      answers,
      summary: String(saved.summary || "").slice(0, 400),
      customAngles: angles,
      facts,
    };
    if (!profile.answers.length && !profile.summary && !profile.customAngles.length && !profile.facts.length) return null;
    return profile;
  }

  function debateProfileText() {
    const profile = debateUserProfile();
    if (!profile) {
      window.__zhitanUserProfile = "";
      return "";
    }
    const qa = (profile.answers || []).map((item) => `${item.question}：${item.options.join("、")}`);
    const text = [...qa, profile.summary, ...profile.customAngles.map((item) => "补充：" + item)]
      .filter(Boolean).join("；").slice(0, 300);
    // 帖主卡片是独立文件，拿不到这里的闭包，挂到 window 上一份给它用
    window.__zhitanUserProfile = text;
    return text;
  }

  // 按问卷推出「他自己的立场」（1 次调用；没有问卷就返回 null，退回手写）
  // 只拿「关注角度 + 两侧候选」：立场由用户自己挑/自己写（问卷问的是关注什么，推不出站哪边）
  async function suggestUserStance() {
    const debate = debateCtl.debate;
    const profile = debateUserProfile();
    if (!debate || !profile) return null;
    const res = await gatewayPost("/api/debate/user-stance", { debate, profile });
    if (!res.ok || !res.data || !res.data.ok) {
      debateCtl.userAngle = null;
      return null;
    }
    debateCtl.userAngle = {
      angle: res.data.angle || "",
      options: res.data.options || [],
      // 约束（他在问卷里给的条件）：只在结算时汇总一次，不逐句打标、不进血条
      constraints: Array.isArray(res.data.constraints) ? res.data.constraints : [],
    };
    // 顺手挂到这一局上：不管他走「强行开战」还是「插话」，这一局结束时都能对上他的条件
    if (debate && debateCtl.userAngle.constraints.length) {
      debateCtl.debate.constraints = debateCtl.userAngle.constraints;
    }
    return debateCtl.userAngle;
  }

  // ===== 共识局的两个出口（按钮在舞台的共识页上） =====
  // 出口 1：用户自己当孤胆反方，强行开战 → 后端把用户那句变成场上一席（1 挑 N）
  async function challengeConsensusDebate(claim) {
    const debate = debateCtl.debate;
    if (!debate) return { ok: false, message: "这场还没准备好。" };
    const body = String(claim || "").trim();
    if (body.length < 4) return { ok: false, message: "再写长一点，至少 4 个字。" };
    // 约束跟着这一局走：只用于「这条论据对你成不成立」的打标，不参与扣血
    const constraints = (debateCtl.userAngle && Array.isArray(debateCtl.userAngle.constraints))
      ? debateCtl.userAngle.constraints
      : [];
    const res = await gatewayPost("/api/debate/challenge", { debate, claim: body, constraints });
    if (!res.ok) {
      const message = res.code === "invalid_claim"
        ? (res.message || "这句接不上，换个说法再试。")
        : (res.code === "client_timeout" ? "模型那头太慢了，再试一次。" : "开战失败，再试一次。");
      return { ok: false, message };
    }
    const next = res.data && res.data.debate;
    if (!next || !Array.isArray(next.personas) || next.personas.length < 2) {
      return { ok: false, message: "开战失败：后端没给出可打的局面。" };
    }
    debateCtl.debate = next;
    debateCtl.finished = false;
    debateCtl.nextIndex = (next.rounds || []).length + 1;
    debateCtl.prefetch = null;
    debateCtl.sides = {};
    setDebateStatus("你带着自己的立场上场：各派会轮番来打你，随时插话回击。");
    // 重建舞台：这一局的 stance.ok 已经是 true，会自动切成正常辩论场（血条/阵营/插话）
    renderDebatePersonas(next);
    syncDebateControls();
    return { ok: true };
  }

  // 出口 1 的辅助：按需要两条「贴题的反驳建议」（1 次调用，失败就返回空，用户自己写也能用）
  async function suggestRebuttals() {
    const debate = debateCtl.debate;
    if (!debate) return [];
    const res = await gatewayPost("/api/debate/rebuttals", { debate });
    if (!res.ok || !res.data || !Array.isArray(res.data.rebuttals)) return [];
    return res.data.rebuttals;
  }

  // 出口 2：换一盘真能吵起来的。用内置的「火药味」题去检索，搜到就整盘重开。
  const HOT_DEBATE_QUERIES = [
    "年轻人该不该躺平？",
    "彩礼该不该取消？",
    "AI 会取代程序员吗？",
    "要不要辞职去考公？",
    "毕业该去大厂还是考公？",
    "该不该听父母的安排？",
  ];
  async function switchToHotDebate() {
    const current = String((debateCtl.debate && debateCtl.debate.topicQuery) || "");
    const queue = HOT_DEBATE_QUERIES.filter((query) => !current || current.indexOf(query.slice(0, 4)) < 0);
    let lastError = "";
    for (const query of queue) {
      let data = null;
      try {
        data = await gatewayGet(`/api/posts/search?q=${encodeURIComponent(query)}&limit=10`);
      } catch (err) {
        lastError = "检索失败";
        continue;
      }
      const posts = Array.isArray(data && data.posts) ? data.posts : [];
      const reason = data && data.meta && data.meta.fallbackReason;
      if (reason) { lastError = "知乎检索被限流了（" + reason + "）"; continue; }
      if (posts.length < 3) continue;
      // 走标准流程：填池子 → 开局 → 名字归纳（和用户自己发起辩驳是同一条路）
      fillDebateSlot(posts, posts[0], workbenchSeq, { exclusive: true });
      return { ok: true };
    }
    return { ok: false, message: lastError || "没搜到能吵起来的题，等一下再试。" };
  }

  function mount(debate, rounds) {
    if (!debate || !Array.isArray(debate.personas) || !debate.personas.length || debate.personas.length > 4) return null;
    var host = stageHost();
    if (!host) return null;
    var modal = document.getElementById("debate-modal");
    var key = String(debate.debateId || "") + "|" + debate.personas.length
      + (debate.stance && debate.stance.refined ? "|R" : "");
    if (!mounted || mounted.key !== key) {
      mounted = {
        key: key,
        // 必须把整个 debate 传进去：舞台要用 stance（阵营/轴条/散场卡）、hp（血条）、
        // roundPlan/roundTotal（混战排期）。之前只传了 topicQuery+personas，
        // 于是正式界面里永远是「1 派 / 两拨人各说各的」、也没有血条和散场卡。
        stage: window.DebateStage.create(host, debate, {
          onChallenge: challengeConsensusDebate,
          onSwitchTopic: switchToHotDebate,
          // 点「我来当反方」时才要两条贴题的反驳建议（不预填任何默认句）
          onSuggestRebuttals: suggestRebuttals,
          // 有问卷时：按问卷推出「你自己的立场」，让用户带着自己的视角下场
          onUserStance: suggestUserStance,
          hasProfile: Boolean(debateUserProfile()),
        }),
      };
      mounted.stage.enter();
      // 用户插话：用当前 debate，调 user-turn（用户那句 + 对方切碎后的回击）
      mounted.stage.onUserSend = function (text, replyTo) {
        var debate = debateCtl && debateCtl.debate;
        if (!debate) return Promise.resolve({ ok: false });
        var index = (debate.rounds || []).length + 1;
        return gatewayPost("/api/debate/user-turn", { debate: debate, text: text, replyTo: replyTo, index: index })
          .then(function (res) {
            if (!res.ok) return res;
            debateCtl.debate = res.data.debate;
            mounted.stage.pushUserTurn(res.data.userRound, res.data.aiRound);
            return res;
          });
      };
      // 只在新建舞台时补播已有轮次（关掉再打开不会重复插入）
      (rounds || []).forEach(function (round) { mounted.stage.push(round); });
    }
    if (modal) modal.classList.add("is-stage");
    return mounted.stage;
  }

  var origPersonas = window.renderDebatePersonas;
  if (typeof origPersonas === "function") {
    window.renderDebatePersonas = function (debate) {
      var out = origPersonas.apply(this, arguments);
      try {
        var list = (debate && debate.rounds) || [];
        var stage = mount(debate, list);
        // 舞台挂上了就把「信号接入中」摘掉：散场卡/群聊都没有旧式消息气泡，
        // 以前那句提示会永远留在弹窗里（用户实测就是卡在这儿）。
        if (stage) clearDebateStageHint();
      } catch {
        showClassicDebate();
      }
      return out;
    };
  }

  var origAppend = window.appendDebateRound;
  if (typeof origAppend === "function") {
    window.appendDebateRound = function (round) {
      var out = origAppend.apply(this, arguments);
      try {
        if (mounted && round) {
          mounted.stage.push(round);
          // 裁判是每 4 轮打包审一次，前 3 句的章会晚到：
          // 这批结果回来时把章补盖到已经播过的那几句上
          if (Array.isArray(round.retroStamps) && round.retroStamps.length
            && typeof mounted.stage.applyStamps === "function") {
            mounted.stage.applyStamps(round.retroStamps);
          }
          // 终局：无论血条判负、打满 8 轮还是提前收束，都在辩驳舞台内直接端出「第四幕 · AI 思辨总结」
          var totalRounds = Number(debateCtl.total || (debateCtl.debate && debateCtl.debate.roundTotal) || 8);
          var isEnd = Boolean(round.hpOver || round.earlyConverged || (Number(round.index) >= totalRounds));
          if (isEnd) {
            if (typeof stopDebateAutoplay === "function") stopDebateAutoplay();
            debateCtl.finished = true;
            var winner = round.hpWinner && debateCtl.debate
              ? ((debateCtl.debate.stance?.camps || []).find((c) => c.campId === round.hpWinner) || {}).label
              : "";
            var endReason = round.earlyConverged
              ? "本场讨论因模型繁忙提前收束 · 正在整理最终结论"
              : (winner ? `本场辩驳已结束（${winner} 占优）` : "本场深度辩驳已结束");
            setDebateStatus(endReason + "，正在生成第四幕 AI 总结…");
            syncDebateControls();
            if (!debateCtl.ownerAuto && mounted && mounted.stage && typeof mounted.stage.showConclusion === "function") {
              debateCtl.ownerAuto = true;
              var currentDebateId = debateCtl.debate && debateCtl.debate.debateId;
              var stageRef = mounted.stage;
              var concludeInFlight = false;
              var lastTimeoutAt = 0;

              var compactDebateForConclude = function (d) {
                if (!d || typeof d !== "object") return d;
                var personas = (Array.isArray(d.personas) ? d.personas : []).map(function (p) {
                  if (!p || typeof p !== "object") return p;
                  return {
                    personaId: p.personaId,
                    name: p.name,
                    campId: p.campId,
                    camp: p.camp,
                    stanceLabel: p.stanceLabel,
                    headline: p.headline,
                    claim: p.claim,
                    belief: p.belief,
                    neverYield: p.neverYield,
                    quotes: Array.isArray(p.quotes) ? p.quotes.slice(0, 3) : [],
                    source: p.source ? {
                      contentId: p.source.contentId || "",
                      title: p.source.title || "",
                      url: p.source.url || "",
                      summary: String(p.source.summary || "").slice(0, 360),
                    } : undefined,
                  };
                });
                var rounds = (Array.isArray(d.rounds) ? d.rounds : []).slice(-16).map(function (r) {
                  if (!r || typeof r !== "object") return r;
                  return {
                    index: r.index,
                    attacker: r.attacker,
                    target: r.target,
                    byUser: Boolean(r.byUser),
                    utterance: r.utterance ? {
                      text: String(r.utterance.text || "").slice(0, 260),
                      synthetic: Boolean(r.utterance.synthetic),
                      generatedBy: r.utterance.generatedBy || "",
                    } : undefined,
                    stamps: Array.isArray(r.stamps) ? r.stamps : [],
                  };
                });
                return {
                  debateId: d.debateId,
                  topicQuery: d.topicQuery,
                  sourceContentId: d.sourceContentId,
                  scenario: d.scenario || null,
                  personas: personas,
                  rounds: rounds,
                };
              };

              var loadAct4 = function (delayMs) {
                if (concludeInFlight) return;
                if (!debateCtl.debate || debateCtl.debate.debateId !== currentDebateId) return;
                concludeInFlight = true;
                if (typeof stageRef.showConclusionLoading === "function") {
                  stageRef.showConclusionLoading(endReason);
                }
                var waitMs = Number(delayMs) > 0 ? Number(delayMs) : 0;
                if (!waitMs && lastTimeoutAt > 0) {
                  var sinceTimeout = Date.now() - lastTimeoutAt;
                  if (sinceTimeout < 4000) waitMs = 4000 - sinceTimeout;
                }
                setDebateStatus(
                  waitMs > 0
                    ? "本场辩驳已结束，稍候错峰请求 AI 第四幕思辨总结…"
                    : "本场辩驳已结束，正在由 AI 生成第四幕思辨总结…",
                );
                var runRequest = function () {
                  if (!debateCtl.debate || debateCtl.debate.debateId !== currentDebateId) {
                    concludeInFlight = false;
                    return;
                  }
                  setDebateStatus("本场辩驳已结束，正在由 AI 生成第四幕思辨总结…");
                  gatewayPost("/api/debate/conclude", { debate: compactDebateForConclude(debateCtl.debate) }).then(function (res) {
                    concludeInFlight = false;
                    if (!debateCtl.debate || debateCtl.debate.debateId !== currentDebateId) return;
                    var saveCb = function () {
                      var btn = document.querySelector(".dm-digest") || document.getElementById("tape-debate");
                      if (window.DebateCollect && typeof window.DebateCollect.open === "function") {
                        window.DebateCollect.open(btn);
                      } else if (window.ZhitanTapes && typeof window.ZhitanTapes.debate === "function" && btn) {
                        window.ZhitanTapes.debate(btn);
                      }
                    };
                    if (!res || !res.ok || !res.data) {
                      if (res && res.code === "client_timeout") lastTimeoutAt = Date.now();
                      setDebateStatus("本场辩驳已结束（终局 AI 总结请求失败，可点击卡片重试）。");
                      stageRef.showConclusion(null, {
                        reasonText: endReason,
                        errorMessage: (res && res.message) || "终局 AI 总结暂时繁忙，请点击下方按钮重试。",
                        onRetry: function () { loadAct4(0); },
                        onSaveTape: saveCb,
                      });
                      return;
                    }
                    if (res.data.generatedBy !== "llm" && res.data.fallbackReason === "timeout") {
                      lastTimeoutAt = Date.now();
                    }
                    debateCtl.ownerSummary = res.data;
                    if (res.data.generatedBy === "llm") {
                      debateCtl.debate = { ...debateCtl.debate, act4Summary: res.data };
                    }
                    setDebateStatus(
                      res.data.generatedBy === "llm"
                        ? "本场辩驳已结束 · 第四幕 AI 思辨总结已生成。"
                        : "本场辩驳已结束 · 已展示规则整理结论（可点击重试 AI 总结）。",
                    );
                    stageRef.showConclusion(res.data, {
                      reasonText: endReason,
                      debate: debateCtl.debate,
                      onRetry: function () { loadAct4(0); },
                      onSaveTape: saveCb,
                    });
                  });
                };
                if (waitMs > 0) window.setTimeout(runRequest, waitMs);
                else runRequest();
              };
              // 错开第 8 轮刚结束时后端 1500ms 最小调用间隔，提高首次自动命中 AI 总结的成功率
              loadAct4(1700);
            }
          }
        }
      } catch {
        showClassicDebate();
      }
      return out;
    };
  }

  var origReset = window.resetDebateSlot;
  if (typeof origReset === "function") {
    window.resetDebateSlot = function () {
      showClassicDebate();
      return origReset.apply(this, arguments);
    };
  }

  // 自检钩子：只在 ?selftest=1 时暴露，用来在无头浏览器里验证「真实入口」到底挂没挂上舞台。
  // 产品环境不会暴露任何东西。
  if (new URLSearchParams(location.search).get("selftest") === "1") {
    window.__debateDebug = {
      ctl: debateCtl,
      prepareDebate: prepareDebate,
      openDebateModal: openDebateModal,
      playDebateRound: typeof playDebateRound === "function" ? playDebateRound : null,
      renderDebatePersonas: renderDebatePersonas,
      mount: mount,
      stageHost: stageHost,
      showClassicDebate: showClassicDebate,
      setPosts: function (posts, sourceContentId) {
        debateCtl.posts = posts;
        debateCtl.sourceContentId = sourceContentId;
      },
    };
  }
})();

/* ==========================================================================
   聚光灯式新手引导 · 零侵入纯前端附加层
   - 不改动任何原版 UI 布局/位置/文案/动效，仅挂独立顶层 #zt-tour-root
   - 多元素联合包围盒（Union Rect）：合并高亮同类按钮无需改原版 DOM
   - 分场景首次自动触发（localStorage 记忆），桌宠右键菜单 & Shift+? 随时重看
   ========================================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "zhitan-onboarding-seen-v1";
  var SCENE_ORDER = ["entry", "questionnaire", "results", "workbench", "debate", "cardtape", "account", "hut"];
  var SCENE_LABELS = {
    entry: "入口页",
    questionnaire: "情景问卷",
    results: "双栏结果页",
    workbench: "精读工作台",
    debate: "AI 辩驳舞台",
    cardtape: "3D 收藏卡带",
    account: "账户与主题",
    hut: "看山小屋",
  };

  var SCENE_TRANSITIONS = {
    entry: {
      next: "questionnaire",
      label: "进入知探 · 情景问卷 →",
      go: function () {
        var btn = document.getElementById("enter-from-zhihu");
        if (btn) btn.click();
      },
    },
    questionnaire: {
      next: "results",
      label: "开始填写问卷 ✓",
      go: null,
    },
    results: {
      next: "workbench",
      label: "下一站：精读工作台 →",
      go: function () {
        var card = document.querySelector("#result-list > article:first-child");
        if (card) card.click();
      },
    },
    workbench: {
      next: "debate",
      label: "下一站：AI 辩驳舞台 →",
      go: function () {
        var tryStart = function (attempt) {
          var startBtn = document.querySelector("#debate-slot .debate-start");
          if (startBtn && !startBtn.disabled) {
            startBtn.click();
            return;
          }
          if (attempt < 10) {
            window.setTimeout(function () { tryStart(attempt + 1); }, 220);
          }
        };
        tryStart(0);
      },
    },
    debate: {
      next: "cardtape",
      label: "下一站：3D 收藏卡带 →",
      go: function () {
        var closeBtn = document.querySelector("#debate-modal .dm-close");
        if (closeBtn) closeBtn.click();
        window.setTimeout(function () {
          if (window.ZhitanCardtape && typeof window.ZhitanCardtape.open === "function") {
            var counts = typeof window.ZhitanCardtape.counts === "function" ? window.ZhitanCardtape.counts() : null;
            var tape = counts && !counts.debate && counts.owner ? "owner" : "debate";
            window.ZhitanCardtape.open(tape);
          } else {
            var nav = document.getElementById("nav-account");
            if (nav) nav.click();
          }
        }, 260);
      },
    },
    cardtape: {
      next: "account",
      label: "下一站：账户与主题 →",
      go: function () {
        if (window.ZhitanCardtape && typeof window.ZhitanCardtape.close === "function") {
          window.ZhitanCardtape.close();
        } else {
          var closeBtn = document.getElementById("ct-close");
          if (closeBtn) closeBtn.click();
        }
        window.setTimeout(function () {
          var nav = document.getElementById("nav-account");
          if (nav) nav.click();
        }, 320);
      },
    },
    account: {
      next: "hut",
      label: "终站：看山小屋 →",
      go: function () {
        var hutBtn = document.getElementById("nav-hut");
        if (hutBtn) hutBtn.click();
      },
    },
  };

  function readSeen() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (e) {
      return new Set();
    }
  }

  function writeSeen(set) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch (e) {}
  }

  function isElVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.hidden) return false;
    var style = window.getComputedStyle(el);
    if (!style || style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
      return false;
    }
    var r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  function isCoverBlocking() {
    var html = document.documentElement;
    if (html.classList.contains("zhtan-cover-open") || html.getAttribute("data-cover") === "pending") return true;
    var cover = document.getElementById("zhtan-cover");
    if (cover && !cover.hidden && cover.classList.contains("is-show")) return true;
    var readMask = document.getElementById("arcade-read");
    if (readMask && !readMask.hidden && !readMask.classList.contains("hidden")) return true;
    return false;
  }

  function currentScene() {
    var ct = document.getElementById("ct-layer");
    if (ct && ct.classList.contains("is-on")) return "cardtape";
    var dm = document.getElementById("debate-modal");
    if (dm && !dm.hidden) return "debate";
    var view = (document.body && document.body.dataset && document.body.dataset.view) || "entry";
    return SCENE_LABELS[view] ? view : "entry";
  }

  function findFrontCardSeat() {
    var empty = document.getElementById("ct-empty");
    if (empty && isElVisible(empty)) return null;
    var ring = document.getElementById("ct-ring");
    if (!ring) return null;
    var seats = ring.querySelectorAll(".ct-seat");
    var cx = window.innerWidth / 2;
    var best = null;
    var bestScore = Infinity;
    for (var i = 0; i < seats.length; i += 1) {
      var seat = seats[i];
      if (seat.classList.contains("is-behind") || seat.classList.contains("is-gone") || seat.classList.contains("is-ghost")) continue;
      var face = seat.querySelector(".ct-front");
      if (!face || !isElVisible(face)) continue;
      var r = face.getBoundingClientRect();
      if (r.width < 80) continue;
      var dist = Math.abs((r.left + r.width / 2) - cx);
      var score = dist - r.width * 0.25;
      if (score < bestScore) {
        bestScore = score;
        best = seat;
      }
    }
    return best;
  }

  function findFrontCardPart(innerSelector) {
    var seat = findFrontCardSeat();
    if (!seat) return null;
    var node = innerSelector ? seat.querySelector(innerSelector) : seat.querySelector(".ct-card");
    return node && isElVisible(node) ? node : null;
  }

  function resolveUnionRect(candidates) {
    var list = Array.isArray(candidates) ? candidates : [candidates];
    var left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    var primary = null;
    for (var i = 0; i < list.length; i += 1) {
      var item = list[i];
      var el = typeof item === "function" ? item() : (typeof item === "string" ? document.querySelector(item) : item);
      if (!el || !isElVisible(el)) continue;
      var r = el.getBoundingClientRect();
      if (!primary) primary = el;
      if (r.left < left) left = r.left;
      if (r.top < top) top = r.top;
      if (r.right > right) right = r.right;
      if (r.bottom > bottom) bottom = r.bottom;
    }
    if (!primary || !isFinite(left)) return null;
    return {
      el: primary,
      rect: {
        left: left,
        top: top,
        right: right,
        bottom: bottom,
        width: right - left,
        height: bottom - top,
      },
    };
  }

  function buildStepsForScene(scene) {
    if (scene === "entry") {
      return [
        {
          targets: ["#pet-body"],
          fallback: ["#pet"],
          title: "随行桌宠刘看山 & 知乎悬浮入口",
          desc: "点击右下角刘看山可快捷唤起 AI 帖主、AI 辩驳、收藏卡带或看山小屋，还能换表情、拖拽玩耍；右键可重看动效或随时重播本引导。",
          tip: "在真实知乎搜索页或问答页使用扩展时，右下角也会同步浮现深青绿知探入口卡。",
        },
        {
          targets: ["#entry-cta"],
          fallback: ["#enter-from-zhihu"],
          title: "紧贴问题的知探筛选入口",
          desc: "点「用知探筛选这批结果」，就会带入当前知乎问题进入情景问卷，先帮你按个人处境过滤并摊开正反对照。",
          tip: "顶栏搜索框也能随时改问题回车，立刻切换其他话题体验。",
        },
      ];
    }

    if (scene === "questionnaire") {
      return [
        {
          targets: ["#questionnaire-questions", "#angle-extra"],
          fallback: ["#questionnaire-status", ".angle-header"],
          title: "按话题定制你的筛选视角",
          desc: "勾选最关心的信息维度（不想答可选「不确定 / 暂不提供」），下方还能补充最多 40 字的自定义角度，一并作为后续排序与 AI 辩驳的背景。",
          tip: "无需逐题填满，答卷仅保存在本机当前会话。",
        },
        {
          targets: [".angle-actions"],
          fallback: [".angle-footer"],
          title: "生成匹配结果或一键跳过",
          desc: "选好视角点提交进入双栏结果页；想直接看全局概览，也可以点左侧「跳过，直接查看」。",
          tip: "点「开始填写问卷」先收起引导，你选好提交或跳过进入结果页后，第 3 站引导会自动接着弹出。",
        },
      ];
    }

    if (scene === "results") {
      var hudVisible = isElVisible(document.getElementById("arcade-hud"));
      return [
        {
          targets: ["#kw-bar"],
          optional: true,
          title: "拖动关键词，实时改写排序权重",
          desc: "关键词从左到右重要度递减。直接拖动芯片调换顺序或添加新词，下方回答排序会立刻重算。",
          tip: "支持随时「恢复默认顺序」，可以放心拖动试错。",
        },
        {
          targets: ["#contrast"],
          optional: true,
          title: "1P / 2P 正反对照与宽屏对照",
          desc: "右栏把互相打架的观点按维度并排摊开，点右上角「宽屏对照」可弹出大窗口细看核心冲突。",
          tip: "切换上方维度气泡，可查看不同争议焦点下的立场分歧。",
        },
        {
          targets: ["#web-facts"],
          optional: true,
          title: "独立的站外「事实补充」",
          desc: "站外客观检索摘要单列在知乎结果下方作背景核查，绝不混入对照说法、AI 帖主或 AI 辩驳。",
          tip: "帮你一眼把「客观背景数据」和「答主主观经验」区分开；进入工作台后也会附带本题事实补充。",
        },
        {
          targets: hudVisible ? ["#arcade-hud", "#nav-account"] : ["#nav-account"],
          title: hudVisible ? "阅历金币 HUD 与账户主题中心" : "账户中心：知乎收藏夹、三套主题与看山小屋",
          desc: hudVisible
            ? "读帖（+8 金币）与用 AI 工具（+5 金币）都会累积阅历金币，点这里可连接知乎收藏夹、换肤、开卡带或进看山小屋。"
            : "点击「账户」可连接知乎账户只读浏览公开收藏夹、切换简约温馨 / 深色 / 街机复古三套主题（街机模式还会解锁阅历金币 HUD），并直达收藏卡带与看山小屋。",
          tip: "右键桌宠刘看山或按 Shift + ? 可随时重播当前页新手引导。",
        },
        {
          targets: ["#result-list > article:first-child"],
          fallback: ["#result-list"],
          title: "带匹配依据的观点卡 → 进入精读工作台",
          desc: "每张卡片都保留知乎原帖直链与匹配依据。点击任意帖子卡片，即可进入深度精读与 AI 讨论工作台。",
          tip: "先在结果页筛清楚，再挑最值得看的一篇进工作台深挖。",
        },
      ];
    }

    if (scene === "workbench") {
      return [
        {
          targets: ["#post-card"],
          title: "左侧原帖精读与关键词高亮",
          desc: "自动高亮命中的核心关键词，下方附带本题站外事实补充，方便对照核验作者说法。",
          tip: "左边专注读原帖，右边按需唤起 AI 工具，互不遮挡。",
        },
        {
          targets: ["#author-slot"],
          title: "AI 帖主：有出处、可定位原文的分身追问",
          desc: "基于当前帖摘要与作者公开信息生成分身，回答都会标注依据来源，点「原文」直接锚定回左侧段落。",
          tip: "你的问卷情景会自动透传给 AI 帖主，回答更贴合你的处境。",
        },
        {
          targets: ["#fav-slot"],
          title: "收藏卡带：先自选片段，再总结去重",
          desc: "讨论结束后先由你亲手勾选想留下的片段，系统再按选中内容提炼小卡，并对同问题自动提示去重更新。",
          tip: "绝不会自作主张把整段冗长聊天全部塞进收藏夹。",
        },
        {
          targets: ["#debate-slot"],
          title: "AI 辩驳：点此开启全屏多方激辩舞台",
          desc: "让代表不同真实原帖的 AI 分身同台交锋！点击「发起辩驳」即可进入全屏舞台，操控步进、插话、阵营透视与终局总结。",
          tip: "打开辩驳舞台后，还会为你继续聚光讲解里面的固定按钮与玩法。",
        },
      ];
    }

    if (scene === "debate") {
      var modal = document.getElementById("debate-modal");
      var isFuse = Boolean(modal && modal.querySelector(".ds-fuse-stage"));
      if (isFuse) {
        return [
          {
            targets: [".ds-fuse-head", ".ds-cbar"],
            fallback: [".ds-fuse"],
            title: "共识休战局：一边倒时不硬吵",
            desc: "当这批回答观点高度一致或不足以成派时，裁判会直接给出大白话判词、共识度与高赞金句，绝不强行编造假辩论。",
            tip: "下面两个按钮让你随时决定要不要打破共识。",
          },
          {
            targets: [".ds-cactions"],
            fallback: [".ds-cta"],
            title: "亲自当反方 1 挑 N，或一键换火药味话题",
            desc: "点「带着我的关注角度下场 / 我来当反方」可以自己立起反对立场 1 挑 N 强行开战；也可以直接换一道争议更大的话题重开。",
            tip: "填过情景问卷时，系统会自动结合你的关注角度推荐反方切入点。",
          },
        ];
      }
      var hasDigestBtn = isElVisible(modal && modal.querySelector(".dm-digest"))
        || isElVisible(modal && modal.querySelector(".dm-tape-account"));
      return [
        {
          targets: [".ds-chat-members", ".ds-hp-row"],
          fallback: [".ds-axis", ".dm-cards", ".dm-bar"],
          title: "阵营成员抽屉 & 谬误砸章血条",
          desc: "群聊模式下点顶部任意辩手头像，可展开该派「完整阵营抽屉」（含未上场答主与原帖链接）；裁判揪出逻辑谬误时会当场砸章并扣减阵营血条直至 KO！",
          tip: "街机复古主题下，这里会变身四框像素格斗舞台 + 小人飞身出招与震屏。",
        },
        {
          targets: [".ds-you"],
          optional: true,
          title: "「你的回合」：随时选人亲自下场插话",
          desc: "先用左侧下拉框选定想反驳的辩手（输入框会自动带出对方主张），输入理由点「说」即可插话入局。",
          tip: "你发话后，被点名的辩手会立刻针对你回击，其余阵营也会依次接话。",
        },
        {
          targets: [".dm-next", ".dm-auto"],
          fallback: [".dm-ctl"],
          title: "节奏控制：「下一轮」与「自动播放 / 暂停」",
          desc: "想细读每轮战术与引用回复就点「下一轮」手动步进；想连贯看完整场就点「自动播放」，随时可暂停或用滚轮上翻历史（绝不强抢视角，右下「↓ 回到底部」一键追最新句）。",
          tip: "每 4 轮裁判还会打包回溯补盖逻辑谬误章。",
        },
        {
          targets: hasDigestBtn ? [".dm-digest", ".dm-tape-account"] : [".dm-ctl"],
          title: "收尾沉淀：「收藏卡带」与第四幕思辨总结",
          desc: hasDigestBtn
            ? "点「收藏卡带」会摊开第四幕结论、你的追问、交锋金句与谬误提醒由你亲手勾选落卡；保存后点「查看我的卡带」直达 3D 旋转木马。"
            : "打满 1 轮后底部会亮起「收藏卡带」按钮；辩驳结束后会直接端出「第四幕 · AI 思辨总结」（含分处境决策分界线），随时挑选精华落卡。",
          tip: "勾选保存时会自动去重，不会把整段流水账全塞进收藏。",
        },
      ];
    }

    if (scene === "cardtape") {
      var ctEmptyEl = document.getElementById("ct-empty");
      var hasFrontCard = Boolean(findFrontCardSeat())
        || (!isElVisible(ctEmptyEl) && Boolean(document.querySelector("#ct-ring .ct-seat:not(.is-ghost)")));
      var steps = [
        {
          targets: ["#ct-picker"],
          title: "巧思①：左上卡带切换（原位圆形换带）",
          desc: "点击标题旁下拉箭头，可在「AI 帖主」与「AI 辩驳」两条独立卡带间丝滑切换，并实时显示各自张数。",
          tip: "换带时会从你点击的格子圆心原位圆形展开，街机模式下圆边还带实时电流电弧。",
        },
        {
          targets: [".ct-search"],
          fallback: ["#ct-search-input"],
          title: "巧思②：全文检索与「命中巡航」",
          desc: "同时检索标题、日期、总结、冲突点与备注。按回车或点「跳转」会立刻把首张命中卡转到正前，并自动暂停自转防转走。",
          tip: "跳转后按 ← / → 会「只在命中卡片间循环巡航」，清空搜索框即自动恢复慢转！",
        },
      ];
      if (hasFrontCard) {
        steps.push(
          {
            targets: [function () { return findFrontCardPart(".ct-summary"); }],
            fallback: [function () { return findFrontCardPart(".ct-front"); }],
            liveTrack: true,
            title: "巧思③：总结框独立滚读 & 3D 转盘手感",
            desc: "转盘默认优雅慢转、鼠标移入悬停、移出续转，支持拖拽磁吸与滚轮切卡；但把鼠标放进中间总结框里滚轮，只会上下翻阅长总结，绝不误触转走转盘！",
            tip: "单张卡最多可收纳 12 条精选总结（每条 200 字），干货再长也能安心细读。",
          },
          {
            targets: [function () { return findFrontCardPart(".ct-front"); }],
            fallback: [function () { return findFrontCardPart(".ct-card"); }],
            liveTrack: true,
            title: "巧思④：单击翻面 · 双击编辑 · 撕裂删除",
            desc: "单击侧边卡居中聚焦，再单击正面即可 3D 翻到背面看「知探 · SAVED CARD」印记；双击卡片直接弹出编辑面板，自由修改标题、总结、冲突点与备注。",
            tip: "在编辑面板点「删除这张卡」二次确认后，卡片会播放「上下一分为二 + 粒子消散」动效！",
          },
          {
            targets: [function () { return findFrontCardPart(".ct-actions"); }],
            fallback: [function () { return findFrontCardPart(".ct-retry"); }],
            optional: true,
            liveTrack: true,
            title: "巧思⑤：直回工作台深挖 & 「关键词再探一次」",
            desc: "卡底两颗操作键打通完整探索闭环：「进工作台 · 辩驳 / 帖主」可拉取原帖继续开启 AI 辩驳或 AI 帖主；「用这张的关键词再探一次」会自动抽词重搜。",
            tip: "把每次讨论沉淀成下一次深挖或再探的起点。",
          }
        );
      } else {
        steps.push({
          targets: ["#ct-empty"],
          title: "巧思③：存下第一张卡解锁 3D 旋转木马",
          desc: "在工作台保存 AI 帖主或 AI 辩驳片段后，卡片就会落进这里：支持自动慢转与悬停、总结框独立滚读、单击 3D 翻面、双击编辑、上下撕裂删除，还能直回工作台深挖或「用这张的关键词再探一次」！",
          tip: "回工作台勾几句讨论保存，马上就能把玩整座旋转木马。",
        });
      }
      return steps;
    }

    if (scene === "account") {
      var favlistsVisible = isElVisible(document.getElementById("zhihu-favlists"));
      return [
        favlistsVisible
          ? {
              targets: ["#zhihu-favlists"],
              fallback: ["#zhihu-account-card"],
              title: "知乎公开收藏夹：直通 AI 辩驳 / 帖主",
              desc: "已只读同步你的知乎公开收藏夹，点开任意收藏夹即可挑一条原帖直接发起 AI 辩驳或 AI 帖主追问。",
              tip: "全程只读访问，绝不会向你的知乎账号发帖或改动收藏夹。",
            }
          : {
              targets: ["#zhihu-account-card .zhihu-user-row", "#zhihu-account-card .js-connect-zhihu", "#zhihu-account-card .js-zhihu-hint"],
              fallback: ["#zhihu-account-card"],
              title: "连接知乎账户，只读浏览公开收藏夹",
              desc: "点击「连接知乎账户」完成知乎授权后，会在此只读展示你的公开收藏夹，并可直接从收藏条目跳进 AI 辩驳或 AI 帖主。",
              tip: "全程只读访问，绝不会向你的知乎账号发帖或改动收藏夹。",
            },
        {
          targets: [".mode-picks"],
          title: "三套显示模式一键实时换肤",
          desc: "支持「简约温馨（知乎白 + 知乎蓝）」「深色」「街机复古」三套完整主题，同步应用到结果页、工作台、辩驳舞台、3D 收藏卡带和本套聚光灯引导。",
          tip: "街机模式下还会解锁顶栏阅历等级与金币 HUD，以及卡带展开电流电弧。",
        },
        {
          targets: ["#nav-hut"],
          fallback: [".hut-entry-block"],
          title: "走进刘看山的像素小屋",
          desc: "点击此处原位展开「看山小屋」，把探索知乎赚来的阅历金币花在这里，给刘看山买零食、换装扮、涨亲密度。",
          tip: "小屋会从这个按钮原位展开，点右上角「← 返回账户」或按 Esc 即可原位收起。",
        },
      ];
    }

    if (scene === "hut") {
      return [
        {
          targets: ["#hut-fox"],
          fallback: ["#hut-fox-slot"],
          liveTrack: true,
          pad: 16,
          title: "与小屋里的刘看山互动涨亲密度",
          desc: "戳一戳刘看山和它打招呼，上方实时展示你的阅历金币与看山亲密度。",
          tip: "在不同天气与时段进小屋，它还会说出不同的专属台词。",
        },
        {
          targets: ["#hut-shop-open", "#hut-pack-open"],
          title: "金币商城兑换 & 背包拖拽投喂同步换装",
          desc: "点「金币商城」用阅历金币买美食、永久形象和坐骑；点「背包」投喂美食会放到地板上，记得拖到刘看山身上它才会吃掉加亲密度（超 8 秒自动收回）。",
          tip: "在背包佩戴形象或坐骑后，全站右下角的桌宠刘看山也会同步换装！",
        },
        {
          targets: ["#hut-back-visible"],
          optional: true,
          title: "随时原位返回账户页 · 导览完成",
          desc: "点击小屋右上角「← 返回账户」或按 Esc，小屋就会优雅原位收回。到这里 8 站全流程新手引导就全部完成啦！",
          tip: "以后随时可右键右下角刘看山，或按 Shift + ? 重看当前页引导。",
        },
      ];
    }

    return [];
  }

  function resolveStepTarget(step) {
    if (!step) return null;
    var hit = resolveUnionRect(step.targets);
    if (hit) return hit;
    if (step.fallback) return resolveUnionRect(step.fallback);
    return null;
  }

  var ui = null;
  function ensureTourUI() {
    if (ui) return ui;
    var root = document.createElement("div");
    root.id = "zt-tour-root";
    root.className = "zt-tour-root";
    root.hidden = true;
    root.setAttribute("aria-live", "polite");
    root.innerHTML =
      '<svg class="zt-tour-svg" aria-hidden="true">' +
        '<defs><mask id="zt-tour-mask">' +
          '<rect x="0" y="0" width="100%" height="100%" fill="white"></rect>' +
          '<rect id="zt-tour-cutout" x="0" y="0" width="0" height="0" rx="14" ry="14" fill="black"></rect>' +
        '</mask></defs>' +
        '<rect class="zt-tour-backdrop" x="0" y="0" width="100%" height="100%" mask="url(#zt-tour-mask)"></rect>' +
      '</svg>' +
      '<div class="zt-tour-ring" aria-hidden="true"></div>' +
      '<div class="zt-tour-popover" role="dialog" aria-modal="true" aria-labelledby="zt-tour-title">' +
        '<span class="zt-tour-arrow" aria-hidden="true"></span>' +
        '<div class="zt-tour-head">' +
          '<span class="zt-tour-kicker"></span>' +
          '<button type="button" class="zt-tour-close" aria-label="跳过引导">×</button>' +
        '</div>' +
        '<h3 id="zt-tour-title" class="zt-tour-title"></h3>' +
        '<p class="zt-tour-desc"></p>' +
        '<div class="zt-tour-tip" hidden>' +
          '<span class="zt-tour-tip-badge">巧思</span>' +
          '<span class="zt-tour-tip-text"></span>' +
        '</div>' +
        '<div class="zt-tour-foot">' +
          '<div class="zt-tour-dots"></div>' +
          '<div class="zt-tour-actions">' +
            '<button type="button" class="zt-tour-btn zt-tour-prev">上一步</button>' +
            '<button type="button" class="zt-tour-btn is-primary zt-tour-next">下一步</button>' +
          '</div>' +
        '</div>' +
        '<div class="zt-tour-kbd">' +
          '<span>← / → 切换 · Esc 停在本页</span>' +
          '<span>Shift+? 重看</span>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);

    ui = {
      root: root,
      svg: root.querySelector(".zt-tour-svg"),
      cutout: root.querySelector("#zt-tour-cutout"),
      ring: root.querySelector(".zt-tour-ring"),
      popover: root.querySelector(".zt-tour-popover"),
      kicker: root.querySelector(".zt-tour-kicker"),
      closeBtn: root.querySelector(".zt-tour-close"),
      title: root.querySelector(".zt-tour-title"),
      desc: root.querySelector(".zt-tour-desc"),
      tip: root.querySelector(".zt-tour-tip"),
      tipText: root.querySelector(".zt-tour-tip-text"),
      dots: root.querySelector(".zt-tour-dots"),
      prevBtn: root.querySelector(".zt-tour-prev"),
      nextBtn: root.querySelector(".zt-tour-next"),
    };

    ui.popover.addEventListener("click", function (e) { e.stopPropagation(); });
    ui.prevBtn.addEventListener("click", function (e) { e.stopPropagation(); controller.go(controller.index - 1); });
    ui.nextBtn.addEventListener("click", function (e) { e.stopPropagation(); controller.next(); });
    ui.closeBtn.addEventListener("click", function (e) { e.stopPropagation(); controller.pendingNextScene = ""; controller.stop(true); });
    ui.svg.addEventListener("click", function () {
      if (Date.now() - controller.openedAt < 340) return;
      controller.pendingNextScene = "";
      controller.stop(true);
    });
    return ui;
  }

  var controller = {
    active: false,
    scene: "",
    steps: [],
    index: 0,
    seen: readSeen(),
    rect: { x: 0, y: 0, w: 0, h: 0 },
    animRaf: 0,
    repositionRaf: 0,
    trackRaf: 0,
    autoTimer: 0,
    scrollTimer: 0,
    openedAt: 0,
    lastBoxSig: "",
    pendingNextScene: "",

    start: function (sceneName, opts) {
      opts = opts || {};
      var targetScene = sceneName || currentScene();
      if (!opts.force && isCoverBlocking()) return false;
      var raw = buildStepsForScene(targetScene);
      var filtered = [];
      for (var i = 0; i < raw.length; i += 1) {
        var step = raw[i];
        if (step.optional && !resolveStepTarget(step)) continue;
        filtered.push(step);
      }
      if (!filtered.length) return false;

      if (this.pendingNextScene === targetScene) {
        this.pendingNextScene = "";
      }

      var nodes = ensureTourUI();
      this.active = true;
      this.scene = targetScene;
      this.steps = filtered;
      this.index = 0;
      this.openedAt = Date.now();
      this.lastBoxSig = "";
      this.rect = { x: window.innerWidth / 2, y: window.innerHeight / 2, w: 0, h: 0 };

      nodes.root.hidden = false;
      nodes.root.classList.add("is-open");
      this.go(0);
      return true;
    },

    stop: function (markSeen) {
      if (!this.active) return;
      if (markSeen && this.scene) {
        this.seen.add(this.scene);
        writeSeen(this.seen);
      }
      this.active = false;
      cancelAnimationFrame(this.animRaf);
      cancelAnimationFrame(this.repositionRaf);
      cancelAnimationFrame(this.trackRaf);
      if (ui) {
        ui.root.classList.remove("is-open");
        var rootRef = ui.root;
        window.setTimeout(function () {
          if (!controller.active) rootRef.hidden = true;
        }, 230);
      }
    },

    next: function () {
      if (!this.active) return;
      if (this.index + 1 >= this.steps.length) {
        var trans = SCENE_TRANSITIONS[this.scene];
        this.stop(true);
        if (trans && trans.next) {
          this.pendingNextScene = trans.next;
          if (typeof trans.go === "function") trans.go();
        } else {
          this.pendingNextScene = "";
        }
        return;
      }
      this.go(this.index + 1);
    },

    go: function (idx) {
      if (!this.active || idx < 0 || idx >= this.steps.length) return;
      this.index = idx;
      cancelAnimationFrame(this.trackRaf);
      window.clearTimeout(this.scrollTimer);
      this.lastBoxSig = "";
      var step = this.steps[idx];
      // 立即更新弹窗文案与进度点，确保连续点击与圆点切换 0ms 响应
      this.renderStep(step);
      var hit = resolveStepTarget(step);
      if (hit && hit.el && this.scene !== "cardtape" && this.scene !== "debate") {
        var r = hit.rect;
        var chrome = document.querySelector(".chrome");
        var inChrome = Boolean(chrome && chrome.contains(hit.el));
        var topSafe = inChrome ? 8 : ((chrome ? Math.ceil(chrome.getBoundingClientRect().bottom) : 72) + 12);
        var out = r.top < topSafe || r.bottom > window.innerHeight - 24;
        if (out && typeof hit.el.scrollIntoView === "function") {
          try {
            hit.el.scrollIntoView({ behavior: "smooth", block: "center" });
          } catch (e) {
            hit.el.scrollIntoView();
          }
          var self = this;
          this.scrollTimer = window.setTimeout(function () {
            if (self.active && self.index === idx) self.position(false);
          }, 300);
        }
      }
    },

    renderStep: function (step) {
      if (!this.active || !ui) return;
      var total = this.steps.length;
      var label = SCENE_LABELS[this.scene] || "知探";
      var stageNum = SCENE_ORDER.indexOf(this.scene) + 1;
      var stagePrefix = stageNum > 0 ? ("第 " + stageNum + "/" + SCENE_ORDER.length + " 站 · ") : "";
      ui.kicker.textContent = stagePrefix + label + " · " + (this.index + 1) + " / " + total;
      ui.title.textContent = step.title;
      ui.desc.textContent = step.desc;
      if (step.tip) {
        ui.tip.hidden = false;
        ui.tipText.textContent = step.tip;
      } else {
        ui.tip.hidden = true;
      }
      ui.prevBtn.hidden = this.index === 0;
      var trans = SCENE_TRANSITIONS[this.scene];
      ui.nextBtn.textContent = this.index === total - 1
        ? (trans ? trans.label : "完成全部引导 ✓")
        : "下一步 →";

      ui.dots.replaceChildren();
      for (var i = 0; i < total; i += 1) {
        (function (stepIdx) {
          var dot = document.createElement("button");
          dot.type = "button";
          dot.className = "zt-tour-dot" + (stepIdx === controller.index ? " is-active" : "");
          dot.setAttribute("aria-label", "第 " + (stepIdx + 1) + " 步");
          dot.addEventListener("click", function () { controller.go(stepIdx); });
          ui.dots.appendChild(dot);
        })(i);
      }

      this.position(false);

      if (step.liveTrack) {
        var track = function () {
          if (!controller.active || controller.steps[controller.index] !== step) return;
          controller.position(true, true);
          controller.trackRaf = requestAnimationFrame(track);
        };
        this.trackRaf = requestAnimationFrame(track);
      }
    },

    schedulePosition: function () {
      if (!this.active) return;
      cancelAnimationFrame(this.repositionRaf);
      this.repositionRaf = requestAnimationFrame(function () {
        controller.position(true);
      });
    },

    position: function (instant, onlyIfMoved) {
      if (!this.active || !ui) return;
      var step = this.steps[this.index];
      var hit = resolveStepTarget(step);
      var pad = typeof step.pad === "number" ? step.pad : 9;
      var isArcade = document.documentElement.getAttribute("data-theme") === "arcade"
        && document.documentElement.getAttribute("data-surface") === "app";
      var rx = isArcade ? 0 : (document.documentElement.getAttribute("data-surface") === "zhihu" ? 10 : 12);

      var box;
      var hasTarget = Boolean(hit && hit.rect && hit.rect.width > 1 && hit.rect.height > 1);
      if (hasTarget) {
        var r = hit.rect;
        var chrome = document.querySelector(".chrome");
        var inChrome = Boolean(chrome && hit.el && chrome.contains(hit.el));
        var isOverlay = this.scene === "debate" || this.scene === "cardtape";
        var minTop = (inChrome || isOverlay || !chrome) ? 8 : Math.max(8, Math.ceil(chrome.getBoundingClientRect().bottom) + 6);
        var x = Math.max(8, r.left - pad);
        var y = Math.max(minTop, r.top - pad);
        var right = Math.min(window.innerWidth - 8, r.right + pad);
        var bottom = Math.min(window.innerHeight - 8, r.bottom + pad);
        box = { x: x, y: y, w: Math.max(0, right - x), h: Math.max(0, bottom - y) };
      } else {
        box = { x: window.innerWidth / 2, y: window.innerHeight / 2, w: 0, h: 0 };
      }

      var sig = Math.round(box.x) + "," + Math.round(box.y) + "," + Math.round(box.w) + "," + Math.round(box.h);
      if (onlyIfMoved && sig === this.lastBoxSig) return;
      this.lastBoxSig = sig;

      ui.ring.classList.toggle("is-instant", Boolean(instant));
      ui.popover.classList.toggle("is-instant", Boolean(instant));
      ui.ring.style.display = hasTarget ? "block" : "none";
      ui.ring.style.left = box.x + "px";
      ui.ring.style.top = box.y + "px";
      ui.ring.style.width = box.w + "px";
      ui.ring.style.height = box.h + "px";

      this.animateCutout(box, rx, Boolean(instant));
      this.placePopover(box, hasTarget);
    },

    animateCutout: function (to, rx, instant) {
      cancelAnimationFrame(this.animRaf);
      ui.cutout.setAttribute("rx", String(rx));
      ui.cutout.setAttribute("ry", String(rx));
      if (instant) {
        this.rect = { x: to.x, y: to.y, w: to.w, h: to.h };
        this.applyCutout(to);
        return;
      }
      var from = { x: this.rect.x, y: this.rect.y, w: this.rect.w, h: this.rect.h };
      var start = performance.now();
      var tick = function (now) {
        var p = Math.min(1, (now - start) / 270);
        var ease = 1 - Math.pow(1 - p, 3);
        var cur = {
          x: from.x + (to.x - from.x) * ease,
          y: from.y + (to.y - from.y) * ease,
          w: from.w + (to.w - from.w) * ease,
          h: from.h + (to.h - from.h) * ease,
        };
        controller.rect = cur;
        controller.applyCutout(cur);
        if (p < 1 && controller.active) controller.animRaf = requestAnimationFrame(tick);
      };
      this.animRaf = requestAnimationFrame(tick);
    },

    applyCutout: function (b) {
      ui.cutout.setAttribute("x", String(b.x));
      ui.cutout.setAttribute("y", String(b.y));
      ui.cutout.setAttribute("width", String(Math.max(0, b.w)));
      ui.cutout.setAttribute("height", String(Math.max(0, b.h)));
    },

    placePopover: function (box, hasTarget) {
      var pop = ui.popover;
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var margin = 14;
      var gap = 16;
      var pw = pop.offsetWidth || 360;
      var ph = pop.offsetHeight || 220;

      if (!hasTarget) {
        pop.dataset.place = "center";
        pop.style.left = Math.max(margin, (vw - pw) / 2) + "px";
        pop.style.top = Math.max(margin, (vh - ph) / 2) + "px";
        return;
      }

      var sb = vh - (box.y + box.h) - margin;
      var st = box.y - margin;
      var sr = vw - (box.x + box.w) - margin;
      var sl = box.x - margin;

      var place = "bottom";
      if (sb >= ph + gap) place = "bottom";
      else if (st >= ph + gap) place = "top";
      else if (sr >= pw + gap) place = "right";
      else if (sl >= pw + gap) place = "left";
      else {
        var opts = [["bottom", sb], ["top", st], ["right", sr], ["left", sl]];
        opts.sort(function (a, b) { return b[1] - a[1]; });
        place = opts[0][0];
      }

      var cx = box.x + box.w / 2;
      var cy = box.y + box.h / 2;
      var left = margin;
      var top = margin;

      if (place === "bottom") {
        left = Math.min(Math.max(margin, cx - pw / 2), vw - pw - margin);
        top = Math.min(box.y + box.h + gap, vh - ph - margin);
        pop.style.setProperty("--zt-arrow-x", Math.min(Math.max(20, cx - left - 6), pw - 30) + "px");
      } else if (place === "top") {
        left = Math.min(Math.max(margin, cx - pw / 2), vw - pw - margin);
        top = Math.max(margin, box.y - ph - gap);
        pop.style.setProperty("--zt-arrow-x", Math.min(Math.max(20, cx - left - 6), pw - 30) + "px");
      } else if (place === "right") {
        left = Math.min(box.x + box.w + gap, vw - pw - margin);
        top = Math.min(Math.max(margin, cy - ph / 2), vh - ph - margin);
        pop.style.setProperty("--zt-arrow-y", Math.min(Math.max(20, cy - top - 6), ph - 30) + "px");
      } else {
        left = Math.max(margin, box.x - pw - gap);
        top = Math.min(Math.max(margin, cy - ph / 2), vh - ph - margin);
        pop.style.setProperty("--zt-arrow-y", Math.min(Math.max(20, cy - top - 6), ph - 30) + "px");
      }

      pop.dataset.place = place;
      pop.style.left = left + "px";
      pop.style.top = top + "px";
    },

    scheduleAuto: function (delayMs) {
      window.clearTimeout(this.autoTimer);
      var scene = currentScene();
      if (this.active && this.scene !== scene) {
        this.stop(false);
      }
      var isChained = Boolean(this.pendingNextScene && this.pendingNextScene === scene);
      if ((!isChained && this.seen.has(scene)) || isCoverBlocking()) return;
      var wait = typeof delayMs === "number"
        ? delayMs
        : (scene === "cardtape" ? 860 : (scene === "debate" ? 780 : (scene === "hut" || scene === "account" ? 680 : 560)));
      this.autoTimer = window.setTimeout(function () {
        var nowScene = currentScene();
        var chainedNow = Boolean(controller.pendingNextScene && controller.pendingNextScene === nowScene);
        if (nowScene !== scene || controller.active || (!chainedNow && controller.seen.has(nowScene)) || isCoverBlocking()) return;
        // 辩驳舞台刚打开时可能还在拉取数据，等主界面元素就绪再弹出
        if (nowScene === "debate") {
          var dm = document.getElementById("debate-modal");
          var ready = dm && dm.querySelector(".ds-fuse-stage, .ds-chat-members, .ds-hp-row, .dm-next, .dm-ctl");
          if (!ready) {
            controller.scheduleAuto(420);
            return;
          }
        }
        controller.start(nowScene, { force: chainedNow });
      }, wait);
    },
  };

  // 在原有折叠的桌宠右键菜单（#pet-menu）里无缝追加重看与重置入口，零改动页面可视 UI
  function wirePetMenu() {
    var menu = document.getElementById("pet-menu");
    if (!menu || menu.querySelector('button[data-act="tour-replay"]')) return;
    var anchor = menu.querySelector(".pet-menu-build");
    var liReplay = document.createElement("li");
    liReplay.innerHTML = '<button type="button" role="menuitem" data-act="tour-replay">重看本页新手引导</button>';
    var liReset = document.createElement("li");
    liReset.innerHTML = '<button type="button" role="menuitem" data-act="tour-reset">重置全部新手引导</button>';
    if (anchor) {
      menu.insertBefore(liReplay, anchor);
      menu.insertBefore(liReset, anchor);
    } else {
      menu.append(liReplay, liReset);
    }
    menu.addEventListener("click", function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('button[data-act]') : null;
      if (!btn) return;
      var act = btn.dataset.act;
      if (act === "tour-replay") {
        window.setTimeout(function () { controller.start(currentScene(), { force: true }); }, 60);
      } else if (act === "tour-reset") {
        controller.seen.clear();
        writeSeen(controller.seen);
        try { localStorage.removeItem("zhtan-cover-seen-v2"); } catch (e) {}
        window.setTimeout(function () { controller.start(currentScene(), { force: true }); }, 60);
      }
    });
    // 入口页 syncPetMenuItems 会隐藏非 enter/replay 项，打开菜单时保持「重看本页新手引导」可见
    var menuObs = new MutationObserver(function () {
      if (!menu.classList.contains("hidden")) {
        liReplay.hidden = false;
        liReset.hidden = false;
      }
    });
    menuObs.observe(menu, { attributes: true, attributeFilter: ["class"] });
  }

  // 监听视图、浮层与封皮切换，零修改原版跳转逻辑
  function observeLifecycle() {
    var lastScene = currentScene();
    var onStateChange = function () {
      var nextScene = currentScene();
      if (nextScene !== lastScene) {
        lastScene = nextScene;
        if (controller.active) controller.stop(false);
        controller.scheduleAuto();
      } else if (!isCoverBlocking() && !controller.active && (!controller.seen.has(nextScene) || controller.pendingNextScene === nextScene)) {
        controller.scheduleAuto(520);
      }
    };

    var bodyObs = new MutationObserver(onStateChange);
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ["data-view"] });

    var htmlObs = new MutationObserver(function () {
      if (controller.active) controller.schedulePosition();
      onStateChange();
    });
    htmlObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-cover", "data-theme", "data-surface"],
    });

    var watchModal = function (el, attrs) {
      if (!el) return;
      var obs = new MutationObserver(onStateChange);
      obs.observe(el, { attributes: true, attributeFilter: attrs });
    };
    watchModal(document.getElementById("debate-modal"), ["hidden", "class"]);
    watchModal(document.getElementById("ct-layer"), ["class"]);
    watchModal(document.getElementById("zhtan-cover"), ["hidden", "class"]);

    window.addEventListener("resize", function () { controller.schedulePosition(); }, { passive: true });
    window.addEventListener("scroll", function () { controller.schedulePosition(); }, { passive: true });

    // 捕获阶段拦截键盘：按 Esc 时只关闭聚光灯，不会误关底下的辩驳窗、卡带层或工作台
    window.addEventListener("keydown", function (event) {
      if (controller.active) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopImmediatePropagation();
          controller.pendingNextScene = "";
          controller.stop(true);
        } else if (event.key === "ArrowRight" || event.key === "Enter") {
          event.preventDefault();
          event.stopImmediatePropagation();
          controller.next();
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          event.stopImmediatePropagation();
          controller.go(controller.index - 1);
        }
        return;
      }
      // Shift + ? 随时重看当前页新手引导（非输入态）
      var tag = event.target && event.target.tagName;
      var editing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (event.target && event.target.isContentEditable);
      if (!editing && event.key === "?" && event.shiftKey) {
        event.preventDefault();
        controller.start(currentScene(), { force: true });
      }
    }, true);
  }

  window.ZhitanTour = {
    start: function (scene) { return controller.start(scene || currentScene(), { force: true }); },
    replay: function () { return controller.start(currentScene(), { force: true }); },
    stop: function () { controller.stop(false); },
    reset: function () {
      controller.seen.clear();
      writeSeen(controller.seen);
      try { localStorage.removeItem("zhtan-cover-seen-v2"); } catch (e) {}
    },
    currentScene: currentScene,
    seen: function () { return Array.from(controller.seen); },
  };

  function boot() {
    wirePetMenu();
    observeLifecycle();
    controller.scheduleAuto(680);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
