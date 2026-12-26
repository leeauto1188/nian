import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  Annotation,
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
} from '@codemirror/state';
import {
  Decoration,
  DecorationSet,
  EditorView,
  keymap,
  placeholder as cmPlaceholder,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { AuthorKind, ProvenanceSpan } from '../types';
import { applyEditToSpans, normalizeSpans } from '../lib/provenance';

export interface EditorSelection {
  from: number;
  to: number;
  text: string;
}

export interface ProvenanceEditorHandle {
  insertWithAuthor: (
    text: string,
    author: AuthorKind,
    mode: 'append' | 'replace-selection' | 'after-selection' | 'at-cursor'
  ) => void;
  focusEndToContinue: () => void;
  focus: () => void;
}

interface Props {
  noteId: string;
  content: string;
  spans: ProvenanceSpan[];
  showHighlights: boolean;
  filterAuthor: AuthorKind | null;
  onChange: (nextContent: string, nextSpans: ProvenanceSpan[]) => void;
  onSelectionChange: (sel: EditorSelection) => void;
}

const provenanceAuthorAnnotation = Annotation.define<AuthorKind | 'sync'>();
const setSpansEffect = StateEffect.define<ProvenanceSpan[]>();

function buildDecorations(docText: string, spans: ProvenanceSpan[]): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const normalized = normalizeSpans(spans, docText.length);

  // Collect both line decorations (Markdown headings) and mark decorations (tricolor spans)
  const decos: Array<{ from: number; to: number; deco: Decoration; order: number }> = [];

  // Heading line decorations
  let lineStart = 0;
  const lines = docText.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('# ')) {
      decos.push({
        from: lineStart,
        to: lineStart,
        deco: Decoration.line({ class: 'cm-md-h1' }),
        order: 0,
      });
    } else if (line.startsWith('## ')) {
      decos.push({
        from: lineStart,
        to: lineStart,
        deco: Decoration.line({ class: 'cm-md-h2' }),
        order: 0,
      });
    } else if (line.startsWith('### ')) {
      decos.push({
        from: lineStart,
        to: lineStart,
        deco: Decoration.line({ class: 'cm-md-h3' }),
        order: 0,
      });
    }
    lineStart += line.length + 1;
  }

  // Provenance mark decorations (split across newlines so CodeMirror marks stay clean per line)
  for (const seg of normalized) {
    const cls =
      seg.author === 'ai'
        ? 'prov-ai'
        : seg.author === 'co'
        ? 'prov-co'
        : 'prov-human';

    let pos = seg.start;
    while (pos < seg.end) {
      const nl = docText.indexOf('\n', pos);
      const chunkEnd = nl === -1 || nl >= seg.end ? seg.end : nl;
      if (chunkEnd > pos) {
        // Avoid highlighting bare heading hashes if the whole line is a heading
        decos.push({
          from: pos,
          to: chunkEnd,
          deco: Decoration.mark({ class: cls }),
          order: 1,
        });
      }
      pos = nl === -1 ? seg.end : nl + 1;
    }
  }

  // RangeSetBuilder requires ascending (from, startSide/order, to)
  decos.sort((a, b) => a.from - b.from || a.order - b.order || a.to - b.to);

  for (const item of decos) {
    if (item.from <= docText.length && item.to <= docText.length) {
      builder.add(item.from, item.to, item.deco);
    }
  }
  return builder.finish();
}

const provenanceDecoField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    for (const eff of tr.effects) {
      if (eff.is(setSpansEffect)) {
        return buildDecorations(tr.state.doc.toString(), eff.value);
      }
    }
    if (tr.docChanged) {
      return decos.map(tr.changes);
    }
    return decos;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export const ProvenanceEditor = forwardRef<ProvenanceEditorHandle, Props>(
  ({ noteId, content, spans, showHighlights, filterAuthor, onChange, onSelectionChange }, ref) => {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const spansRef = useRef<ProvenanceSpan[]>(spans);
    const currentNoteIdRef = useRef<string>(noteId);
    const callbacksRef = useRef({ onChange, onSelectionChange });
    callbacksRef.current = { onChange, onSelectionChange };

    // Initialize CodeMirror instance once
    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const state = EditorState.create({
        doc: content,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          cmPlaceholder('在这里写下此刻的念头…… 支持 Markdown 标题（# / ##），打字会自动标为你的原念'),
          provenanceDecoField,
          EditorView.updateListener.of((update) => {
            if (update.selectionSet) {
              const sel = update.state.selection.main;
              const text = sel.empty ? '' : update.state.doc.sliceString(sel.from, sel.to);
              callbacksRef.current.onSelectionChange({ from: sel.from, to: sel.to, text });
            }

            if (update.docChanged) {
              // Check if this was a sync update from switching notes
              const isSync = update.transactions.some(
                (tr) => tr.annotation(provenanceAuthorAnnotation) === 'sync'
              );
              if (isSync) return;

              const explicitAuthor = update.transactions
                .map((tr) => tr.annotation(provenanceAuthorAnnotation))
                .find((a) => a && a !== 'sync') as AuthorKind | undefined;

              const newText = update.state.doc.toString();
              let nextSpans = spansRef.current;

              // Collect edits and apply them sequentially with running offset shift
              let runningOffset = 0;
              update.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
                const adjFrom = fromA + runningOffset;
                const adjTo = toA + runningOffset;
                const insLen = inserted.length;
                nextSpans = applyEditToSpans(
                  nextSpans,
                  newText,
                  adjFrom,
                  adjTo,
                  insLen,
                  explicitAuthor || 'user-typing'
                );
                runningOffset += insLen - (toA - fromA);
              });

              spansRef.current = nextSpans;
              // Refresh decorations immediately for smooth real-time tricolor coloring
              update.view.dispatch({
                effects: setSpansEffect.of(nextSpans),
              });
              callbacksRef.current.onChange(newText, nextSpans);
            }
          }),
        ],
      });

      const view = new EditorView({
        state,
        parent: host,
      });

      // Apply initial provenance decorations
      spansRef.current = normalizeSpans(spans, content.length);
      view.dispatch({
        effects: setSpansEffect.of(spansRef.current),
      });

      viewRef.current = view;

      return () => {
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync when switching to a different note OR when external content changes
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const curDoc = view.state.doc.toString();

      if (currentNoteIdRef.current !== noteId || curDoc !== content) {
        currentNoteIdRef.current = noteId;
        const nextSpans = normalizeSpans(spans, content.length);
        spansRef.current = nextSpans;

        view.dispatch({
          changes: { from: 0, to: curDoc.length, insert: content },
          annotations: provenanceAuthorAnnotation.of('sync'),
          effects: setSpansEffect.of(nextSpans),
          selection: { anchor: 0 },
        });
        callbacksRef.current.onSelectionChange({ from: 0, to: 0, text: '' });
      }
    }, [noteId, content, spans]);

    useImperativeHandle(ref, () => ({
      insertWithAuthor: (text, author, mode) => {
        const view = viewRef.current;
        if (!view || !text) return;
        const docLen = view.state.doc.length;
        const sel = view.state.selection.main;

        let from = docLen;
        let to = docLen;
        let insertText = text;

        if (mode === 'replace-selection' && !sel.empty) {
          from = sel.from;
          to = sel.to;
        } else if (mode === 'after-selection' && !sel.empty) {
          const lineEnd = view.state.doc.lineAt(sel.to).to;
          from = lineEnd;
          to = lineEnd;
          insertText = '\n\n' + text;
        } else if (mode === 'at-cursor') {
          from = sel.to;
          to = sel.to;
        } else {
          // append at end with clean paragraph spacing
          from = docLen;
          to = docLen;
          const curDoc = view.state.doc.toString();
          if (curDoc.length > 0 && !curDoc.endsWith('\n\n')) {
            insertText = (curDoc.endsWith('\n') ? '\n' : '\n\n') + text;
          }
        }

        view.dispatch({
          changes: { from, to, insert: insertText },
          annotations: provenanceAuthorAnnotation.of(author),
          selection: { anchor: from + insertText.length },
          scrollIntoView: true,
        });
        view.focus();
      },
      focusEndToContinue: () => {
        const view = viewRef.current;
        if (!view) return;
        const docLen = view.state.doc.length;
        const sel = view.state.selection.main;
        const targetPos = !sel.empty ? view.state.doc.lineAt(sel.to).to : docLen;
        const curDoc = view.state.doc.toString();

        if (targetPos === docLen && docLen > 0 && !curDoc.endsWith('\n\n')) {
          const pad = curDoc.endsWith('\n') ? '\n' : '\n\n';
          view.dispatch({
            changes: { from: docLen, to: docLen, insert: pad },
            annotations: provenanceAuthorAnnotation.of('human'),
            selection: { anchor: docLen + pad.length },
            scrollIntoView: true,
          });
        } else {
          view.dispatch({
            selection: { anchor: targetPos },
            scrollIntoView: true,
          });
        }
        view.focus();
      },
      focus: () => {
        viewRef.current?.focus();
      },
    }));

    const filterCls = filterAuthor ? `prov-filter-${filterAuthor}` : '';

    return (
      <div
        ref={hostRef}
        className={`nian-cm h-full w-full ${showHighlights ? 'prov-visible' : ''} ${filterCls}`}
      />
    );
  }
);

ProvenanceEditor.displayName = 'ProvenanceEditor';
