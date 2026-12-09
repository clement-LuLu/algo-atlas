import fs from 'node:fs/promises';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'atlas.json');
const TEMP_FILE = path.join(DATA_DIR, 'atlas.json.tmp');

function createEmptyAtlas() {
  return {
    version: 3,
    updatedAt: new Date().toISOString(),
    modules: [],
  };
}

async function ensureAtlasFile(): Promise<string> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    return await fs.readFile(DATA_FILE, 'utf-8');
  } catch {
    const initial = JSON.stringify(createEmptyAtlas(), null, 2) + '\n';
    await fs.writeFile(DATA_FILE, initial, 'utf-8');
    return initial;
  }
}

async function readRequestBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf-8');
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function attachAtlasApi(
  middlewares: {
    use: (
      route: string,
      handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
    ) => void;
  }
) {
  middlewares.use('/api/atlas', async (req, res, next) => {
    if (req.method === 'GET') {
      try {
        const raw = await ensureAtlasFile();
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(raw);
      } catch (err) {
        sendJson(res, 500, {
          error: 'Failed to read data/atlas.json',
          detail: err instanceof Error ? err.message : String(err),
        });
      }
      return;
    }

    if (req.method === 'PUT') {
      try {
        const body = await readRequestBody(req);
        const parsed = JSON.parse(body) as { modules?: unknown };
        if (!parsed || !Array.isArray(parsed.modules)) {
          sendJson(res, 400, { error: 'Invalid payload: modules array is required' });
          return;
        }
        const updatedAt = new Date().toISOString();
        const nextDoc = {
          version: 3,
          updatedAt,
          modules: parsed.modules,
        };
        await fs.mkdir(DATA_DIR, { recursive: true });
        await fs.writeFile(TEMP_FILE, JSON.stringify(nextDoc, null, 2) + '\n', 'utf-8');
        await fs.rename(TEMP_FILE, DATA_FILE);
        sendJson(res, 200, { ok: true, updatedAt });
      } catch (err) {
        sendJson(res, 500, {
          error: 'Failed to write data/atlas.json',
          detail: err instanceof Error ? err.message : String(err),
        });
      }
      return;
    }

    next();
  });
}

function atlasFileStoragePlugin(): Plugin {
  return {
    name: 'algo-atlas-local-fs',
    configureServer(server) {
      attachAtlasApi(server.middlewares);
    },
    configurePreviewServer(server) {
      attachAtlasApi(server.middlewares);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), atlasFileStoragePlugin()],
  server: {
    watch: {
      ignored: ['**/data/atlas.json', '**/data/atlas.json.tmp'],
    },
  },
});
