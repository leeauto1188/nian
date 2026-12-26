export type AuthorKind = 'human' | 'ai' | 'co';

export interface ProvenanceSpan {
  start: number;
  end: number;
  author: AuthorKind;
}

export interface NoteMemo {
  id: string;
  text: string;
  selection?: string;
  createdAt: string;
  status: 'saved' | 'resolved';
}

export type NoteKind = 'gate' | 'plaza' | 'floor' | 'cabin' | 'tree';

export interface NoteItem {
  id: string;
  fileName?: string;
  title: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  kind: NoteKind;
  themeId: string | null;
  order: number;
  tags: string[];
  memos: NoteMemo[];
  content: string;
  spans: ProvenanceSpan[];
}

export interface District {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  borderColor: string;
}

export type BuildingShape =
  | 'stepped'
  | 'twisted'
  | 'tower'
  | 'cantilever'
  | 'pagoda'
  | 'twin'
  | 'cylinder'
  | 'pyramid';

export interface ThemeBuilding {
  id: string;
  number: number;
  name: string;
  fullTitle: string;
  districtId: string;
  shape: BuildingShape;
  slot: number;
}

export interface EmptyPlot {
  id: string;
  label: string;
  position: string;
}

export interface WeeklyFocus {
  rangeLabel: string;
  title: string;
  targetThemeId?: string | null;
  targetNoteId?: string | null;
}

export interface VaultMeta {
  vaultName: string;
  assistantName: string;
  weeklyFocus: WeeklyFocus;
  districts: District[];
  themes: ThemeBuilding[];
  emptyPlots: EmptyPlot[];
}

export interface VaultState {
  meta: VaultMeta;
  notes: NoteItem[];
  vaultPath: string;
  dataDir: string;
}

export type ViewMode = 'town' | 'timeline';
export type RenderStyle = 'solid' | 'wireframe';

export interface AIConfig {
  provider: 'gemini' | 'openai';
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface ProvenanceStats {
  human: number;
  ai: number;
  co: number;
  total: number;
  humanPct: number;
  aiPct: number;
  coPct: number;
}
