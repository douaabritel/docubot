import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
import fs from 'node:fs/promises';
import fsc from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PEOPLE_DIR = 'people';
const OUT_PATH = 'backend/people_index.json';
const MODEL = 'gemini-embedding-001';
const OUTPUT_DIM = 256; // compact vectors

const readPeople = async () => {
  const entries = await fs.readdir(PEOPLE_DIR, { withFileTypes: true }).catch(() => []);
  const files = entries.filter(e => e.isFile() && /\.json$/i.test(e.name));
  const ppl = [];
  for (const f of files) {
    const p = path.join(PEOPLE_DIR, f.name);
    const raw = JSON.parse(await fs.readFile(p, 'utf8'));
    // Build a searchable text blob (keep it concise but rich)
    const text = [
      `Name: ${raw.name}`,
      `Role: ${raw.role}`,
      `Skills: ${(raw.skills || []).join(', ')}`,
      `Projects: ${(raw.projects || []).join(' | ')}`,
      `Bio: ${raw.bio || ''}`
    ].join('\n');
    ppl.push({ id: raw.email || f.name, source: p.replace(/^.*people[\\/]/, 'people/'), meta: raw, text });
  }
  return ppl;
};

const main = async () => {
  const apiKey =
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Set GOOGLE_API_KEY (or GEMINI_API_KEY) for the embedding build.');

  await fs.mkdir('backend', { recursive: true });
  const ai = new GoogleGenAI({ apiKey });

  const people = await readPeople();
  const BATCH = 8;
  const vectors = [];

  for (let i = 0; i < people.length; i += BATCH) {
    const batch = people.slice(i, i + BATCH);
    const res = await ai.models.embedContent({
      model: MODEL,
      contents: batch.map(p => ({ role: 'user', parts: [{ text: p.text }] })),
      config: { outputDimensionality: OUTPUT_DIM }
    });
    const arr = res?.embeddings || res?.data || [];
    arr.forEach((e, j) => {
      vectors.push(e.values || e.embedding?.values || []);
    });
  }

  const out = people.map((p, i) => ({
    id: p.id,
    source: p.source,
    text: p.text,
    meta: p.meta,
    vector: vectors[i]
  }));

  await fs.writeFile(
    OUT_PATH,
    JSON.stringify({ model: MODEL, dim: OUTPUT_DIM, index: out }, null, 2),
    'utf8'
  );
  console.log(`Wrote ${OUT_PATH} with ${out.length} profiles (dim=${OUTPUT_DIM})`);
};

main().catch((e) => { console.error(e); process.exit(1); });
