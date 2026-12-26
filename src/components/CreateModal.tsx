import React, { useState } from 'react';
import { BuildingShape, EmptyPlot, NoteKind, VaultMeta } from '../types';
import { Building2, Home, Trees, X } from 'lucide-react';

interface CreateNoteModalProps {
  meta: VaultMeta;
  initialKind: NoteKind;
  initialThemeId: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    kind: NoteKind;
    themeId: string | null;
    content: string;
    date: string;
  }) => Promise<void>;
}

export const CreateNoteModal: React.FC<CreateNoteModalProps> = ({
  meta,
  initialKind,
  initialThemeId,
  onClose,
  onSubmit,
}) => {
  const [kind, setKind] = useState<NoteKind>(initialKind);
  const [themeId, setThemeId] = useState<string>(
    initialThemeId || meta.themes[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || `${date} 的一条随想`;
    setSubmitting(true);
    try {
      await onSubmit({
        title: finalTitle,
        kind,
        themeId: kind === 'floor' ? themeId || null : null,
        content: content.trim(),
        date,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/35 p-4 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-paper-400 bg-paper-50 p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-ink-900">记下一条新念头</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-400 hover:bg-paper-200 hover:text-ink-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kind selector */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setKind('cabin')}
            className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-[12px] transition-all ${
              kind === 'cabin'
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-paper-400 bg-white text-ink-700 hover:bg-paper-100'
            }`}
          >
            <Home className="h-4 w-4" />
            <span className="font-medium">路边小屋</span>
            <span className={`text-[10.5px] ${kind === 'cabin' ? 'text-white/75' : 'text-ink-400'}`}>
              先扔着，晚点归类
            </span>
          </button>

          <button
            type="button"
            onClick={() => setKind('floor')}
            className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-[12px] transition-all ${
              kind === 'floor'
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-paper-400 bg-white text-ink-700 hover:bg-paper-100'
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span className="font-medium">主题楼加一层</span>
            <span className={`text-[10.5px] ${kind === 'floor' ? 'text-white/75' : 'text-ink-400'}`}>
              归入已有主题楼
            </span>
          </button>

          <button
            type="button"
            onClick={() => setKind('tree')}
            className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-[12px] transition-all ${
              kind === 'tree'
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-paper-400 bg-white text-ink-700 hover:bg-paper-100'
            }`}
          >
            <Trees className="h-4 w-4" />
            <span className="font-medium">种一棵片段树</span>
            <span className={`text-[10.5px] ${kind === 'tree' ? 'text-white/75' : 'text-ink-400'}`}>
              摘录、见闻与案例
            </span>
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {kind === 'floor' && (
            <div>
              <label className="mb-1 block text-[12px] font-medium text-ink-600">放进哪栋主题楼</label>
              <select
                value={themeId}
                onChange={(e) => setThemeId(e.target.value)}
                className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] text-ink-900 outline-none focus:border-ink-700"
              >
                {meta.themes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.number} {t.name} — {t.fullTitle}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-[12px] font-medium text-ink-600">标题（可留空）</label>
              <input
                type="text"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：散步时突然想明白的一件事"
                className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] text-ink-900 outline-none focus:border-ink-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-ink-600">日期</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-paper-400 bg-white px-2.5 py-2 text-[12.5px] text-ink-900 outline-none focus:border-ink-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-600">
              先写两句原念（创建后可在右侧继续细写）
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="想到什么就写什么，不用追求完整……"
              className="w-full resize-none rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] leading-relaxed text-ink-900 outline-none focus:border-ink-700"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-paper-400 bg-white px-4 py-2 text-[12.5px] font-medium text-ink-700 hover:bg-paper-100"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-ink-900 px-4 py-2 text-[12.5px] font-medium text-white hover:bg-ink-800 disabled:opacity-50"
          >
            {submitting ? '落盘中...' : '种进小镇'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface CreateThemeModalProps {
  meta: VaultMeta;
  fromPlot?: EmptyPlot | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    fullTitle: string;
    districtId: string;
    shape: BuildingShape;
    removePlotId?: string;
  }) => Promise<void>;
}

const SHAPE_OPTIONS: Array<{ value: BuildingShape; label: string }> = [
  { value: 'stepped', label: '阶梯塔' },
  { value: 'twisted', label: '错位旋转楼' },
  { value: 'tower', label: '极简高塔' },
  { value: 'cantilever', label: '悬挑积木' },
  { value: 'pagoda', label: '层叠宝塔' },
  { value: 'cylinder', label: '圆柱观景楼' },
  { value: 'pyramid', label: '锥形金字塔' },
  { value: 'twin', label: '宽体双翼楼' },
];

export const CreateThemeModal: React.FC<CreateThemeModalProps> = ({
  meta,
  fromPlot,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [fullTitle, setFullTitle] = useState('');
  const [districtId, setDistrictId] = useState(meta.districts[0]?.id || '');
  const [shape, setShape] = useState<BuildingShape>('twisted');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        fullTitle: fullTitle.trim() || name.trim(),
        districtId,
        shape,
        removePlotId: fromPlot?.id,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/35 p-4 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-paper-400 bg-paper-50 p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-ink-900">
            {fromPlot ? '在这块空地新建主题大楼' : '新建一座主题大楼'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-400 hover:bg-paper-200 hover:text-ink-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-600">
              大楼短名（显示在 3D 楼顶标签上，2-5字最佳）
            </label>
            <input
              type="text"
              autoFocus
              required
              maxLength={8}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：产品、投资、播客、育儿"
              className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] text-ink-900 outline-none focus:border-ink-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-600">主题完整说明</label>
            <input
              type="text"
              value={fullTitle}
              onChange={(e) => setFullTitle(e.target.value)}
              placeholder="例如：独立产品与小工具直觉"
              className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] text-ink-900 outline-none focus:border-ink-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-600">所属街区</label>
            <select
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] text-ink-900 outline-none focus:border-ink-700"
            >
              {meta.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}（{d.subtitle}）
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-600">建筑造型</label>
            <div className="grid grid-cols-4 gap-1.5">
              {SHAPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setShape(opt.value)}
                  className={`rounded-lg border px-2 py-1.5 text-[11.5px] transition-colors ${
                    shape === opt.value
                      ? 'border-ink-900 bg-ink-900 text-white'
                      : 'border-paper-400 bg-white text-ink-700 hover:bg-paper-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-paper-400 bg-white px-4 py-2 text-[12.5px] font-medium text-ink-700 hover:bg-paper-100"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="rounded-lg bg-ink-900 px-4 py-2 text-[12.5px] font-medium text-white hover:bg-ink-800 disabled:opacity-50"
          >
            {submitting ? '动工中...' : '破土建楼'}
          </button>
        </div>
      </form>
    </div>
  );
};
