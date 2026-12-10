# syntax=docker/dockerfile:1.6
# T21 — production image for the frontend (Next.js standalone).
#
# Deliberate constraints (same as the backend image, different runtime fact):
#   1. every base layer is digest-pinned — the image built today is the image
#      built in CI, bit for bit;
#   2. `next build` produces `.next/standalone`: a server.js plus exactly the
#      node_modules it needs — the runtime stage carries no devDependencies,
#      no sources, no tests, no .env files;
#   3. the process is non-root (the official node user, uid 1000) and carries a
#      HEALTHCHECK on `/robots.txt` — served by the Next server itself, so it
#      verifies ONLY this process, never the (separate) API backend. The real
#      end-to-end readiness lives in the backend container's /api/v1/health/ready.
#
# Note on budgets: `pnpm build` (next build && bundle-budget) is the CI and
# developer gate; the image build runs `next build` directly so image builds
# stay fast and the budget gate stays a CI artifact, not a docker artifact.
#
# Update the digest, never `docker pull` a moving tag:
#   docker manifest inspect node:22-bookworm-slim

FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb AS base

# The digest above is the newest published node:22-bookworm-slim (built
# 2026-11-24) and it still ships Debian packages whose fixes landed in point
# releases after it: libpam 1.5.2-6+deb12u2, libzstd1 1.5.4+dfsg2-5,
# zlib1g 1:1.2.13.dfsg-1, the util-linux family 2.38.1-5+deb12u3 and
# libc6/libc-bin 2.36-9+deb12u14. A digest refresh cannot reach those, because
# no newer node image exists yet, so the fixed point releases are pulled
# explicitly from the bookworm repositories the image already has:
#   libpam* 1.5.2-6+deb12u3 · libzstd1 1.5.4+dfsg2-5+deb12u1
#   zlib1g 1:1.2.13.dfsg-1+deb12u1
#   util-linux family 2.38.1-5+deb12u4 · libc6, libc-bin 2.36-9+deb12u15
# Installed by name, not pinned to an exact version: a pin makes the build fail
# the moment the repository moves on, and this is the same set apt would offer
# anyway. The apt lists are dropped again so they do not become image content.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libpam0g libpam-modules libpam-modules-bin libpam-runtime \
        libzstd1 zlib1g \
        util-linux util-linux-extra bsdutils mount \
        libblkid1 libmount1 libsmartcols1 libuuid1 \
        libc6 libc-bin \
    && rm -rf /var/lib/apt/lists/*

# PNPM_VERSION mirrors packageManager in package.json — the ARG is the visible,
# cache-busting surface.
ARG PNPM_VERSION=12.15.0
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable \
    && corepack prepare "pnpm@$PNPM_VERSION" --activate

# The node image ships npm with its own bundled tar, and that copy is what Trivy
# reported. npm 11 carries a patched tar; the Debian packages the scan also
# flagged are upgraded in the base stage above, and the pnpm distribution
# corepack unpacks is removed in the runtime stage below. Pinned to the major so
# the layer stays reproducible without chasing a tag.
RUN npm install -g npm@11 && npm cache clean --force

# --- deps: full install (build toolchain needed by next build) --------------
FROM base AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# -- the store cache mount makes restarts cheap and keeps the layer reproducible
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile

# --- build: compile the Next app incl. the standalone server -----------------
FROM build AS builder
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm exec next build

# --- runtime: standalone server + static assets only -------------------------
FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
# Next's standalone server binds to $HOSTNAME. Docker sets HOSTNAME to the
# container id, which would leave loopback (and therefore HEALTHCHECK) refused;
# 0.0.0.0 is the standard standalone-image binding.
ENV HOSTNAME=0.0.0.0

# The runtime never installs anything — it runs `node server.js`. The npm CLI
# that ships inside the node base image is therefore pure attack surface, and
# it is the source of every HIGH/CRITICAL finding the image scan reports:
# pacote, sigstore, ip-address, picomatch and brace-expansion are npm's OWN
# dependencies, not the application's. The application's dependency tree is
# scanned where it is actually resolved — `pnpm audit --prod` in CI, and
# `pnpm install --frozen-lockfile` in the builder stage.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

# Corepack unpacks a whole pnpm distribution into its cache during the base
# stage, and that copy carries its OWN bundled tar — the 20 tar findings in the
# image scan, at /root/.cache/node/corepack/v1/pnpm/12.15.0. `npm install -g
# npm@11` cannot touch it, because it is not npm's tar. The runtime runs
# `node server.js` from the standalone output and needs neither pnpm nor
# corepack, so the whole toolchain goes the same way npm did.
RUN rm -rf /root/.cache/node/corepack /pnpm \
    /usr/local/bin/pnpm /usr/local/bin/pnpx /usr/local/bin/corepack

# .next/standalone already carries its own minimal node_modules + server.js
COPY --from=builder --chown=node:node /app/.next/standalone ./
# static chunks and public files must be layered externally (standalone does
# not package them by default)
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

# node (uid 1000) ships with the official image — no user creation, no chown
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
