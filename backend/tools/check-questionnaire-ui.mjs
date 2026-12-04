// Run with Playwright installed: node tools/check-questionnaire-ui.mjs
// PLAYWRIGHT_MODULE and BROWSER_EXECUTABLE can point to an existing installation.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApiServer } from '../server.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE || undefined });
const server = createApiServer({ config: {} });
const topic = '上海大学生宿舍坠亡两日后被发现';
const questions = [
  ['关注重点', '校园应急流程', '校方与警方回应', '同类校园安全事件对照'],
  ['核心议题', '发现延迟的原因', '宿舍管理与巡查制度', '学生心理与预警机制'],
  ['信源对比视角', '官方通报与校方声明', '媒体报道与现场描述', '学生及家属说法'],
].map(([title, ...labels], index) => ({
  id: 'q' + index, title, text: title, selection_mode: index === 1 ? 'single' : 'multi', source_comparison: index === 2,
  hint: ['可多选', '单选 · 再次点击可取消', '可多选 · 选 2 项以上支持交叉对照'][index],
  options: labels.map((label, i) => ({ id: 'a' + i, label })),
}));

try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const [width, action] of [[1920, 'skip'], [1440, 'apply'], [1280, 'apply'], [900, 'skip'], [390, 'skip'], [320, 'empty']]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const initialTheme = { 1920: 'warm', 1440: 'dark', 1280: 'arcade', 900: 'dark', 390: 'arcade', 320: 'warm' }[width];
    await page.addInitScript(theme => localStorage.setItem('zhihu-knowledge-display-mode', theme), initialTheme);
    const primaryMatch = width === 1280
      ? { match_score: 57, rating: 3, match_level: 'medium' }
      : { match_score: 87, rating: 4, match_level: 'high' };
    const writes = [], paths = [];
    const cards = [0, 1].map(i => ({contentId: String(i + 1), title: topic, source_question: topic.repeat(20), category: i ? '责任讨论' : '原因分析', summary_title: '结论' + i, bullets: ['上海大学生宿舍，上海大学生宿舍。', '要点乙'], voteUpCount: i * 100, excerpt: '原文摘录' + i, summary: '原文摘录' + i, createTime: '2026-11-20', url: 'https://www.zhihu.com/question/' + (i + 1)}));
    await page.route('**/*', async route => {
      const { pathname, origin } = new URL(route.request().url());
      if (origin !== base) return route.abort();
      if (!pathname.startsWith('/api/')) return route.continue();
      paths.push(pathname);
      const endpoint = pathname.split('/').pop();
      let json = {};
      if (endpoint === 'session') json = { token: 'fixture' };
      if (endpoint === 'resolve') json = { applicable: true, topic: { key: 'fixture' },
        questionnaire: { version: '1', questions }, context: { revision: 0, answers: [] } };
      if (endpoint === 'answers') { writes.push(route.request().postDataJSON()); json = { revision: 1 }; }
      if (endpoint === 'posts') {
        assert.equal(route.request().postDataJSON().sort, 'default');
        const sources = (writes.at(-1)?.selections.q2 || []).length >= 2 ? questions[2].options.slice(0, 2).map(o => ({ label: o.label, query: topic + o.label })) : [];
        const items = cards.map((post,i) => ({ ...post, post, matchedQueries: sources[i] ? [sources[i].query] : [],
          matchedFactors: action === 'apply' && !i ? [{factorId:'custom:0',questionId:'custom:0',value:'校园应急流程', evidenceQuote:post.summary, evidenceField:'summary', method:'model'}] : [], ...(action === 'apply' && { ...(i ? { match_score: 30, rating: 2, match_level: 'reference' } : primaryMatch), matched_dimensions: i ? [] : ['校园应急流程'] }) }));
        json = { stance_batch:"fixture", items, meta: { status: items.length ? 'ok' : 'empty' }, plan: { factors: sources, focusedQuestion: topic, sourceComparisons: sources } };
      }
      if (pathname === '/api/stance/fixture') json = action === 'apply' ? {has_divergence:true,conflict_axis:'如何判断巡查责任',sides:cards.map((p,i)=>({label:i?'先核实事实':'核查管理责任',summary:'关于巡查的具体论据',items:[{id:p.contentId,stance_reason:'作者提出巡查依据',quote:p.summary}]}))} : {has_divergence:false,sides:[]};
      if (pathname === '/api/posts/search') json = { stance_batch:"fixture", posts: cards, meta: { mode: 'official' } };
      if (pathname === '/api/web/search') json = { results: [{title:'背景资料',url:'https://example.com/facts',sourceDomain:'example.com',updatedAt:'2026-11-01'}], meta:{mode:'official'} };
      return route.fulfill({ json });
    });
    await page.goto(base + '/app/?q=' + encodeURIComponent(topic));
    await page.locator('#zhtan-cover-go').click();
    await page.locator('#questionnaire-form').waitFor({ state: 'visible' });
    const groups = page.locator('.angle-group');
    const chip = (group, option) => groups.nth(group).locator('.angle-chip').nth(option);
    assert.equal(await groups.count(), 3);
    assert.equal(await page.locator('#questionnaire-query').innerText(), topic);
    assert.ok(await page.locator('#questionnaire-submit').isEnabled());
    const sizes = await page.locator('.search-questionnaire').evaluate(el => ({
      width: el.getBoundingClientRect().width, overflow: document.documentElement.scrollWidth > innerWidth,
      innerOverflow: el.scrollWidth > el.clientWidth, height: el.querySelector('.angle-chip').offsetHeight,
    }));
    assert.ok(sizes.width <= 720 && !sizes.overflow && !sizes.innerOverflow && sizes.height >= 44, JSON.stringify(sizes));
    await chip(1, 0).click();
    await chip(1, 1).click();
    assert.equal(await chip(1, 0).getAttribute('aria-pressed'), 'false');
    await chip(1, 1).click();
    assert.equal(await page.locator('#questionnaire-submit').innerText(), '查看综合概览');
    await chip(2, 0).click();
    await chip(2, 1).click();
    assert.match(await groups.nth(2).innerText(), /已开启 2 类信源交叉对照/);
    await page.locator('#angle-extra summary').click();
    const input = page.locator('#angle-input');
    await input.fill('长'.repeat(41));
    await input.press('Enter');
    assert.equal(await page.locator('#angle-custom button').count(), 0);
    await input.fill('历史通报');
    await input.press('Enter');
    await page.getByRole('button', { name: '移除历史通报' }).click();
    if (action === 'apply') await chip(0, 0).click();
    await input.fill('校园应急流程');
    await page.locator('#angle-add').click();
    assert.match(await page.locator('#angle-count').innerText(), action === 'apply' ? /已选 4 项/ : /已选 3 项/);
    // Exercise both the persisted theme on entry and a live change with an answer selected.
    const surfaces = { warm: 'rgb(255, 255, 255)', dark: 'rgb(30, 36, 39)', arcade: 'rgb(13, 16, 24)' };
    const selected = { warm: 'rgb(252, 243, 239)', dark: 'rgb(58, 42, 35)', arcade: 'rgb(0, 240, 255)' };
    for (const theme of [initialTheme, ...Object.keys(surfaces).filter(t => t !== initialTheme)]) {
      if (theme !== initialTheme) await page.evaluate(t => applyTheme(t, false), theme);
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      const appearance = await page.evaluate(() => {
        const style = selector => getComputedStyle(document.querySelector(selector));
        return {
          card: style('.search-questionnaire').backgroundColor, input: style('#angle-input').backgroundColor,
          selected: style('.angle-chip[aria-pressed="true"]').backgroundColor, added: style('.angle-added').backgroundColor,
          radius: style('.search-questionnaire').borderTopLeftRadius,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      assert.deepEqual(appearance, { card: surfaces[theme], input: surfaces[theme], selected: selected[theme],
        added: selected[theme], radius: theme === 'arcade' ? '0px' : '16px', overflow: false }, width + 'px ' + theme);
    }
    await page.evaluate(() => applyTheme('warm', false));
    if (action === 'empty') await page.locator('#angle-clear').click();
    await page.locator(action === 'skip' ? '#questionnaire-skip' : '#questionnaire-submit').click();
    await page.locator('body[data-view="results"]').waitFor();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].skipped, action === 'skip');
    assert.deepEqual(writes[0].custom_angles || [], action === 'apply' ? ['校园应急流程'] : []);
    assert.deepEqual(writes[0].selections.q2 || [], action === 'apply' ? ['a0', 'a1'] : []);
    assert.ok(paths.includes(action === 'skip' ? '/api/posts/search' : '/api/v1/topic-context/posts'));
    const results = page.locator('#view-results');
    assert.equal(await results.locator('#result-list mark, #contrast-sides mark, #web-facts mark').count(),0);
    if (width === 1920) {
      const cases = [
        ['深圳福田区多所学校', ['福田区', '深圳', '学校']],
        ['海淀区。医院', ['海淀区', '医院']],
        ['黄仁勋离职会导致英伟达股价下跌吗', ['黄仁勋', '英伟达', '离职', '股价']],
        ['王小明刚离职', ['王小明', '离职']],
        ['土木工程大三学生是就业还是考研', ['土木工程', '就业', '考研']],
        ['大三想考公还是考研', ['考公', '考研']],
        ['去北京大学生物系读研', ['生物系', '读研']],
        ['现在是不是经济下行期', ['经济下行期']],
        ['《三体：黑暗森林》值得看吗', ['三体：黑暗森林']],
        ['APEC 世纪晚宴菜单曝光', ['APEC', '晚宴', '菜单']],
        ['C++、C#、Wi-Fi 7 和 USB-C', ['C++', 'C#', 'Wi-Fi 7', 'USB-C']],
        ['50 万预算，2.5 万抉择', ['50万', '2.5万']],
      ];
      const extracted = await page.evaluate(queries => queries.map(query => activeKeywords(query)), cases.map(([query]) => query));
      cases.forEach(([query, expected], i) => {
        const words = extracted[i];
        assert.ok(!words.includes('想考公') && !words.includes('系读研'));
        assert.ok(expected.every(word => words.includes(word)), query + ' → ' + words.join('、'));
        assert.ok(words.every(word => query.includes(word) || query.replaceAll(' ', '').includes(word)), query);
        for (const word of expected) {
          assert.ok(!words.some(other => other !== word && word.includes(other)), query + ' contains a fragment of ' + word);
        }
      });
      const withoutSegmenter = await page.evaluate(() => {
        const segmenter = Intl.Segmenter;
        try {
          Intl.Segmenter = undefined;
          return activeKeywords('航天工程火箭发动机，C++');
        } finally {
          Intl.Segmenter = segmenter;
        }
      });
      assert.deepEqual(withoutSegmenter, ['航天工程火箭发动机', 'C++']);
      assert.ok(await results.locator('#kw-list [data-word="坠亡"]').isVisible());
      assert.equal(await results.locator('#kw-list [data-word="坠"], #kw-list [data-word="亡"]').count(), 0);
    }
    const word = results.locator('#kw-list [data-word="上海"]');
    await word.hover();
    const line = results.locator('#post-1 li').first();
    assert.deepEqual(await line.locator('mark').allTextContents(), ['上海']);
    await word.click();
    await page.mouse.move(0,0);
    assert.deepEqual(await line.locator('mark').allTextContents(), ['上海']);
    await word.click();
    await page.mouse.move(0,0);
    assert.equal(await line.locator('mark').count(),0);
    await results.locator('[data-dim="stance"]').click();
    await page.waitForFunction(() => !document.querySelector('#contrast-reason').textContent.includes('正在'));
    assert.match(await results.locator('#contrast-reason').innerText(), action === 'apply' ? /巡查责任/ : /暂未形成明显观点对立/);
    assert.equal(await results.locator('#contrast-sides mark').count(),0);
    if (action === 'apply') await results.locator('[data-dim="source"]').click();
    if (action === 'apply') {
      const pills = results.locator('#kw-list .kw-pill');
      const words = () => pills.evaluateAll(nodes => nodes.map(el => el.dataset.word));
      const before = await words();
      assert.ok(before.length >= 2);
      await pills.first().scrollIntoViewIfNeeded();
      const firstBox = await pills.first().boundingBox(), lastBox = await pills.last().boundingBox();
      await page.mouse.move(firstBox.x + 10, firstBox.y + firstBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(lastBox.x + lastBox.width - 3, lastBox.y + lastBox.height / 2, {steps: 12});
      await page.mouse.up();
      assert.equal((await words()).at(-1), before[0]);
      await results.locator('#kw-reset').click();
      assert.deepEqual(await words(), before);
      if (width === 1440) {
        for (let i = 0; i < before.length; i += 1) await pills.last().locator('.kw-del').click();
        assert.deepEqual(await words(), []);
        assert.ok(await results.locator('#kw-reset').isVisible());
        const input = results.locator('#kw-add-input');
        await input.fill('USB-C');
        await input.press('Enter');
        assert.deepEqual(await words(), ['USB-C']);
        await results.locator('#kw-reset').click();
        assert.deepEqual(await words(), before);
      }
    }
    const first = results.locator('#post-1');
    if (action === 'apply') {
      await page.emulateMedia({reducedMotion:'no-preference'});
      await first.hover();
      await page.waitForFunction(() => {
        const style = getComputedStyle(document.getElementById('post-1'));
        return style.transitionProperty.includes('transform') && new DOMMatrix(style.transform).m42 < -5;
      });
      await page.emulateMedia({reducedMotion:'reduce'});
    }
    const side = await results.locator('#contrast').boundingBox();
    const card = await first.boundingBox();
    if (width > 860) assert.ok(card.x + card.width < side.x, 'sidebar overlaps a hovered result at ' + width);
    for (const actionButton of await first.locator('.result-actions button').all()) {
      await actionButton.scrollIntoViewIfNeeded();
      await actionButton.click({trial:true});
      const box = await actionButton.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
      if (width > 860) assert.ok(box.x + box.width < side.x);
    }
    assert.equal(await first.locator('h3').innerText(), '结论0');
    await first.getByRole('button', { name:'展开原文' }).click();
    assert.equal(await first.locator('.result-excerpt').innerText(), '原文摘录0');
    await first.getByRole('button', { name:'收起原文' }).click();
    await first.getByRole('button', { name:'收藏对比', exact:true }).click();
    await results.locator('#lived-toggle button').click();
    assert.equal(await results.locator('.post-preview').count(), 1);
    await results.locator('#lived-toggle button').click();
    await results.locator('#web-facts-list .web-fact').waitFor();
    assert.equal(await results.locator('#web-facts-list .web-fact').count(), 1);
    assert.equal(await results.locator('.kw-grip').count(), await results.locator('.kw-pill').count());
    if (width <= 640) {
      await page.evaluate(() => window.scrollTo(0, 0));
      const headerBoxes = await page.locator('#brand, #search-input, #search-submit, #nav-account').evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()));
      assert.ok(headerBoxes.every(r => r.left >= 0 && r.right <= width + 1), JSON.stringify(headerBoxes));
    }
    if (width === 320) {
      const longWord = 'LongIdentifier'.repeat(12);
      const keywordLayout = await page.evaluate(word => {
        syncRankKeywords(word, true);
        renderKwBar();
        const pill = document.querySelector('#kw-list .kw-pill');
        const bounds = pill.getBoundingClientRect();
        const layout = { text: pill.querySelector('.kw-label').textContent, withinViewport: bounds.right <= innerWidth };
        syncRankKeywords(state.query, true);
        renderKwBar();
        return layout;
      }, longWord);
      assert.deepEqual(keywordLayout, { text: longWord, withinViewport: true });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflow, false, 'results overflow at width ' + width);
    if (action === 'apply') {
      assert.equal(await results.locator('#sort-options [aria-pressed=true]').innerText(),'综合');
      assert.equal(await results.locator('.post-preview').first().getAttribute('id'),'post-2');
      assert.match(await results.locator('#angle-impact').innerText(),/1 篇命中/);
      await results.locator('#sort-options [data-sort="match"]').click();
      assert.match(await results.locator('#angle-impact').innerText(),/1 篇比综合排序更靠前/);
      assert.match(await first.locator('.result-hit').innerText(),/提前 1 位/);
      assert.match(await first.locator('.result-hit').innerText(),/摘要依据「原文摘录0」/);
      assert.match(await results.locator('#post-2 .result-hit').innerText(),/保留作背景参考/);
      const badge = first.locator('.match-badge');
      const medium = primaryMatch.match_level === 'medium';
      assert.equal(await badge.innerText(), medium ? '部分契合' : '高度契合');
      assert.ok((await badge.getAttribute('title')).includes(primaryMatch.match_score + '/100'));
      const backgrounds = {
        warm: [medium ? 'rgb(241, 237, 231)' : 'rgb(249, 231, 222)', 'rgb(247, 244, 239)'],
        dark: [medium ? 'rgb(35, 42, 45)' : 'rgb(58, 42, 35)', 'rgb(20, 24, 26)'],
        arcade: [medium ? 'rgb(13, 16, 24)' : 'rgb(0, 240, 255)', 'rgb(13, 16, 24)'],
      };
      for (const theme of ['dark', 'arcade', 'warm']) {
        await page.evaluate(t => applyTheme(t, false), theme);
        for (const [i, el] of [badge, results.locator('#post-2 .match-badge')].entries()) {
          const style = await el.evaluate(node => {
            const css = getComputedStyle(node);
            return [css.backgroundColor, css.borderTopLeftRadius, css.borderTopStyle];
          });
          assert.equal(style[0], backgrounds[theme][i], theme + ' badge background');
          assert.equal(style[1], theme === 'arcade' ? '0px' : '20px');
          if (theme === 'arcade' && medium && i === 0) assert.equal(style[2], 'dashed');
        }
      }
      assert.match(await first.locator('.result-hit').innerText(),/补充：校园应急流程/);
      assert.doesNotMatch(await first.locator('.result-hit').innerText(),/关注：校园应急流程/);
      const sides = page.locator('#contrast-sides .contrast-side');
      assert.deepEqual(await sides.locator('h3').allTextContents(), questions[2].options.slice(0, 2).map(o => o.label));
      assert.equal(await sides.locator('.source-btn').count(), 2);
      await results.locator('#compare-wide').click();
      assert.equal(await page.locator('#compare-dialog').evaluate(el => el.open), true);
      await page.locator('#compare-wide-sides button[data-id="2"]').click();
      await page.locator('#post-2.is-flash').waitFor();
      await results.locator('#result-angles button').filter({hasText:'官方通报与校方声明'}).click();
      await page.waitForFunction(() => document.querySelector('#contrast-dims [aria-pressed=true]')?.dataset.dim === 'timeline');
      assert.deepEqual(writes.at(-1).selections.q2, ['a1']);
      await first.locator('h3').click();
      await page.locator('body[data-view="workbench"]').waitFor();
      assert.equal(await page.locator('#post-card .post-summary').innerText(), cards[0].summary);
      assert.match(await page.locator('#post-card .result-hit').innerText(), /校园应急流程.*原文摘录0/s);
    } else {
      assert.equal(await results.locator('.match-badge').count(), 0);
      assert.equal(await results.locator('#angle-impact').isVisible(), false);
      assert.equal(await results.locator('#sort-options [aria-pressed=true]').innerText(), '综合');
      const sort = width === 900 ? 'time' : 'votes';
      await results.locator('#sort-options [data-sort="' + sort + '"]').click();
      await results.getByRole('button', {name:'补充筛选条件'}).click();
      await page.locator('body[data-view="questionnaire"]').waitFor();
      await page.locator('#questionnaire-skip').click();
      await page.locator('body[data-view="results"]').waitFor();
      assert.equal(await results.locator('#sort-options [aria-pressed=true]').getAttribute('data-sort'), sort);
    }
    await page.close();
    console.log(width + 'px ' + action + ' OK');
  }
} finally {
  await browser.close();
  if (server.listening) await new Promise(resolve => server.close(resolve));
}
