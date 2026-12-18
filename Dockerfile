FROM node:24.24.0-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS base
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/*

FROM base AS build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run build && npm prune --omit=dev --no-save && rm -rf .next/cache

FROM base AS python-deps
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv && rm -rf /var/lib/apt/lists/*
COPY scripts/requirements-files.txt /tmp/requirements-files.txt
RUN python3 -m venv /opt/file-tools \
    && /opt/file-tools/bin/python -m pip install --no-cache-dir -r /tmp/requirements-files.txt \
    && /opt/file-tools/bin/python -m pip uninstall -y setuptools pip

FROM base AS runtime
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
ARG VCS_REF=unknown
LABEL org.opencontainers.image.revision=$VCS_REF
WORKDIR /app
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 6011
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0"]
