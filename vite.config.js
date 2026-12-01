import './ilhas/wasi.js';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Ilhas React dentro das páginas estáticas. Saída com nome fixo em assets/ilha/,
// porque o HTML aponta direto para ela (sem manifesto); os pedaços carregados sob demanda levam hash.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  publicDir: false,
  build: {
    outDir: 'assets/ilha',
    emptyOutDir: true,
    rollupOptions: {
      input: { 'ciclo-status': 'ilhas/ciclo-status/main.jsx' },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'pedacos/[name]-[hash].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
});
