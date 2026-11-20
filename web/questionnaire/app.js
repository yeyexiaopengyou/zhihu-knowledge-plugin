const $ = id => document.getElementById(id);
let current = null, busy = false, lastResults = null, resultFilter = 'all';
async function request(path, method = 'GET', data) {
  const timeoutMs = path === 'model/resolve' ? 130_000 : path === 'posts' ? 180_000 : 15_000;
  const signal = AbortSignal.timeout(timeoutMs);
  let response;
  let value;
  try {
    response = await fetch(`/api/v1/topic-context/${path}`, {
      method, signal,
      headers: data === undefined ? {} : { 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    value = await response.json();
  } catch (error) {
    if (signal.aborted) throw new Error('等待服务响应超时，请稍后重试');
    if (error instanceof SyntaxError) throw new Error('问卷服务返回了无法读取的内容，请检查启动地址');
    throw new Error('无法连接问卷服务，请确认本地服务已启动');
  }
  if (!response.ok) throw new Error(value.error?.message || '请求失败');
  return value;
}
function message(text) { $('message').textContent = text; }
function loading(value) { busy = value; document.querySelectorAll('#resolve-form button,#resolve-form textarea,#answers-form button,#answers-form input,#answers-form textarea,#reset,#search-again,.result-filters button,#result-sort').forEach(x => { x.disabled = value; }); $('questionnaire').setAttribute('aria-busy', String(value)); }
async function run(fn) { if (busy) return; loading(true); try { await fn(); } catch(e) { message(e.message+'。输入已保留。'); } finally { loading(false); } }
function setStep(step) { document.querySelectorAll('.flow-step').forEach(item => { const value = Number(item.dataset.step); item.classList.toggle('is-current', value === step); item.classList.toggle('is-complete', value < step); if (value === step) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current'); }); }
function updateQueryChrome() { const query = $('query').value.trim(); $('chrome-question').textContent = query || '从一个问题开始'; const line = query ? `知探 · ${query}` : '知探'; $('arcade-ticker-track').textContent = Array(6).fill(line).join('     ·     '); }
function hideResults() { current = null; lastResults = null; for (const id of ['questionnaire','related']) $(id).hidden = true; $('questionnaire-empty').hidden = false; $('discovery-empty').hidden = false; $('posts').replaceChildren(); setStep(1); }
function render(result) {
  current = result; $('related').hidden = true; $('posts').replaceChildren();
  $('questionnaire').hidden = !result.applicable; $('questionnaire-empty').hidden = result.applicable; $('discovery-empty').hidden = result.applicable;
  if (!result.applicable) { message(result.explanation || '本问题暂不生成情景问卷。'); return; }
  $('topic-title').textContent = result.questionnaire.title;
  const scopes = { general: '一般了解，不假定你会实际参与。', hypothetical: '按假设情形讨论。', third_party: '按他人情景讨论。', personal_interest: '评估与你的适合度，尚无明确计划。', personal_plan: '原问题已明确提到个人安排。' };
  const known = result.context.knownFacts || [];
  $('state').textContent = (scopes[result.context.perspective?.scope] || '') + (known.length ? ` 原问题已提供：${known.map(x => x.value).join('、')}。` : '') + ({ unanswered: '请补充以下信息，可跳过。', answered: '已恢复答案，可修改。', skipped: '已跳过，可重新作答。' })[result.context.status];
  $('questions').replaceChildren(); setStep(result.context.status === 'unanswered' ? 2 : 3);
  for (const [index,q] of result.questionnaire.questions.entries()) {
    const field = document.createElement('fieldset'), legend = document.createElement('legend'), number = document.createElement('span'); number.className = 'question-number'; number.textContent = String(index + 1).padStart(2, '0'); legend.append(number, document.createTextNode(q.text)); field.append(legend);
    for (const o of q.options) { const label = document.createElement('label'), input = document.createElement('input'), copy = document.createElement('span'); label.className = 'answer-option'; copy.className = 'option-copy'; copy.textContent = o.label; input.type = 'radio'; input.name = q.id; input.value = o.id; input.required = true; input.checked = result.context.answers.some(a => a.questionId === q.id && a.optionId === o.id); label.append(input,copy); field.append(label); }
    $('questions').append(field);
  }
  $('note').value = result.context.note || ''; message(result.shouldPrompt ? '请按希望讨论的情景作答，未知信息可暂不提供。' : '已读取当前主题情景。');
}
async function resolve() {
  const button = $('resolve');
  const label = button.textContent;
  button.textContent = '生成中…';
  message('正在生成问卷，完成后会自动显示。');
  const waiting = setTimeout(() => {
    message('知乎直答仍在生成问卷，可能需要几十秒。');
  }, 12_000);
  let result;
  try {
    result = await request('model/resolve', 'POST', { query: $('query').value });
  } finally {
    clearTimeout(waiting);
    button.textContent = label;
  }
  render(result);
  if (result.applicable && result.context.status !== 'unanswered') await searchPosts();
}
$('resolve-form').addEventListener('submit',e => { e.preventDefault(); run(resolve); });
$('query').addEventListener('input',() => { hideResults(); updateQueryChrome(); });
$('retry').onclick = () => run(async () => { if (!current?.topic) return; const context = await request(current.topic.key); render({ ...current,context,shouldPrompt:context.status === 'unanswered' }); });
async function save(status) {
  if (!current?.applicable) return;
  const answers = Object.fromEntries([...$('answers-form').querySelectorAll('input[type="radio"]:checked')].map(x => [x.name,x.value]));
  const context = await request('answers','PUT',{ topicKey:current.topic.key,questionnaireVersion:current.questionnaire.version,expectedRevision:current.context.revision,status,answers,note:$('note').value });
  render({ ...current,context,shouldPrompt:false }); message(status === 'skipped' ? '已跳过并清除有效答案。' : '情景已保存，正在查找相关帖子。'); await searchPosts();
}
$('answers-form').addEventListener('submit',e => { e.preventDefault(); run(() => save('answered')); });
$('answers-form').addEventListener('change',e => { if (e.target.matches('input[type="radio"]')) { $('related').hidden = true; $('discovery-empty').hidden = true; setStep(2); } });
$('skip').onclick = () => run(() => save('skipped'));
async function searchPosts() {
  if (!current?.applicable) return;
  $('related').hidden = false; $('discovery-empty').hidden = true; $('posts').replaceChildren(); $('focus-factors').replaceChildren(); $('filter-empty').hidden = true; $('result-count').textContent = ''; lastResults = null; setStep(3);
  const known = current.context.status === 'answered' ? current.context.attributes.map(a => a.value) : [];
  const original = (current.context.originalQuery || $('query').value).replace(/[？?。！!]+$/u,'');
  $('focused-question').textContent = known.length ? `围绕“${original}”，重点考虑${known.map(v => `「${v}」`).join('、')}，应如何分析与判断？` : `${original}？`;
  $('search-status').textContent = '正在结合你的回答查找并整理相关内容…';
  try {
    const result = await request('posts','POST',{topicKey:current.topic.key,expectedRevision:current.context.revision});
    $('focused-question').textContent = result.plan.focusedQuestion;
    for (const factor of result.plan.factors) { const tag = document.createElement('span'); tag.className = 'chip'; tag.textContent = factor.value; $('focus-factors').append(tag); }
    const limited = result.meta.searches.some(s => s.fallbackReason === 'quota_exhausted');
    $('search-status').textContent = result.meta.status === 'unavailable' ? (limited ? '搜索额度暂时不足，答案已保存。' : '暂时未能完成查找，答案已保存，可稍后重试。') : result.items.length ? `找到 ${result.items.length} 条相关内容，优先展示与关注条件匹配的帖子。${result.meta.partialFailure ? '部分搜索未完成。' : ''}` : '暂未找到足够相关的内容，可以调整关注条件后再试。';
    lastResults = result; renderResults();
    message(result.items.length ? '已根据你的情景整理相关内容，可展开查看匹配依据。' : '情景已保存，可以调整关注条件后再次查找。');
  } catch(e) { $('search-status').textContent = `答案已保存；检索未完成：${e.message}。`; message('情景已保存，内容查找暂未完成。'); }
}
function renderResults() {
  if (!lastResults) return;
  const items = lastResults.items.filter(item => resultFilter === 'all' || item.fit === resultFilter);
  if ($('result-sort').value === 'votes') items.sort((a,b) => (b.post.voteUpCount || 0) - (a.post.voteUpCount || 0));
  $('posts').replaceChildren(); for (const item of items) renderPost(item);
  $('result-count').textContent = `显示 ${items.length} 条 / 共 ${lastResults.items.length} 条`;
  $('filter-empty').hidden = items.length > 0 || lastResults.items.length === 0;
}
document.querySelectorAll('[data-result-filter]').forEach(button => button.addEventListener('click', () => {
  resultFilter = button.dataset.resultFilter;
  document.querySelectorAll('[data-result-filter]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  renderResults();
}));
$('result-sort').addEventListener('change', renderResults);
function showView(view) {
  const account = view === 'account'; $('account-view').hidden = !account; $('explore-view').hidden = account;
  document.body.dataset.view = account ? 'account' : 'explore';
  if (account) { $('nav-account').setAttribute('aria-current', 'page'); $('nav-explore').removeAttribute('aria-current'); }
  else { $('nav-explore').setAttribute('aria-current', 'page'); $('nav-account').removeAttribute('aria-current'); }
  history.replaceState(null, '', account ? '#account' : '#explore'); window.scrollTo(0,0);
}
$('nav-account').onclick = () => showView('account'); $('nav-explore').onclick = () => showView('explore'); $('back-explore').onclick = () => showView('explore');
document.querySelector('.brand').onclick = event => { event.preventDefault(); showView('explore'); };
$('query').value = (new URLSearchParams(location.hash.slice(1)).get('q') || '').slice(0,300);
showView(location.hash === '#account' ? 'account' : 'explore'); updateQueryChrome();
function renderPost(item) {
  const card = document.createElement('article'); card.className = 'post-card';
  const details = document.createElement('details'), summary = document.createElement('summary');
  const matched = item.matchedFactors || [], missing = item.unmatchedFactors || [];
  const badge = document.createElement('span'); badge.className = `match-badge ${matched.length ? 'has-match' : ''}`;
  const stars = item.rating;
  const labels = ['', '仅主题相关', '少量相关', '部分一致', '基本一致', '完全一致'];
  badge.textContent = stars ? `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} · ${labels[stars]}` : '仅按主题检索';
  badge.setAttribute('aria-label', stars ? `匹配度 ${stars} 星，${labels[stars]}` : '未选择具体条件，按主题检索');
  const title = document.createElement('h3'); title.textContent = item.post.title || '知乎内容';
  const brief = document.createElement('p'); brief.className = 'post-brief'; brief.textContent = item.brief;
  const tags = document.createElement('div'); tags.className = 'chips post-tags';
  for (const factor of matched.slice(0,2)) { const tag = document.createElement('span'); tag.className = 'chip'; tag.textContent = factor.value; tags.append(tag); }
  const toggle = document.createElement('span'); toggle.className = 'card-toggle';
  const collapsedLabel = document.createElement('span'); collapsedLabel.className = 'when-closed'; collapsedLabel.textContent = '展开匹配依据';
  const openLabel = document.createElement('span'); openLabel.className = 'when-open'; openLabel.textContent = '收起匹配依据'; toggle.append(collapsedLabel,openLabel);
  summary.append(badge,title,brief,tags,toggle); details.append(summary);
  const body = document.createElement('div'); body.className = 'post-evidence';
  if (stars) {
    const count = document.createElement('p');
    count.textContent = item.matchMethod === 'model'
      ? `标题或摘要支持 ${matched.length} / ${matched.length + missing.length} 项条件。`
      : `词语线索涉及 ${matched.length} / ${matched.length + missing.length} 项条件，仅凭词语最高评为 3 星。`;
    body.append(count);
  }
  if (item.fit === 'comparison') { const p = document.createElement('p'); p.className = 'match-gaps'; p.textContent = '这条内容主要讨论其他条件下的情况，可作对照参考，不代表直接适用于所选情景。'; body.append(p); }
  if (matched.length) {
    const label = document.createElement('h4'); label.textContent = '为什么与你的关注点相关'; body.append(label);
    const list = document.createElement('ul');
    for (const factor of matched) { const li = document.createElement('li'), strong = document.createElement('strong'), quote = document.createElement('p'); strong.textContent = factor.value; quote.textContent = `“${factor.evidenceQuote}”`; li.append(strong,quote); list.append(li); }
    body.append(list);
  } else { const p = document.createElement('p'); p.textContent = '这条内容与主题相关，搜索摘要尚不能确认它符合你的具体关注条件。'; body.append(p); }
  if (missing.length) { const p = document.createElement('p'); p.className = 'match-gaps'; p.textContent = `摘要尚未确认：${missing.map(f => f.value).join('、')}。`; body.append(p); }
  const note = document.createElement('p'); note.className = 'excerpt-note'; note.textContent = item.briefSource === 'model' ? '以上根据搜索摘要概括，具体论述请查看原帖。' : '以上为搜索摘要摘录，具体论述请查看原帖。'; body.append(note); details.append(body);
  const footer = document.createElement('div'); footer.className = 'post-footer';
  const author = document.createElement('span'); author.textContent = item.post.authorName || '知乎内容';
  const link = document.createElement('a'); link.className = 'original-link'; link.href = item.post.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = '查看知乎原帖 ↗'; footer.append(author,link);
  card.append(details,footer); $('posts').append(card);
}
$('search-again').onclick = () => run(searchPosts);
$('reset').onclick = () => run(async () => { try { await request('session','DELETE'); } catch(e) { if (!/会话/.test(e.message)) throw e; } await request('session','POST',{}); hideResults(); message('已开始新会话。'); });
run(async () => { await request('session','POST',{}); const s = await request('model/status'); $('model-status').textContent = s.configured ? '接口已就绪。' : s.keyPresent ? '已读取最终密钥，等待确认调用地址与模型名。' : '未找到最终密钥文件，请检查后端配置。'; message(s.configured ? '请输入你的问题。' : '配置未完整前不会调用任何旧接口。'); });
