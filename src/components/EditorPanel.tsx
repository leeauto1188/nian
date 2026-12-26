import React, { useMemo, useRef, useState } from 'react';
import {
  AIConfig,
  AuthorKind,
  NoteItem,
  NoteKind,
  NoteMemo,
  ProvenanceSpan,
  VaultMeta,
} from '../types';
import { computeProvenanceStats, countReadableChars } from '../lib/provenance';
import {
  EditorSelection,
  ProvenanceEditor,
  ProvenanceEditorHandle,
} from './ProvenanceEditor';
import { api } from '../lib/api';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  Minimize2,
  PenLine,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

interface Props {
  meta: VaultMeta;
  note: NoteItem;
  allNotes: NoteItem[];
  saveStatus: 'saved' | 'saving' | 'error';
  todayWords: number;
  expanded: boolean;
  aiConfig: AIConfig;
  onToggleExpand: () => void;
  onClose: () => void;
  onUpdateNote: (updated: NoteItem) => void;
  onDeleteNote: (noteId: string) => void;
  onNavigateNote: (direction: 'prev' | 'next') => void;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  { label: '追问深挖', text: '不要替我改写，针对这段念头向我提 2-3 个更本质的追问，帮我想得更深。' },
  { label: '补充案例', text: '帮我补充 1-2 个真实贴切的小案例或外部视角，直接输出可放进正文的段落。' },
  { label: '串联旧念', text: '看看我最近写过的其他随想里，有没有和这篇可以互相印证或碰撞的点？帮我串起来。' },
  { label: '帮我归类', text: '结合我现有的主题楼，你觉得这条随想最适合归到哪一栋楼？或者值得新起一个什么主题？' },
  { label: '顺一下表达', text: '保留我的语气和原意，帮我把这段表达顺得更凝练自然，直接输出改后的文本。' },
];

export const EditorPanel: React.FC<Props> = ({
  meta,
  note,
  allNotes,
  saveStatus,
  todayWords,
  expanded,
  aiConfig,
  onToggleExpand,
  onClose,
  onUpdateNote,
  onDeleteNote,
  onNavigateNote,
  onOpenSettings,
}) => {
  const editorRef = useRef<ProvenanceEditorHandle | null>(null);

  const [showHighlights, setShowHighlights] = useState(true);
  const [filterAuthor, setFilterAuthor] = useState<AuthorKind | null>(null);
  const [selection, setSelection] = useState<EditorSelection>({ from: 0, to: 0, text: '' });

  const [promptInput, setPromptInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState(false);

  const stats = useMemo(
    () => computeProvenanceStats(note.content, note.spans),
    [note.content, note.spans]
  );

  const breadcrumb = useMemo(() => {
    if (note.kind === 'gate') return '初念 · 城门';
    if (note.kind === 'plaza') return '回响 · 广场';
    if (note.kind === 'cabin') return '路边小屋 · 未归类散念';
    if (note.kind === 'tree') return '灵感树 · 流进脑海的片段';
    const theme = meta.themes.find((t) => t.id === note.themeId);
    const dist = theme ? meta.districts.find((d) => d.id === theme.districtId) : null;
    if (theme && dist) return `${dist.name} · ${theme.number} ${theme.name}`;
    if (theme) return `${theme.number} ${theme.name}`;
    return '随想';
  }, [note, meta]);

  const handleContentChange = (nextContent: string, nextSpans: ProvenanceSpan[]) => {
    onUpdateNote({
      ...note,
      content: nextContent,
      spans: nextSpans,
    });
  };

  const handleTitleChange = (title: string) => {
    onUpdateNote({ ...note, title });
  };

  const handleLocationChange = (value: string) => {
    if (value === 'cabin' || value === 'tree' || value === 'gate' || value === 'plaza') {
      onUpdateNote({ ...note, kind: value as NoteKind, themeId: null });
    } else if (value.startsWith('theme:')) {
      const themeId = value.slice(6);
      onUpdateNote({ ...note, kind: 'floor', themeId });
    }
  };

  const currentLocationValue =
    note.kind === 'floor' && note.themeId ? `theme:${note.themeId}` : note.kind;

  const handleSaveMemo = () => {
    const trimmed = promptInput.trim();
    if (!trimmed) return;
    const newMemo: NoteMemo = {
      id: `memo-${Date.now().toString(36)}`,
      text: trimmed,
      selection: selection.text.trim() || undefined,
      createdAt: new Date().toISOString(),
      status: 'saved',
    };
    onUpdateNote({
      ...note,
      memos: [newMemo, ...(note.memos || [])],
    });
    setPromptInput('');
  };

  const handleSelfContinue = () => {
    const trimmed = promptInput.trim();
    if (trimmed) {
      editorRef.current?.insertWithAuthor(
        trimmed,
        'human',
        selCharCount > 0 ? 'after-selection' : 'append'
      );
      setPromptInput('');
    } else {
      editorRef.current?.focusEndToContinue();
    }
  };

  const handlePromoteMemoToBody = (memo: NoteMemo) => {
    editorRef.current?.insertWithAuthor(memo.text, 'human', 'append');
    handleRemoveMemo(memo.id);
  };

  const handleRemoveMemo = (memoId: string) => {
    onUpdateNote({
      ...note,
      memos: (note.memos || []).filter((m) => m.id !== memoId),
    });
  };

  const handleCopyPrompt = async () => {
    const parts = [
      `【随想标题】${note.title}（${note.date}）`,
      selection.text.trim()
        ? `【选中片段】\n${selection.text.trim()}`
        : `【正文内容】\n${note.content || '（暂无内容）'}`,
    ];
    if (promptInput.trim()) {
      parts.push(`【我的想法 / 指令】\n${promptInput.trim()}`);
    }
    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
    } catch {
      // fallback
    }
  };

  const handleSendToAI = async (overrideInstruction?: string) => {
    const instruction = (overrideInstruction ?? promptInput).trim();
    if (!instruction) return;

    setAiError(null);
    setAiLoading(true);
    try {
      const res = await api.assistAI({
        config: aiConfig,
        instruction,
        noteId: note.id,
        selection: selection.text,
        currentNote: note,
        themes: meta.themes,
        otherNotes: allNotes,
        assistantName: meta.assistantName || '念伴',
      });
      setAiReply(res.reply);
      if (!overrideInstruction) {
        setPromptInput('');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '调用 AI 失败');
    } finally {
      setAiLoading(false);
    }
  };

  const toggleFilter = (author: AuthorKind) => {
    setShowHighlights(true);
    setFilterAuthor((prev) => (prev === author ? null : author));
  };

  const assistantName = meta.assistantName || '念伴';
  const selCharCount = countReadableChars(selection.text);

  return (
    <div className="flex h-full flex-col border-l border-paper-400/90 bg-paper-100">
      {/* Top Header Strip */}
      <div className="flex items-center justify-between px-5 pt-3.5 pb-1 text-[12px] text-ink-500">
        <div className="flex items-center gap-2 truncate">
          <span className="truncate font-medium text-ink-600">{breadcrumb}</span>
          <span className="text-paper-500">·</span>
          <input
            type="date"
            value={note.date}
            onChange={(e) => e.target.value && onUpdateNote({ ...note, date: e.target.value })}
            className="cursor-pointer bg-transparent text-[11.5px] text-ink-500 outline-none hover:text-ink-900"
            title="修改这条随想的日期（会同步反映到时间长街）"
          />
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span>
            本篇 <strong className="font-semibold text-ink-800">{stats.total.toLocaleString()}</strong> 字
          </span>
          <span>
            今日写了 <strong className="font-semibold text-ink-800">{todayWords.toLocaleString()}</strong> 字
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-400 transition-colors hover:bg-paper-200 hover:text-ink-900"
            title="收起编辑器"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Editable Title */}
      <div className="px-5 pt-1 pb-2">
        <input
          type="text"
          value={note.title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="给这条念头起个标题..."
          className="w-full bg-transparent text-[20px] font-bold tracking-tight text-ink-900 placeholder:text-ink-400/60 focus:outline-none"
        />
      </div>

      {/* Status + Tricolor Provenance Bar + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-400/80 px-5 pb-3">
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <span
            className={`mr-1 text-[11.5px] ${
              saveStatus === 'saving'
                ? 'text-amber-600'
                : saveStatus === 'error'
                ? 'text-red-600'
                : 'text-ink-400'
            }`}
          >
            {saveStatus === 'saving' ? '保存中...' : saveStatus === 'error' ? '保存失败' : '已保存'}
          </span>

          <button
            type="button"
            onClick={() => toggleFilter('ai')}
            className={`rounded px-1.5 py-0.5 font-medium transition-all ${
              filterAuthor === 'ai'
                ? 'bg-[#4A89C7] text-white'
                : 'bg-[#DCEBFF] text-[#1D4E89] hover:brightness-95'
            }`}
            title="点击只高亮 AI 写的部分"
          >
            AI 写的 {stats.aiPct}%
          </button>

          <button
            type="button"
            onClick={() => toggleFilter('human')}
            className={`rounded px-1.5 py-0.5 font-medium transition-all ${
              filterAuthor === 'human'
                ? 'bg-[#D99B26] text-white'
                : 'bg-[#FEF0B8] text-[#7A5200] hover:brightness-95'
            }`}
            title="点击只高亮我亲手写的部分"
          >
            我写的 {stats.humanPct}%
          </button>

          <button
            type="button"
            onClick={() => toggleFilter('co')}
            className={`rounded px-1.5 py-0.5 font-medium transition-all ${
              filterAuthor === 'co'
                ? 'bg-[#8654BE] text-white'
                : 'bg-[#EFE3FA] text-[#5B2D90] hover:brightness-95'
            }`}
            title="点击只高亮人机一起改过的部分"
          >
            一起改的 {stats.coPct}%
          </button>

          <button
            type="button"
            onClick={() => {
              setShowHighlights((v) => !v);
              setFilterAuthor(null);
            }}
            className="ml-0.5 rounded p-1 text-ink-400 transition-colors hover:bg-paper-200 hover:text-ink-800"
            title={showHighlights ? '隐藏三色溯源底色' : '显示三色溯源底色'}
          >
            {showHighlights ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Move between Cabin / Tree / Theme Building */}
          <select
            value={currentLocationValue}
            onChange={(e) => handleLocationChange(e.target.value)}
            className="max-w-[132px] truncate rounded-md border border-paper-400 bg-paper-50 px-2 py-1 text-[11.5px] text-ink-700 outline-none hover:border-paper-500"
            title="安放位置（随时把散念小屋搬进主题大楼）"
          >
            <option value="cabin">小屋 · 散念</option>
            <option value="tree">树 · 片段素材</option>
            <option value="gate">初念 · 城门</option>
            <option value="plaza">回响 · 广场</option>
            <optgroup label="安放到主题楼">
              {meta.themes.map((t) => (
                <option key={t.id} value={`theme:${t.id}`}>
                  {t.number} {t.name}
                </option>
              ))}
            </optgroup>
          </select>

          <div className="flex items-center overflow-hidden rounded-md border border-paper-400 bg-paper-50">
            <button
              type="button"
              onClick={() => onNavigateNote('prev')}
              className="px-2 py-1 text-[11.5px] text-ink-600 transition-colors hover:bg-paper-200"
              title="上一篇"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <div className="h-3.5 w-[1px] bg-paper-400" />
            <button
              type="button"
              onClick={() => onNavigateNote('next')}
              className="px-2 py-1 text-[11.5px] text-ink-600 transition-colors hover:bg-paper-200"
              title="下一篇"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleExpand}
            className="flex items-center gap-1 rounded-md border border-paper-400 bg-paper-50 px-2 py-1 text-[11.5px] text-ink-700 transition-colors hover:bg-paper-200"
            title={expanded ? '恢复三栏视图' : '铺满专注写作'}
          >
            {expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            <span>{expanded ? '还原' : '铺满'}</span>
          </button>

          {note.kind !== 'gate' && note.kind !== 'plaza' && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`确定删除《${note.title}》吗？对应的本地 Markdown 文件也会被移除。`)) {
                  onDeleteNote(note.id);
                }
              }}
              className="rounded-md p-1 text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600"
              title="删除这条随想"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Editor Body */}
      <div className="min-h-0 flex-1 overflow-hidden px-5 pt-4">
        <ProvenanceEditor
          ref={editorRef}
          noteId={note.id}
          content={note.content}
          spans={note.spans}
          showHighlights={showHighlights}
          filterAuthor={filterAuthor}
          onChange={handleContentChange}
          onSelectionChange={setSelection}
        />
      </div>

      {/* Saved Memos Strip (from "先留着") */}
      {note.memos && note.memos.length > 0 && (
        <div className="max-h-28 overflow-y-auto border-t border-paper-400/70 bg-paper-200/45 px-5 py-2">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-ink-500">
            <Bookmark className="h-3 w-3 text-amber-600" />
            <span>留下的便签 ({note.memos.length})</span>
          </div>
          <div className="space-y-1.5">
            {note.memos.map((m) => (
              <div
                key={m.id}
                className="group flex items-start justify-between gap-2 rounded-md border border-paper-400/80 bg-paper-50/90 px-2.5 py-1.5 text-[12px]"
              >
                <div className="min-w-0 flex-1">
                  {m.selection && (
                    <div className="mb-0.5 truncate border-l-2 border-amber-400 pl-1.5 text-[11px] text-ink-400">
                      「{m.selection}」
                    </div>
                  )}
                  <div className="text-ink-800">{m.text}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1 opacity-75 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => handlePromoteMemoToBody(m)}
                    className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[#7A5200] hover:bg-[#FEF0B8]"
                    title="把这条便签直接续进正文（标为我写的）"
                  >
                    续进正文
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendToAI(m.text)}
                    className="rounded px-1.5 py-0.5 text-[11px] text-ink-600 hover:bg-paper-200 hover:text-ink-900"
                    title={`交给 ${assistantName}`}
                  >
                    交给TA
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveMemo(m.id)}
                    className="rounded p-0.5 text-ink-400 hover:bg-paper-200 hover:text-red-600"
                    title="移除便签"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Reply Preview Card */}
      {(aiReply || aiError) && (
        <div className="max-h-56 overflow-y-auto border-t border-paper-400 bg-[#F3F7FC] px-5 py-3">
          {aiError ? (
            <div className="flex items-start justify-between gap-3 text-[12.5px] text-red-700">
              <div className="space-y-1">
                <div className="font-medium">{aiError}</div>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-[11.5px] underline hover:text-red-900"
                >
                  打开模型与 API 配置
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAiError(null)}
                className="rounded p-1 text-red-400 hover:bg-red-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1D4E89]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{assistantName} 的回应</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAiReply(null)}
                  className="rounded p-0.5 text-ink-400 hover:bg-white/70 hover:text-ink-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink-800">
                {aiReply}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (aiReply) {
                      editorRef.current?.insertWithAuthor(aiReply, 'ai', 'append');
                      setAiReply(null);
                    }
                  }}
                  className="rounded-md bg-[#4A89C7] px-2.5 py-1 text-[11.5px] font-medium text-white transition-colors hover:bg-[#3B77B3]"
                >
                  插入正文（标为 AI 写）
                </button>

                {selCharCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (aiReply) {
                        editorRef.current?.insertWithAuthor(aiReply, 'co', 'replace-selection');
                        setAiReply(null);
                      }
                    }}
                    className="rounded-md bg-[#8E5BC4] px-2.5 py-1 text-[11.5px] font-medium text-white transition-colors hover:bg-[#7B49B0]"
                  >
                    替换选段（标为 一起改）
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (!aiReply) return;
                    const newMemo: NoteMemo = {
                      id: `memo-${Date.now().toString(36)}`,
                      text: `${assistantName}：${aiReply}`,
                      createdAt: new Date().toISOString(),
                      status: 'saved',
                    };
                    onUpdateNote({ ...note, memos: [newMemo, ...(note.memos || [])] });
                    setAiReply(null);
                  }}
                  className="rounded-md border border-paper-400 bg-white px-2.5 py-1 text-[11.5px] text-ink-700 hover:bg-paper-100"
                >
                  存为便签
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Self-Continue & AI Co-writing Box */}
      <div className="border-t border-paper-400/90 bg-paper-50 px-5 pt-3 pb-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-semibold text-ink-800">
              继续写 / 写给 {assistantName}
            </span>
            <span className="rounded bg-[#F2E0BA] px-2 py-0.5 text-[11px] font-medium text-[#6C4B10]">
              {selCharCount > 0 ? `已选中 ${selCharCount} 字` : '这一整篇'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                onClick={() => setPromptInput(qp.text)}
                className="rounded-full border border-paper-400/80 bg-paper-100 px-2 py-0.5 text-[11px] text-ink-600 transition-colors hover:border-paper-500 hover:bg-paper-200 hover:text-ink-900"
              >
                {qp.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          value={promptInput}
          onChange={(e) => setPromptInput(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) {
                handleSendToAI();
              } else {
                handleSelfContinue();
              }
            }
          }}
          placeholder={`顺着写一句自己的念头，或告诉 ${assistantName} 接着做什么（⌘+Enter 自己续写 · ⇧⌘+Enter 交给 ${assistantName}）`}
          className="w-full resize-none rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] leading-relaxed text-ink-800 placeholder:text-ink-400 focus:border-ink-500 focus:outline-none"
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleSelfContinue}
              className="flex items-center gap-1 rounded-md border border-[#E2B44B] bg-[#FEF0B8] px-3 py-1.5 text-[12px] font-medium text-[#6B4700] transition-colors hover:bg-[#FDE68A]"
              title={
                promptInput.trim()
                  ? selCharCount > 0
                    ? '将输入内容续写到选中段落后（标为我写的）'
                    : '将输入内容续写到正文末尾（标为我写的）'
                  : '直接跳转到正文末尾继续写'
              }
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>{promptInput.trim() ? '续进正文' : '自己接着写'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveMemo}
              disabled={!promptInput.trim()}
              className="rounded-md border border-paper-400 bg-white px-2.5 py-1.5 text-[12px] font-medium text-ink-700 transition-colors hover:bg-paper-200 disabled:cursor-not-allowed disabled:opacity-45"
            >
              先留着
            </button>

            <button
              type="button"
              onClick={() => handleSendToAI()}
              disabled={aiLoading || !promptInput.trim()}
              className="flex items-center gap-1.5 rounded-md bg-ink-900 px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {aiLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>交给 {assistantName}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="flex items-center gap-1 rounded-md border border-paper-400 bg-white px-2.5 py-1.5 text-[12px] font-medium text-ink-700 transition-colors hover:bg-paper-200"
            >
              {copiedFlag ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-ink-500" />
                  <span>复制</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="text-[11px] text-ink-400 transition-colors hover:text-ink-700"
          >
            {aiConfig.apiKey
              ? `${aiConfig.provider === 'gemini' ? 'Gemini' : 'OpenAI'} · ${aiConfig.model}`
              : '未配 Key（点此配置）'}
          </button>
        </div>
      </div>
    </div>
  );
};
