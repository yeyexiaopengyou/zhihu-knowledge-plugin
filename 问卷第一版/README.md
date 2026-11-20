# 知探 · 问卷第一版

这一目录是可独立运行的问卷功能版本，来自 `zhihu-knowledge-plugin` 当前开发成果。包含真实知乎接口、情景问卷、匿名会话、个性化帖子检索、简短摘要、匹配依据与双主题前端。

## 直接使用

1. 双击 `启动问卷.cmd`，打开 `http://127.0.0.1:3100/`。
2. 输入问题，生成问卷；作答后保存并查找相关帖子。
3. 右上角“账户与显示”切换“简约温馨 / 街机复古”。主题会记住，卡片可折叠，原帖入口可直接打开。
4. 用完后双击 `停止问卷.cmd`。仅关闭页面不会停止后台服务。

要求 Node.js 22 及以上，无第三方 npm 依赖，无需 `npm install`。启动器优先使用已安装的 Node，也能使用当前电脑 Codex 的内置 Node。移动到其他电脑时应安装 Node.js 22+。

如果 PowerShell 禁止直接执行脚本，使用目录里的 `.cmd` 入口即可。也可在此目录打开终端：

```powershell
node backend/topic-context/server.js
```

修改端口可执行：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\manage.ps1 -Mode Start -Port 3101
```

本地密钥只读取 `backend/知乎_key.txt`（或无扩展名的 `backend/知乎_key`，二者只保留一个）。本次整理已复制当前正在使用的知乎密钥，没有沿用旧 DeepSeek 配置。替换密钥后应先停止再启动服务。

可选模型与端口配置见 `.env.example`，按需复制为 `backend/.env`。服务只监听本机。

## 文件说明

| 位置 | 内容 |
| --- | --- |
| `backend/topic-context/` | 问卷、会话、真实模型与检索、摘要匹配、回归测试 |
| `backend/topic-context/demo/` | 双主题页面、样式、刘看山点阵和交互 |
| `backend/config.js`、`normalizer.js`、`official-client.js`、`posts-service.js` | 必需的共享依赖 |
| `web/styles.css` | 从队友前端复用的主题样式，必须保留 |
| `docs/` | 当前功能、HTTP 接口和帖子数据契约 |
| `参考资料/` | 原版前端复现规范、官方 Skill 文档包 |
| `验收/` | 本版本测试记录、界面交互检查和电脑/手机预览 |
| `scripts/manage.ps1` | 启动、停止、测试及去除私密文件的导出入口 |

入口为 `backend/topic-context/server.js`。`backend/package.json` 的 `start` 也已指向该入口。不要按原公共后端的 3000 端口说明启动本版本。

## 测试与验收

双击 `运行测试.cmd`，或在 `backend` 目录执行 `node --test`。普通测试使用受控响应，不请求知乎模型或搜索，不消耗业务额度。

`backend/topic-context/live-model-smoke.js` 是显式的真实模型测试脚本，执行会消耗额度，不由普通测试或启动器自动运行。

本版本只保留问卷模块所需的测试；原仓库公共帖子 HTTP 服务的测试留在原仓库。实际测试数量和结果见 `验收/验证记录.md`。

旧规则、人工模式的部分内部文件仍被公共校验器、测试或依赖引用，因此保留源码。正式页面和公开服务入口仍只使用最终知乎接口；不存在人工、DeepSeek 或示例帖回退入口。

## 本机数据与分享

匿名会话保存在 `backend/topic-context/.local/store.json`，本次整理已迁移现有会话，并留下 `.local/store.before-migration.json` 作为迁移前备份。主题选择保存在浏览器；继续使用相同的 `127.0.0.1:3100` 地址时可沿用本机主题设置。

此目录含本地知乎密钥与会话数据，它们已被 `.gitignore` 排除。向队友分享时，双击 `导出分享版.cmd`；生成的 ZIP 位于 `导出/`，会排除密钥、`.env`、会话、运行日志和 Git 元数据。接收者需自行配置密钥。

文件清单见 `版本文件清单.json`，整理与清理说明见 `整理与清理记录.md`。
