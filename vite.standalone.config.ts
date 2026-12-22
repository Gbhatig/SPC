import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Inlines the single IIFE JS bundle and CSS bundle into index.html
 * so the resulting HTML file can be opened directly via file:// in any browser.
 */
function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-single-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      let htmlKey: string | null = null;
      let jsCode = '';
      let cssCode = '';
      const assetKeysToDelete: string[] = [];

      for (const [key, item] of Object.entries(bundle)) {
        if (key.endsWith('.html') && item.type === 'asset') {
          htmlKey = key;
        } else if (item.type === 'chunk' && item.isEntry) {
          jsCode = item.code;
          assetKeysToDelete.push(key);
        } else if (key.endsWith('.css') && item.type === 'asset') {
          cssCode += typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source);
          assetKeysToDelete.push(key);
        }
      }

      if (!htmlKey) return;
      const htmlAsset = bundle[htmlKey];
      if (htmlAsset.type !== 'asset') return;

      let html =
        typeof htmlAsset.source === 'string'
          ? htmlAsset.source
          : new TextDecoder().decode(htmlAsset.source);

      // Remove external script/link tags injected by Vite
      html = html.replace(/<script\s+type="module"[^>]*><\/script>/gi, '');
      html = html.replace(/<link\s+rel="stylesheet"[^>]*>/gi, '');

      // Inject inline CSS into <head> and inline JS before </body>
      html = html.replace('</head>', `<style>\n${cssCode}\n</style>\n</head>`);
      // Escape </script> inside JS bundle safely
      const safeJs = jsCode.replace(/<\/script>/gi, '<\\/script>');
      html = html.replace('</body>', `<script>\n${safeJs}\n</script>\n</body>`);

      htmlAsset.source = html;
      for (const k of assetKeysToDelete) {
        delete bundle[k];
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), inlineSingleFilePlugin()],
  build: {
    outDir: 'dist-standalone',
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'bundle.js',
      },
    },
  },
});
