// Presentation fields extend search results without changing the original post package.
const normalize = text => String(text || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const yearIn = text => Number(String(text || '').match(/(?:19|20)\d{2}(?=年)/)?.[0]) || 0;
const explicitHistory = /历史(?:同类事件|旧案|案例)|(?:旧案|往年案例|前案)(?:回顾|对照|复盘)|回顾.{0,12}(?:旧案|往年事件)/;
const incident = /事件|事故|坠亡|遇难|失踪|通报|地震|火灾|爆炸|袭击|案件|停运|灾害|洪灾/;
const questionId = post => String(post.url || '').match(/\/question\/(\d+)/)?.[1];
const published = p => Date.parse(p.createTime || p.editTime || '') || 0;

function cardCopy(excerpt, fallback, sourceQuestion, review) {
  const sentences = (excerpt || fallback || '').split(/(?<=[。！？!?；;])|\n+/u)
    .map(s => s.trim()).filter(s => s && normalize(s) !== normalize(sourceQuestion));
  const candidates = sentences.flatMap((s, i) => {
    // Prefer complete sentences. Split long passages at clauses to find a concise extract.
    const pieces = [...s].length > 60 ? s.match(/[^，,]+[，,]?/gu) || [s] : [s];
    return pieces.map((text, j) => {
      let rank = Math.min(normalize(text).length, 28);
      if (/通报|调查|发现|回应|核实|导致|原因|需要|应当|认为|已经|显示|确认|关键|风险|建议/.test(text)) rank += 12;
      if (/^(?:最近|这两天|近日).{0,10}(?:新闻|报道)|^(?:据.{1,20}(?:介绍|表示)|\d{1,2}月\d{1,2}日)[，,。\s]*$/.test(text)) rank -= 25;
      return { text: text.trim(), rank: rank - Math.min(i * 1.25, 6) - j * .1 };
    });
  });
  const best = [...candidates].sort((a, b) => b.rank - a.rank)[0]?.text || fallback || '原帖未提供摘要';
  const summary = review?.briefSource === 'model' ? review.brief : best;
  const summary_title = [...summary].length > 52 ? [...summary].slice(0, 51).join('') + '…' : summary.replace(/[，,]$/u, '');
  const bullets = [];
  const points = candidates.length < 3 ? candidates.flatMap(c => c.text.split(/[，,]/u)) : candidates.map(c => c.text);
  for (const part of points) {
    const key = normalize(part);
    if (key.length < 3 || [summary, ...bullets].some(s => normalize(s).includes(key) || key.includes(normalize(s)))) continue;
    bullets.push(part.trim().replace(/[，,]$/u, ''));
    if (bullets.length === 3) break;
  }
  return {summary_title, bullets};
}

export function describePosts(posts, query, reviews = []) {
  const subject = normalize(query);
  const pairs = [...new Set(Array.from(subject.slice(1), (_, i) => subject.slice(i, i + 2)))];
  const sameTitle = p => {
    const title = normalize(p.title);
    return subject && (title.includes(subject) || (pairs.length >= 8 && pairs.filter(pair => title.includes(pair)).length / pairs.length >= .85));
  };
  const anchors = posts.filter(sameTitle);
  const ids = new Set(anchors.map(questionId).filter(Boolean));
  // Publication dates are not event dates. Only use years explicitly named in anchored titles.
  const anchorYears = [...new Set(anchors.map(p => yearIn(p.title)).filter(Boolean))];
  const year = yearIn(query) || (anchorYears.length === 1 ? anchorYears[0] : 0);
  return posts.map((post, index) => {
    const review = reviews[index];
    const excerpt = post.summary || '';
    const source_question = post.contentType === 'article' ? '' : post.title || '';
    const {summary_title, bullets} = cardCopy(excerpt, post.headline, source_question, review);
    const content = excerpt || post.headline || post.title || '';
    const category = /问责|追责|担责|责任|失职|赔偿|监管义务/.test(content) ? '责任讨论'
      : /原因|因为|因此|分析|导致|根源|因素|关键在/.test(content) ? '原因分析' : '事实经过';
    const same = sameTitle(post) || ids.has(questionId(post));
    const otherYear = yearIn(post.title);
    const oldCaseLead = /^(?:旧案回顾|前案复盘|历史同类事件|回顾.{0,12}旧案)/.test(excerpt);
    const historical = oldCaseLead || (!same && (explicitHistory.test(post.title) ||
      (incident.test(query) && incident.test(post.title) && otherYear && year && otherYear < year)));
    let relation = same || review?.eventRelation === 'topic' ? 'topic' : 'unconfirmed';
    if (historical || review?.eventRelation === 'historical') relation = 'historical';
    return { summary_title, bullets, excerpt, source_question, category, event_relation: relation, is_historical_case: relation === 'historical' };
  });
}

export function matchingFields(item, factors) {
  const chosen = factors.filter(f => f.source.type !== 'question_text');
  if (!chosen.length) return {};
  const hits = new Set(item.matchedFactors.map(f => f.factorId));
  const matched_dimensions = [...new Set(chosen.filter(f => hits.has(f.id)).map(f => f.value))];
  const stars = Math.max(1, Math.min(5, item.rating || 1));
  const coverage = chosen.filter(f => hits.has(f.id)).length / chosen.length;
  const match_score = coverage ? Math.round((stars - 1 + coverage) * 20) : 0;
  return { match_score, match_level: stars >= 4 && match_score >= 70 ? 'high' : match_score >= 35 ? 'medium' : 'reference', matched_dimensions };
}

export function sortSearchItems(items, sort) {
  const post = item => item.post || item;
  if (sort === 'votes') return items.sort((a, b) => post(b).voteUpCount - post(a).voteUpCount);
  if (sort === 'time') return items.sort((a, b) => published(post(b)) - published(post(a)));
  if (sort === 'match') return items.sort((a, b) => (b.match_score || 0) - (a.match_score || 0) || (b.relevance || 0) - (a.relevance || 0));
  return items;
}
