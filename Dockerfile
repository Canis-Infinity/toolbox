FROM node:24.24.0-trixie-slim@sha256:dba4ec110a0d6a2f5c030319586a231e634325e344b80577e25f9cbf303aa6f7 AS base
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/*

FROM base AS dependencies
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
FROM dependencies AS build
COPY . .
RUN npm run build && npm prune --omit=dev --no-save && rm -rf .next/cache

FROM base AS python-deps
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv && rm -rf /var/lib/apt/lists/*
COPY scripts/requirements-files.txt /tmp/requirements-files.txt
RUN python3 -m venv /opt/file-tools \
    && /opt/file-tools/bin/python -m pip install --no-cache-dir -r /tmp/requirements-files.txt \
    && /opt/file-tools/bin/python -m pip uninstall -y setuptools pip

FROM dependencies AS bundle
COPY tsconfig.json ./
COPY src ./src
COPY scripts/conversion-worker.mjs ./scripts/
RUN ./node_modules/.bin/esbuild scripts/conversion-worker.mjs --bundle --platform=node --outfile=worker.cjs

FROM base AS worker
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-draw \
    ffmpeg python3 fonts-noto-cjk fonts-liberation ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=python-deps /opt/file-tools /opt/file-tools
RUN /opt/file-tools/bin/python -c "import pypdf, cryptography"
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=6011
ENV PYTHON_PATH=/opt/file-tools/bin/python LIBREOFFICE_PATH=/usr/bin/soffice FFMPEG_PATH=/usr/bin/ffmpeg
WORKDIR /app
COPY --from=bundle /app/worker.cjs ./
COPY scripts/pdf-tools.py scripts/validate-input.py ./scripts/
RUN install -d -o node -g node /socket
ENV CONVERSION_SOCKET=/socket/convert.sock HOME=/tmp
USER node
CMD ["node","worker.cjs"]

FROM base AS web
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=6011 CONVERSION_SOCKET=/socket/convert.sock
ARG VCS_REF=unknown
LABEL org.opencontainers.image.revision=$VCS_REF
WORKDIR /app
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 6011
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0"]
