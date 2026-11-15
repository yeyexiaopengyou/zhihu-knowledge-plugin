# 项目约定

- 知探项目实际操作目录为 C:/Users/Gao Wangshu/Documents/GitHub/zhihu-knowledge-plugin。用户明确要求此项目今后的读写、运行、测试等均以此目录为准；不再在旧 WorkBuddy worktree 中修改项目代码。
- 当前成员仅负责知乎官方接口封装与原帖数据包；不得修改 web/，不得实现问卷、AI帖主、AI辩驳、收藏业务或调试网页。
- docs/原帖数据包.md 为唯一契约，每帖恰好14字段；官方 isSample=false，示意 isSample=true，模式在外层 meta.mode。
- 禁止爬全文/主页；密钥仅后端环境变量；缺密钥或官方失败按关键词筛选 data/sample-posts.json。
- Node.js 22+ 零第三方依赖；根目录 node backend/server.js 启动；node --test backend/test/posts-api.test.js 测试；对接说明 docs/官方数据接口对接说明.md。
