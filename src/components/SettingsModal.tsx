import React, { useState } from 'react';
import { AIConfig, NoteItem, VaultMeta } from '../types';
import { api, isCloudPreviewMode } from '../lib/api';
import { cloudStore } from '../lib/cloudStore';
import { Download, FolderOpen, Loader2, RefreshCw, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';

interface Props {
  aiConfig: AIConfig;
  meta: VaultMeta;
  notes: NoteItem[];
  vaultPath: string;
  onClose: () => void;
  onSaveAIConfig: (cfg: AIConfig) => void;
  onUpdateMeta: (patch: Partial<VaultMeta>) => Promise<void>;
  onResetVault: (mode: 'empty' | 'demo') => Promise<void>;
}

const PRESETS: Array<{ label: string; provider: 'gemini' | 'openai'; baseUrl: string; model: string }> = [
  {
    label: 'Gemini Helium（推荐）',
    provider: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-helium',
  },
  {
    label: 'Gemini 4 Hydrogen',
    provider: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-4-hydrogen',
  },
  {
    label: 'Gemini 3.8 Flash',
    provider: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-3.8-flash',
  },
  {
    label: 'OpenAI GPT-4o mini',
    provider: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    label: 'DeepSeek',
    provider: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
];

export const SettingsModal: React.FC<Props> = ({
  aiConfig,
  meta,
  notes,
  vaultPath,
  onClose,
  onSaveAIConfig,
  onUpdateMeta,
  onResetVault,
}) => {
  const [cfg, setCfg] = useState<AIConfig>(aiConfig);
  const [assistantName, setAssistantName] = useState(meta.assistantName || '念伴');
  const [weeklyTitle, setWeeklyTitle] = useState(meta.weeklyFocus?.title || '');
  const [weeklyRange, setWeeklyRange] = useState(meta.weeklyFocus?.rangeLabel || '');
  const [saving, setSaving] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelsErr, setModelsErr] = useState<string | null>(null);

  const handleFetchModels = async () => {
    setModelsErr(null);
    setFetchingModels(true);
    try {
      const res = await api.listModels(cfg);
      setFetchedModels(res.models);
      if (res.models.length === 0) {
        setModelsErr('未查询到可用模型，请检查 Base URL 或 Key。');
      }
    } catch (err) {
      setModelsErr(err instanceof Error ? err.message : '拉取模型列表失败');
    } finally {
      setFetchingModels(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      onSaveAIConfig(cfg);
      await onUpdateMeta({
        assistantName: assistantName.trim() || '念伴',
        weeklyFocus: {
          ...meta.weeklyFocus,
          title: weeklyTitle.trim() || meta.weeklyFocus.title,
          rangeLabel: weeklyRange.trim() || meta.weeklyFocus.rangeLabel,
        },
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/35 p-4 backdrop-blur-[2px]">
      <form
        onSubmit={handleSave}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-paper-400 bg-paper-50 p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-600" />
            <h2 className="text-[17px] font-bold text-ink-900">工作台与 AI 共创设置</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-400 hover:bg-paper-200 hover:text-ink-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* AI Provider Section */}
        <div className="mt-5 space-y-3">
          <div className="text-[13px] font-semibold text-ink-800">AI 协作模型（仅保存在本机浏览器）</div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  setCfg((prev) => ({
                    ...prev,
                    provider: p.provider,
                    baseUrl: p.baseUrl,
                    model: p.model,
                  }))
                }
                className="rounded-full border border-paper-400 bg-white px-2.5 py-1 text-[11.5px] text-ink-700 hover:border-ink-700 hover:bg-paper-100"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-ink-600">接口类型</label>
              <select
                value={cfg.provider}
                onChange={(e) =>
                  setCfg((prev) => ({
                    ...prev,
                    provider: e.target.value as 'gemini' | 'openai',
                  }))
                }
                className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] outline-none focus:border-ink-700"
              >
                <option value="gemini">Google Gemini API</option>
                <option value="openai">OpenAI 兼容接口</option>
              </select>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11.5px] font-medium text-ink-600">模型名称</label>
                <button
                  type="button"
                  onClick={handleFetchModels}
                  disabled={fetchingModels || !cfg.apiKey.trim()}
                  className="flex items-center gap-1 text-[11px] font-medium text-[#1D4E89] hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {fetchingModels ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  <span>拉取可用模型</span>
                </button>
              </div>
              <input
                type="text"
                value={cfg.model}
                onChange={(e) => setCfg((prev) => ({ ...prev, model: e.target.value }))}
                placeholder="gemini-3.6-flash / gemini-3.5-flash-lite"
                className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] outline-none focus:border-ink-700"
              />
            </div>
          </div>

          {modelsErr && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-[11.5px] text-red-700">
              {modelsErr}
            </div>
          )}

          {fetchedModels.length > 0 && (
            <div className="rounded-lg border border-paper-400 bg-white p-2.5">
              <div className="mb-1.5 text-[11px] text-ink-500">
                当前 Key 可见模型（点击填入，免费 Key 建议优先选 Flash / Flash-Lite）：
              </div>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {fetchedModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCfg((prev) => ({ ...prev, model: m }))}
                    className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                      cfg.model === m
                        ? 'border-ink-900 bg-ink-900 text-white'
                        : 'border-paper-400 bg-paper-50 text-ink-700 hover:bg-paper-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-ink-600">API Base URL</label>
            <input
              type="text"
              value={cfg.baseUrl}
              onChange={(e) => setCfg((prev) => ({ ...prev, baseUrl: e.target.value }))}
              className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] outline-none focus:border-ink-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-ink-600">
              API Key（留空也可以离线纯写作、留便签与一键复制给外部 AI）
            </label>
            <input
              type="password"
              value={cfg.apiKey}
              onChange={(e) => setCfg((prev) => ({ ...prev, apiKey: e.target.value }))}
              placeholder="输入你的 API Key..."
              className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] outline-none focus:border-ink-700"
            />
          </div>
        </div>

        {/* Personalization Section */}
        <div className="mt-5 space-y-3 border-t border-paper-400 pt-4">
          <div className="text-[13px] font-semibold text-ink-800">小镇与本周聚焦</div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-ink-600">AI 伙伴称呼</label>
              <input
                type="text"
                value={assistantName}
                onChange={(e) => setAssistantName(e.target.value)}
                placeholder="念伴 / Alma"
                className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] outline-none focus:border-ink-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-ink-600">本周聚焦标题</label>
              <input
                type="text"
                value={weeklyTitle}
                onChange={(e) => setWeeklyTitle(e.target.value)}
                className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] outline-none focus:border-ink-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-ink-600">时间范围</label>
              <input
                type="text"
                value={weeklyRange}
                onChange={(e) => setWeeklyRange(e.target.value)}
                className="w-full rounded-lg border border-paper-400 bg-white px-3 py-2 text-[13px] outline-none focus:border-ink-700"
              />
            </div>
          </div>
        </div>

        {/* Local / Cloud Vault Section */}
        <div className="mt-5 space-y-2.5 border-t border-paper-400 pt-4">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-800">
            <FolderOpen className="h-4 w-4 text-ink-500" />
            <span>
              {isCloudPreviewMode()
                ? '在线预览数据存储（当前浏览器本地）'
                : '本地 Markdown 随想库（iCloud 实时落盘）'}
            </span>
          </div>
          <div className="rounded-lg border border-paper-400 bg-paper-200/70 px-3 py-2 font-mono text-[11px] break-all text-ink-600">
            {vaultPath}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => cloudStore.exportMarkdownBundle(meta, notes)}
              className="flex items-center gap-1.5 rounded-lg border border-paper-400 bg-white px-3 py-1.5 text-[12px] font-medium text-ink-800 hover:bg-paper-100"
            >
              <Download className="h-3.5 w-3.5" />
              导出全部随想 (.md)
            </button>

            <button
              type="button"
              onClick={async () => {
                if (window.confirm('确定清空当前示例随想，从一座空白的个人小镇开始吗？')) {
                  await onResetVault('empty');
                  onClose();
                }
              }}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/70 px-3 py-1.5 text-[12px] font-medium text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空示例，开启空白小镇
            </button>

            <button
              type="button"
              onClick={async () => {
                if (window.confirm('确定恢复完整的示例随想数据吗？')) {
                  await onResetVault('demo');
                  onClose();
                }
              }}
              className="flex items-center gap-1.5 rounded-lg border border-paper-400 bg-white px-3 py-1.5 text-[12px] font-medium text-ink-700 hover:bg-paper-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复示例小镇
            </button>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-paper-400 bg-white px-4 py-2 text-[12.5px] font-medium text-ink-700 hover:bg-paper-100"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-ink-900 px-4 py-2 text-[12.5px] font-medium text-white hover:bg-ink-800 disabled:opacity-50"
          >
            {saving ? '保存中...' : '保存设置'}
          </button>
        </div>
      </form>
    </div>
  );
};
