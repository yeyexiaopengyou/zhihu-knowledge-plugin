import { randomBytes } from "node:crypto";
import { OfficialSearchError } from "./official-client.js";

const SAFE_REASONS = new Set([
  "oauth_not_configured", "invalid_oauth_state", "not_authenticated",
  "missing_credentials", "auth_error", "permission_denied",
  "redirect_uri_mismatch", "invalid_request",
  "quota_exhausted", "rate_or_quota_limited", "timeout", "network_error",
  "http_error", "api_error", "invalid_response", "invalid_favlist_token",
  "cli_unavailable", "official_unavailable",
]);
const UNAVAILABLE_REASONS = new Set([
  "oauth_not_configured", "invalid_oauth_state", "not_authenticated",
  "missing_credentials", "auth_error", "permission_denied",
  "redirect_uri_mismatch", "invalid_request",
]);
const LIMITED_REASONS = new Set(["quota_exhausted", "rate_or_quota_limited"]);
const MAX_PENDING_STATES = 500;

function safeReason(error) {
  return error instanceof OfficialSearchError && SAFE_REASONS.has(error.reason)
    ? error.reason : "official_unavailable";
}

function safeOAuthDebug(error) {
  const details = error instanceof OfficialSearchError ? error.details : null;
  if (!details || typeof details !== "object") return undefined;
  const out = {};
  if (Number.isInteger(details.httpStatus)) out.httpStatus = details.httpStatus;
  if (typeof details.officialCode === "number" && Number.isSafeInteger(details.officialCode)) {
    out.officialCode = details.officialCode;
  }
  if (typeof details.oauthError === "string" && /^[a-z0-9_.-]{1,80}$/i.test(details.oauthError)) {
    out.oauthError = details.oauthError;
  }
  if (typeof details.message === "string") {
    const message = details.message.trim().slice(0, 120);
    if (message && !/(token|secret|bearer|authorization|app_key|access_)/i.test(message)) {
      out.message = message;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function modeForReason(reason) {
  if (!reason) return "official";
  return UNAVAILABLE_REASONS.has(reason) ? "unavailable" : "degraded";
}

function randomToken(bytes = 24) {
  return randomBytes(bytes).toString("base64url");
}

// Independent Zhihu OAuth session + user data service.
// Never shares state with postsService, webSearchService, or /api/health.
// Never exposes OAuth tokens, appKey, or ZHIHU_ACCESS_SECRET to callers.
export function createUserAuthService({
  officialClient,
  hasDataCredentials = false,
  oauth = {},
  allowOwnerFallback = false,
  cacheTtlMs = 300000,
  cacheMaxEntries = 200,
  now = Date.now,
  tokenGenerator = randomToken,
} = {}) {
  const oauthConfig = {
    appId: oauth.appId || "",
    appKey: oauth.appKey || "",
    redirectUri: oauth.redirectUri || "",
    scope: oauth.scope || "",
    authorizeUrl: oauth.authorizeUrl || "https://openapi.zhihu.com/authorize",
    tokenUrl: oauth.tokenUrl || "https://openapi.zhihu.com/access_token",
    userInfoUrl: oauth.userInfoUrl || "https://openapi.zhihu.com/user",
    sessionTtlMs: oauth.sessionTtlMs || 3600000,
    stateTtlMs: oauth.stateTtlMs || 600000,
    maxSessions: oauth.maxSessions || 200,
  };
  const oauthConfigured = Boolean(oauthConfig.appId && oauthConfig.appKey && oauthConfig.redirectUri);

  const states = new Map();
  const sessions = new Map();
  const cache = new Map();
  const pending = new Map();
  let limitedUntil = 0;
  let limitedReason = null;

  function pruneMap(map) {
    const time = now();
    for (const [key, entry] of map) if (entry.expiresAt <= time) map.delete(key);
  }

  function getSession(sessionId) {
    if (typeof sessionId !== "string" || !sessionId.trim()) return null;
    pruneMap(sessions);
    const id = sessionId.trim();
    const session = sessions.get(id);
    if (!session) return null;
    // Refresh LRU order without extending session expiry.
    sessions.delete(id);
    sessions.set(id, session);
    return session;
  }

  function clearScopeCache(scope) {
    for (const [key, entry] of cache) {
      if (entry.scope === scope) cache.delete(key);
    }
  }

  function startLogin() {
    if (!oauthConfigured) {
      return {
        authorizeUrl: null,
        state: null,
        meta: {
          mode: "unavailable",
          oauthConfigured: false,
          fallbackReason: "oauth_not_configured",
        },
      };
    }
    pruneMap(states);
    const state = tokenGenerator(24);
    states.set(state, { expiresAt: now() + oauthConfig.stateTtlMs });
    while (states.size > MAX_PENDING_STATES) states.delete(states.keys().next().value);
    const url = new URL(oauthConfig.authorizeUrl);
    url.searchParams.set("app_id", oauthConfig.appId);
    url.searchParams.set("redirect_uri", oauthConfig.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("state", state);
    if (oauthConfig.scope) url.searchParams.set("scope", oauthConfig.scope);
    return {
      authorizeUrl: url.href,
      state,
      meta: {
        mode: "official",
        oauthConfigured: true,
        fallbackReason: null,
      },
    };
  }

  async function handleCallback({ code, state } = {}) {
    if (!oauthConfigured) {
      return {
        authenticated: false,
        sessionId: null,
        user: null,
        meta: {
          mode: "unavailable",
          authMode: "none",
          oauthConfigured: false,
          dataApiConfigured: hasDataCredentials,
          fallbackReason: "oauth_not_configured",
        },
      };
    }
    pruneMap(states);
    const stateKey = typeof state === "string" ? state.trim() : "";
    // 知乎的授权回调实测不返 state（官方 OAuth 文档「协议待确认项」第 1 条）。
    // 缺 state 时消费「最近签发」的那个待用 state，并标记为临时联调；未知 state 一律拒绝。
    let missingStateFallback = false;
    if (stateKey) {
      if (!states.has(stateKey)) {
        return {
          authenticated: false,
          sessionId: null,
          user: null,
          meta: {
            mode: "unavailable",
            authMode: "none",
            oauthConfigured: true,
            dataApiConfigured: hasDataCredentials,
            fallbackReason: "invalid_oauth_state",
          },
        };
      }
      // Single-use CSRF state: consume immediately before any upstream call.
      states.delete(stateKey);
    } else {
      if (states.size === 0) {
        return {
          authenticated: false,
          sessionId: null,
          user: null,
          meta: {
            mode: "unavailable",
            authMode: "none",
            oauthConfigured: true,
            dataApiConfigured: hasDataCredentials,
            fallbackReason: "invalid_oauth_state",
          },
        };
      }
      const pendingKeys = [...states.keys()];
      states.delete(pendingKeys[pendingKeys.length - 1]);
      missingStateFallback = true;
    }

    try {
      const tokenData = await officialClient.exchangeOAuthCode({
        code,
        appId: oauthConfig.appId,
        appKey: oauthConfig.appKey,
        redirectUri: oauthConfig.redirectUri,
        tokenUrl: oauthConfig.tokenUrl,
      });
      let user;
      try {
        user = await officialClient.fetchOAuthUserProfile({
          oauthToken: tokenData.accessToken,
          userInfoUrl: oauthConfig.userInfoUrl,
        });
      } catch (profileError) {
        const profileReason = safeReason(profileError);
        if (tokenData.embeddedUser && !["auth_error", "permission_denied"].includes(profileReason)) {
          user = tokenData.embeddedUser;
        } else {
          throw profileError;
        }
      }
      pruneMap(sessions);
      const effectiveTtlMs = tokenData.expiresIn && tokenData.expiresIn > 0
        ? Math.min(oauthConfig.sessionTtlMs, Math.max(1000, tokenData.expiresIn * 1000))
        : oauthConfig.sessionTtlMs;
      const sessionId = tokenGenerator(32);
      const createdAt = now();
      sessions.set(sessionId, {
        oauthToken: tokenData.accessToken,
        user: structuredClone(user),
        createdAt,
        expiresAt: createdAt + effectiveTtlMs,
      });
      while (sessions.size > oauthConfig.maxSessions) {
        const evictedId = sessions.keys().next().value;
        sessions.delete(evictedId);
        clearScopeCache(`session:${evictedId}`);
      }
      return {
        authenticated: true,
        sessionId,
        user: structuredClone(user),
        meta: {
          mode: "official",
          authMode: "oauth",
          oauthConfigured: true,
          dataApiConfigured: hasDataCredentials,
          expiresInSeconds: Math.floor(effectiveTtlMs / 1000),
          fallbackReason: null,
          ...(missingStateFallback ? { stateFallback: "missing_state_latest_pending" } : {}),
        },
      };
    } catch (error) {
      const reason = safeReason(error);
      const oauthDebug = safeOAuthDebug(error);
      return {
        authenticated: false,
        sessionId: null,
        user: null,
        meta: {
          mode: modeForReason(reason),
          authMode: "none",
          oauthConfigured: true,
          dataApiConfigured: hasDataCredentials,
          fallbackReason: reason,
          ...(oauthDebug ? { oauthDebug } : {}),
        },
      };
    }
  }

  function getStatus(sessionId) {
    const session = getSession(sessionId);
    const authMode = session ? "oauth" : (allowOwnerFallback && hasDataCredentials ? "owner_secret" : "none");
    return {
      authenticated: Boolean(session),
      user: session ? structuredClone(session.user) : null,
      meta: {
        mode: session ? "official" : "unavailable",
        authMode,
        oauthConfigured,
        dataApiConfigured: hasDataCredentials,
        ownerFallbackEnabled: allowOwnerFallback,
        fallbackReason: session ? null : (oauthConfigured ? "not_authenticated" : "oauth_not_configured"),
      },
    };
  }

  function logout(sessionId) {
    if (typeof sessionId === "string" && sessionId.trim()) {
      const id = sessionId.trim();
      sessions.delete(id);
      clearScopeCache(`session:${id}`);
    }
    return {
      loggedOut: true,
      authenticated: false,
      meta: {
        mode: "official",
        fallbackReason: null,
      },
    };
  }

  async function getProfile(sessionId, { refresh = false } = {}) {
    const session = getSession(sessionId);
    if (!session) {
      return {
        user: null,
        meta: {
          resource: "user_profile",
          mode: "unavailable",
          authMode: "none",
          fallbackReason: oauthConfigured ? "not_authenticated" : "oauth_not_configured",
          cached: false,
        },
      };
    }
    if (!refresh) {
      return {
        user: structuredClone(session.user),
        meta: {
          resource: "user_profile",
          mode: "official",
          authMode: "oauth",
          fallbackReason: null,
          cached: true,
        },
      };
    }
    try {
      const user = await officialClient.fetchOAuthUserProfile({
        oauthToken: session.oauthToken,
        userInfoUrl: oauthConfig.userInfoUrl,
      });
      session.user = structuredClone(user);
      return {
        user: structuredClone(user),
        meta: {
          resource: "user_profile",
          mode: "official",
          authMode: "oauth",
          fallbackReason: null,
          cached: false,
        },
      };
    } catch (error) {
      const reason = safeReason(error);
      if (reason === "auth_error" && typeof sessionId === "string" && sessionId.trim()) {
        const id = sessionId.trim();
        sessions.delete(id);
        clearScopeCache(`session:${id}`);
      }
      return {
        user: null,
        meta: {
          resource: "user_profile",
          mode: modeForReason(reason),
          authMode: "oauth",
          fallbackReason: reason,
          cached: false,
        },
      };
    }
  }

  function resolveDataAccess(sessionId) {
    const session = getSession(sessionId);
    if (session) {
      if (!hasDataCredentials) {
        return { ok: false, authMode: "oauth", reason: "missing_credentials" };
      }
      return {
        ok: true,
        authMode: "oauth",
        oauthToken: session.oauthToken,
        scope: `session:${sessionId.trim()}`,
      };
    }
    if (allowOwnerFallback) {
      if (!hasDataCredentials) {
        return { ok: false, authMode: "owner_secret", reason: "missing_credentials" };
      }
      return {
        ok: true,
        authMode: "owner_secret",
        oauthToken: "",
        scope: "owner",
      };
    }
    return {
      ok: false,
      authMode: "none",
      reason: oauthConfigured ? "not_authenticated" : "oauth_not_configured",
    };
  }

  async function cachedDataQuery({ sessionId, keyParts, producer, formatSuccess, formatFailure }) {
    const access = resolveDataAccess(sessionId);
    if (!access.ok) return formatFailure(access.reason, access.authMode);

    pruneMap(cache);
    const cacheKey = JSON.stringify([access.scope, ...keyParts]);
    const hit = cache.get(cacheKey);
    if (hit) {
      cache.delete(cacheKey);
      cache.set(cacheKey, hit); // LRU without extending TTL.
      return formatSuccess(structuredClone(hit.data), access.authMode, true);
    }

    if (now() < limitedUntil) return formatFailure(limitedReason, access.authMode);

    if (!pending.has(cacheKey)) {
      const job = Promise.resolve().then(async () => {
        try {
          const data = await producer(access.oauthToken);
          cache.delete(cacheKey);
          cache.set(cacheKey, {
            scope: access.scope,
            data: structuredClone(data),
            expiresAt: now() + cacheTtlMs,
          });
          while (cache.size > Math.max(0, cacheMaxEntries)) cache.delete(cache.keys().next().value);
          return formatSuccess(data, access.authMode, false);
        } catch (error) {
          const reason = safeReason(error);
          if (LIMITED_REASONS.has(reason) && now() >= limitedUntil) {
            limitedUntil = now() + 30000;
            limitedReason = reason;
          }
          return formatFailure(reason, access.authMode);
        }
      });
      pending.set(cacheKey, job);
      job.finally(() => pending.delete(cacheKey));
    }
    return structuredClone(await pending.get(cacheKey));
  }

  async function getContents(sessionId, {
    contentType = "all", offset = 0, limit = 20, sortField = "ts", sortOrder = "desc",
  } = {}) {
    return cachedDataQuery({
      sessionId,
      keyParts: ["contents", contentType, offset, limit, sortField, sortOrder],
      producer: (oauthToken) => officialClient.userContents({
        contentType, offset, limit, sortField, sortOrder, oauthToken,
      }),
      formatSuccess: (data, authMode, cached) => {
        const items = data.items.slice(0, limit);
        return {
          items: structuredClone(items),
          paging: data.paging ? structuredClone(data.paging) : null,
          meta: {
            resource: "user_contents",
            mode: "official",
            authMode,
            contentType,
            offset,
            limit,
            sortField,
            sortOrder,
            returned: items.length,
            fallbackReason: null,
            cached,
          },
        };
      },
      formatFailure: (reason, authMode) => ({
        items: [],
        paging: null,
        meta: {
          resource: "user_contents",
          mode: modeForReason(reason),
          authMode,
          contentType,
          offset,
          limit,
          sortField,
          sortOrder,
          returned: 0,
          fallbackReason: reason,
          cached: false,
        },
      }),
    });
  }

  async function getCollections(sessionId, { limit = 20 } = {}) {
    return cachedDataQuery({
      sessionId,
      keyParts: ["collections", limit],
      producer: (oauthToken) => officialClient.userCollections({ limit, oauthToken }),
      formatSuccess: (data, authMode, cached) => {
        const items = data.items.slice(0, limit);
        return {
          items: structuredClone(items),
          meta: {
            resource: "user_collections",
            mode: "official",
            authMode,
            limit,
            returned: items.length,
            fallbackReason: null,
            cached,
          },
        };
      },
      formatFailure: (reason, authMode) => ({
        items: [],
        meta: {
          resource: "user_collections",
          mode: modeForReason(reason),
          authMode,
          limit,
          returned: 0,
          fallbackReason: reason,
          cached: false,
        },
      }),
    });
  }

  async function getFavlists(sessionId, { limit = 20 } = {}) {
    return cachedDataQuery({
      sessionId,
      keyParts: ["favlists", limit],
      producer: (oauthToken) => officialClient.userFavlists({ limit, oauthToken }),
      formatSuccess: (data, authMode, cached) => {
        const favlists = data.favlists.slice(0, limit);
        return {
          favlists: structuredClone(favlists),
          meta: {
            resource: "user_favlists",
            mode: "official",
            authMode,
            limit,
            returned: favlists.length,
            fallbackReason: null,
            cached,
          },
        };
      },
      formatFailure: (reason, authMode) => ({
        favlists: [],
        meta: {
          resource: "user_favlists",
          mode: modeForReason(reason),
          authMode,
          limit,
          returned: 0,
          fallbackReason: reason,
          cached: false,
        },
      }),
    });
  }

  async function getFavlistItems(sessionId, { favlistUrlToken, offset = 0, limit = 20 } = {}) {
    return cachedDataQuery({
      sessionId,
      keyParts: ["favlist_items", favlistUrlToken, offset, limit],
      producer: (oauthToken) => officialClient.userFavlistItems({
        favlistUrlToken, offset, limit, oauthToken,
      }),
      formatSuccess: (data, authMode, cached) => {
        const items = data.items.slice(0, limit);
        return {
          items: structuredClone(items),
          paging: data.paging ? structuredClone(data.paging) : null,
          meta: {
            resource: "user_favlist_items",
            mode: "official",
            authMode,
            favlistUrlToken,
            offset,
            limit,
            returned: items.length,
            fallbackReason: null,
            cached,
          },
        };
      },
      formatFailure: (reason, authMode) => ({
        items: [],
        paging: null,
        meta: {
          resource: "user_favlist_items",
          mode: modeForReason(reason),
          authMode,
          favlistUrlToken,
          offset,
          limit,
          returned: 0,
          fallbackReason: reason,
          cached: false,
        },
      }),
    });
  }

  return {
    startLogin,
    handleCallback,
    getStatus,
    logout,
    getProfile,
    getContents,
    getCollections,
    getFavlists,
    getFavlistItems,
  };
}
