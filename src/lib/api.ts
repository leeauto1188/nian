import { AIConfig, NoteItem, ThemeBuilding, VaultMeta, VaultState } from '../types';
import { cloudStore } from './cloudStore';

let runtimeMode: 'local' | 'cloud-preview' = 'local';

export function isCloudPreviewMode(): boolean {
  return runtimeMode === 'cloud-preview';
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export const api = {
  async getState(): Promise<VaultState> {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const data = await res.json();
        if (data && data.mode === 'cloud-preview') {
          runtimeMode = 'cloud-preview';
          return cloudStore.getState();
        }
        runtimeMode = 'local';
        return data as VaultState;
      }
    } catch {
      // Fallback to browser preview storage if backend is unavailable
    }
    runtimeMode = 'cloud-preview';
    return cloudStore.getState();
  },

  async createNote(note: Partial<NoteItem>): Promise<NoteItem> {
    if (runtimeMode === 'cloud-preview') return cloudStore.createNote(note);
    return request<NoteItem>('/api/notes', {
      method: 'POST',
      body: JSON.stringify(note),
    });
  },

  async saveNote(note: NoteItem): Promise<NoteItem> {
    if (runtimeMode === 'cloud-preview') return cloudStore.saveNote(note);
    return request<NoteItem>(`/api/notes/${encodeURIComponent(note.id)}`, {
      method: 'PUT',
      body: JSON.stringify(note),
    });
  },

  async deleteNote(id: string): Promise<{ ok: boolean }> {
    if (runtimeMode === 'cloud-preview') return cloudStore.deleteNote(id);
    return request<{ ok: boolean }>(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async updateMeta(patch: Partial<VaultMeta>): Promise<VaultMeta> {
    if (runtimeMode === 'cloud-preview') return cloudStore.updateMeta(patch);
    return request<VaultMeta>('/api/meta', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  async createTheme(payload: {
    name: string;
    fullTitle?: string;
    districtId: string;
    shape?: string;
    removePlotId?: string;
  }): Promise<{ theme: ThemeBuilding; meta: VaultMeta }> {
    if (runtimeMode === 'cloud-preview') return cloudStore.createTheme(payload);
    return request<{ theme: ThemeBuilding; meta: VaultMeta }>('/api/themes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listModels: (config: AIConfig) =>
    request<{ models: string[] }>('/api/ai/models', {
      method: 'POST',
      body: JSON.stringify({ config }),
    }),

  assistAI: (payload: {
    config: AIConfig;
    instruction: string;
    noteId: string;
    selection?: string;
    currentNote: NoteItem;
    themes?: ThemeBuilding[];
    otherNotes?: NoteItem[];
    assistantName?: string;
  }) =>
    request<{ reply: string; model: string }>('/api/ai/assist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  async resetVault(mode: 'empty' | 'demo'): Promise<{ meta: VaultMeta; notes: NoteItem[] }> {
    if (runtimeMode === 'cloud-preview') return cloudStore.resetVault(mode);
    return request<{ meta: VaultMeta; notes: NoteItem[] }>('/api/vault/reset', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    });
  },
};
