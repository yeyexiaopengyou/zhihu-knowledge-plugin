const THEME_KEY = "zhihu-knowledge-display-mode";
const VIEW_MS = 420;
const FILTER_TAGS = ["个人经历", "风险计算", "说法不同"];
const SORTS = [
  { id: "mixed", label: "综合" },
  { id: "votes", label: "按赞同" },
  { id: "time", label: "按时间" },
];
const AVATAR_COLORS = ["#1772f6", "#e6a23c", "#67c23a", "#f56c6c", "#9b59b6", "#13c2c2"];
const FOX_SCALE = 5;
const FOX_PALETTE = {
  ".": null,
  o: "#2de2ff",
  m: "#ff3d9a",
  w: "#fff3d6",
  s: "#e2c496",
  e: "#ff7a45",
  n: "#141828",
  c: "#ffb7a3",
  y: "#ffffff",
  t: "#ffe566",
};
const FOX_POSES = {
  idle: [
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwo.owo.",
    ".....oooowwwooooo.owwwo.",
    ".........ww......owttwo.",
    "........o..o.....owttwo.",
    "........o..o......oooo..",
    "........................",
    "........................",
  ],
  blink: [
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwwwwwwwwwwwo....",
    "....owwwwwnwwwnwwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwo.owo.",
    ".....oooowwwooooo.owwwo.",
    ".........ww......owttwo.",
    "........o..o.....owttwo.",
    "........o..o......oooo..",
    "........................",
    "........................",
  ],
  nod: [
    "........................",
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwo.owo.",
    ".....oooowwwooooo.owwwo.",
    ".........ww......owttwo.",
    "........o..o.....owttwo.",
    "........o..o......oooo..",
    "........................",
    "........................",
  ],
  ear: [
    ".....oo..........oo.....",
    "....oeoo........ooeo....",
    "...oeeeoo......ooeeeo...",
    "...oeeeewo....oweeeeo...",
    "....oowwwwoooowwweeoo...",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwo.owo.",
    ".....oooowwwooooo.owwwo.",
    ".........ww......owttwo.",
    "........o..o.....owttwo.",
    "........o..o......oooo..",
    "........................",
    "........................",
  ],
  held: [
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "....owwwwwwwwwwwwwoo....",
    ".....ooo....oooo..owo...",
    "......o......o...owwwo..",
    "......o......o..owttwo..",
    "......n......n..owttwo..",
    "......n......n...oooo...",
    "........................",
    "........................",
  ],
  land: [
    "........................",
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwwwwwwwo.....",
    "....oowsswwwwwwsswoo....",
    "...owwwwsswwwwsswwwwo...",
    "..owwwwwwwwwwwwwwwwwo...",
    "..owwwwwwwwwwwwwwwwwo.o.",
    "...owwwwwwwwwwwwwwoowwo.",
    "....ooooowwwoooooowttwo.",
    "........o..o.....owttwo.",
    ".......oo..oo.....oooo..",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
  tumble: [
    "........................",
    ".....oo..........oo.....",
    "....oeoo........ooeo....",
    "...oeeeoo......ooeeeo...",
    "...oeeeewo....oweeeeo...",
    "....oowwwwoooowwweeoo...",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwwwwwwwwwwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "....oowsswwwwwwsswoo....",
    "...owwwwsswwwwsswwwwo...",
    "..owwwwwwwwwwwwwwwwwo...",
    "..owwwwwwwwwwwwwwwwwo...",
    "...ooooowwwwwwooowowo...",
    "......o.wwww.o.owttwo...",
    ".....o.......o.owttwo...",
    "....oo.......oo.oooo....",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
  rubHead: [
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo.s..",
    "....owwwwwwnnnwwwwwoso..",
    "....owwcwwwwnwwwcwwso...",
    ".....owwwwwwnwwwwwso....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "....owwwwwwwwwwwwwo.....",
    ".....oooowwwooooo.......",
    ".........ww.............",
    "........o..o............",
    "........o..o............",
    "........................",
    "........................",
  ],
  rubArm: [
    "........................",
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    "....ssowsswwwwsswoo.....",
    "...s.owwwsswwwwsswwo....",
    "...s.owwwwwwwwwwwwwo....",
    "....s.wwwwwwwwwwwwwo....",
    ".....oooowwwooooo.......",
    ".........ww.............",
    "........o..o............",
    "........o..o............",
    "........................",
    "........................",
    "........................",
  ],
  runA: [
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwoowo..",
    ".....oooowwwooooowttwo..",
    "........o.ww.o..owttwo..",
    ".......o......o..oooo...",
    "......o.................",
    "........................",
    "........................",
    "........................",
  ],
  runB: [
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwoowo..",
    ".....oooowwwooooowttwo..",
    "......o...ww....owttwo..",
    ".....o....o..o...oooo...",
    "...........o............",
    "........................",
    "........................",
    "........................",
  ],
  sadRunA: [
    "........................",
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwoowo..",
    ".....oooowwwooooowttwo..",
    ".........ww.o...owttwo..",
    "........o....o...oooo...",
    ".......o................",
    "........................",
    "........................",
    "........................",
  ],
  sadRunB: [
    "........................",
    ".......oo......oo.......",
    "......oeoo....ooeo......",
    ".....oeeeoo..ooeeeo.....",
    ".....oeeeewooweeeeo.....",
    "......oowwwwwwweeoo.....",
    ".....oowwwwwwwwwwwoo....",
    "....owwwwynwwwnywwwo....",
    "....owwwwwnwwwwnwwwo....",
    "....owwwwwwnnnwwwwwo....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo.o.",
    "....owwwwwwwwwwwwwoowo..",
    ".....oooowwwooooowttwo..",
    "......o...ww....owttwo..",
    ".....o......o....oooo...",
    "............o...........",
    "........................",
    "........................",
    "........................",
  ],
  peek: [
    ".....oo..........oo.....",
    "....oeoo........ooeo....",
    "...oeeeoo......ooeeeo...",
    "...oeeeewo....oweeeeo...",
    "....oowwwwoooowwweeoo...",
    ".....oowwwwwwwwwwwoo....",
    "....owwwynwwwwnywwwo....",
    "....owwwwnwwwwwnwwwo....",
    "....owwwwwnnnnwwwwo.....",
    "....owwcwwwwnwwwcwwo....",
    ".....owwwwwwnwwwwwo.....",
    "......oowwwwwwwwoo......",
    ".....oowsswwwwsswoo.....",
    "....owwwsswwwwsswwwo....",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "...owwwwwwwwwwwwwwwwo...",
    "....owwwwwwwwwwwwwo.....",
    ".....oooowwwooooo.......",
    ".........ww.............",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
};
const REACTS = ["blink", "nod", "ear"];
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
const DRAG_THRESHOLD = 8;
const PET_PAD = 8;
const PET_HOME_RIGHT = 18;
const PET_HOME_BOTTOM = 12;

const state = {
  query: "手里有 50 万，要不要辞职去开店？",
  note: "以下为示意问答，仅供联调界面和分身绑定来源，不是真实爬取的全文。",
  posts: [],
  contrasts: [],
  selectedTags: new Set(),
  sort: "mixed",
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
  foxClicks: 0,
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
  followDist: 110,
  tx: 0,
  ty: 0,
  hideArrived: false,
  hideEl: null,
  hideSide: "top",
  hideX: 0,
  hideY: 0,
  peekDx: 0,
  peekDy: 0,
  peekUntil: 0,
  nextPeek: 0,
  sad: false,
  afterRub: "",
  actionUntil: 0,
  nextThink: 0,
  bubbleTimer: 0,
};

let viewTimer = 0;
let flashTimer = 0;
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
  return votes + comments * 12 + recency * 20;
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
}

function setBubble(text) {
  const el = $("pet-bubble");
  if (!el) return;
  el.textContent = text;
  if (pet.mode === "hide" || (pet.mode === "goHome" && pet.sad)) {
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
  pet.foxClicks = 0;
  setBubble(bubbleForView(name));
  closePetMenu();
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

function enterZhiTan() {
  showView("results");
}

function openOriginal(url, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  window.open(url, "_blank", "noopener,noreferrer");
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

function renderFilters() {
  const tagBox = $("tag-filters");
  tagBox.innerHTML = FILTER_TAGS.map((tag) => {
    const on = state.selectedTags.has(tag);
    return `<button type="button" class="bubble" data-tag="${escapeHtml(tag)}" aria-pressed="${on}">${escapeHtml(tag)}</button>`;
  }).join("");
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
}

function renderCards() {
  const list = $("result-list");
  const posts = visiblePosts();
  $("empty-filter").classList.toggle("hidden", posts.length > 0);
  list.innerHTML = posts
    .map((post) => {
      const tags = (post.tags || [])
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
  renderFilters();
  renderCards();
  renderContrast();
  applyTheme(state.theme, false);
}

function openWorkbench(post) {
  if (!post) return;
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
  showView("workbench");
}

function openConnectDialog() {
  $("connect-dialog").classList.remove("hidden");
  $("connect-dialog-close").focus();
}

function closeConnectDialog() {
  $("connect-dialog").classList.add("hidden");
}

function drawFox(poseName) {
  const canvas = $("pet-canvas");
  if (!canvas) return;
  const map = FOX_POSES[poseName] || FOX_POSES.idle;
  const rows = map.length;
  const cols = 24;
  canvas.width = cols * FOX_SCALE;
  canvas.height = rows * FOX_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const swinging = pet.mode === "held";
  if (swinging) {
    ctx.save();
    ctx.translate(canvas.width / 2, 18);
    ctx.rotate(pet.sway);
    ctx.translate(-canvas.width / 2, -18);
  }
  for (let y = 0; y < rows; y += 1) {
    const row = ((map[y] || "") + "........................").slice(0, cols);
    for (let x = 0; x < cols; x += 1) {
      const color = FOX_PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * FOX_SCALE, y * FOX_SCALE, FOX_SCALE, FOX_SCALE);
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
    if (pet.mode === "hide" && pet.hideArrived) {
      $("pet-bubble").classList.add("hidden");
      return;
    }
    if (pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "rub" || pet.mode === "goHome") return;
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
    pet.mode === "goHome" ||
    (pet.mode === "hide" && pet.hideArrived)
  ) {
    return;
  }
  const pose = REACTS[Math.floor(Math.random() * REACTS.length)];
  clearTimeout(reactTimer);
  drawFox(pose);
  reactTimer = window.setTimeout(() => {
    if (pet.mode === "idle" || pet.mode === "stare" || pet.mode === "react") drawFox("idle");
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

function applyHideClip() {
  const el = $("pet");
  if (!(pet.mode === "hide" && pet.hideArrived)) {
    el.style.clipPath = "";
    return;
  }
  const peeking = pet.pose === "peek";
  const side = pet.hideSide;
  if (side === "top") el.style.clipPath = peeking ? "inset(0 18% calc(100% - 44px) 18%)" : "inset(0 22% calc(100% - 30px) 22%)";
  else if (side === "bottom") el.style.clipPath = peeking ? "inset(calc(100% - 40px) 20% 0 20%)" : "inset(calc(100% - 28px) 24% 0 24%)";
  else if (side === "left") el.style.clipPath = peeking ? "inset(12% calc(100% - 40px) 18% 0)" : "inset(16% calc(100% - 26px) 22% 0)";
  else if (side === "right") el.style.clipPath = peeking ? "inset(12% 0 18% calc(100% - 40px))" : "inset(16% 0 22% calc(100% - 26px))";
  else el.style.clipPath = "";
}

function syncPetClass() {
  const el = $("pet");
  el.classList.toggle("is-held", pet.mode === "held");
  el.classList.toggle("is-falling", pet.mode === "falling");
  el.classList.toggle("is-tumble", pet.mode === "tumble");
  el.classList.toggle("is-rub", pet.mode === "rub");
  el.classList.toggle(
    "is-running",
    pet.mode === "goHome" ||
      pet.mode === "wander" ||
      pet.mode === "follow" ||
      (pet.mode === "hide" && !pet.hideArrived)
  );
  el.classList.toggle("is-hiding", pet.mode === "hide" && pet.hideArrived);
  el.classList.toggle("is-flip", pet.flip);
  document.body.classList.toggle("is-pet-drag", pet.mode === "held");
  applyHideClip();
}

function closePetMenu() {
  $("pet-menu").classList.add("hidden");
}

function openPetMenu() {
  $("pet-menu").classList.remove("hidden");
}

function canRoam() {
  return state.view === "results" || state.view === "workbench";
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

function exitHide() {
  pet.hideArrived = false;
  const el = $("pet");
  el.classList.remove("is-hiding");
  el.style.clipPath = "";
}

function settleIdle(ts, delay) {
  pet.mode = "idle";
  pet.sad = false;
  pet.hideArrived = false;
  exitHide();
  syncPetClass();
  drawFox("idle");
  setBubble(bubbleForView(state.view));
  const wait = delay != null ? delay : 900 + Math.random() * 2200;
  pet.nextThink = (ts || performance.now()) + wait;
}

function onPetViewChange(name) {
  const locked =
    pet.mode === "held" ||
    pet.mode === "falling" ||
    pet.mode === "tumble" ||
    pet.mode === "rub" ||
    pet.mode === "goHome";
  if (locked) return;
  exitHide();
  const delay = name === "results" || name === "workbench" ? 2600 + Math.random() * 1800 : 8000;
  settleIdle(performance.now(), delay);
}

function interruptPet(reason) {
  if (reason === "held") {
    exitHide();
    clearTimeout(reactTimer);
    pet.mode = "held";
    pet.sad = false;
    syncPetClass();
    return;
  }
  const busyDrop =
    pet.mode === "held" || pet.mode === "falling" || pet.mode === "tumble" || pet.mode === "rub";
  if (busyDrop) return;
  if (pet.mode === "goHome" && reason === "click") return;
  if (
    pet.mode === "follow" ||
    pet.mode === "wander" ||
    pet.mode === "hide" ||
    pet.mode === "stare" ||
    pet.mode === "react"
  ) {
    exitHide();
    pet.mode = "idle";
    syncPetClass();
    pet.nextThink = performance.now() + 1200 + Math.random() * 1400;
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

function hideSpots() {
  const { w, h } = petSize();
  const foxW = 120;
  const padX = Math.max(0, (w - foxW) / 2);
  const spots = [];
  const add = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 48 || r.height < 48) return;
    if (r.bottom < 90 || r.top > window.innerHeight - 36) return;
    const midX = r.left + r.width / 2 - w / 2;
    spots.push({
      el,
      side: "top",
      x: midX + (Math.random() * 56 - 28),
      y: r.top - 24,
      peekDx: 0,
      peekDy: -12,
    });
    spots.push({
      el,
      side: "left",
      x: r.left - 24 - padX,
      y: Math.min(Math.max(r.top + 36, r.bottom - h + 16), r.bottom - 40),
      peekDx: -10,
      peekDy: 0,
    });
    spots.push({
      el,
      side: "right",
      x: r.right - foxW - padX + 24,
      y: Math.min(Math.max(r.top + 36, r.bottom - h + 16), r.bottom - 40),
      peekDx: 10,
      peekDy: 0,
    });
    spots.push({
      el,
      side: "bottom",
      x: midX + (Math.random() * 40 - 20),
      y: r.bottom - 30,
      peekDx: 0,
      peekDy: 10,
    });
  };
  if (state.view === "results") {
    document.querySelectorAll("#result-list .post-preview").forEach(add);
  }
  if (state.view === "workbench") {
    const pane = $("post-card");
    if (pane && pane.getBoundingClientRect().height > 40) add(pane);
  }
  return spots;
}

function startFollow(ts) {
  pet.mode = "follow";
  pet.sad = false;
  pet.hideArrived = false;
  pet.followDist = 86 + Math.random() * 54;
  pet.actionUntil = ts + 2600 + Math.random() * 4200;
  syncPetClass();
  if (Math.random() < 0.45) flashBubble("我跟着。", 900);
}

function startWander(ts) {
  const { w, h } = petSize();
  pet.mode = "wander";
  pet.sad = false;
  pet.hideArrived = false;
  const raw = clampPet(
    PET_PAD + Math.random() * Math.max(24, window.innerWidth - w - PET_PAD * 2),
    72 + Math.random() * Math.max(24, window.innerHeight - h - 90)
  );
  pet.tx = raw.x;
  pet.ty = raw.y;
  pet.actionUntil = ts + 5000;
  syncPetClass();
}

function startHide(ts) {
  $("pet-bubble").classList.add("hidden");
  const spots = hideSpots();
  if (!spots.length) {
    setBubble(bubbleForView(state.view));
    startWander(ts);
    return;
  }
  let pool = spots;
  if (pet.hideEl && spots.length > 2) {
    const other = spots.filter((item) => item.el !== pet.hideEl || item.side !== pet.hideSide);
    if (other.length) pool = other;
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  exitHide();
  pet.mode = "hide";
  pet.sad = false;
  pet.hideArrived = false;
  pet.hideEl = pick.el;
  pet.hideSide = pick.side;
  pet.tx = pick.x;
  pet.ty = pick.y;
  pet.hideX = pick.x;
  pet.hideY = pick.y;
  pet.peekDx = pick.peekDx;
  pet.peekDy = pick.peekDy;
  syncPetClass();
}

function startGoHome(ts, opts) {
  const home = homePos();
  pet.mode = "goHome";
  pet.sad = !!(opts && opts.sad);
  pet.hideArrived = false;
  pet.tx = home.x;
  pet.ty = home.y;
  exitHide();
  syncPetClass();
  if (pet.sad) $("pet-bubble").classList.add("hidden");
}

function beginFall() {
  ensurePetXY();
  pet.mode = "falling";
  pet.vy = 40;
  pet.sad = true;
  drawFox("held");
  syncPetClass();
}

function beginTumble(ts) {
  pet.mode = "tumble";
  pet.actionUntil = ts + 380;
  drawFox("tumble");
  syncPetClass();
  flashBubble("好疼…", 900);
}

function beginRub(ts) {
  pet.mode = "rub";
  pet.afterRub = "goHome";
  pet.actionUntil = ts + 720 + Math.random() * 280;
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
      if (pet.mode === "idle" && pet.pose === "land") drawFox("idle");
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
  const mx = pet.mouseX || window.innerWidth * 0.5;
  const my = pet.mouseY || window.innerHeight * 0.5;
  const cx = pet.x + w / 2;
  const cy = pet.y + h / 2;
  const dx = cx - mx;
  const dy = cy - my;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist < pet.followDist * 0.82) return null;
  return clampPet(mx + (dx / dist) * pet.followDist - w / 2, my + (dy / dist) * pet.followDist - h / 2);
}

function thinkPet(ts) {
  if (pet.mode !== "idle") return;
  if (!canRoam()) {
    pet.nextThink = ts + 4000 + Math.random() * 3000;
    return;
  }
  if (ts < pet.nextThink) return;
  const roll = Math.random();
  if (roll < 0.16) {
    pet.mode = "stare";
    drawFox(Math.random() < 0.5 ? "blink" : "nod");
    pet.actionUntil = ts + 700 + Math.random() * 1500;
    syncPetClass();
  } else if (roll < 0.42) {
    startFollow(ts);
  } else if (roll < 0.74) {
    startHide(ts);
  } else if (roll < 0.9) {
    startWander(ts);
  } else {
    startGoHome(ts, { sad: false });
  }
}

function tickPet(ts) {
  requestAnimationFrame(tickPet);
  const dt = pet.lastTs ? Math.min(48, ts - pet.lastTs) : 16;
  pet.lastTs = ts;
  if (pet.mode === "held") return;

  if (pet.mode === "falling") {
    pet.vy += 2100 * (dt / 1000);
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
    if (ts >= pet.actionUntil) startGoHome(ts, { sad: true });
    return;
  }

  pet.stepAcc += dt;
  const stepMs = pet.sad ? 80 : 64;
  const stepPx = pet.sad ? 7 : 8.6;
  const takeStep = pet.stepAcc >= stepMs;
  if (takeStep) pet.stepAcc = 0;

  if (pet.mode === "goHome" || pet.mode === "wander") {
    if (takeStep) {
      const arrived = stepToward(pet.tx, pet.ty, stepPx, ts);
      if (arrived) {
        if (pet.mode === "goHome") {
          const home = homePos();
          setPetPos(home.x, home.y);
        }
        settleIdle(ts);
      }
    }
    return;
  }

  if (pet.mode === "follow") {
    if (takeStep) {
      const t = followTarget();
      if (t) stepToward(t.x, t.y, 6.4, ts);
    }
    if (ts >= pet.actionUntil) {
      if (canRoam() && Math.random() < 0.58) startHide(ts);
      else settleIdle(ts);
    }
    return;
  }

  if (pet.mode === "hide") {
    if (pet.hideEl && !pet.hideEl.isConnected) {
      exitHide();
      settleIdle(ts);
      return;
    }
    if (!pet.hideArrived) {
      if (takeStep) {
        const arrived = stepToward(pet.tx, pet.ty, 7, ts);
        if (arrived) {
          pet.hideArrived = true;
          $("pet-bubble").classList.add("hidden");
          drawFox("idle");
          syncPetClass();
          pet.actionUntil = ts + 1800 + Math.random() * 3200;
          pet.nextPeek = ts + 500 + Math.random() * 900;
        }
      }
      return;
    }
    if (pet.pose !== "peek" && ts >= pet.nextPeek) {
      drawFox("peek");
      setPetPos(pet.hideX + pet.peekDx, pet.hideY + pet.peekDy);
      applyHideClip();
      pet.peekUntil = ts + 260 + Math.random() * 280;
    } else if (pet.pose === "peek" && ts >= pet.peekUntil) {
      drawFox("idle");
      setPetPos(pet.hideX, pet.hideY);
      applyHideClip();
      pet.nextPeek = ts + 700 + Math.random() * 1400;
    }
    if (ts >= pet.actionUntil) {
      const roll = Math.random();
      if (roll < 0.36 && hideSpots().length > 1) startHide(ts);
      else if (roll < 0.62) startFollow(ts);
      else {
        exitHide();
        startGoHome(ts, { sad: false });
      }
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
  interruptPet("click");
  playReact();
  const lines = CLICK_LINES[state.view] || CLICK_LINES.results;
  flashBubble(lines[Math.floor(Math.random() * lines.length)], 1000);
  if (state.view === "entry") {
    pet.foxClicks += 1;
    if (pet.foxClicks >= 2) enterZhiTan();
  }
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

function bindPet() {
  const root = $("pet");
  const body = $("pet-body");
  drawFox("idle");
  pet.nextThink = performance.now() + 4000;
  requestAnimationFrame(tickPet);

  root.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    event.stopPropagation();
    pet.guardContext = true;
    if (pet.mode === "held" || pet.dragging) return;
    interruptPet("menu");
    openPetMenu();
  });

  body.addEventListener("click", (event) => {
    event.stopPropagation();
  });

  $("pet-bubble").addEventListener("click", (event) => {
    event.stopPropagation();
    if (pet.dragged) return;
    closePetMenu();
    onBubbleClick();
  });

  $("pet-menu").addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-act]");
    if (!btn) return;
    const act = btn.dataset.act;
    closePetMenu();
    if (act === "enter") enterZhiTan();
    else if (act === "replay") showView("entry");
    else if (act === "account") showView("account");
  });

  body.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (event.target.closest("#pet-menu")) return;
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
    if (!event.target.closest("#pet")) closePetMenu();
  });

  window.addEventListener("resize", () => {
    if (pet.x == null) return;
    setPetPos(pet.x, pet.y);
  });

  idleBlinkTimer = window.setInterval(() => {
    if (pet.mode !== "idle" || pet.dragging) return;
    drawFox("blink");
    window.setTimeout(() => {
      if (pet.mode === "idle" && pet.pose === "blink") drawFox("idle");
    }, 160);
  }, 4200);
}

function bindChrome() {
  $("brand").addEventListener("click", (event) => {
    event.preventDefault();
    if (state.view === "entry") enterZhiTan();
    else showView("results");
  });
  $("nav-account").addEventListener("click", () => showView("account"));
  $("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    $("search-input").value = state.query;
    if (state.view === "entry") enterZhiTan();
    else showView("results");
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
      closeConnectDialog();
      closePetMenu();
    }
  });
  document.querySelectorAll(".mode-pick").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.mode, true));
  });
}

async function loadSamples() {
  const res = await fetch("../data/sample-posts.json");
  if (!res.ok) throw new Error("sample-posts.json 读取失败");
  const data = await res.json();
  state.query = data.query || state.query;
  state.note = data.note || state.note;
  state.posts = Array.isArray(data.posts) ? data.posts : [];
  state.contrasts = Array.isArray(data.contrasts) ? data.contrasts : [];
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
