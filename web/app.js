const THEME_KEY = "zhihu-knowledge-display-mode";
const VIEW_MS = 420;
const FILTER_TAGS = ["个人经历", "风险计算", "说法不同"];
const SORTS = [
  { id: "mixed", label: "综合" },
  { id: "votes", label: "按赞同" },
  { id: "time", label: "按时间" },
];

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

let viewTimer = 0;
let flashTimer = 0;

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

function applyTheme(mode, persist) {
  const next = mode === "arcade" ? "arcade" : "warm";
  state.theme = next;
  document.documentElement.setAttribute("data-theme", next);
  if (persist !== false) localStorage.setItem(THEME_KEY, next);
  const label = next === "arcade" ? "街机复古" : "简约温馨";
  const rail = $("rail-mode-label");
  if (rail) rail.textContent = label;
  document.querySelectorAll(".mode-pick").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.mode === next ? "true" : "false");
  });
}

function showView(name) {
  if (name === state.view) return;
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
  document.body.dataset.view = name;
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

function renderEntry() {
  $("entry-query").textContent = state.query;
  $("search-input").value = state.query;
  const hits = $("entry-hits");
  hits.innerHTML = state.posts
    .slice(0, 3)
    .map(
      (post) => `
      <article class="entry-hit">
        <strong>${escapeHtml(post.title)}</strong>
        <p>${escapeHtml(post.summary)}</p>
      </article>`
    )
    .join("");
}

function renderFilters() {
  const tagBox = $("tag-filters");
  tagBox.innerHTML = FILTER_TAGS.map((tag) => {
    const on = state.selectedTags.has(tag);
    return `<button type="button" class="chip" data-tag="${escapeHtml(tag)}" aria-pressed="${on}">${escapeHtml(tag)}</button>`;
  }).join("");
  tagBox.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tag = btn.dataset.tag;
      if (state.selectedTags.has(tag)) state.selectedTags.delete(tag);
      else state.selectedTags.add(tag);
      renderResults();
    });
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
      const tags = (post.tags || []).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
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

function bindChrome() {
  $("brand").addEventListener("click", (event) => {
    event.preventDefault();
    showView("results");
  });
  $("nav-account").addEventListener("click", () => showView("account"));
  $("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    $("search-input").value = state.query;
    showView("results");
  });
  $("enter-from-zhihu").addEventListener("click", () => showView("results"));
  $("pet-enter").addEventListener("click", () => showView("results"));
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
    if (event.key === "Escape") closeConnectDialog();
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
  applyTheme(saved === "arcade" ? "arcade" : "warm", false);
  document.querySelectorAll(".view").forEach((el) => {
    el.inert = el.dataset.view !== "entry";
  });
  bindChrome();
  try {
    await loadSamples();
  } catch (err) {
    $("entry-note").textContent =
      "示意数据需要通过本地网页服务打开（项目根目录）。当前未能读取 data/sample-posts.json。";
    console.error(err);
    return;
  }
  renderEntry();
  renderResults();
}

init();
