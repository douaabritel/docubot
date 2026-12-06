import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

// 1) setup client (Node example mirrors the official API)
// https://ai.google.dev/api/embeddings → models.embedContent (Node)
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = 'gemini-embedding-001'; // solid default per docs

const DOCS_DIR = 'docs';
const OUT = 'backend/embeddings.json';

const CHUNK_SIZE = 800;   // ~chars
const OVERLAP = 120;

const walk = async (dir) => {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (e) => {
    const res = path.resolve(dir, e.name);
    return e.isDirectory() ? walk(res) : res;
  }));
  return files.flat().filter(f => /\.(md|txt)$/i.test(f));
};

// Safe chunker: never loops forever on short texts
const chunkText = (
    text,
    size = 800,        // CHUNK_SIZE
    overlap = 120,     // OVERLAP
    limit = Infinity
  ) => {
    // Ensure overlap < size
    if (overlap >= size) overlap = Math.max(0, Math.floor(size / 4));

    const chunks = [];
    let start = 0;
    let made = 0;

    while (start < text.length && made < limit) {
      const end = Math.min(start + size, text.length);
      const slice = text.slice(start, end).trim();
      if (slice) {
        chunks.push(slice);
        made++;
      }
      if (end >= text.length) break;             // reached the end → stop

      // compute next start, but guarantee forward progress
      const nextStart = end - overlap;
      start = nextStart <= start ? end : nextStart;
    }
    return chunks;
  };

const embed = async (texts) => {
  // Batch small groups to be nice to the API
  const out = [];
  const BATCH = 32;
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    const res = await ai.models.embedContent({
      model: MODEL,
      contents: batch,
      // You can set outputDimensionality in config if you want smaller vectors
    });
    // Node response returns { embeddings: [{values: [...]}, ...] }
    res.embeddings.forEach((e) => out.push(e.values));
  }
  return out;
};

const main = async () => {
  await fs.mkdir('backend', { recursive: true });
  const files = await walk(DOCS_DIR);
  const index = [];

  for (const file of files) {
    const text = await fs.readFile(file, 'utf8');
    const chunks = chunkText(text);
    const vecs = await embed(chunks);
    chunks.forEach((text, i) => {
      index.push({
        id: `${path.basename(file)}#${i}`,
        source: file.replace(/^.*docs[\\/]/, 'docs/'),
        text,
        vector: vecs[i],
      });
    });
    console.log(`Indexed ${file} → ${chunks.length} chunks`);
  }

  await fs.writeFile(OUT, JSON.stringify({ model: MODEL, dim: index[0]?.vector.length ?? 0, index }, null, 2));
  console.log(`Wrote ${OUT} with ${index.length} chunks`);
};

main().catch((e) => { console.error(e); process.exit(1); });
