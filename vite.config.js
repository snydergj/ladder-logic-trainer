import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Production builds are served from https://snydergj.github.io/ladder-logic-trainer/ (GitHub Pages project site),
// so assets need the '/ladder-logic-trainer/' base. The dev server keeps '/'; `vite preview` serves the build under
// the same subpath. Routing is hash based (#lesson/..., #glossary/...), so it needs no server rewrites.
// The base is a build argument (architecture.md §2.1): BASE=./ npm run build gives a relative build (Capacitor / file).
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  base: process.env.BASE || (command === 'build' || isPreview ? '/ladder-logic-trainer/' : '/'),
}));
