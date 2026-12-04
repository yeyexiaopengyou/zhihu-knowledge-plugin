import test from 'node:test';
import assert from 'node:assert/strict';
import { describePosts, matchingFields, sortSearchItems } from '../result-analysis.js';

test('卡片保留完整摘录并扣除与标题及其他要点重复的句子', () => {
  const excerpt = '警方发布通报。调查仍在进行。调查仍在进行。家属已经收到通知。';
  const post = {title: '事件进展如何？', summary: excerpt};
  const [row] = describePosts([post], '事件进展');
  assert.equal(row.summary_title, '警方发布通报。');
  assert.equal(row.source_question, post.title);
  assert.equal(row.excerpt, excerpt);
  assert.deepEqual(row.bullets, ['调查仍在进行。', '家属已经收到通知。']);
  assert.equal(row.category, '事实经过');
});
test('跨年旧案、同一事件的早期报道及尚未确认归属的材料分别处理', () => {
  const posts = [
    {title: '2026年校园火灾', createTime: '2025-12-31'},
    {title: '回顾2021年另一所学校火灾'},
    {title: '校园消防规范', createTime: '2020-01-01'},
  ];
  assert.deepEqual(describePosts(posts, '2026年校园火灾').map(p => p.event_relation), ['topic','historical','unconfirmed']);
});
test('匹配度基于已选角度和已有证据，默认综合无匹配字段', () => {
  const factors = [{id:'focus',value:'时间线',source:{type:'user_answer'}},{id:'fact',value:'上海',source:{type:'question_text'}}];
  const item = {rating:5,matchedFactors:[{factorId:'focus'},{factorId:'fact'}]};
  assert.deepEqual(matchingFields(item,factors), {match_score:100,match_level:'high',matched_dimensions:['时间线']});
  assert.deepEqual(matchingFields(item,[]), {});
  const rows = [{match_score:20,post:{voteUpCount:9,createTime:'2026-01-01'}},{match_score:90,post:{voteUpCount:2,createTime:'2026-02-01'}}];
  assert.equal(sortSearchItems([...rows],'match')[0], rows[1]);
  assert.equal(sortSearchItems([...rows],'votes')[0], rows[0]);
  assert.equal(sortSearchItems([...rows],'time')[0], rows[1]);
});

test('同名选项以因子编号分别计算覆盖率', () => {
  const factors = ['goal','compare'].map(id => ({id,value:'现金流',source:{type:'user_answer'}}));
  const score = ids => matchingFields({rating:5,matchedFactors:ids.map(factorId => ({factorId}))},factors).match_score;
  assert.equal(score(['goal']),90);
  assert.equal(score(['goal','compare']),100);
});
