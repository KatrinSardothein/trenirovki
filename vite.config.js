import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

const BUILT = new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Samarkand', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const define = { __APP_BUILT__: JSON.stringify(BUILT) };

export default defineConfig(({ mode }) => {
  if (mode === 'single') {
    // one self-contained HTML file for a quick preview
    return { base: './', define, resolve: { alias: { 'virtual:pwa-register': '/src/pwa-stub.js' } }, plugins: [react(), viteSingleFile()], build: { outDir: 'dist-single', assetsInlineLimit: 100000000 } };
  }
  return {
    base: './',
    define,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.png', 'apple-touch-icon.png'],
        manifest: {
          name: 'Бархат — тренировки',
          short_name: 'Бархат',
          lang: 'ru',
          start_url: './',
          scope: './',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#0C0809',
          theme_color: '#0C0809',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: { globPatterns: ['**/*.{js,css,html,woff,woff2,png,svg}'], navigateFallback: 'index.html' },
      }),
    ],
  };
});
