import type { NextConfig } from 'next';
import { lastChange } from './src/lib/video-programs/calendar';

/**
 * MatPilot is a browser-only static site. See:
 * - docs/adr/0001-browser-only-web-bluetooth.md
 * - docs/adr/0002-static-export-no-server-features.md
 *
 * `output: 'export'` makes `next build` write plain static files to `out/`, which must be
 * deployable to any static host unchanged. Do not add API routes, Route Handlers, Server
 * Actions, middleware, or anything else that needs a Node.js server at runtime.
 */
const nextConfig: NextConfig = {
  output: 'export',
  images: {
    // The default next/image loader optimises images on a server, which a static export does
    // not have. Keep images unoptimized so any future use of next/image stays static.
    unoptimized: true,
  },
  reactStrictMode: true,
  env: {
    // Which of the videos' times had passed when the site was built (ADR 0051 D2), written into the
    // pages and their scripts alike, so that both start from the same (src/hooks/useVideoClock.ts).
    VIDEO_CLOCK: String(lastChange(Date.now())),
  },
  // `next dev` would otherwise write an AGENTS.md into the repository's root, telling coding
  // agents to commit it. This repository's agent instructions are CLAUDE.md. With both off,
  // `next dev` takes its blocks out of an AGENTS.md instead of writing them (Next.js 16.5:
  // node_modules/next/dist/server/lib/app-info-log.js and generate-agent-files.js).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    // The mpy-cross WebAssembly loader (ADR 0006) names Node.js built-ins on a code path that only
    // runs under Node.js. Resolve them to an empty module in browser bundles; see the shim.
    resolveAlias: {
      fs: { browser: './src/shims/empty-node-module.ts' },
      path: { browser: './src/shims/empty-node-module.ts' },
      crypto: { browser: './src/shims/empty-node-module.ts' },
    },
  },
};

export default nextConfig;
