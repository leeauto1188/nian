import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DATA_DIR,
  NOTES_DIR,
  ensureVault,
  readMeta,
  writeMeta,
  readAllNotes,
  saveNote,
  deleteNote,
  resetVault,
} from './store.mjs';
import { callAICompanion, listAvailableModels } from './ai.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT) || 3847;

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, vaultDir: NOTES_DIR });
});

// Full vault state
app.get('/api/state', async (req, res) => {
  try {
    await ensureVault();
    const [meta, notes] = await Promise.all([readMeta(), readAllNotes()]);
    res.json({
      meta,
      notes,
      vaultPath: NOTES_DIR,
      dataDir: DATA_DIR,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Create or update a note (writes real .md file)
app.post('/api/notes', async (req, res) => {
  try {
    const payload = req.body || {};
    const id = payload.id || `note-${Date.now().toString(36)}`;
    const saved = await saveNote({ ...payload, id });
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notes/:id', async (req, res) => {
  try {
    const saved = await saveNote({ ...req.body, id: req.params.id });
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notes/:id', async (req, res) => {
  try {
    const ok = await deleteNote(req.params.id);
    res.json({ ok });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Update town meta (themes, districts, weekly focus, assistant name)
app.put('/api/meta', async (req, res) => {
  try {
    const current = await readMeta();
    const next = { ...current, ...req.body };
    await writeMeta(next);
    res.json(next);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Create a new theme building (from sidebar or clicking an empty plot!)
app.post('/api/themes', async (req, res) => {
  try {
    const meta = await readMeta();
    const { name, fullTitle, districtId, shape, removePlotId } = req.body || {};
    if (!name || !name.trim()) {
      return res.status(400).json({ error: '请输入主题名称' });
    }
    const maxNum = meta.themes.reduce((m, t) => Math.max(m, t.number || 0), 0);
    const targetDistrict = districtId || meta.districts[0]?.id || 'dist-thinking';
    const inDist = meta.themes.filter((t) => t.districtId === targetDistrict);
    const shapes = ['stepped', 'twisted', 'tower', 'cantilever', 'pagoda', 'twin', 'cylinder', 'pyramid'];
    const newTheme = {
      id: `theme-${Date.now().toString(36)}`,
      number: maxNum + 1,
      name: name.trim().slice(0, 6),
      fullTitle: (fullTitle || name).trim(),
      districtId: targetDistrict,
      shape: shape || shapes[meta.themes.length % shapes.length],
      slot: inDist.length,
    };
    meta.themes.push(newTheme);
    if (removePlotId && Array.isArray(meta.emptyPlots)) {
      meta.emptyPlots = meta.emptyPlots.filter((p) => p.id !== removePlotId);
    }
    await writeMeta(meta);
    res.json({ theme: newTheme, meta });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// List available models for the configured API key
app.post('/api/ai/models', async (req, res) => {
  try {
    const models = await listAvailableModels(req.body?.config);
    res.json({ models });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// AI co-writing endpoint
app.post('/api/ai/assist', async (req, res) => {
  try {
    const { config, instruction, noteId, selection, currentNote } = req.body || {};
    const [meta, notes] = await Promise.all([readMeta(), readAllNotes()]);
    const note = currentNote || notes.find((n) => n.id === noteId);
    const result = await callAICompanion({
      config,
      instruction,
      note,
      selection,
      themes: meta.themes,
      otherNotes: notes,
      assistantName: meta.assistantName || '念伴',
    });
    res.json(result);
  } catch (err) {
    console.error('AI assist error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Reset vault (clean empty start or restore demo)
app.post('/api/vault/reset', async (req, res) => {
  try {
    const mode = req.body?.mode === 'demo' ? 'demo' : 'empty';
    const data = await resetVault(mode);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Serve built static frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

ensureVault()
  .then(() => {
    app.listen(PORT, '127.0.0.1', () => {
      console.log(`「念」本地服务已启动: http://127.0.0.1:${PORT}`);
      console.log(`Markdown 随想库目录: ${NOTES_DIR}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize vault:', err);
    process.exit(1);
  });
