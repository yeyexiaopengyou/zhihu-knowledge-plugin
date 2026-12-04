import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeStances, createStanceAnalysis} from '../stance-analysis.js';
const query = '上海大学生宿舍坠亡两日后被发现';
const bodies = ['我认为巡查遗漏延误发现，应核查管理责任。','我主张先核实当时的信息，再判断责任边界。','媒体转述家属要求说明情况，通报已公布。'];
const answers = bodies.map((body,i) => ({id:String(i), body, title:query}));
const item = i => ({id:String(i),quote:bodies[i],stance_reason:'该回答论述了相应主张'});
const draft = {has_divergence:true,conflict_axis:'如何判断巡查责任',sides:[
  {label:'核查管理疏漏',summary:'需要核查巡查缺口',items:[item(0),item(2)]},
  {label:'先核实事实',summary:'应依据当时信息判断',items:[item(1)]}]};
function client(...outputs) { return {info:()=>({configured:true}),generate:async()=>({output:outputs.shift()})}; }
test('仅保留同一争议轴上可溯源的作者主张，剔除被引用的家属立场',async()=>{
  const result=await analyzeStances(client(draft,{distinct:true,confirmed:[item(0),item(1)]}),query,answers);
  assert.equal(result.has_divergence,true);
  assert.deepEqual(result.sides.map(s=>s.items.map(i=>i.id)),[['0'],['1']]);
});
test('单侧、无证据、模型判为同向、未配置均不分组',async()=>{
  for(const check of [{distinct:false},{distinct:true,confirmed:[item(0)]},{distinct:true,confirmed:[item(0),{...item(1),quote:'未出现在正文中的立场观点'}]}]){
    assert.equal((await analyzeStances(client(draft,check),query,answers)).has_divergence,false);
  }
  assert.equal((await analyzeStances({info:()=>({configured:false})},query,answers)).has_divergence,false);
});
test('独立批次排除文章和示意数据；同一批次只执行一次归纳', async()=>{
  const svc=createStanceAnalysis(client(draft,{distinct:true,confirmed:[item(0),item(1)]}));
  const posts=answers.map(a=>({contentId:a.id,summary:a.body,contentType:'answer'}));
  assert.equal(svc.register(query,[posts[0],{...posts[1],contentType:'article'}]),null);
  const id=svc.register(query,posts);
  const [a,b]=await Promise.all([svc.get(id),svc.get(id)]);
  assert.equal(a.has_divergence,true);
  assert.deepEqual(a,b);
});

test('同一争议的双方位于第十一和第十二篇时仍可对照', async () => {
  const news = Array.from({length:10}, (_, i) => ({contentId:'news-' + i, summary:'仅转述通报。'}));
  const tail = answers.slice(0,2).map(a => ({contentId:a.id, summary:a.body}));
  const svc = createStanceAnalysis(client(draft, {distinct:true, confirmed:[item(0),item(1)]}));
  const result = await svc.get(svc.register(query, [...news, ...tail]));
  assert.equal(result.has_divergence, true);
  assert.deepEqual(result.sides.map(s => s.items.map(i => i.id)), [['0'],['1']]);
});
