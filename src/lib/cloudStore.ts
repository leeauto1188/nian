import { BuildingShape, NoteItem, ThemeBuilding, VaultMeta, VaultState } from '../types';
import { createClientCleanData, createClientSeedData } from './seedData';
import { normalizeSpans } from './provenance';

const CLOUD_VAULT_KEY = 'nian_cloud_preview_vault_v1';

interface StoredCloudVault {
  meta: VaultMeta;
  notes: NoteItem[];
}

function readCloudVault(): StoredCloudVault {
  try {
    const raw = localStorage.getItem(CLOUD_VAULT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredCloudVault;
      if (parsed && parsed.meta && Array.isArray(parsed.notes)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const seed = createClientSeedData();
  writeCloudVault(seed);
  return seed;
}

function writeCloudVault(vault: StoredCloudVault): void {
  localStorage.setItem(CLOUD_VAULT_KEY, JSON.stringify(vault));
}

export const cloudStore = {
  getState(): VaultState {
    const { meta, notes } = readCloudVault();
    return {
      meta,
      notes,
      vaultPath: '在线预览模式 · 数据保存在当前浏览器本地（支持下方一键导出 Markdown 备份）',
      dataDir: 'browser://localStorage',
    };
  },

  createNote(payload: Partial<NoteItem>): NoteItem {
    const vault = readCloudVault();
    const now = new Date().toISOString();
    const content = payload.content || '';
    const note: NoteItem = {
      id: payload.id || `note-${Date.now().toString(36)}`,
      title: payload.title || '无题随想',
      date: payload.date || now.slice(0, 10),
      createdAt: payload.createdAt || now,
      updatedAt: now,
      kind: payload.kind || 'cabin',
      themeId: payload.themeId ?? null,
      order: typeof payload.order === 'number' ? payload.order : vault.notes.length + 1,
      tags: Array.isArray(payload.tags) ? payload.tags : [],
      memos: Array.isArray(payload.memos) ? payload.memos : [],
      content,
      spans: normalizeSpans(payload.spans || [], content.length),
    };
    vault.notes.push(note);
    writeCloudVault(vault);
    return note;
  },

  saveNote(note: NoteItem): NoteItem {
    const vault = readCloudVault();
    const updated: NoteItem = {
      ...note,
      updatedAt: new Date().toISOString(),
      spans: normalizeSpans(note.spans || [], (note.content || '').length),
    };
    const idx = vault.notes.findIndex((n) => n.id === updated.id);
    if (idx >= 0) vault.notes[idx] = updated;
    else vault.notes.push(updated);
    writeCloudVault(vault);
    return updated;
  },

  deleteNote(id: string): { ok: boolean } {
    const vault = readCloudVault();
    vault.notes = vault.notes.filter((n) => n.id !== id);
    writeCloudVault(vault);
    return { ok: true };
  },

  updateMeta(patch: Partial<VaultMeta>): VaultMeta {
    const vault = readCloudVault();
    vault.meta = { ...vault.meta, ...patch };
    writeCloudVault(vault);
    return vault.meta;
  },

  createTheme(payload: {
    name: string;
    fullTitle?: string;
    districtId: string;
    shape?: string;
    removePlotId?: string;
  }): { theme: ThemeBuilding; meta: VaultMeta } {
    const vault = readCloudVault();
    const maxNum = vault.meta.themes.reduce((m, t) => Math.max(m, t.number || 0), 0);
    const inDist = vault.meta.themes.filter((t) => t.districtId === payload.districtId);
    const shapes: BuildingShape[] = [
      'stepped',
      'twisted',
      'tower',
      'cantilever',
      'pagoda',
      'twin',
      'cylinder',
      'pyramid',
    ];
    const theme: ThemeBuilding = {
      id: `theme-${Date.now().toString(36)}`,
      number: maxNum + 1,
      name: payload.name.trim().slice(0, 6),
      fullTitle: (payload.fullTitle || payload.name).trim(),
      districtId: payload.districtId,
      shape: (payload.shape as BuildingShape) || shapes[vault.meta.themes.length % shapes.length],
      slot: inDist.length,
    };
    vault.meta.themes.push(theme);
    if (payload.removePlotId && Array.isArray(vault.meta.emptyPlots)) {
      vault.meta.emptyPlots = vault.meta.emptyPlots.filter((p) => p.id !== payload.removePlotId);
    }
    writeCloudVault(vault);
    return { theme, meta: vault.meta };
  },

  resetVault(mode: 'empty' | 'demo'): { meta: VaultMeta; notes: NoteItem[] } {
    const next = mode === 'demo' ? createClientSeedData() : createClientCleanData();
    writeCloudVault(next);
    return next;
  },

  exportMarkdownBundle(meta: VaultMeta, notes: NoteItem[]): void {
    const lines: string[] = [
      `# ${meta.vaultName || '念 · 随想小镇'}`,
      `> 导出时间：${new Date().toLocaleString()} · 共 ${notes.length} 条随想`,
      '',
    ];
    const sorted = [...notes].sort((a, b) => a.date.localeCompare(b.date));
    for (const n of sorted) {
      const theme = n.themeId ? meta.themes.find((t) => t.id === n.themeId) : null;
      const loc = theme
        ? `${theme.number} ${theme.name}`
        : n.kind === 'gate'
        ? '初念 · 城门'
        : n.kind === 'plaza'
        ? '回响 · 广场'
        : n.kind === 'tree'
        ? '灵感树'
        : '路边小屋';
      lines.push(`---`, '', `## ${n.title}`, `- 日期：${n.date}`, `- 位置：${loc}`, '', n.content || '', '');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nian-thoughts-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
