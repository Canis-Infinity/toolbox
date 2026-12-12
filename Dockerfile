FROM node:24-bookworm-slim AS engines
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-draw \
    ffmpeg python3 python3-venv fonts-noto-cjk fonts-liberation ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/file-tools
COPY scripts/requirements-files.txt /tmp/requirements-files.txt
RUN /opt/file-tools/bin/pip install --no-cache-dir -r /tmp/requirements-files.txt
ENV PYTHON_PATH=/opt/file-tools/bin/python LIBREOFFICE_PATH=/usr/bin/soffice FFMPEG_PATH=/usr/bin/ffmpeg
WORKDIR /app
RUN chown node:node /app
USER node
EXPOSE 6011

FROM engines AS build
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --include=dev
COPY --chown=node:node . .
RUN npm run build && npm prune --omit=dev --no-save

FROM engines AS application
ARG VCS_REF=unknown
LABEL org.opencontainers.image.revision=$VCS_REF
COPY --from=build --chown=node:node /app /app
CMD ["npm", "start"]
