import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, open: !process.env.CI, proxy: { '/api': 'http://localhost:4000' }, fs: { allow: ['..'] } },
});
