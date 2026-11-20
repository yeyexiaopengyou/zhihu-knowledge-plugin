import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinalPostsService } from './final-posts.js';
import { readFinalKey } from './model-api.js';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

test('最终搜索仅返回官方来源，排除当前帖后截取数量', async () => {
  let count;
  const service = createFinalPostsService({ client: { async search(query, limit) { count = limit; return ['current','a','b'].map(contentId => ({ contentId, isSample:false })); } } });
  const r = await service.search('检索词',1,'current');
  assert.equal(count,2); assert.deepEqual(r.posts.map(p => p.contentId),['a']); assert.equal(r.meta.mode,'official');
});
test('最终接口失败不回退本地示例，也不泄露上游错误', async () => {
  const s = createFinalPostsService({ client: { async search() { throw Error('private upstream details'); } } });
  await assert.rejects(s.search('检索词',1), e => e.code === 'posts_unavailable' && !e.message.includes('private'));
});

test('多个会话的搜索共享排队和间隔，某次失败后后续搜索仍能执行', async () => {
  let clock = 0, active = 0, maximumActive = 0;
  const starts = [], waits = [];
  const service = createFinalPostsService({
    now: () => clock,
    wait: async ms => { waits.push(ms); clock += ms; },
    client: { async search(query) {
      starts.push({ query, time: clock });
      maximumActive = Math.max(maximumActive, ++active);
      await new Promise(resolve => setImmediate(resolve));
      clock += 200;
      active--;
      if (query === 'failure') throw Error('private upstream details');
      return [{ contentId: query, isSample: false }];
    } },
  });
  const result = await Promise.allSettled(['first', 'failure', 'third', 'fourth'].map(q => service.search(q, 1)));
  assert.equal(maximumActive, 1);
  assert.deepEqual(starts.map(s => s.time), [0, 1000, 2000, 3000]);
  assert.deepEqual(waits, [800, 800, 800]);
  assert.deepEqual(result.map(r => r.status), ['fulfilled', 'rejected', 'fulfilled', 'fulfilled']);
  assert.equal(result[1].reason.code, 'posts_unavailable');
  assert.equal(result[3].value.posts[0].contentId, 'fourth');
});
test('最终密钥只来自指定文件；不含扩展名也可读，冲突时拒绝', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(),'zhihu-final-key-test-'));
  try {
    assert.equal(readFinalKey(dir),'');
    await writeFile(path.join(dir,'DS_key.txt'),'old-secret-ignored'); assert.equal(readFinalKey(dir),'');
    await writeFile(path.join(dir,'知乎_key.txt'),'test-final-secret'); assert.equal(readFinalKey(dir),'test-final-secret');
    await writeFile(path.join(dir,'知乎_key'),'another-test-secret'); assert.throws(() => readFinalKey(dir));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
