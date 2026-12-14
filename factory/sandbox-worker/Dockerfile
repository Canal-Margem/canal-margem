FROM node:24-trixie-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends bash ca-certificates git ripgrep \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@11.22.0 --activate \
  && npm install --global --ignore-scripts opencode-linux-x64-baseline@1.19.6 \
  && ln -s /usr/local/lib/node_modules/opencode-linux-x64-baseline/bin/opencode /usr/local/bin/opencode \
  && npm cache clean --force \
  && rm -rf /root/.npm /root/.cache/node /usr/local/lib/node_modules/npm \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx \
  && npm cache clean --force \
  && rm -rf /root/.npm /root/.cache/node /usr/local/lib/node_modules/npm \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx

WORKDIR /workspace

# Scripts do orçamento (vigia e resumo), compartilhados via eventos.mjs.
COPY scripts /opt/fabrica/scripts

# Mantém o container vivo entre execuções.
CMD ["sleep", "infinity"]
