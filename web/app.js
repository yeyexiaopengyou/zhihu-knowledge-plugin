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
};
const REACTS = ["blink", "nod", "ear"];
const BUBBLE_TEXT = {
  entry: "要用知探筛选这批结果吗？",
  results: "要不要换一条看看？",
  workbench: "左边是原帖，右边是工作台。",
  account: "去左边切换显示模式。",
};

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
  dragging: false,
  rightDown: false,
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
  cycle: 0,
};

let viewTimer = 0;
let flashTimer = 0;
let reactTimer = 0;
let swayTimer = 0;
let idleBlinkTimer = 0;
let landTimer = 0;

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
  const cols = map[0].length;
  canvas.width = cols * FOX_SCALE;
  canvas.height = rows * FOX_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (pet.dragging) {
    ctx.save();
    ctx.translate(canvas.width / 2, 20);
    ctx.rotate(pet.sway);
    ctx.translate(-canvas.width / 2, -20);
  }
  for (let y = 0; y < rows; y += 1) {
    const row = map[y];
    for (let x = 0; x < cols; x += 1) {
      const color = FOX_PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * FOX_SCALE, y * FOX_SCALE, FOX_SCALE, FOX_SCALE);
    }
  }
  if (pet.dragging) ctx.restore();
  pet.pose = poseName;
  $("pet").classList.add("canvas-ready");
}

function playReact() {
  if (pet.dragging) return;
  const pose = REACTS[Math.floor(Math.random() * REACTS.length)];
  clearTimeout(reactTimer);
  drawFox(pose);
  reactTimer = window.setTimeout(() => {
    if (!pet.dragging) drawFox("idle");
  }, 180);
}

function startSway() {
  const steps = [-0.14, 0, 0.14, 0];
  let i = 0;
  clearInterval(swayTimer);
  swayTimer = window.setInterval(() => {
    if (!pet.dragging) return;
    pet.sway = steps[i % steps.length];
    i += 1;
    drawFox("held");
  }, 140);
}

function stopSway() {
  clearInterval(swayTimer);
  pet.sway = 0;
}

function clampPet(x, y) {
  const el = $("pet");
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const pad = 8;
  return {
    x: Math.min(Math.max(pad, x), Math.max(pad, window.innerWidth - w - pad)),
    y: Math.min(Math.max(pad, y), Math.max(pad, window.innerHeight - h - pad)),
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

function closePetMenu() {
  $("pet-menu").classList.add("hidden");
}

function openPetMenu() {
  $("pet-menu").classList.remove("hidden");
}

function elementUnderPet(cx, cy) {
  const el = $("pet");
  el.style.pointerEvents = "none";
  const under = document.elementFromPoint(cx, cy);
  el.style.pointerEvents = "";
  return under;
}

function dropFocus(cx, cy) {
  const under = elementUnderPet(cx, cy);
  if (state.view === "entry") {
    const cta = $("entry-cta");
    const btn = $("enter-from-zhihu");
    const hit = under && (under.closest("#entry-cta") || under.closest("#enter-from-zhihu"));
    if (hit) {
      enterZhiTan();
      return;
    }
    if (cta && btn) {
      const r = cta.getBoundingClientRect();
      const pad = 28;
      if (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad) {
        enterZhiTan();
      }
    }
    return;
  }
  if (state.view === "results" && under) {
    const card = under.closest(".post-preview");
    if (card) highlightPost(card.dataset.id);
  }
}

function landPet(cx, cy) {
  const el = $("pet");
  el.classList.remove("is-held");
  el.classList.add("is-landing");
  document.body.classList.remove("is-pet-drag");
  stopSway();
  drawFox("land");
  clearTimeout(landTimer);
  landTimer = window.setTimeout(() => {
    el.classList.remove("is-landing");
    if (!pet.dragging) drawFox("idle");
  }, 280);
  dropFocus(cx, cy);
}

function onFoxLeftClick() {
  playReact();
  setBubble(bubbleForView(state.view));
  if (state.view === "entry") {
    pet.foxClicks += 1;
    if (pet.foxClicks >= 2) enterZhiTan();
    return;
  }
  if (state.view === "results") {
    setBubble(BUBBLE_TEXT.results);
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

  root.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });

  body.addEventListener("click", (event) => {
    event.stopPropagation();
    if (pet.dragged) return;
    closePetMenu();
    onFoxLeftClick();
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

  root.addEventListener("pointerdown", (event) => {
    if (event.button !== 2) return;
    event.preventDefault();
    const rect = root.getBoundingClientRect();
    pet.rightDown = true;
    pet.dragging = false;
    pet.dragged = false;
    pet.guardContext = true;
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
    if (!pet.rightDown) return;
    const dx = event.clientX - pet.startX;
    const dy = event.clientY - pet.startY;
    if (!pet.dragging && dx * dx + dy * dy >= 64) {
      pet.dragging = true;
      pet.dragged = true;
      closePetMenu();
      root.classList.add("is-held");
      document.body.classList.add("is-pet-drag");
      drawFox("held");
      startSway();
    }
    if (pet.dragging) {
      setPetPos(event.clientX - pet.grabX, event.clientY - pet.grabY);
    }
  });

  window.addEventListener("pointerup", (event) => {
    if (!pet.rightDown) return;
    pet.rightDown = false;
    if (pet.dragging) {
      pet.dragging = false;
      landPet(event.clientX, event.clientY);
      window.setTimeout(() => {
        pet.dragged = false;
      }, 0);
      return;
    }
    openPetMenu();
  });

  window.addEventListener("contextmenu", (event) => {
    if (pet.rightDown || pet.dragging || pet.dragged || pet.guardContext || event.target.closest("#pet")) {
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
    if (pet.dragging || pet.pose !== "idle") return;
    drawFox("blink");
    window.setTimeout(() => {
      if (!pet.dragging && pet.pose === "blink") drawFox("idle");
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
  $("back-results").addEventListener("click", (event) => {
    event.preventDefault();
    showView("results");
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
