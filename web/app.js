const THEME_KEY = "zhihu-knowledge-display-mode";
const VIEW_MS = 420;
const ARCADE_READ_MS = 520;
const ARCADE_READ_RECENT_MS = 8000;
const GENERAL_TAGS = ["事实与进展", "原因分析", "方法建议", "不同看法"];
const SORTS = [
  { id: "mixed", label: "综合" },
  { id: "votes", label: "按赞同" },
  { id: "time", label: "按时间" },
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
  results: "要不要换一条看看？",
  workbench: "左边是原帖，右边是工作台。",
  account: "去左边切换显示模式。",
};
const PET_WORKBENCH_SLOTS = {
  portrait: "portrait-slot",
  author: "author-slot",
  debate: "debate-slot",
  fav: "fav-slot",
};
const DRAG_THRESHOLD = 8;
const PET_PAD = 8;
const PET_HOME_RIGHT = 18;
const PET_HOME_BOTTOM = 12;
const FALL_GRAVITY = 360;
const FALL_VY0 = 22;
const FALL_VY_MAX = 240;

const state = {
  query: "手里有 50 万，要不要辞职去开店？",
  note: "以下为示意问答，仅供联调界面和分身绑定来源，不是真实爬取的全文。",
  posts: [],
  contrasts: [],
  topics: [],
  topicId: "",
  topicKind: "",
  filterPlan: null,
  selectedTags: new Set(),
  sort: "mixed",
  preferLived: false,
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
let flashTimer = 0;
let slotFlashTimer = 0;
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

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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
  return Date.parse(post.editTime || post.createTime || "") || 0;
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
  const next = mode === "arcade" ? "arcade" : "warm";
  state.theme = next;
  if (document.documentElement.dataset.surface !== "zhihu") {
    document.documentElement.setAttribute("data-theme", next);
  }
  if (persist !== false) localStorage.setItem(THEME_KEY, next);
  const label = next === "arcade" ? "街机复古" : "简约温馨";
  const rail = $("rail-mode-label");
  if (rail) rail.textContent = label;
  document.querySelectorAll(".mode-pick").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.mode === next ? "true" : "false");
  });
  syncArcadeDecor();
  drawFox(pet.pose || "idle");
  if (next !== "arcade" && arcadeReadPending) finishArcadeRead(true);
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
  document.documentElement.dataset.surface = surface;
  document.body.dataset.view = view;
  if (surface === "zhihu") {
    document.documentElement.setAttribute("data-theme", "warm");
    $("search-submit").textContent = "搜索";
  } else {
    document.documentElement.setAttribute("data-theme", state.theme);
    $("search-submit").textContent = "筛选";
  }
  syncArcadeDecor();
  syncChromeHeight();
  drawFox(pet.pose || "idle");
}

function syncChromeHeight() {
  const chrome = document.querySelector(".chrome");
  if (!chrome) return;
  const h = Math.ceil(chrome.getBoundingClientRect().height);
  if (h > 0) document.documentElement.style.setProperty("--chrome-height", `${h}px`);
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
  if (pet.mode === "goHome" && pet.sad) {
    el.classList.add("hidden");
    return;
  }
  el.classList.remove("hidden");
}

function bubbleForView(name) {
  return BUBBLE_TEXT[name] || BUBBLE_TEXT.entry;
}

function showView(name) {
  if (name === state.view) {
    setSurface(name);
    return;
  }
  const next = document.querySelector(`.view[data-view="${name}"]`);
  const prev = document.querySelector(`.view[data-view="${state.view}"]`);
  if (!next) return;

  if (prev) {
    prev.classList.remove("is-active");
    prev.classList.add("is-leaving");
  }
  next.classList.add("is-active");
  next.classList.remove("is-leaving");
  state.view = name;
  setSurface(name);
  setBubble(bubbleForView(name));
  closePetMenu();
  closePetMood();
  onPetViewChange(name);
  document.querySelectorAll(".view").forEach((el) => {
    el.inert = el.dataset.view !== name;
  });

  clearTimeout(viewTimer);
  viewTimer = window.setTimeout(() => {
    document.querySelectorAll(".view.is-leaving").forEach((el) => {
      el.classList.remove("is-leaving");
    });
  }, VIEW_MS);
}

function applySearchQuery(raw) {
  const typed = String(raw == null ? "" : raw).trim();
  const current = String(state.query || "").trim();
  const next = typed || current;
  if (!next) return;
  const topic = (state.topics || []).find((item) => String(item.query || "").trim() === next);
  if (topic) {
    if (topic.id !== state.topicId || next !== current) applyTopic(topic.id);
    else {
      renderEntry();
      renderResults();
    }
    return;
  }
  state.query = next;
  if (next !== current) {
    state.selectedTags.clear();
    state.preferLived = false;
  }
  renderEntry();
  renderResults();
}

function enterZhiTan() {
  const input = $("search-input");
  applySearchQuery(input ? input.value : state.query);
  showView("results");
}

function openOriginal(url, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  window.open(url, "_blank", "noopener,noreferrer");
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
  state.topicId = topic.id;
  state.topicKind = topic.kind || "";
  state.query = topic.query || state.query;
  state.note = topic.note || state.note;
  state.filterPlan = topic.filterPlan || null;
  state.posts = Array.isArray(topic.posts) ? topic.posts : [];
  state.contrasts = Array.isArray(topic.contrasts) ? topic.contrasts : [];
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

function visiblePosts() {
  let list = state.posts.slice();
  if (state.selectedTags.size) {
    list = list.filter((post) => (post.tags || []).some((tag) => state.selectedTags.has(tag)));
  }
  if (state.sort === "votes") {
    list.sort((a, b) => (b.voteUpCount || 0) - (a.voteUpCount || 0));
  } else if (state.sort === "time") {
    list.sort((a, b) => postTime(b) - postTime(a));
  } else {
    list.sort((a, b) => mixedScore(b) - mixedScore(a));
  }
  return list;
}

function toggleTag(tag) {
  const allowed = new Set(visibleFilterLayers().all);
  if (!allowed.has(tag)) return;
  if (state.selectedTags.has(tag)) state.selectedTags.delete(tag);
  else state.selectedTags.add(tag);
  renderResults();
}

function renderEntry() {
  $("entry-query").textContent = state.query;
  $("search-input").value = state.query;
  const hits = $("entry-hits");
  hits.innerHTML = state.posts
    .map((post) => {
      const letter = String(post.authorName || "示").slice(-1);
      const color = avatarColor(post.authorName);
      return `
      <article class="zhihu-card">
        <div class="zhihu-author">
          <span class="zhihu-avatar" style="background:${color}">${escapeHtml(letter)}</span>
          <span>${escapeHtml(post.authorName)}</span>
        </div>
        <p class="zhihu-excerpt">${escapeHtml(post.summary)}</p>
        <p class="zhihu-meta">${formatCount(post.voteUpCount)} 赞同 · ${formatCount(post.commentCount)} 条评论</p>
      </article>`;
    })
    .join("");
}

function renderTagButtons(tags) {
  return tags
    .map((tag) => {
      const on = state.selectedTags.has(tag);
      return `<button type="button" class="bubble" data-tag="${escapeHtml(tag)}" aria-pressed="${on}">${escapeHtml(tag)}</button>`;
    })
    .join("");
}

function renderDemoTopics() {
  const box = $("demo-topics");
  if (!box) return;
  const topics = state.topics || [];
  if (topics.length < 2) {
    box.innerHTML = "";
    box.hidden = true;
    box.classList.add("hidden");
    return;
  }
  box.hidden = false;
  box.classList.remove("hidden");
  box.innerHTML = `<p class="demo-topics-label">示意问题</p>${topics
    .map((topic) => {
      const on = topic.id === state.topicId;
      return `<button type="button" class="demo-topic" data-id="${escapeHtml(topic.id)}" aria-pressed="${on}">${escapeHtml(topic.query)}</button>`;
    })
    .join("")}`;
  box.querySelectorAll(".demo-topic").forEach((btn) => {
    btn.addEventListener("click", () => applyTopic(btn.dataset.id));
  });
}

function renderFilters() {
  const layers = visibleFilterLayers();
  const allowed = new Set(layers.all);
  [...state.selectedTags].forEach((tag) => {
    if (!allowed.has(tag)) state.selectedTags.delete(tag);
  });
  const tagBox = $("tag-filters");
  const parts = [];
  if (layers.general.length) {
    parts.push(`<div class="bubble-row tag-layer" data-layer="general">${renderTagButtons(layers.general)}</div>`);
  }
  if (layers.extra.length) {
    parts.push(`<div class="bubble-row tag-layer" data-layer="extra">${renderTagButtons(layers.extra)}</div>`);
  }
  tagBox.innerHTML = parts.join("");
  tagBox.classList.toggle("is-empty", !parts.length);
  tagBox.querySelectorAll(".bubble").forEach((btn) => {
    btn.addEventListener("click", () => toggleTag(btn.dataset.tag));
  });

  const sortBox = $("sort-options");
  sortBox.innerHTML = SORTS.map((item) => {
    const on = state.sort === item.id;
    return `<button type="button" class="chip" data-sort="${item.id}" aria-pressed="${on}">${item.label}</button>`;
  }).join("");
  sortBox.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sort = btn.dataset.sort;
      renderResults();
    });
  });

  const livedBox = $("lived-toggle");
  if (livedBox) {
    if (topicHasLivedSignal()) {
      livedBox.innerHTML = `<button type="button" class="chip" data-lived="1" aria-pressed="${state.preferLived}">更像真实经历</button>`;
      livedBox.querySelector("button").addEventListener("click", () => {
        state.preferLived = !state.preferLived;
        renderResults();
      });
    } else {
      livedBox.innerHTML = "";
    }
  }
}

function renderCards() {
  const list = $("result-list");
  const posts = visiblePosts();
  $("empty-filter").classList.toggle("hidden", posts.length > 0);
  list.innerHTML = posts
    .map((post) => {
      const allowed = new Set(visibleFilterLayers().all);
      const tags = (post.tags || [])
        .filter((tag) => allowed.has(tag))
        .map((tag) => {
          const on = state.selectedTags.has(tag);
          return `<button type="button" class="bubble" data-tag="${escapeHtml(tag)}" aria-pressed="${on}">${escapeHtml(tag)}</button>`;
        })
        .join("");
      const when = formatDate(post.editTime || post.createTime);
      return `
        <article class="post-preview" id="post-${escapeHtml(post.contentId)}" data-id="${escapeHtml(post.contentId)}">
          <h3>${escapeHtml(post.title)}</h3>
          <p class="summary">${escapeHtml(post.summary)}</p>
          <p class="post-meta">${escapeHtml(post.authorName)} · ${formatCount(post.voteUpCount)} 赞同 · ${formatCount(post.commentCount)} 评论${when ? ` · ${when}` : ""}</p>
          <p class="post-tags">${tags}</p>
          <a class="open-origin" href="${escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer">打开原帖</a>
        </article>`;
    })
    .join("");

  list.querySelectorAll(".post-preview").forEach((card) => {
    const post = state.posts.find((item) => item.contentId === card.dataset.id);
    card.addEventListener("click", () => openWorkbench(post));
  });
  list.querySelectorAll(".open-origin").forEach((link) => {
    link.addEventListener("click", (event) => event.stopPropagation());
  });
  list.querySelectorAll(".post-tags .bubble").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleTag(btn.dataset.tag);
    });
  });
}

function renderContrast() {
  const box = $("contrast-sides");
  const byId = Object.fromEntries(state.posts.map((post) => [post.contentId, post]));
  box.innerHTML = state.contrasts
    .map((side) => {
      const sources = (side.sourceIds || [])
        .map((id) => byId[id])
        .filter(Boolean)
        .map((post) => {
          const snippet = post.summary.length > 42 ? `${post.summary.slice(0, 42)}…` : post.summary;
          return `
            <button type="button" class="source-btn" data-id="${escapeHtml(post.contentId)}">
              ${escapeHtml(post.authorName)}
              <small>${escapeHtml(snippet)}</small>
            </button>`;
        })
        .join("");
      return `
        <div class="contrast-side">
          <h3>${escapeHtml(side.label)}</h3>
          ${sources}
        </div>`;
    })
    .join("");

  box.querySelectorAll(".source-btn").forEach((btn) => {
    btn.addEventListener("click", () => highlightPost(btn.dataset.id));
  });
}

function highlightPost(contentId) {
  if (!$(`post-${contentId}`)) {
    state.selectedTags.clear();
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
  $("results-query").textContent = state.query;
  $("sample-note").textContent = state.note;
  renderDemoTopics();
  renderFilters();
  renderCards();
  renderContrast();
  applyTheme(state.theme, false);
  syncArcadeDecor();
}

function fillWorkbench(post) {
  $("post-card").innerHTML = `
    <h2>${escapeHtml(post.title)}</h2>
    <p>${escapeHtml(post.summary)}</p>
    <p><strong>${escapeHtml(post.authorName)}</strong></p>
    <p><a class="open-origin" href="${escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer">打开原帖</a></p>
    <p class="hint">示意数据 · ${escapeHtml(post.contentId)}</p>
  `;
  $("post-card").querySelector(".open-origin").addEventListener("click", (event) => {
    openOriginal(post.url, event);
  });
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

function openWorkbench(post) {
  if (!post) return;
  fillWorkbench(post);
  const id = String(post.contentId || "");
  const recent = id && id === arcadeReadPostId && Date.now() - arcadeReadAt < ARCADE_READ_RECENT_MS;
  arcadeReadPostId = id;
  arcadeReadAt = Date.now();
  if (!wantsArcadeReadFx() || state.view !== "results" || recent) {
    finishArcadeRead(false);
    showView("workbench");
    return;
  }
  arcadeReadPending = true;
  playArcadeRead();
}

function openConnectDialog() {
  $("connect-dialog").classList.remove("hidden");
  $("connect-dialog-close").focus();
}

function closeConnectDialog() {
  $("connect-dialog").classList.add("hidden");
}

function wantsArcadeFoxOutline() {
  const root = document.documentElement;
  return root.getAttribute("data-theme") === "arcade" && root.dataset.surface === "app";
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
}

function clampPet(x, y) {
  const { w, h } = petSize();
  return {
    x: Math.min(Math.max(PET_PAD, x), Math.max(PET_PAD, window.innerWidth - w - PET_PAD)),
    y: Math.min(Math.max(PET_PAD, y), Math.max(PET_PAD, window.innerHeight - h - PET_PAD)),
  };
}

function setPetPos(x, y) {
  const el = $("pet");
  const next = clampPet(x, y);
  el.style.left = `${next.x}px`;
  el.style.top = `${next.y}px`;
  el.style.right = "auto";
  el.style.bottom = "auto";
  pet.x = next.x;
  pet.y = next.y;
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

function openWorkbenchSlot(key) {
  const id = PET_WORKBENCH_SLOTS[key];
  if (!id) return;
  closePetMood();
  closePetMenu();
  const reveal = () => {
    const slot = $(id);
    if (!slot) return;
    slot.scrollIntoView({ behavior: "smooth", block: "center" });
    flashWorkbenchSlot(slot);
  };
  if (state.view === "workbench") {
    reveal();
    return;
  }
  showView("workbench");
  window.setTimeout(reveal, VIEW_MS);
}

function openPetMenu() {
  closePetMood();
  interruptPet("menu");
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

function settleIdle(ts, delay) {
  pet.mode = "idle";
  pet.sad = false;
  syncPetClass();
  drawFox(restPose());
  if (!isPetMoodOpen()) setBubble(bubbleForView(state.view));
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

function stepToward(tx, ty, speed, ts) {
  ensurePetXY();
  const dx = tx - pet.x;
  const dy = ty - pet.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= speed) {
    setPetPos(tx, ty);
    return true;
  }
  if (dx < -1) pet.flip = true;
  else if (dx > 1) pet.flip = false;
  setPetPos(pet.x + (dx / dist) * speed, pet.y + (dy / dist) * speed);
  if (ts - pet.walkAt > 110) {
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

function applyMood(name) {
  if (!MOODS.includes(name)) return;
  pet.mood = name;
  document.querySelectorAll("#pet-mood [data-mood]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.mood === name ? "true" : "false");
  });
  if (pet.mode === "idle" || pet.mode === "stare" || pet.mode === "react") {
    drawFox(name);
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
    enterZhiTan();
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
  drawFox(pet.mood === "sleep" ? "sleep" : Math.random() < 0.5 ? "blink" : "nod");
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
  const stepMs = pet.sad ? 108 : 64;
  const stepPx = pet.sad ? 5.2 : 8.4;
  const takeStep = pet.stepAcc >= stepMs;
  if (takeStep) pet.stepAcc = 0;

  if (pet.mode === "goHome") {
    if (takeStep) {
      const arrived = stepToward(pet.tx, pet.ty, stepPx, ts);
      if (arrived) {
        const home = homePos();
        setPetPos(home.x, home.y);
        settleIdle(ts);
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
    if (takeStep) {
      const t = followTarget();
      if (t) stepToward(t.x, t.y, 5.6, ts);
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
  if (isPetMoodOpen()) closePetMood();
  else openPetMood();
}

function onBubbleClick() {
  if (state.view === "entry") {
    enterZhiTan();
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
    closePetMenu();
    closePetMood();
    onBubbleClick();
  });

  $("pet-mood").addEventListener("click", (event) => {
    event.stopPropagation();
    const slotBtn = event.target.closest("[data-slot]");
    if (slotBtn) {
      openWorkbenchSlot(slotBtn.dataset.slot);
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
    if (act === "enter") enterZhiTan();
    else if (act === "replay") showView("entry");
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
    setPetPos(pet.x, pet.y);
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

function bindChrome() {
  syncChromeHeight();
  $("brand").addEventListener("click", (event) => {
    event.preventDefault();
    if (state.view === "entry") enterZhiTan();
    else showView("results");
  });
  $("nav-account").addEventListener("click", () => showView("account"));
  $("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    enterZhiTan();
  });
  $("enter-from-zhihu").addEventListener("click", () => enterZhiTan());
  document.querySelectorAll(".js-back-results").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      showView("results");
    });
  });
  $("replay-entry").addEventListener("click", () => showView("entry"));
  document.querySelectorAll(".js-connect-zhihu").forEach((btn) => {
    btn.addEventListener("click", openConnectDialog);
  });
  $("connect-dialog-close").addEventListener("click", closeConnectDialog);
  $("connect-dialog").addEventListener("click", (event) => {
    if (event.target === $("connect-dialog")) closeConnectDialog();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (isArcadeReadPlaying()) {
        skipArcadeRead();
        return;
      }
      closeConnectDialog();
      closePetMenu();
      closePetMood();
    }
  });
  const arcadeRead = $("arcade-read");
  if (arcadeRead) arcadeRead.addEventListener("click", skipArcadeRead);
  document.querySelectorAll(".mode-pick").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.mode, true));
  });
}

async function loadSamples() {
  const res = await fetch("../data/sample-posts.json");
  if (!res.ok) throw new Error("sample-posts.json 读取失败");
  const data = await res.json();
  state.topics = normalizeTopics(data);
  applyTopic(state.topics[0]?.id, { render: false });
}

async function init() {
  const saved = localStorage.getItem(THEME_KEY);
  state.theme = saved === "arcade" ? "arcade" : "warm";
  setSurface("entry");
  document.querySelectorAll(".view").forEach((el) => {
    el.inert = el.dataset.view !== "entry";
  });
  bindChrome();
  bindPet();
  try {
    await loadSamples();
  } catch (err) {
    $("entry-note").classList.remove("hidden");
    $("entry-note").textContent =
      "示意数据需要通过本地网页服务打开（项目根目录）。当前未能读取 data/sample-posts.json。";
    console.error(err);
    return;
  }
  renderEntry();
  renderResults();
  if (location.hash === "#results") showView("results");
  else if (location.hash === "#account") showView("account");
}

init();
