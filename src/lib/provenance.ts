import { AuthorKind, NoteItem, ProvenanceSpan, ProvenanceStats } from '../types';

export function normalizeSpans(spans: ProvenanceSpan[], textLength: number): ProvenanceSpan[] {
  if (textLength <= 0) return [];
  const valid = spans
    .map((s) => ({
      start: Math.max(0, Math.min(textLength, s.start)),
      end: Math.max(0, Math.min(textLength, s.end)),
      author: s.author,
    }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);

  const filled: ProvenanceSpan[] = [];
  let cursor = 0;
  for (const s of valid) {
    if (s.start > cursor) {
      filled.push({ start: cursor, end: s.start, author: 'human' });
    }
    const start = Math.max(cursor, s.start);
    if (s.end > start) {
      filled.push({ start, end: s.end, author: s.author });
      cursor = s.end;
    }
  }
  if (cursor < textLength) {
    filled.push({ start: cursor, end: textLength, author: 'human' });
  }

  const merged: ProvenanceSpan[] = [];
  for (const s of filled) {
    const prev = merged[merged.length - 1];
    if (prev && prev.author === s.author && prev.end === s.start) {
      prev.end = s.end;
    } else {
      merged.push({ ...s });
    }
  }
  return merged;
}

/**
 * Paint [paintFrom, paintTo) with `author` on top of existing spans.
 */
export function paintSpanRange(
  spans: ProvenanceSpan[],
  textLength: number,
  paintFrom: number,
  paintTo: number,
  author: AuthorKind
): ProvenanceSpan[] {
  const from = Math.max(0, Math.min(textLength, paintFrom));
  const to = Math.max(from, Math.min(textLength, paintTo));
  if (to <= from) return normalizeSpans(spans, textLength);

  const base = normalizeSpans(spans, textLength);
  const next: ProvenanceSpan[] = [];

  for (const seg of base) {
    if (seg.end <= from || seg.start >= to) {
      next.push(seg);
    } else {
      if (seg.start < from) {
        next.push({ start: seg.start, end: from, author: seg.author });
      }
      if (seg.end > to) {
        next.push({ start: to, end: seg.end, author: seg.author });
      }
    }
  }
  next.push({ start: from, end: to, author });
  return normalizeSpans(next, textLength);
}

/**
 * Find the enclosing sentence boundaries around [from, to] in `text`.
 */
function findSentenceBounds(text: string, from: number, to: number): [number, number] {
  const breakers = /[。！？!?\n]/;
  let start = from;
  while (start > 0 && !breakers.test(text[start - 1])) {
    start--;
  }
  let end = to;
  while (end < text.length && !breakers.test(text[end])) {
    end++;
  }
  if (end < text.length && /[。！？!?]/.test(text[end])) {
    end++;
  }
  return [start, end];
}

/**
 * Apply a single document edit (replacing [fromA, toA) with text of length insertedLen)
 * to provenance spans, respecting human/AI/co-authored semantics.
 */
export function applyEditToSpans(
  prevSpans: ProvenanceSpan[],
  newText: string,
  fromA: number,
  toA: number,
  insertedLen: number,
  editAuthor: AuthorKind | 'user-typing'
): ProvenanceSpan[] {
  const delta = insertedLen - (toA - fromA);
  const newLen = newText.length;

  // Determine whether this user edit touched an existing 'ai' or 'co' span
  let touchedAI = false;
  let touchedCo = false;
  if (editAuthor === 'user-typing') {
    for (const seg of prevSpans) {
      const overlaps =
        fromA === toA
          ? fromA > seg.start && fromA < seg.end
          : seg.start < toA && seg.end > fromA;
      if (overlaps) {
        if (seg.author === 'ai') touchedAI = true;
        if (seg.author === 'co') touchedCo = true;
      }
    }
  }

  // Remap old spans around [fromA, toA)
  const remapped: ProvenanceSpan[] = [];
  for (const seg of prevSpans) {
    if (seg.end <= fromA) {
      remapped.push({ ...seg });
    } else if (seg.start >= toA) {
      remapped.push({ start: seg.start + delta, end: seg.end + delta, author: seg.author });
    } else {
      // Partial overlap
      if (seg.start < fromA) {
        remapped.push({ start: seg.start, end: fromA, author: seg.author });
      }
      if (seg.end > toA) {
        remapped.push({ start: fromA + insertedLen, end: seg.end + delta, author: seg.author });
      }
    }
  }

  const assignedAuthor: AuthorKind =
    editAuthor === 'user-typing'
      ? touchedAI || touchedCo
        ? 'co'
        : 'human'
      : editAuthor;

  if (insertedLen > 0) {
    remapped.push({
      start: fromA,
      end: fromA + insertedLen,
      author: assignedAuthor,
    });
  }

  let result = normalizeSpans(remapped, newLen);

  // If the user edited inside an AI sentence, upgrade that sentence's AI portion to 'co'
  if (editAuthor === 'user-typing' && touchedAI) {
    const [sStart, sEnd] = findSentenceBounds(newText, fromA, fromA + insertedLen);
    result = paintSpanRange(result, newLen, sStart, sEnd, 'co');
  }

  return result;
}

export function countReadableChars(text: string): number {
  return (text || '').replace(/\s+/g, '').length;
}

export function computeProvenanceStats(content: string, spans: ProvenanceSpan[]): ProvenanceStats {
  const norm = normalizeSpans(spans, content.length);
  let human = 0;
  let ai = 0;
  let co = 0;

  for (const seg of norm) {
    const slice = content.slice(seg.start, seg.end);
    const chars = countReadableChars(slice);
    if (seg.author === 'ai') ai += chars;
    else if (seg.author === 'co') co += chars;
    else human += chars;
  }

  const total = human + ai + co;
  if (total === 0) {
    return { human: 0, ai: 0, co: 0, total: 0, humanPct: 0, aiPct: 0, coPct: 0 };
  }

  return {
    human,
    ai,
    co,
    total,
    humanPct: Math.round((human / total) * 100),
    aiPct: Math.round((ai / total) * 100),
    coPct: Math.round((co / total) * 100),
  };
}

export function aggregateProvenanceStats(notes: NoteItem[]): ProvenanceStats {
  let human = 0;
  let ai = 0;
  let co = 0;

  for (const n of notes) {
    const st = computeProvenanceStats(n.content, n.spans);
    human += st.human;
    ai += st.ai;
    co += st.co;
  }

  const total = human + ai + co;
  if (total === 0) {
    return { human: 0, ai: 0, co: 0, total: 0, humanPct: 0, aiPct: 0, coPct: 0 };
  }
  return {
    human,
    ai,
    co,
    total,
    humanPct: Math.round((human / total) * 100),
    aiPct: Math.round((ai / total) * 100),
    coPct: Math.round((co / total) * 100),
  };
}
