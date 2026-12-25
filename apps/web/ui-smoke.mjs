import { createServer } from 'vite';

// Vite resolves the same import.meta.env and CSS imports used by the app.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  await server.ssrLoadModule('/ui-smoke.tsx');
} finally {
  await server.close();
}
