import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Δύο έξοδοι: κανονικό build (dist/) και αυτόνομο ένα αρχείο (dist-single/).
// Το single file παίζει με διπλό κλικ, χωρίς διακομιστή και χωρίς δίκτυο.
const single = process.env.SINGLE === '1';

export default defineConfig({
  base: './',
  plugins: single ? [viteSingleFile()] : [],
  build: {
    outDir: single ? 'dist-single' : 'dist',
    target: 'es2020',
    assetsInlineLimit: single ? 100_000_000 : 4096,
    chunkSizeWarningLimit: 2000,
    rollupOptions: single ? { output: { inlineDynamicImports: true } } : {}
  },
  server: { host: true, port: 5173 }
});
