export interface AtlasModuleNode {
  id: string;
  parentId: string | null;
  title: string;
  mantra: string;
  code: string;
  position: {
    x: number;
    y: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AtlasDocument {
  version: 3;
  updatedAt: string;
  modules: AtlasModuleNode[];
}

export type SyncStatus = 'loading' | 'synced' | 'saving' | 'offline-readonly' | 'error';
