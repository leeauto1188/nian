import React, { useMemo, useState } from 'react';
import { NoteItem, NoteKind, ProvenanceStats, VaultMeta } from '../types';
import { aggregateProvenanceStats, computeProvenanceStats } from '../lib/provenance';
import {
  ChevronDown,
  ChevronRight,
  Home,
  Plus,
  Settings,
  Trees,
  Building2,
} from 'lucide-react';

interface Props {
  meta: VaultMeta;
  notes: NoteItem[];
  selectedNoteId: string | null;
  onSelectNote: (noteId: string, flyTo?: boolean) => void;
  onFocusWeekly: () => void;
  onOpenCreateNote: (presetKind?: NoteKind, presetThemeId?: string | null) => void;
  onOpenCreateTheme: () => void;
  onOpenSettings: () => void;
}

const TricolorBar: React.FC<{ stats: ProvenanceStats }> = ({ stats }) => {
  if (stats.total === 0) {
    return <div className="mt-1.5 h-[3.5px] w-full overflow-hidden rounded-full bg-paper-400/70" />;
  }
  const aiW = (stats.ai / stats.total) * 100;
  const humanW = (stats.human / stats.total) * 100;
  const coW = (stats.co / stats.total) * 100;

  return (
    <div
      className="mt-1.5 flex h-[3.5px] w-full overflow-hidden rounded-full bg-paper-400/50"
      title={`AI ${stats.aiPct}% · 我写 ${stats.humanPct}% · 一起改 ${stats.coPct}%`}
    >
      {aiW > 0 && <div style={{ width: `${aiW}%` }} className="bg-[#5592D0]" />}
      {humanW > 0 && <div style={{ width: `${humanW}%` }} className="bg-[#E8AA35]" />}
      {coW > 0 && <div style={{ width: `${coW}%` }} className="bg-[#9B6BCC]" />}
    </div>
  );
};

export const LeftSidebar: React.FC<Props> = ({
  meta,
  notes,
  selectedNoteId,
  onSelectNote,
  onFocusWeekly,
  onOpenCreateNote,
  onOpenCreateTheme,
  onOpenSettings,
}) => {
  const [openDistricts, setOpenDistricts] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    meta.districts.forEach((d, i) => {
      init[d.id] = i === 0;
    });
    return init;
  });
  const [openCabins, setOpenCabins] = useState(true);
  const [openTrees, setOpenTrees] = useState(false);

  const recentNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => (b.updatedAt || b.date).localeCompare(a.updatedAt || a.date))
      .slice(0, 3);
  }, [notes]);

  const gateNote = useMemo(() => notes.find((n) => n.kind === 'gate'), [notes]);
  const plazaNote = useMemo(() => notes.find((n) => n.kind === 'plaza'), [notes]);
  const cabins = useMemo(
    () => notes.filter((n) => n.kind === 'cabin').sort((a, b) => b.date.localeCompare(a.date)),
    [notes]
  );
  const trees = useMemo(
    () => notes.filter((n) => n.kind === 'tree').sort((a, b) => b.date.localeCompare(a.date)),
    [notes]
  );

  const toggleDistrict = (id: string) => {
    setOpenDistricts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="flex h-full w-[264px] shrink-0 flex-col border-r border-paper-400/90 bg-paper-200/95">
      {/* Brand + Actions Header */}
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-ink-900 text-[13px] font-bold text-paper-50">
            念
          </span>
          <span className="text-[13.5px] font-semibold tracking-tight text-ink-900">
            每日随想小镇
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onOpenCreateNote('cabin', null)}
            className="flex items-center gap-1 rounded-md bg-ink-900 px-2.5 py-1 text-[11.5px] font-medium text-white transition-colors hover:bg-ink-800"
            title="快速记一条新随想"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>记一念</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-md p-1.5 text-ink-500 transition-colors hover:bg-paper-300 hover:text-ink-900"
            title="模型配置与本地 Markdown 库设置"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Navigation Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        {/* Weekly Focus Card (echoing Screenshot 1's "这周盖 / 带我过去") */}
        <div className="mt-2 border-b border-paper-400/80 pb-4">
          <div className="text-[11px] font-medium text-ink-500">这周常想</div>
          <div className="mt-1 text-[16px] font-bold leading-snug text-ink-900">
            {meta.weeklyFocus?.title || '记录每天的碎片念头'}
          </div>
          <div className="mt-0.5 text-[11.5px] text-ink-400">
            {meta.weeklyFocus?.rangeLabel || '本周'}
          </div>
          <button
            type="button"
            onClick={onFocusWeekly}
            className="mt-3 rounded-md bg-ink-900 px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-ink-800"
          >
            带我过去
          </button>
        </div>

        {/* Recently Written */}
        <div className="mt-3.5 border-b border-paper-400/80 pb-3.5">
          <div className="mb-1.5 text-[11px] font-medium text-ink-400">最近写过的</div>
          <div className="space-y-1">
            {recentNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNote(n.id, true)}
                className={`block w-full truncate rounded px-2 py-1 text-left text-[12.5px] transition-colors ${
                  selectedNoteId === n.id
                    ? 'bg-[#EFE0C1]/80 font-medium text-ink-900'
                    : 'text-ink-700 hover:bg-paper-300/80'
                }`}
              >
                {n.title}
              </button>
            ))}
          </div>
        </div>

        {/* Town Structure Tree */}
        <div className="mt-3.5 space-y-2.5">
          {/* Entry Gate */}
          {gateNote && (
            <div>
              <button
                type="button"
                onClick={() => onSelectNote(gateNote.id, true)}
                className={`w-full rounded-md px-2 py-1.5 text-left transition-colors ${
                  selectedNoteId === gateNote.id
                    ? 'bg-[#EFE0C1]/90 text-ink-900'
                    : 'hover:bg-paper-300/70'
                }`}
              >
                <div className="truncate text-[13px] font-semibold text-ink-900">
                  初念 · {gateNote.title.replace(/^初念[：:\s]*/, '')}
                </div>
                <TricolorBar stats={computeProvenanceStats(gateNote.content, gateNote.spans)} />
              </button>
            </div>
          )}

          {/* Districts -> Themes -> Floor Notes */}
          {meta.districts.map((dist) => {
            const distThemes = meta.themes.filter((t) => t.districtId === dist.id);
            const distThemeIds = new Set(distThemes.map((t) => t.id));
            const distNotes = notes.filter(
              (n) => n.kind === 'floor' && n.themeId && distThemeIds.has(n.themeId)
            );
            const distStats = aggregateProvenanceStats(distNotes);
            const isOpen = !!openDistricts[dist.id];

            return (
              <div key={dist.id}>
                <button
                  type="button"
                  onClick={() => toggleDistrict(dist.id)}
                  className="w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-paper-300/70"
                >
                  <div className="flex items-start gap-1.5">
                    {isOpen ? (
                      <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" />
                    ) : (
                      <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[13px] font-semibold text-ink-900">
                          {dist.name}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-ink-400">
                          {distNotes.length} 念
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-ink-500">{dist.subtitle}</div>
                    </div>
                  </div>
                  <div className="pl-5">
                    <TricolorBar stats={distStats} />
                  </div>
                </button>

                {isOpen && (
                  <div className="mt-1 space-y-2 pl-4">
                    {distThemes.map((theme) => {
                      const tNotes = notes
                        .filter((n) => n.kind === 'floor' && n.themeId === theme.id)
                        .sort((a, b) => (a.order || 0) - (b.order || 0) || a.date.localeCompare(b.date));

                      return (
                        <div key={theme.id} className="space-y-0.5">
                          <div className="group flex items-center justify-between px-1.5 py-0.5">
                            <span className="flex items-center gap-1.5 truncate text-[12px] font-medium text-ink-700">
                              <Building2 className="h-3 w-3 shrink-0 text-ink-400" />
                              <span className="truncate">
                                {theme.number} {theme.name}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenCreateNote('floor', theme.id)}
                              className="rounded p-0.5 text-ink-400 opacity-0 transition-opacity hover:bg-paper-300 hover:text-ink-900 group-hover:opacity-100"
                              title={`在「${theme.name}」楼新盖一层`}
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          {tNotes.length === 0 ? (
                            <div className="pl-5 text-[11px] text-ink-400">还没有楼层，点 + 记一条</div>
                          ) : (
                            tNotes.map((note, idx) => (
                              <button
                                key={note.id}
                                type="button"
                                onClick={() => onSelectNote(note.id, true)}
                                className={`flex w-full items-center gap-1.5 rounded px-2 py-1 pl-4 text-left text-[12px] transition-colors ${
                                  selectedNoteId === note.id
                                    ? 'bg-[#EFE0C1]/90 font-medium text-ink-900'
                                    : 'text-ink-600 hover:bg-paper-300/70 hover:text-ink-900'
                                }`}
                              >
                                <span className="shrink-0 text-[10.5px] text-ink-400">
                                  {theme.number}.{idx + 1}
                                </span>
                                <span className="truncate">{note.title}</span>
                              </button>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Roadside Cabins (还没归类的散念) */}
          <div className="pt-1">
            <div className="flex items-center justify-between px-2 py-1">
              <button
                type="button"
                onClick={() => setOpenCabins((v) => !v)}
                className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-800"
              >
                {openCabins ? (
                  <ChevronDown className="h-3.5 w-3.5 text-ink-500" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-ink-500" />
                )}
                <Home className="h-3.5 w-3.5 text-[#C98468]" />
                <span>路边小屋 · 散念</span>
                <span className="text-[11px] font-normal text-ink-400">({cabins.length})</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCreateNote('cabin', null)}
                className="rounded p-1 text-ink-400 hover:bg-paper-300 hover:text-ink-900"
                title="新增一间散念小屋"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            {openCabins && (
              <div className="mt-0.5 space-y-0.5 pl-4">
                {cabins.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectNote(c.id, true)}
                    className={`block w-full truncate rounded px-2 py-1 text-left text-[12px] transition-colors ${
                      selectedNoteId === c.id
                        ? 'bg-[#EFE0C1]/90 font-medium text-ink-900'
                        : 'text-ink-600 hover:bg-paper-300/70'
                    }`}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Roadside Trees (流进脑海的片段/素材) */}
          <div>
            <div className="flex items-center justify-between px-2 py-1">
              <button
                type="button"
                onClick={() => setOpenTrees((v) => !v)}
                className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-800"
              >
                {openTrees ? (
                  <ChevronDown className="h-3.5 w-3.5 text-ink-500" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-ink-500" />
                )}
                <Trees className="h-3.5 w-3.5 text-[#7DA174]" />
                <span>灵感树 · 片段素材</span>
                <span className="text-[11px] font-normal text-ink-400">({trees.length})</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCreateNote('tree', null)}
                className="rounded p-1 text-ink-400 hover:bg-paper-300 hover:text-ink-900"
                title="种一棵新的片段素材树"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            {openTrees && (
              <div className="mt-0.5 space-y-0.5 pl-4">
                {trees.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectNote(t.id, true)}
                    className={`block w-full truncate rounded px-2 py-1 text-left text-[12px] transition-colors ${
                      selectedNoteId === t.id
                        ? 'bg-[#EFE0C1]/90 font-medium text-ink-900'
                        : 'text-ink-600 hover:bg-paper-300/70'
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Reflection Plaza */}
          {plazaNote && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onSelectNote(plazaNote.id, true)}
                className={`w-full rounded-md px-2 py-1.5 text-left transition-colors ${
                  selectedNoteId === plazaNote.id
                    ? 'bg-[#EFE0C1]/90 text-ink-900'
                    : 'hover:bg-paper-300/70'
                }`}
              >
                <div className="truncate text-[13px] font-semibold text-ink-900">
                  回响 · 阶段复盘广场
                </div>
                <TricolorBar stats={computeProvenanceStats(plazaNote.content, plazaNote.spans)} />
              </button>
            </div>
          )}

          {/* New Theme Building Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenCreateTheme}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-paper-500 py-2 text-[12px] font-medium text-ink-500 transition-colors hover:border-ink-600 hover:bg-paper-100 hover:text-ink-900"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>新建一座主题大楼</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
