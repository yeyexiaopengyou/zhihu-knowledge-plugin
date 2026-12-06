import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Repository, TopicContextService, DomainError } from './core.js';
import { ContextPostRetriever } from './retrieval.js';
import { createFinalPostsService } from './final-posts.js';
import { ManualModelProvider } from './manual.js';
import { createChatModelClient, readModelConfig, AutomaticQuestionnaireService } from './model-api.js';
import { createPostReviewer } from './post-review.js';

const directory = path.dirname(fileURLToPath(import.meta.url));
const COOKIE = 'zhitan_context';
const CLIENT_HEADER = 'x-zhitan-client';
const CLIENT_VALUE = 'questionnaire';
const localClientOrigin = /^(?:chrome-extension:\/\/[a-p]{32}|https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)$/u;
const localHost = /^(?:127\.0\.0\.1|localhost):\d+$/u;
// 本机跑：只认 127.0.0.1 / localhost（防 DNS rebinding）。
// 公网部署（Render / AiWorks）：域名是平台的，必须放开，否则 /app/ 里问卷整条链路 403。
const publicDeploy = /^(?:1|true)$/iu.test(process.env.ZHITAN_PUBLIC || '') || Boolean(process.env.RENDER);
const originHostOf = value => { try { return new URL(value || '').host.toLowerCase(); } catch { return ''; } };
const tokenOf = req => (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length+1);
const json = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw new DomainError(415, 'content_type', '请使用 application/json');
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > 32768) throw new DomainError(413, 'too_large', '请求过大'); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new DomainError(400, 'invalid_json', 'JSON 格式错误'); }
}

function createContextHandler(service, retriever, modelClient = createChatModelClient(), stance) {
  const manual = new ManualModelProvider(service);
  const automatic = new AutomaticQuestionnaireService({ manual, client: modelClient });
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      const host = String(req.headers.host || '').toLowerCase();
      if (!publicDeploy && !localHost.test(host)) throw new DomainError(403, 'origin_not_allowed', '只允许本机访问');
      const route = new URL(req.url, 'http://localhost').pathname;
      const assets = new Map([
        ['/questionnaire/', ['questionnaire/index.html', 'text/html']],
        ['/questionnaire/shared.css', ['styles.css', 'text/css']],
        ...['app.js','pet.js','pet-poses.js','theme.js','style.css'].map(file =>
          ['/questionnaire/' + file, ['questionnaire/' + file, file.endsWith('.css') ? 'text/css' : 'text/javascript']]),
      ]);
      if (req.method === 'GET' && assets.has(route)) {
        const [file, type] = assets.get(route);
        const content = await readFile(path.join(directory, '../../web', file));
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
        res.end(content);
        return;
      }
      const origin = req.headers.origin;
      const inline = req.headers[CLIENT_HEADER] === CLIENT_VALUE;
      const isApi = route.startsWith('/api/v1/topic-context/');
      const sameHost = Boolean(origin) && originHostOf(origin) === host;
      const crossOrigin = (origin && !sameHost) || req.headers['sec-fetch-site'] === 'cross-site';
      const approvedOrigin = origin && localClientOrigin.test(origin);
      if (isApi && approvedOrigin && req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Zhitan-Client',
          'Access-Control-Allow-Private-Network': 'true',
          Vary: 'Origin',
        });
        res.end();
        return;
      }
      if (crossOrigin && !(isApi && inline && approvedOrigin)) throw new DomainError(403, 'origin_not_allowed', '问卷只允许本机知探页面访问');
      if (isApi && inline && approvedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
      const token = inline ? /^Bearer ([A-Za-z0-9_-]{43})$/u.exec(req.headers.authorization || '')?.[1] : tokenOf(req);
      if (route === '/api/v1/topic-context/model/status' && req.method === 'GET') { const { cacheKey, ...status } = automatic.info(); json(res, 200, status); return; }
      if (route === '/api/v1/topic-context/model/resolve' && req.method === 'POST') {
        const input = await body(req);
        json(res, 200, await automatic.resolve(token, input, { forSearch: inline }));
        return;
      }
      if (route.startsWith('/api/v1/topic-context/manual/')) throw new DomainError(410, 'mode_removed', '人工模式已停用，仅使用最终接口');
      if (route === '/api/v1/topic-context/session' && req.method === 'POST') {
        await body(req);
        // Avoid creating a new session on each refresh.
        if (token) {
          const session = await service.repo.transaction(s => { try { return { expiresAt: service.session(s, token).expiresAt }; } catch { return null; } });
          if (session) { json(res, 200, inline ? { ...session, token } : session); return; }
        }
        const session = await service.createSession();
        if (inline) { json(res, 201, session); return; }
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
        if (inline && typeof input?.topicKey === 'string') {
          const status = (await service.get(token, input.topicKey)).status;
          // skipped 是合法状态：没选筛选条件，仍然可以看这批检索结果（buildSearchPlan 会退化成无 factor）
          if (status !== 'answered' && status !== 'skipped') {
            throw new DomainError(409, 'questionnaire_required', '请先提交本次问卷，再查看筛选结果');
          }
        }
        const result = await retriever.search(token, input);
        json(res, 200, { ...result, stance_batch: stance?.register(result.plan.base, result.items.map(i => i.post)) }); return;
      }
      if (req.method === 'GET' && /^\/api\/v1\/topic-context\/topic_[a-f0-9]{24}$/.test(route)) { json(res, 200, await service.get(token, route.split('/').at(-1))); return; }
      throw new DomainError(404, 'not_found', '接口不存在');
    } catch (e) { if (!res.headersSent) json(res, e.status || 500, { error: { code: e.code || 'internal_error', message: e instanceof DomainError ? e.message : '服务暂时不可用，请重试' } }); else res.end(); }
  };
}

// A gateway listener owns its session store. Different listening ports can run independently.
export function createQuestionnaireGateway({ accessSecret, modelKey = accessSecret, stance }) {
  let initialized;
  async function initialize(socket) {
    const endpoint = (socket.localAddress || 'localhost').replace(/:/g, '_') + '-' + socket.localPort;
    const dir = path.join(directory, '.local', endpoint);
    await mkdir(dir, { recursive: true });
    const repository = await new Repository(path.join(dir, 'store.json')).open();
    const service = new TopicContextService({ repository });
    const model = createChatModelClient({ config: readModelConfig(process.env, { readSecret: () => modelKey }) });
    const postsService = createFinalPostsService({ accessSecret });
    const retriever = new ContextPostRetriever({ contextService: service, postsService, reviewer: createPostReviewer(model) });
    return createContextHandler(service, retriever, model, stance);
  }
  return async (req, res) => {
    try {
      initialized ??= initialize(req.socket).catch(error => { initialized = undefined; throw error; });
      const handle = await initialized;
      await handle(req, res);
    } catch {
      json(res, 503, { error: { code: 'questionnaire_unavailable', message: '问卷服务初始化失败，请检查本地密钥文件和会话目录。' } });
    }
  };
}

export function createContextServer(service, retriever, modelClient) {
  return http.createServer(createContextHandler(service, retriever, modelClient));
}
