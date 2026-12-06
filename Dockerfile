# 知探 · 公网 Demo 镜像（Hugging Face Spaces / 任意容器平台通用）
# 平台约定：容器必须监听 7860，且以非 root（uid 1000）运行。
FROM node:22-slim

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=7860 \
    ZHITAN_PUBLIC=1

WORKDIR /app

# 零依赖：不需要 npm install，直接把后端与前端静态资源拷进去
COPY package.json ./package.json
COPY backend ./backend
COPY web ./web
COPY data ./data
COPY demo ./demo

RUN chown -R node:node /app
USER node

EXPOSE 7860

# 键（ZHIHU_ACCESS_SECRET / ZHIDA_API_KEY）走平台的环境变量，不进镜像
CMD ["node", "backend/server.js"]
