# syntax=docker/dockerfile:1.8
FROM node:24.20.0-bookworm-slim AS workspace
WORKDIR /workspace
ENV PNPM_HOME=/pnpm
ENV PATH=/pnpm:$PATH
RUN npm install --global pnpm@11.24.0
COPY . .
RUN pnpm install --frozen-lockfile

FROM workspace AS test
ENV NODE_ENV=test
CMD ["pnpm", "test:unit"]

FROM workspace AS build
ENV NODE_ENV=production
RUN pnpm build

FROM build AS api-runtime
RUN pnpm --filter @hosthunter/api deploy --prod --legacy /runtime/apps/api

FROM node:24.20.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV WEB_DIST_DIR=/app/apps/web/dist
ENV PORT=3000
COPY --from=api-runtime --chown=node:node /runtime/apps/api /app/apps/api
COPY --from=build --chown=node:node /workspace/apps/web/dist /app/apps/web/dist
COPY --from=build --chown=node:node /workspace/packages/contracts/schemas /app/packages/contracts/schemas
COPY --from=build --chown=node:node /workspace/migrations /app/migrations
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
  /usr/local/bin/pnpm /usr/local/bin/pnpx /usr/local/bin/yarn /usr/local/bin/yarnpkg
USER node
EXPOSE 3000
CMD ["node", "apps/api/dist/server.js"]
