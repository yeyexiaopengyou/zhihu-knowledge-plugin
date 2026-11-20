import http from 'node:http';
import { readFile, mkdir, open, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Repository, TopicContextService, DomainError } from './core.js';
import { loadBackendEnv } from '../config.js';
import { ContextPostRetriever } from './retrieval.js';
import { createFinalPostsService } from './final-posts.js';
import { ManualModelProvider } from './manual.js';
import { createChatModelClient, AutomaticQuestionnaireService } from './model-api.js';
import { createPostReviewer } from './post-review.js';

const directory = path.dirname(fileURLToPath(import.meta.url));
const COOKIE = 'zhitan_context';
const tokenOf = req => (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length+1);
const json = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw new DomainError(415, 'content_type', '请使用 application/json');
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > 32768) throw new DomainError(413, 'too_large', '请求过大'); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new DomainError(400, 'invalid_json', 'JSON 格式错误'); }
}

export function createContextServer(service, retriever, modelClient = createChatModelClient()) {
  const manual = new ManualModelProvider(service);
  const automatic = new AutomaticQuestionnaireService({ manual, client: modelClient });
  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      const host = req.headers.host;
      if (!/^(?:127\.0\.0\.1|localhost):\d+$/.test(host || '') || (req.headers.origin && req.headers.origin !== `http://${host}`) || req.headers['sec-fetch-site'] === 'cross-site') throw new DomainError(403, 'origin_not_allowed', '只允许本机同源访问');
      const url = new URL(req.url, `http://${host}`);
      const route = url.pathname;
      if (req.method === 'GET' && route === '/shared.css') {
        res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' }); res.end(await readFile(path.join(directory, '../../web/styles.css'))); return;
      }
      const files = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/theme.js': ['theme.js', 'text/javascript'], '/pet-poses.js': ['pet-poses.js', 'text/javascript'], '/pet.js': ['pet.js', 'text/javascript'] };
      if (req.method === 'GET' && files[route]) {
        const [file, type] = files[route];
        res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }); res.end(await readFile(path.join(directory, 'demo', file))); return;
      }
      const token = tokenOf(req);
      if (route === '/api/v1/topic-context/model/status' && req.method === 'GET') { json(res, 200, automatic.info()); return; }
      if (route === '/api/v1/topic-context/model/resolve' && req.method === 'POST') { json(res, 200, await automatic.resolve(token, await body(req))); return; }
      if (route.startsWith('/api/v1/topic-context/manual/')) throw new DomainError(410, 'mode_removed', '人工模式已停用，仅使用最终接口');
      if (route === '/api/v1/topic-context/session' && req.method === 'POST') {
        await body(req);
        // Avoid creating a new session on each refresh.
        if (token) {
          const session = await service.repo.transaction(s => { try { return { expiresAt: service.session(s, token).expiresAt }; } catch { return null; } });
          if (session) { json(res, 200, session); return; }
        }
        const session = await service.createSession();
        res.setHeader('Set-Cookie', `${COOKIE}=${session.token}; HttpOnly; SameSite=Strict; Path=/api/v1/topic-context; Max-Age=${Math.floor(service.ttlMs/1000)}`);
        json(res, 201, { expiresAt: session.expiresAt }); return;
      }
      if (route === '/api/v1/topic-context/session' && req.method === 'DELETE') {
        const result = await service.end(token);
        res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/api/v1/topic-context; Max-Age=0`);
        json(res, 200, result); return;
      }
      if (route === '/api/v1/topic-context/resolve' && req.method === 'POST') { json(res, 200, await automatic.resolve(token, await body(req))); return; }
      if (route === '/api/v1/topic-context/answers' && req.method === 'PUT') { json(res, 200, await service.update(token, await body(req))); return; }
      if (route === '/api/v1/topic-context/posts' && req.method === 'POST') {
        const input = await body(req);
        if (!retriever) throw new DomainError(503, 'search_unavailable', '尚未配置帖子检索服务');
        json(res, 200, await retriever.search(token, input)); return;
      }
      if (req.method === 'GET' && /^\/api\/v1\/topic-context\/topic_[a-f0-9]{24}$/.test(route)) { json(res, 200, await service.get(token, route.split('/').at(-1))); return; }
      throw new DomainError(404, 'not_found', '接口不存在');
    } catch (e) { if (!res.headersSent) json(res, e.status || 500, { error: { code: e.code || 'internal_error', message: e instanceof DomainError ? e.message : '服务暂时不可用，请重试' } }); else res.end(); }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadBackendEnv();
  const port = Number(process.env.TOPIC_CONTEXT_PORT || 3100);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('TOPIC_CONTEXT_PORT must be 1–65535');
  const dataDir = path.join(directory, '.local');
  await mkdir(dataDir, { recursive: true });
  // Refuse simultaneous processes sharing this JSON repository.
  const lockPath = path.join(dataDir, 'server.lock');
  let lock;
  try { lock = await open(lockPath, 'wx'); }
  catch { throw new Error('数据目录已锁定。请关闭其他问卷服务；若之前异常退出，确认无服务运行后删除 backend/topic-context/.local/server.lock。'); }
  await lock.writeFile(String(process.pid));
  const release = async () => { await lock.close(); await unlink(lockPath).catch(() => {}); };
  try {
    const repository = await new Repository(path.join(dataDir, 'store.json')).open();
    const service = new TopicContextService({ repository });
    const postsService = createFinalPostsService();
    const modelClient = createChatModelClient();
    const server = createContextServer(service, new ContextPostRetriever({ contextService: service, postsService, reviewer: createPostReviewer(modelClient) }), modelClient);
    server.on('error', async e => { console.error(`问卷服务启动失败：${e.code || 'unknown'}`); await release(); process.exitCode = 1; });
    server.listen(port, '127.0.0.1', () => console.log(`主题情景问卷：http://127.0.0.1:${port}`));
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { server.close(async () => { await release(); }); server.closeIdleConnections(); });
  } catch (e) { await release(); throw e; }
}
