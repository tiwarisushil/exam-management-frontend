import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite'

/**
 * No dev proxy: the SPA calls the backend directly at VITE_API_BASE_URL.
 * The backend must list this origin in CORS_ORIGINS (it allows credentials),
 * and the refresh cookie still works because localhost:5173 and
 * localhost:4000 are the same site; ports do not affect SameSite.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
