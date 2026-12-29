import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { rollupOptions: { input: ['index.html', 'tools/technology-registry/index.html'] } } });
