import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// O Design System documenta os componentes reais do Portal: importa de ../app/src via "@portal".
const portal = fileURLToPath(new URL('../app/src', import.meta.url));

export default defineConfig({
  base: process.env.DS_BASE ?? '/', // na publicação: /design-system/
  plugins: [react()],
  resolve: { alias: { '@portal': portal }, dedupe: ['react', 'react-dom'] },
  server: { fs: { allow: ['..'] } },
});
