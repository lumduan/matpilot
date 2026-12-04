# syntax=docker/dockerfile:1
#
# MatPilot toolchain and build image (docs/adr/0005-containerised-toolchain.md).
#
# The Node.js version below must equal .nvmrc, PNPM_VERSION must equal the packageManager field in
# package.json, and the PNPM_*_INTEGRITY values must equal pnpm-lock.yaml's. CI fails if they drift.
#
# Targets:
#   toolchain  Node.js + pnpm, nothing else. Used by the `dev` service in compose.yaml.
#   build      Installs dependencies, then runs lint, typecheck, test, and the static build.
#   export     Only the static site (out/). `docker build --target export --output type=local,dest=out .`
#   preview    The static site served by unprivileged nginx on port 8080, like a static host.

FROM node:26.13.0-trixie-slim@sha256:e4db4c914bf8ad241bd24804fc25d272d89bad97e68cdc8a1414862790a02c39 AS toolchain

ARG PNPM_VERSION=12.16.1
# The sha512 of pnpm's package and of its Linux (glibc) binaries, which are what runs, as
# pnpm-lock.yaml records them; CI fails if they differ from the lockfile. The registry must report
# the same, or nothing is installed, and npm then checks what it downloads against that (a
# security review, 2026-12-04: before, only the registry's word was checked).
ARG PNPM_INTEGRITY=sha512-CR0d7nknV1Zhsl2rPCrjHK/BxU1rce1qZgDPDByxBDSkR+rhQBXxsj4ua+3u1535SpMuIWTSgyKA3OP7MvZW0Q==
ARG PNPM_EXE_LINUX_X64_INTEGRITY=sha512-RK//8ZLcXGW8A2k8bQOXZDBN1Qu92zN4dYnG1bzj1zoQ1fkZ6jNzZ1AvXtsfGVma795CJtvoaF5bLXf4l/FIUw==
ARG PNPM_EXE_LINUX_ARM64_INTEGRITY=sha512-JaRd5gNxwdNGBBkrZFt8bknrK4YmHVJBW0JMhUQ0fJ0dEYp6C2GT9ExaCqOO8EwYEyqM+jpKgJIK+8WFaJy3ew==

# Node.js 25+ no longer bundles corepack, so pnpm is installed with npm.
RUN set -eu; \
    case "$(node -p process.arch)" in \
      x64) exe=x64; exe_integrity="${PNPM_EXE_LINUX_X64_INTEGRITY}" ;; \
      arm64) exe=arm64; exe_integrity="${PNPM_EXE_LINUX_ARM64_INTEGRITY}" ;; \
      *) echo "No pinned pnpm binary for $(node -p process.arch)." >&2; exit 1 ;; \
    esac; \
    check() { \
      got="$(npm view "$1" dist.integrity)"; \
      if [ "$got" != "$2" ]; then echo "$1: the registry reports $got, not $2." >&2; exit 1; fi; \
    }; \
    check "pnpm@${PNPM_VERSION}" "${PNPM_INTEGRITY}"; \
    check "@pnpm/exe.linux-${exe}@${PNPM_VERSION}" "${exe_integrity}"; \
    npm install --global "pnpm@${PNPM_VERSION}" \
 && pnpm --version \
 && mkdir -p /app/node_modules /home/node/.local/share/pnpm/store \
 && chown -R node:node /app /home/node/.local

ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
USER node

# ---------------------------------------------------------------------------------------------

FROM toolchain AS build

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=matpilot-pnpm-store,target=/home/node/.local/share/pnpm/store,uid=1000,gid=1000 \
    CI=true pnpm install --frozen-lockfile

COPY --chown=node:node . .
RUN pnpm lint && pnpm typecheck && pnpm test && pnpm build

# ---------------------------------------------------------------------------------------------

FROM scratch AS export
COPY --from=build /app/out /

# ---------------------------------------------------------------------------------------------

FROM nginxinc/nginx-unprivileged:1.30.6-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03 AS preview
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.conf /etc/nginx/matpilot-security-headers.conf
COPY --from=build /app/out /usr/share/nginx/html
EXPOSE 8080
