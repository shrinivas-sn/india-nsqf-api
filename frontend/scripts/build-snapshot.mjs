import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA_DIR = join(ROOT, 'data');
const OUT_FILE = join(ROOT, 'frontend', 'src', 'generated', 'snapshot.json');

function loadJson(name) {
  return JSON.parse(readFileSync(join(DATA_DIR, name), 'utf8'));
}

const meta = loadJson('meta.json');
const qualifications = loadJson('qualifications.json');
const sectors = loadJson('sectors.json');
const levels = loadJson('levels.json');

const snapshot = {
  meta,
  sectors,
  levels,
  qualifications: qualifications.slice(0, 12),
};

mkdirSync(dirname(OUT_FILE), { recursive: true });
writeFileSync(OUT_FILE, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
console.log(`Wrote ${OUT_FILE} (${snapshot.qualifications.length} qualifications, ${sectors.length} sectors).`);
