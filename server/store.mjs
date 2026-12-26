import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { createSeedData, createCleanStartData } from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const NOTES_DIR = path.join(DATA_DIR, 'notes');
export const META_PATH = path.join(DATA_DIR, 'meta.json');

const AUTHOR_TO_SHORT = { human: 'h', ai: 'a', co: 'c' };
const SHORT_TO_AUTHOR = { h: 'human', a: 'ai', c: 'co' };

function compactSpans(spans = []) {
  return spans
    .filter((s) => typeof s.start === 'number' && typeof s.end === 'number' && s.end > s.start)
    .map((s) => [s.start, s.end, AUTHOR_TO_SHORT[s.author] || 'h']);
}

function expandSpans(rawSpans, bodyLength) {
  if (!Array.isArray(rawSpans) || rawSpans.length === 0) {
    return bodyLength > 0 ? [{ start: 0, end: bodyLength, author: 'human' }] : [];
  }
  const normalized = [];
  for (const item of rawSpans) {
    if (Array.isArray(item) && item.length >= 3) {
      const start = Math.max(0, Math.min(bodyLength, Number(item[0]) || 0));
      const end = Math.max(start, Math.min(bodyLength, Number(item[1]) || 0));
      const author = SHORT_TO_AUTHOR[item[2]] || 'human';
      if (end > start) normalized.push({ start, end, author });
    } else if (item && typeof item === 'object') {
      const start = Math.max(0, Math.min(bodyLength, Number(item.start) || 0));
      const end = Math.max(start, Math.min(bodyLength, Number(item.end) || 0));
      const author = ['human', 'ai', 'co'].includes(item.author) ? item.author : 'human';
      if (end > start) normalized.push({ start, end, author });
    }
  }
  normalized.sort((a, b) => a.start - b.start);

  // Fill any gaps (e.g. if user edited .md externally) with 'human'
  const filled = [];
  let cursor = 0;
  for (const seg of normalized) {
    if (seg.start > cursor) {
      filled.push({ start: cursor, end: seg.start, author: 'human' });
    }
    const start = Math.max(cursor, seg.start);
    if (seg.end > start) {
      filled.push({ start, end: seg.end, author: seg.author });
      cursor = seg.end;
    }
  }
  if (cursor < bodyLength) {
    filled.push({ start: cursor, end: bodyLength, author: 'human' });
  }

  // Merge adjacent identical authors
  const merged = [];
  for (const seg of filled) {
    const prev = merged[merged.length - 1];
    if (prev && prev.author === seg.author && prev.end === seg.start) {
      prev.end = seg.end;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

export function serializeMarkdownNote(note) {
  const body = note.content || '';
  const frontmatter = {
    id: note.id,
    title: note.title || '无题随想',
    date: note.date || new Date().toISOString().slice(0, 10),
    createdAt: note.createdAt || new Date().toISOString(),
    updatedAt: note.updatedAt || new Date().toISOString(),
    kind: note.kind || 'cabin',
    themeId: note.themeId || null,
    order: typeof note.order === 'number' ? note.order : 0,
    tags: Array.isArray(note.tags) ? note.tags : [],
    memos: Array.isArray(note.memos) ? note.memos : [],
    spans: compactSpans(note.spans || []),
  };

  const yamlStr = yaml.dump(frontmatter, {
    lineWidth: 120,
    flowLevel: 2,
    noRefs: true,
    quotingType: '"',
  });

  return `---\n${yamlStr}---\n\n${body}`;
}

export function parseMarkdownNote(rawText, fallbackFileName) {
  let frontmatter = {};
  let body = rawText;

  const match = rawText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (match) {
    try {
      frontmatter = yaml.load(match[1]) || {};
    } catch {
      frontmatter = {};
    }
    body = match[2].replace(/^\r?\n/, '');
  }

  const baseName = fallbackFileName.replace(/\.md$/i, '');
  const id = frontmatter.id || baseName;
  const dateMatch = baseName.match(/^(\d{4}-\d{2}-\d{2})/);
  const date = frontmatter.date
    ? String(frontmatter.date).slice(0, 10)
    : dateMatch
    ? dateMatch[1]
    : new Date().toISOString().slice(0, 10);

  return {
    id,
    fileName: fallbackFileName,
    title: frontmatter.title || baseName,
    date,
    createdAt: frontmatter.createdAt || `${date}T09:00:00+08:00`,
    updatedAt: frontmatter.updatedAt || `${date}T09:00:00+08:00`,
    kind: frontmatter.kind || 'cabin',
    themeId: frontmatter.themeId || null,
    order: typeof frontmatter.order === 'number' ? frontmatter.order : 0,
    tags: Array.isArray(frontmatter.tags) ? frontmatter.tags : [],
    memos: Array.isArray(frontmatter.memos) ? frontmatter.memos : [],
    content: body,
    spans: expandSpans(frontmatter.spans, body.length),
  };
}

function safeSlug(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export async function ensureVault() {
  await fs.mkdir(NOTES_DIR, { recursive: true });
  let metaExists = false;
  try {
    await fs.access(META_PATH);
    metaExists = true;
  } catch {
    metaExists = false;
  }

  if (!metaExists) {
    const seed = createSeedData();
    await fs.writeFile(META_PATH, JSON.stringify(seed.meta, null, 2), 'utf8');
    for (const note of seed.notes) {
      const fileName = `${note.date}-${safeSlug(note.id)}.md`;
      await fs.writeFile(path.join(NOTES_DIR, fileName), serializeMarkdownNote(note), 'utf8');
    }
  }
}

export async function readMeta() {
  await ensureVault();
  const raw = await fs.readFile(META_PATH, 'utf8');
  return JSON.parse(raw);
}

export async function writeMeta(meta) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(META_PATH, JSON.stringify(meta, null, 2), 'utf8');
  return meta;
}

export async function readAllNotes() {
  await ensureVault();
  const entries = await fs.readdir(NOTES_DIR);
  const mdFiles = entries.filter((f) => f.endsWith('.md')).sort();
  const notes = [];
  for (const fileName of mdFiles) {
    try {
      const raw = await fs.readFile(path.join(NOTES_DIR, fileName), 'utf8');
      notes.push(parseMarkdownNote(raw, fileName));
    } catch (err) {
      console.error(`Failed to parse note ${fileName}:`, err);
    }
  }
  return notes;
}

export async function findNoteFileById(id) {
  const entries = await fs.readdir(NOTES_DIR);
  for (const fileName of entries) {
    if (!fileName.endsWith('.md')) continue;
    const raw = await fs.readFile(path.join(NOTES_DIR, fileName), 'utf8');
    const parsed = parseMarkdownNote(raw, fileName);
    if (parsed.id === id) {
      return { fileName, note: parsed };
    }
  }
  return null;
}

export async function saveNote(noteData) {
  await ensureVault();
  const existing = await findNoteFileById(noteData.id);
  const nowIso = new Date().toISOString();

  const merged = {
    ...(existing ? existing.note : {}),
    ...noteData,
    updatedAt: nowIso,
    createdAt: noteData.createdAt || (existing ? existing.note.createdAt : nowIso),
  };

  merged.spans = expandSpans(merged.spans, (merged.content || '').length);

  const fileName = existing
    ? existing.fileName
    : `${merged.date || nowIso.slice(0, 10)}-${safeSlug(merged.id) || Date.now()}.md`;

  const filePath = path.join(NOTES_DIR, fileName);
  await fs.writeFile(filePath, serializeMarkdownNote(merged), 'utf8');
  return { ...merged, fileName };
}

export async function deleteNote(id) {
  await ensureVault();
  const existing = await findNoteFileById(id);
  if (!existing) return false;
  await fs.unlink(path.join(NOTES_DIR, existing.fileName));
  return true;
}

export async function resetVault(mode = 'empty') {
  await fs.mkdir(NOTES_DIR, { recursive: true });
  const entries = await fs.readdir(NOTES_DIR);
  for (const f of entries) {
    if (f.endsWith('.md')) {
      await fs.unlink(path.join(NOTES_DIR, f));
    }
  }
  const data = mode === 'demo' ? createSeedData() : createCleanStartData();
  await fs.writeFile(META_PATH, JSON.stringify(data.meta, null, 2), 'utf8');
  for (const note of data.notes) {
    const fileName = `${note.date}-${safeSlug(note.id)}.md`;
    await fs.writeFile(path.join(NOTES_DIR, fileName), serializeMarkdownNote(note), 'utf8');
  }
  return data;
}
