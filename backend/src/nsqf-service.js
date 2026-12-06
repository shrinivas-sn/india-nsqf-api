'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ATTRIBUTION =
  'Data: National Qualifications Register (NQR), NCVET, Ministry of Skill Development and Entrepreneurship, nqr.gov.in.';
const SOURCE_NAME = 'National Council for Vocational Education and Training (NCVET) — National Qualifications Register';
const SOURCE_URL = 'https://nqr.gov.in/qualifications-search';
const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const MAX_QUERY_LEN = 120;

const MONTHS = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function readJson(dir, name) {
  return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
}

function rejectBracketedKeys(query) {
  for (const key of Object.keys(query || {})) {
    if (key.includes('[') || key.includes(']')) {
      throw new ApiError(400, 'INVALID_PARAM', 'Nested or array query parameters are not supported.');
    }
  }
}

function cleanStringParam(raw, name) {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be a string.`);
  }
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > MAX_QUERY_LEN) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' exceeds ${MAX_QUERY_LEN} characters.`);
  }
  return trimmed;
}

function parseIntRange(raw, name, defaultVal, minVal, maxVal) {
  if (raw === undefined || raw === '') return defaultVal;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be an integer between ${minVal} and ${maxVal}.`);
  }
  const n = Number(raw.trim());
  if (!Number.isInteger(n) || n < minVal || n > maxVal) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be an integer between ${minVal} and ${maxVal}.`);
  }
  return n;
}

function parseNqrDateMs(raw) {
  const m = String(raw || '').trim().match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
  if (!m) return null;
  const mon = MONTHS[m[2].toLowerCase()];
  if (mon === undefined) return null;
  return Date.UTC(Number(m[3]), mon, Number(m[1]), 23, 59, 59, 999);
}

/** CONVENTIONS: an unknown enum-like value is a 404 that lists the valid values. */
function unknownValue(name, value, valid) {
  return new ApiError(404, `UNKNOWN_${name.toUpperCase()}`, `Unknown ${name} '${String(value).slice(0, 64)}'. Valid values: ${valid.join(', ')}.`, {
    valid_values: valid,
  });
}

function normalizeLevel(raw, validLevels, levelNames) {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PARAM', "'level' must be a string such as '3' or 'Level 3'.");
  }
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const m = trimmed.match(/^(?:level\s+)?(\d+(?:\.5)?)$/i);
  if (!m) {
    throw unknownValue('level', trimmed, levelNames);
  }
  const canonical = `level ${m[1]}`;
  if (!validLevels.has(canonical)) {
    throw unknownValue('level', trimmed, levelNames);
  }
  return canonical;
}

function parseStatus(raw) {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PARAM', "'status' must be one of: active, expired, all.");
  }
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;
  if (!['active', 'expired', 'all'].includes(v)) {
    throw unknownValue('status', v, ['active', 'expired', 'all']);
  }
  return v;
}

function createNsqfService({ dataDir = DEFAULT_DATA_DIR, nowMs = () => Date.now() } = {}) {
  const qualifications = readJson(dataDir, 'qualifications.json');
  const sectors = readJson(dataDir, 'sectors.json');
  const levels = readJson(dataDir, 'levels.json');
  const meta = readJson(dataDir, 'meta.json');

  const validLevels = new Set(levels.map((l) => String(l.level || '').toLowerCase()));
  const bySlug = new Map();
  const byCode = new Map();

function normFold(text) {
  return String(text || '').normalize('NFKC').toLowerCase();
}

  const indexed = qualifications.map((item) => {
    const slugLow = normFold(item.slug);
    const codeLow = normFold(item.code);
    bySlug.set(slugLow, item);
    if (codeLow && !byCode.has(codeLow)) byCode.set(codeLow, item);
    return {
      raw: item,
      sectorLow: normFold(item.sector),
      levelLow: normFold(item.level),
      bodyLow: normFold(item.awarding_body),
      validTillMs: parseNqrDateMs(item.valid_till),
      searchHay: normFold(
        `${item.code || ''} ${item.title || ''} ${item.description || ''} ${item.sector || ''} ${item.awarding_body || ''} ${item.proposed_occupation || ''}`,
      ),
    };
  });

  function getQualifications(query = {}) {
    rejectBracketedKeys(query);
    const q = cleanStringParam(query.q, 'q');
    const sector = cleanStringParam(query.sector, 'sector');
    const level = normalizeLevel(query.level, validLevels, levels.map((l) => l.level));
    const awardingBody = cleanStringParam(query.awarding_body, 'awarding_body');
    const status = parseStatus(query.status);
    const limit = parseIntRange(query.limit, 'limit', 20, 1, 100);
    const offset = parseIntRange(query.offset, 'offset', 0, 0, 20000);

    const qLow = q ? normFold(q) : null;
    const sLow = sector ? normFold(sector) : null;
    const sectorNames = sectors.map((s) => s.sector);
    if (sLow && !sectorNames.some((s) => normFold(s).includes(sLow))) throw unknownValue('sector', sector, sectorNames);
    const bLow = awardingBody ? normFold(awardingBody) : null;
    const refNow = nowMs();

    const matched = [];
    for (const entry of indexed) {
      if (qLow && !entry.searchHay.includes(qLow)) continue;
      if (sLow && !entry.sectorLow.includes(sLow)) continue;
      if (level && entry.levelLow !== level) continue;
      if (bLow && !entry.bodyLow.includes(bLow)) continue;
      if (status === 'active' && (entry.validTillMs === null || entry.validTillMs < refNow)) continue;
      if (status === 'expired' && (entry.validTillMs === null || entry.validTillMs >= refNow)) continue;
      matched.push(entry.raw);
    }

    return {
      items: matched.slice(offset, offset + limit),
      totalMatched: matched.length,
      filters: {
        q: q ?? null,
        sector: sector ?? null,
        level: level ?? null,
        awarding_body: awardingBody ?? null,
        status: status ?? 'all',
        limit,
        offset,
      },
    };
  }

  function getQualificationByCode(query = {}) {
    rejectBracketedKeys(query);
    const code = cleanStringParam(query.code, 'code');
    if (!code) {
      throw new ApiError(400, 'INVALID_PARAM', "'code' query parameter is required.");
    }
    const hit = byCode.get(normFold(code));
    if (!hit) {
      throw new ApiError(404, 'NOT_FOUND', `Qualification code '${code.slice(0, 64)}' not found.`);
    }
    return hit;
  }

  function getQualificationBySlug(slug) {
    const key = String(slug || '').trim().toLowerCase();
    const hit = bySlug.get(key);
    if (!hit) {
      throw new ApiError(404, 'NOT_FOUND', `Qualification '${String(slug).slice(0, 64)}' not found.`);
    }
    return hit;
  }

  function getSectors() {
    return sectors;
  }

  function getLevels() {
    return levels;
  }

  function getMeta() {
    return meta;
  }

  return {
    getQualifications,
    getQualificationByCode,
    getQualificationBySlug,
    getSectors,
    getLevels,
    getMeta,
    attribution: ATTRIBUTION,
    sourceName: SOURCE_NAME,
    sourceUrl: SOURCE_URL,
  };
}

module.exports = {
  ApiError,
  ATTRIBUTION,
  SOURCE_NAME,
  SOURCE_URL,
  createNsqfService,
};
