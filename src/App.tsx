import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AIConfig,
  BuildingShape,
  EmptyPlot,
  NoteItem,
  NoteKind,
  RenderStyle,
  VaultMeta,
  ViewMode,
} from './types';
import { api } from './lib/api';
import { countReadableChars } from './lib/provenance';
import { loadAIConfig, saveAIConfig } from './lib/settings';
import { LeftSidebar } from './components/LeftSidebar';
import { TownCanvas3D } from './components/TownCanvas3D';
import { EditorPanel } from './components/EditorPanel';
import { CreateNoteModal, CreateThemeModal } from './components/CreateModal';
import { SettingsModal } from './components/SettingsModal';
import { ChevronLeft, ChevronRight, PenLine } from 'lucide-react';

export default function App() {
  const [meta, setMeta] = useState<VaultMeta | null>(null);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [vaultPath, setVaultPath] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [editorOpen, setEditorOpen] = useState(true);
  const [editorExpanded, setEditorExpanded] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('town');
  const [renderStyle, setRenderStyle] = useState<RenderStyle>('solid');
  const [focusRequest, setFocusRequest] = useState<{ targetKey: string; nonce: number } | null>(null);

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => loadAIConfig());

  const [createNoteModal, setCreateNoteModal] = useState<{
    open: boolean;
    kind: NoteKind;
    themeId: string | null;
  }>({ open: false, kind: 'cabin', themeId: null });
  const [createThemeModal, setCreateThemeModal] = useState<{
    open: boolean;
    fromPlot: EmptyPlot | null;
  }>({ open: false, fromPlot: null });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const saveTimerRef = useRef<number | null>(null);
  const pendingNoteRef = useRef<NoteItem | null>(null);

  const fetchState = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getState();
      setMeta(data.meta);
      setNotes(data.notes);
      setVaultPath(data.vaultPath);
      setSelectedNoteId((prev) => {
        if (prev && data.notes.some((n) => n.id === prev)) return prev;
        return (
          data.meta.weeklyFocus?.targetNoteId ||
          data.notes.find((n) => n.kind === 'gate')?.id ||
          data.notes[0]?.id ||
          null
        );
      });
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '加载本地随想库失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const toSave = pendingNoteRef.current;
    if (!toSave) return;
    pendingNoteRef.current = null;
    setSaveStatus('saving');
    try {
      const saved = await api.saveNote(toSave);
      setNotes((prev) => prev.map((n) => (n.id === saved.id ? saved : n)));
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, []);

  const handleUpdateNote = useCallback((updated: NoteItem) => {
    const withTimestamp: NoteItem = {
      ...updated,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => prev.map((n) => (n.id === withTimestamp.id ? withTimestamp : n)));
    pendingNoteRef.current = withTimestamp;
    setSaveStatus('saving');

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(async () => {
      const latest = pendingNoteRef.current;
      if (!latest) return;
      pendingNoteRef.current = null;
      try {
        await api.saveNote(latest);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 450);
  }, []);

  const handleSelectNote = useCallback(
    (noteId: string, flyTo = false) => {
      flushPendingSave();
      setSelectedNoteId(noteId);
      setEditorOpen(true);
      if (flyTo) {
        setFocusRequest({ targetKey: noteId, nonce: Date.now() });
      }
    },
    [flushPendingSave]
  );

  const handleSelectTheme = useCallback(
    (themeId: string) => {
      const themeNotes = notes
        .filter((n) => n.kind === 'floor' && n.themeId === themeId)
        .sort((a, b) => (b.order || 0) - (a.order || 0) || b.date.localeCompare(a.date));
      if (themeNotes.length > 0) {
        handleSelectNote(themeNotes[0].id, true);
      } else {
        setFocusRequest({ targetKey: `theme:${themeId}`, nonce: Date.now() });
        setCreateNoteModal({ open: true, kind: 'floor', themeId });
      }
    },
    [notes, handleSelectNote]
  );

  const handleFocusWeekly = useCallback(() => {
    if (!meta) return;
    if (meta.weeklyFocus?.targetNoteId && notes.some((n) => n.id === meta.weeklyFocus.targetNoteId)) {
      handleSelectNote(meta.weeklyFocus.targetNoteId, true);
    } else if (meta.weeklyFocus?.targetThemeId) {
      handleSelectTheme(meta.weeklyFocus.targetThemeId);
    }
  }, [meta, notes, handleSelectNote, handleSelectTheme]);

  const handleCreateNote = async (payload: {
    title: string;
    kind: NoteKind;
    themeId: string | null;
    content: string;
    date: string;
  }) => {
    const existingInTheme =
      payload.kind === 'floor' && payload.themeId
        ? notes.filter((n) => n.kind === 'floor' && n.themeId === payload.themeId).length
        : notes.filter((n) => n.kind === payload.kind).length;

    const created = await api.createNote({
      title: payload.title,
      kind: payload.kind,
      themeId: payload.themeId,
      date: payload.date,
      order: existingInTheme + 1,
      content: payload.content,
      spans: payload.content
        ? [{ start: 0, end: payload.content.length, author: 'human' }]
        : [],
      tags: [],
      memos: [],
    });
    setNotes((prev) => [...prev, created]);
    setSelectedNoteId(created.id);
    setEditorOpen(true);
    setTimeout(() => {
      setFocusRequest({ targetKey: created.id, nonce: Date.now() });
    }, 80);
  };

  const handleDeleteNote = async (noteId: string) => {
    await api.deleteNote(noteId);
    const remaining = notes.filter((n) => n.id !== noteId);
    setNotes(remaining);
    setSelectedNoteId(remaining[0]?.id || null);
  };

  const handleCreateTheme = async (payload: {
    name: string;
    fullTitle: string;
    districtId: string;
    shape: BuildingShape;
    removePlotId?: string;
  }) => {
    const res = await api.createTheme(payload);
    setMeta(res.meta);
    setTimeout(() => {
      setFocusRequest({ targetKey: `theme:${res.theme.id}`, nonce: Date.now() });
    }, 80);
  };

  const handleUpdateMeta = async (patch: Partial<VaultMeta>) => {
    const updated = await api.updateMeta(patch);
    setMeta(updated);
  };

  const handleResetVault = async (mode: 'empty' | 'demo') => {
    const data = await api.resetVault(mode);
    setMeta(data.meta);
    setNotes(data.notes);
    setSelectedNoteId(data.notes[0]?.id || null);
  };

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || null,
    [notes, selectedNoteId]
  );

  // Ordered note list for Prev / Next navigation
  const orderedNoteIds = useMemo(() => {
    const sorted = [...notes].sort(
      (a, b) => a.date.localeCompare(b.date) || (a.order || 0) - (b.order || 0)
    );
    return sorted.map((n) => n.id);
  }, [notes]);

  const handleNavigateNote = (direction: 'prev' | 'next') => {
    if (!selectedNoteId || orderedNoteIds.length === 0) return;
    const idx = orderedNoteIds.indexOf(selectedNoteId);
    if (idx === -1) return;
    const nextIdx =
      direction === 'prev'
        ? (idx - 1 + orderedNoteIds.length) % orderedNoteIds.length
        : (idx + 1) % orderedNoteIds.length;
    handleSelectNote(orderedNoteIds[nextIdx], true);
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayWords = useMemo(() => {
    return notes
      .filter((n) => n.date === todayStr || (n.updatedAt || '').startsWith(todayStr))
      .reduce((sum, n) => sum + countReadableChars(n.content), 0);
  }, [notes, todayStr]);

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-paper-200 text-[14px] text-ink-500">
        正在打开你的随想小镇...
      </div>
    );
  }

  if (loadError || !meta) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-paper-200 p-6 text-center">
        <div className="text-[16px] font-semibold text-ink-900">无法连接本地随想服务</div>
        <div className="text-[13px] text-ink-500">{loadError || '请确认后端服务已启动'}</div>
        <button
          type="button"
          onClick={fetchState}
          className="rounded-lg bg-ink-900 px-4 py-2 text-[13px] text-white hover:bg-ink-800"
        >
          重试连接
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-paper-200">
      {/* Left Navigation Sidebar */}
      {sidebarOpen && !editorExpanded && (
        <LeftSidebar
          meta={meta}
          notes={notes}
          selectedNoteId={selectedNoteId}
          onSelectNote={handleSelectNote}
          onFocusWeekly={handleFocusWeekly}
          onOpenCreateNote={(kind = 'cabin', themeId = null) =>
            setCreateNoteModal({ open: true, kind, themeId })
          }
          onOpenCreateTheme={() => setCreateThemeModal({ open: true, fromPlot: null })}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {/* Center 3D Isometric Spatial Canvas */}
      {!editorExpanded && (
        <main className="relative min-w-0 flex-1">
          {/* Sidebar collapse/expand floating button (matching Screenshot 1's `<` tab) */}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="absolute left-3 top-3 z-20 flex h-7 w-7 items-center justify-center rounded-md border border-paper-400/90 bg-paper-50/90 text-ink-600 shadow-sm backdrop-blur-sm transition-colors hover:bg-white hover:text-ink-900"
            title={sidebarOpen ? '收起侧栏' : '展开侧栏'}
          >
            {sidebarOpen ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>

          {/* Re-open editor pill when editor is closed */}
          {!editorOpen && selectedNote && (
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="absolute right-4 bottom-4 z-20 flex items-center gap-1.5 rounded-full bg-ink-900 px-4 py-2 text-[12.5px] font-medium text-white shadow-lg transition-transform hover:scale-[1.02]"
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>继续写：{selectedNote.title.slice(0, 12)}</span>
            </button>
          )}

          <TownCanvas3D
            meta={meta}
            notes={notes}
            selectedNoteId={selectedNoteId}
            viewMode={viewMode}
            renderStyle={renderStyle}
            focusRequest={focusRequest}
            onViewModeChange={setViewMode}
            onRenderStyleChange={setRenderStyle}
            onSelectNote={(id) => handleSelectNote(id, false)}
            onSelectTheme={handleSelectTheme}
            onClickEmptyPlot={(plot) => setCreateThemeModal({ open: true, fromPlot: plot })}
          />
        </main>
      )}

      {/* Right Tricolor Provenance Editor & AI Co-writing Panel */}
      {editorOpen && selectedNote && (
        <section
          className={`h-full shrink-0 transition-all duration-200 ${
            editorExpanded ? 'w-full' : 'w-[44%] min-w-[420px] max-w-[660px]'
          }`}
        >
          <EditorPanel
            meta={meta}
            note={selectedNote}
            allNotes={notes}
            saveStatus={saveStatus}
            todayWords={todayWords}
            expanded={editorExpanded}
            aiConfig={aiConfig}
            onToggleExpand={() => setEditorExpanded((v) => !v)}
            onClose={() => {
              setEditorExpanded(false);
              setEditorOpen(false);
            }}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onNavigateNote={handleNavigateNote}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </section>
      )}

      {/* Modals */}
      {createNoteModal.open && (
        <CreateNoteModal
          meta={meta}
          initialKind={createNoteModal.kind}
          initialThemeId={createNoteModal.themeId}
          onClose={() => setCreateNoteModal((prev) => ({ ...prev, open: false }))}
          onSubmit={handleCreateNote}
        />
      )}

      {createThemeModal.open && (
        <CreateThemeModal
          meta={meta}
          fromPlot={createThemeModal.fromPlot}
          onClose={() => setCreateThemeModal({ open: false, fromPlot: null })}
          onSubmit={handleCreateTheme}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          aiConfig={aiConfig}
          meta={meta}
          notes={notes}
          vaultPath={vaultPath}
          onClose={() => setSettingsOpen(false)}
          onSaveAIConfig={(cfg) => {
            setAiConfig(cfg);
            saveAIConfig(cfg);
          }}
          onUpdateMeta={handleUpdateMeta}
          onResetVault={handleResetVault}
        />
      )}
    </div>
  );
}
