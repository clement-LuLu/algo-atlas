import type { AtlasDocument, AtlasModuleNode } from '../types';
import staticAtlasFallback from '../../data/atlas.json';

export interface LoadAtlasResult {
  document: AtlasDocument;
  writable: boolean;
}

function normalizeDocument(raw: unknown): AtlasDocument {
  const obj = raw as Partial<AtlasDocument> | null;
  return {
    version: 3,
    updatedAt: obj?.updatedAt ?? new Date().toISOString(),
    modules: Array.isArray(obj?.modules) ? obj.modules : [],
  };
}

export async function loadAtlas(): Promise<LoadAtlasResult> {
  try {
    const res = await fetch('/api/atlas', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return {
        document: normalizeDocument(data),
        writable: true,
      };
    }
  } catch {
    // Fallback to static JSON when deployed read-only
  }

  return {
    document: normalizeDocument(staticAtlasFallback),
    writable: false,
  };
}

export async function saveAtlas(modules: AtlasModuleNode[]): Promise<{ updatedAt: string }> {
  const res = await fetch('/api/atlas', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ modules }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Save failed (${res.status})`);
  }

  const json = (await res.json()) as { ok: boolean; updatedAt: string };
  return { updatedAt: json.updatedAt };
}
