import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local development: `npm run dev` proxies API calls to backends running on localhost,
// mirroring what NGINX does inside the container/Kubernetes.
const backend = (port) => ({ target: `http://localhost:${port}`, changeOrigin: true });

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/v1/customers': backend(8081),
      '/api/v1/accounts': backend(8082),
      '/api/v1/transactions': backend(8083),
      '/api/v1/transfers': backend(8083),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/main.jsx', 'src/setupTests.js', 'src/__tests__/**'],
    },
  },
});
