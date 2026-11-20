(() => {
  const key = "zhitan-saved-tapes";
  const dialog = $("tape-dialog");
  let currentAuthor = null;
  let draft = null;
  let loadingDebate = null;

  function read() {
    try {
      const items = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(items)
        ? items.filter(tape => typeof tape?.title === "string" && Array.isArray(tape.entries)
          && tape.entries.every(entry => typeof entry?.text === "string"))
        : [];
    } catch {
      return [];
    }
  }

  function render() {
    const items = read();
    const list = $("tape-list");
    list.replaceChildren();
    if (!items.length) {
      list.textContent = "还没有收藏的卡带。";
      return;
    }
    for (const tape of items) {
      const card = makeEl("details");
      const label = makeEl("summary");
      label.textContent = tape.title;
      card.append(label);
      if (Array.isArray(tape.summary) && tape.summary.length) {
        const points = makeEl("ul");
        for (const text of tape.summary) {
          const point = makeEl("li");
          point.textContent = text;
          points.append(point);
        }
        card.append(points);
      }
      const excerpts = makeEl("ul");
      for (const entry of tape.entries) {
        const row = makeEl("li");
        row.textContent = entry.label ? entry.label + " · " + entry.text : entry.text;
        const url = safeHttpUrl(entry.url);
        if (url) {
          const source = makeEl("a");
          source.href = url;
          source.target = "_blank";
          source.rel = "noopener noreferrer";
          source.textContent = " 查看原帖";
          row.append(source);
        }
        excerpts.append(row);
      }
      card.append(excerpts);
      list.append(card);
    }
  }

  function select(title, entries) {
    const id = title.normalize("NFKC").replace(/[\p{P}\s]+/gu, "").toLowerCase();
    const existing = read().some(tape => tape.id === id);
    draft = { id, title, entries, existing, preview: null };
    const options = $("tape-options");
    options.replaceChildren();
    for (const [index, entry] of entries.entries()) {
      const label = makeEl("label");
      const box = makeEl("input");
      box.type = "checkbox";
      box.value = String(index);
      box.name = "entry";
      label.append(box, document.createTextNode(entry.label ? entry.label + " · " + entry.text : entry.text));
      options.append(label);
    }
    clearPreview();
    if (!dialog.open) dialog.showModal();
  }

  function clearPreview() {
    if (!draft) return;
    draft.preview = null;
    $("tape-preview").hidden = true;
    $("tape-preview-points").replaceChildren();
    $("tape-save").textContent = "预览卡带";
    $("tape-dialog-status").textContent = draft.existing ? "这个问题已有卡带，确认更新后会替换原卡。" : "";
  }

  function showStatus(message, saved = false) {
    $("tape-status").textContent = message;
    const info = document.querySelector(".dm-tape-status");
    if (info) info.textContent = message;
    const account = document.querySelector(".dm-tape-account");
    if (account && saved) account.hidden = false;
  }

  async function saveDebate(trigger) {
    const debate = debateCtl.debate;
    if (!debate?.rounds?.length) {
      showStatus("请先进行至少一轮 AI 辩驳。");
      return;
    }
    if (loadingDebate === debate.debateId || dialog.open) return;
    loadingDebate = debate.debateId;
    const title = state.query;
    stopDebateAutoplay();
    trigger.dataset.loading = "true";
    trigger.disabled = true;
    showStatus("正在读取已完成的辩驳片段…");
    const result = await gatewayPost("/api/debate/digest", { debate });
    if (loadingDebate === debate.debateId) loadingDebate = null;
    delete trigger.dataset.loading;
    trigger.disabled = false;
    if (debateCtl.debate?.debateId !== debate.debateId) return;
    if (trigger.matches(".dm-digest") && !isDebateModalOpen()) {
      showStatus("可在工作台继续收藏辩驳片段。");
      return;
    }
    if (!result.ok || !result.data) {
      showStatus(result.message || "暂时无法读取辩驳记录，请重试。");
      return;
    }
    const { sources, stamps, standpoints } = result.data;
    const entries = [
      ...sources.flatMap(source => {
        const quotes = source.keptQuotes?.length ? source.keptQuotes : [source.belief];
        return quotes.filter(Boolean).map(text => ({ text, url: source.url }));
      }),
      ...standpoints.map(round => ({ text: round.restatement, label: `第 ${round.round} 轮立场` })),
      ...stamps.map(stamp => ({ text: stamp.evidenceText, label: `第 ${stamp.round} 轮 · ${stamp.fallacy}` })),
    ].filter(entry => entry.text);
    if (!entries.length) {
      showStatus("这一场辩驳暂无可收藏片段。");
      return;
    }
    showStatus("");
    select(title, entries);
  }

  $("tape-debate").addEventListener("click", event => void saveDebate(event.currentTarget));
  $("tape-author").addEventListener("click", () => {
    if (currentAuthor) select(state.query, currentAuthor);
  });
  $("tape-open-account").addEventListener("click", () => showView("account"));
  $("tape-close").addEventListener("click", () => dialog.close());
  $("tape-options").addEventListener("change", clearPreview);
  $("tape-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!draft) return;
    const entries = new FormData(event.currentTarget).getAll("entry").map(index => draft.entries[Number(index)]);
    if (!entries.length) {
      $("tape-dialog-status").textContent = "请至少勾选一个片段。";
      return;
    }
    if (!draft.preview) {
      const summary = [...new Set(entries.map(({ text }) => {
        const excerpt = text.match(/^[^。！？\n]+[。！？]?/u)?.[0] || text;
        return excerpt.length > 80 ? excerpt.slice(0, 80) + "…" : excerpt;
      }))].slice(0, 3);
      draft.preview = summary;
      for (const point of summary) {
        const line = makeEl("li");
        line.textContent = point;
        $("tape-preview-points").append(line);
      }
      $("tape-preview").hidden = false;
      $("tape-preview").scrollIntoView({ block: "nearest" });
      $("tape-save").textContent = draft.existing ? "确认更新" : "确认保存";
      return;
    }
    try {
      const { id, title, preview: summary } = draft;
      const items = [{ id, title, entries, summary }, ...read().filter(tape => tape.id !== id)];
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      $("tape-dialog-status").textContent = "浏览器无法保存卡带，请检查本地存储设置。";
      return;
    }
    render();
    dialog.close();
    showStatus("卡带已保存，可在账户页查看。", true);
  });

  window.ZhitanTapes = {
    debate: saveDebate,
    author(history) {
      currentAuthor = history.slice(-12).map(turn => ({
        text: `${turn.role === "user" ? "我" : "AI 帖主"} · ${turn.text}`,
      }));
      $("tape-author").hidden = false;
    },
    reset() {
      currentAuthor = null;
      $("tape-debate").disabled = false;
      $("tape-author").hidden = true;
      $("tape-status").textContent = "开始讨论后，可选择要保存的片段。";
      const info = document.querySelector(".dm-tape-status");
      if (info) info.textContent = "";
      const account = document.querySelector(".dm-tape-account");
      if (account) account.hidden = true;
    },
  };
  window.addEventListener("storage", event => { if (event.key === key) render(); });
  render();
})();
