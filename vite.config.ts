import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({command}) => {
  if (command === 'build') {
    process.env.NODE_ENV = 'production';
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: [
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'MANAS WINDOW SIMULATION',
          short_name: 'MANAS',
          description:
            'Industrial aluminium window manufacturing & cutting calculator with Inch-Dora and Point modes.',
          theme_color: '#0F766E',
          background_color: '#F8FAFC',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        configureServer(server) {
          server.middlewares.use('/manas-window-standalone.html', (_req, res, next) => {
            const distHtml = path.resolve(import.meta.dirname, 'dist/index.html');
            if (fs.existsSync(distHtml)) {
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
              res.end(fs.readFileSync(distHtml));
              return;
            }
            next();
          });
          server.middlewares.use('/manas-window.apk', (req, res, next) => {
            const apkFile = path.resolve(import.meta.dirname, 'public/manas-window.apk');
            if (fs.existsSync(apkFile)) {
              const stat = fs.statSync(apkFile);
              res.setHeader('Content-Type', 'application/vnd.android.package-archive');
              res.setHeader('Content-Disposition', 'attachment; filename="manas-window.apk"');
              res.setHeader('Content-Length', String(stat.size));
              if (req.method === 'HEAD') {
                res.statusCode = 200;
                res.end();
                return;
              }
              res.end(fs.readFileSync(apkFile));
              return;
            }
            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const htmlPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(htmlPath)) {
            return;
          }

          let html = fs.readFileSync(htmlPath, 'utf-8');

          // 1. Inline all CSS stylesheets into <style> tags
          html = html.replace(
            /<link rel="stylesheet"[^>]*href="([^"]+\.css)"[^>]*>/g,
            (match, href: string) => {
              const cssFile = path.join(distDir, href.replace(/^\//, ''));
              if (fs.existsSync(cssFile)) {
                const css = fs.readFileSync(cssFile, 'utf-8');
                return `<style>${css}</style>`;
              }
              return match;
            }
          );

          // 2. Remove modulepreload hints if present
          html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, '');

          // 3. Extract JS bundle(s) and inline as classic <script> right before </body>
          const inlineScripts: string[] = [];
          html = html.replace(
            /<script[^>]*\ssrc="([^"]+\.js)"[^>]*><\/script>\s*/g,
            (match, src: string) => {
              const jsFile = path.join(distDir, src.replace(/^\//, ''));
              if (fs.existsSync(jsFile)) {
                const js = fs
                  .readFileSync(jsFile, 'utf-8')
                  .replace(/<\/script>/gi, '<\\/script>');
                inlineScripts.push(`<script>${js}</script>`);
                return '';
              }
              return match;
            }
          );

          if (inlineScripts.length > 0) {
            const combinedScripts = inlineScripts.join('\n');
            html = html.replace('</body>', () => `${combinedScripts}\n  </body>`);
          }

          // 4. Inline local public/assets/* images (e.g., MANAS_LOGO) as base64 data URIs
          // so the standalone index.html works directly via file:// or WebView with zero external files.
          const publicAssetsDir = path.resolve(import.meta.dirname, 'public/assets');
          if (fs.existsSync(publicAssetsDir)) {
            const walkAssets = (dir: string) => {
              for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                  walkAssets(fullPath);
                } else {
                  const relFromPublic =
                    '/' +
                    path
                      .relative(path.resolve(import.meta.dirname, 'public'), fullPath)
                      .replace(/\\/g, '/');
                  if (html.includes(relFromPublic)) {
                    const ext = path.extname(entry.name).toLowerCase();
                    const mime =
                      ext === '.png'
                        ? 'image/png'
                        : ext === '.jpg' || ext === '.jpeg'
                          ? 'image/jpeg'
                          : ext === '.svg'
                            ? 'image/svg+xml'
                            : ext === '.webp'
                              ? 'image/webp'
                              : 'application/octet-stream';
                    const b64 = fs.readFileSync(fullPath).toString('base64');
                    const dataUri = `data:${mime};base64,${b64}`;
                    html = html.split(relFromPublic).join(dataUri);
                  }
                }
              }
            };
            walkAssets(publicAssetsDir);
          }

          fs.writeFileSync(htmlPath, html, 'utf-8');

          // 5. Remove redundant external dist/assets folder so dist/ is a clean single-file bundle
          const distAssetsDir = path.join(distDir, 'assets');
          if (fs.existsSync(distAssetsDir)) {
            fs.rmSync(distAssetsDir, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      cssCodeSplit: false,
      assetsInlineLimit: 100000000,
      rolldownOptions: {
        output: {
          format: 'iife',
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
