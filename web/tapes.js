(() => {
  const dialog = $("tape-dialog");
  let currentAuthor = null;
  let draft = null;
  let loadingDebate = null;

  const store = () => window.ZhitanCardtape;
  const read = () => (store() ? store().list() : []);

  function render() {
    if (store()) store().refresh();
  }

  function select(title, entries, tape) {
    const baseId = title.normalize("NFKC").replace(/[\p{P}\s]+/gu, "").toLowerCase();
    const tapeType = tape === "owner" ? "owner" : "debate";
    const existingCard = read().find(item => item.tape === tapeType && (
      item.id === baseId || String(item.title || "").normalize("NFKC").replace(/[\p{P}\s]+/gu, "").toLowerCase() === baseId
    ));
    const id = existingCard ? existingCard.id : tapeType + ":" + baseId;
    draft = {
      id,
      title,
      entries,
      existing: Boolean(existingCard),
      preview: null,
      tape: tapeType,
    };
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
    const result = await gatewayPost("/api/debate/digest", {
      debate,
      ownerSummary: debateCtl.ownerSummary || debate.act4Summary || null,
    });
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
    const { sources, stamps, standpoints, takeaways, takeawaysBy } = result.data;
    const aiEntries = takeawaysBy === "llm" && Array.isArray(takeaways)
      ? takeaways.filter(Boolean).map(text => ({ text, label: "第四幕 · AI 思辨总结" }))
      : [];
    const entries = [
      ...aiEntries,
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
    select(title, entries, "debate");
  }

  $("tape-debate").addEventListener("click", event => void saveDebate(event.currentTarget));
  $("tape-author").addEventListener("click", () => {
    if (currentAuthor) select(state.query, currentAuthor, "owner");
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
    if (!store()) {
      $("tape-dialog-status").textContent = "卡带模块尚未加载，请刷新页面后重试。";
      return;
    }
    try {
      const { id, title, preview: summary, tape } = draft;
      store().save({
        id,
        title,
        tape,
        summary,
        entries,
        date: "",
        clash: "",
        note: "",
      });
    } catch {
      $("tape-dialog-status").textContent = "浏览器无法保存卡带，请检查本地存储设置。";
      return;
    }
    render();
    dialog.close();
    showStatus("卡带已保存，可在收藏卡带里查看。", true);
  });

  window.ZhitanTapes = {
    debate: saveDebate,
    author(history) {
      currentAuthor = history.slice(-12).map(turn => ({
        text: `${turn.role === "user" ? "我" : "AI 帖主"} · ${turn.text}`,
      }));
      $("tape-author").hidden = false;
    },
    openAuthor(history) {
      if (Array.isArray(history)) {
        currentAuthor = history.slice(-12).map(turn => ({
          text: (turn.role === "user" ? "我" : "AI 帖主") + " · " + turn.text,
        })).filter(entry => entry.text.trim());
      }
      if (!currentAuthor.length) {
        showStatus("先和 AI 帖主聊几句，再收藏对话。");
        return false;
      }
      if (!dialog || !store()) {
        showStatus("收藏卡带尚未加载，请刷新页面后重试。");
        return false;
      }
      showStatus("");
      select(state.query, currentAuthor, "owner");
      return true;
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

  render();
})();
