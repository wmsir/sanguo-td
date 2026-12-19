import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const buildTarget = process.env.BUILD_TARGET || 'web';

function promoteMobileHtmlPlugin(outDir: string): Plugin {
  return {
    name: 'sanguo-promote-mobile-html',
    closeBundle() {
      const mobileHtml = path.resolve(__dirname, outDir, 'mobile.html');
      const indexHtml = path.resolve(__dirname, outDir, 'index.html');
      if (fs.existsSync(mobileHtml)) {
        if (fs.existsSync(indexHtml)) {
          fs.unlinkSync(indexHtml);
        }
        fs.renameSync(mobileHtml, indexHtml);
      }
    }
  };
}

const outDir =
  buildTarget === 'desktop'
    ? 'dist-desktop'
    : buildTarget === 'mobile'
      ? 'dist-mobile'
      : 'dist';

const input: Record<string, string> =
  buildTarget === 'desktop'
    ? { main: path.resolve(__dirname, 'index.html') }
    : buildTarget === 'mobile'
      ? { mobile: path.resolve(__dirname, 'mobile.html') }
      : {
          main: path.resolve(__dirname, 'index.html'),
          mobile: path.resolve(__dirname, 'mobile.html')
        };

export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173
  },
  plugins: buildTarget === 'mobile' ? [promoteMobileHtmlPlugin(outDir)] : [],
  build: {
    outDir,
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input,
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/peerjs/') ||
            normalized.includes('/node_modules/webrtc-adapter/') ||
            normalized.includes('/node_modules/eventemitter3/') ||
            normalized.includes('/node_modules/sdp/')
          ) {
            return 'vendor-p2p';
          }
          if (normalized.includes('/src/data/')) {
            return 'game-data';
          }
          if (normalized.includes('/src/render/')) {
            return 'game-render';
          }
          if (normalized.includes('/src/engine/')) {
            return 'game-engine';
          }
          return undefined;
        }
      }
    }
  }
});
