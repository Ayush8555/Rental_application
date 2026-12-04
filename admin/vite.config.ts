import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the panel and API share an origin through this proxy, so
// the session cookie works exactly like it will on admin./api. sub-domains.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/admin': { target: 'http://127.0.0.1:4000', changeOrigin: false },
      '/_local-storage': { target: 'http://127.0.0.1:4000', changeOrigin: false },
    },
  },
  // `vite preview` is for a local look at a build only. Production serves the
  // panel through Caddy (infra/caddy/Caddyfile), which adds the IP allow-list
  // and TLS. Preview stays on this machine and sends the same headers.
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    headers: {
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'no-store',
    },
  },
  build: {
    sourcemap: false, // no source maps on the public admin host
    target: 'es2022',
  },
});
