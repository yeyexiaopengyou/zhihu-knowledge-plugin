# 知乎 Hackathon Skill · 初始化记录（2026-12-06）

官方包：`https://zhstatic.zhihu.com/skill/zhihu-hackathon-skill_v2026s2.zip`（79913 B）
随包官方 CLI Skill：`assets/zhihu-cli-skill.zip`，sha256 `be08e10b…c2f9f3`（与脚本内置期望值一致，校验通过）

## 1. 装了什么、装在哪

| 内容 | 位置 |
| --- | --- |
| 编排层 Skill `zhihu-hackathon` | `%USERPROFILE%\.codex\skills\zhihu-hackathon`（全局） |
| 官方 Skill `zhihu`（0.2.1） | 本仓库 `.codex/skills/zhihu`（随仓库分发给组员） |
| `zhihu-cli` 0.7.0 | `%LOCALAPPDATA%\ZhihuCLI\current\zhihu-cli.exe` |
| 项目配置 | 仓库根 `hackathon.config.json`（不含任何密钥） |

`zhihu-cli status` 结果：`installed=true`、`compatible=true`、`current=0.7.0=latest`、
`auth.configured=true`（source `keychain`，masked `9560…da35`，`last_verified_at=2026-11-13`）。

## 2. 与 Skill 默认流程的差异（重要）

编排层的 `scripts/init_project.mjs` 是给**全新的空目录**用的：它会 `cp` 一份 Hello World 模板，并在
目录非空时直接 `Project directory must be empty.` 拒绝执行；回调还必须是 `https://<域名>/auth/callback`。
本项目是既有产品，回调路径是 `/api/auth/zhihu/callback`，因此**没有**用脚手架覆盖仓库，而是把 Skill 的
每一步落到本项目上：

| Skill 步骤 | 本项目做法 |
| --- | --- |
| 生成 Hello World + `hackathon.config.json` | 手写 `hackathon.config.json`（appId、真实回调、部署信息、无密钥） |
| 安装官方 Skill 到项目 | 解包并落到 `.codex/skills/zhihu`（保留官方内容，未改动） |
| 安装官方 CLI | `scripts/setup.ps1` → 下载 0.7.0，校验 sha256 后安装 |
| `set_app_key`（macOS 钥匙串交互写） | 本项目 app_key 走**部署平台变量**（Railway `ZHIHU_OAUTH_APP_KEY`），符合 Skill「密钥进平台 Secret、不进代码包」的边界 |
| `configure_callback` | 回调已在 Railway 变量 `ZHIHU_OAUTH_REDIRECT_URI` 设置，并在知乎开放平台登记 |
| `doctor.mjs` | 该脚本依赖 `/usr/bin/security`、`/bin/bash`、`/usr/bin/unzip`，Windows 跑不了；改用等价人工核验（见第 3 节） |

另外 `scripts/run.ps1` 在本机 PowerShell 5.1 下会报语法错误（需 PowerShell 7），直接调用
`zhihu-cli.exe` 即可，效果相同。

## 3. OAuth 与账号接口验收

线上变量：`ZHIHU_OAUTH_APP_ID=1290`、`ZHIHU_OAUTH_APP_KEY`（值仅存于平台）、
`ZHIHU_OAUTH_REDIRECT_URI=https://zhitan-production.up.railway.app/api/auth/zhihu/callback`。

| 检查 | 结果 |
| --- | --- |
| `GET /api/auth/zhihu/status` | `oauthConfigured=true`，`fallbackReason=not_authenticated` |
| `GET /api/auth/zhihu/login` | 返回 `authorizeUrl`，参数 `app_id=1290`、`redirect_uri` 为上表回调、`state` 32 位 |
| 打开授权页 | 知乎页面正常渲染「登录并授权 知探 应用访问你的公开信息」，账号 `Chippelin`，按钮「确认授权」→ **回调已登记、无 `redirect_uri_mismatch`** |
| 最终「确认授权」 | **留给用户本人点击**（Skill 明确要求不得代点） |

Access Secret 侧（CLI 直连知乎开放平台，未经本项目服务端）：

| 接口 | 结果 |
| --- | --- |
| `me contents`（创作） | 0 条（空数据，不算失败） |
| `me followees`（关注） | 1 条 |
| `me favorites lists`（收藏夹） | 0 个 → 无 `UrlToken`，收藏夹内容一项无法发起 |
| `me favorites recent`（近期收藏） | 0 条 |

敏感扫描：`hackathon.config.json` 与仓库内均无 `appKey` / `accessSecret` / `token` 明文；
app_key 只在 Railway 变量与本机 `.env`（已 gitignore）中。

## 4. 组员怎么用

```powershell
# 1) 本机装一次官方 CLI（幂等，已装会复用）
powershell -NoProfile -ExecutionPolicy Bypass -File .codex\skills\zhihu\scripts\setup.ps1

# 2) 查状态（CLI / Skill / 鉴权 / 远端更新）
& "$env:LOCALAPPDATA\ZhihuCLI\current\zhihu-cli.exe" status --skill-version 0.2.1 --min-cli-version 0.1.0

# 3) 读本人数据（Access Secret 已在钥匙串）
& "$env:LOCALAPPDATA\ZhihuCLI\current\zhihu-cli.exe" me followees --limit 5

# 4) 更新公网服务
railway up --service zhitan --detach
```

远端提示官方 Skill 已有 0.8.0（本包内置 0.2.1），CLI 0.7.0 与两者都兼容；如需跟进新能力，
按 `zhihu-cli upgrade` 的提示升级 Skill 包，别手改官方内容。
