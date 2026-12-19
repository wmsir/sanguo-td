import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const WX_SWAP_MAP = new Map<string, string>([
  [
    path.resolve(__dirname, 'src/platform/env.ts').toLowerCase(),
    path.resolve(__dirname, 'src/platform/env.wx.ts')
  ],
  [
    path.resolve(__dirname, 'src/net/p2p.ts').toLowerCase(),
    path.resolve(__dirname, 'src/net/p2p.wx.ts')
  ],
  [
    path.resolve(__dirname, 'src/platform/steamBridge.ts').toLowerCase(),
    path.resolve(__dirname, 'src/platform/steamBridge.wx.ts')
  ]
]);

function wxPlatformSwapPlugin(): Plugin {
  return {
    name: 'sanguo-wx-platform-swap',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (source === 'peerjs') {
        throw new Error('[build:wx] Forbidden dependency "peerjs" imported in WeChat bundle!');
      }
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const normalized = path.resolve(resolved.id).toLowerCase();
      const swapped = WX_SWAP_MAP.get(normalized);
      if (swapped) {
        return { id: swapped };
      }
      return null;
    }
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  define: {
    'import.meta.env.BASE_URL': JSON.stringify('')
  },
  plugins: [wxPlatformSwapPlugin()],
  build: {
    outDir: 'dist-wx',
    emptyOutDir: true,
    target: 'es2020',
    minify: 'esbuild',
    sourcemap: false,
    cssCodeSplit: false,
    lib: {
      entry: path.resolve(__dirname, 'src/wx/main.ts'),
      formats: ['cjs'],
      fileName: () => 'bundle.js'
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true
      }
    }
  }
});
