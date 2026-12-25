"use strict";

const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");
const { parseXlsxRows, parseQualificationRow } = require("./parse.js");

const SEARCH_URL = "https://nqr.gov.in/qualifications-search";
const DOWNLOAD_URL = "https://nqr.gov.in/downloadSummaryFile";
const DATA_DIR = path.join(__dirname, "..", "data");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const RETRYABLE_CODES = new Set(["ECONNRESET", "ETIMEDOUT", "ENOTFOUND"]);
const RETRYABLE_STATUSES = new Set([419, 429, 500, 502, 503, 504]);

function isRetryableError(err) {
  if (!err) return false;
  if (typeof err.status === "number" && RETRYABLE_STATUSES.has(err.status)) return true;
  if (err.code && RETRYABLE_CODES.has(err.code)) return true;
  if (typeof err.message === "string" && err.message.startsWith("Timeout requesting ")) return true;
  return false;
}

function httpRequest(url, options, body = null, transport = https.request) {
  return new Promise((resolve, reject) => {
    const req = transport(url, { family: 4, timeout: 90000, ...options }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("timeout", () => req.destroy(new Error(`Timeout requesting ${url}`)));
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

const OUTAGE_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

/** An unreachable NQR is not our failure while the published data is still recent. */
function isToleratedOutage(err, fetchedAt, now = Date.now()) {
  return isRetryableError(err) && now - Date.parse(fetchedAt) < OUTAGE_GRACE_MS;
}

async function fetchSummaryXlsx(opts = {}) {
  const {
    retries = 3,
    waits = [15000, 45000],
    sleep: sleepFn = sleep,
    transport = https.request,
  } = typeof opts === "number" ? { retries: opts } : opts;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const pageRes = await httpRequest(
        SEARCH_URL,
        {
          method: "GET",
          headers: { "User-Agent": "india-nsqf-api/0.1" },
        },
        null,
        transport
      );
      if (pageRes.status < 200 || pageRes.status >= 300) {
        const err = new Error(`HTTP ${pageRes.status} loading NQR search page`);
        err.status = pageRes.status;
        throw err;
      }
      const html = pageRes.body.toString("utf8");
      const tokenMatch =
        /<meta\s+name=["']csrf-token["']\s+content=["']([^"']+)["']/i.exec(html) ||
        /name=["']_token["'][^>]*value=["']([^"']+)["']/i.exec(html);
      const qIdsMatch =
        /name=["']qualificationids["'][^>]*value=["']([^"']+)["']/i.exec(html) ||
        /value=["']([\d,]+)["'][^>]*name=["']qualificationids["']/i.exec(html);
      const rawCookies = Array.isArray(pageRes.headers["set-cookie"]) ? pageRes.headers["set-cookie"] : [];
      const cookieHeader = rawCookies.map((c) => c.split(";")[0]).filter(Boolean).join("; ");
      const params = new URLSearchParams();
      if (tokenMatch) params.set("_token", tokenMatch[1]);
      if (qIdsMatch) params.set("qualificationids", qIdsMatch[1]);
      const formBody = params.toString();

      const dlRes = await httpRequest(
        DOWNLOAD_URL,
        {
          method: "POST",
          headers: {
            "User-Agent": "india-nsqf-api/0.1",
            "Content-Type": "application/x-www-form-urlencoded",
            "Content-Length": String(Buffer.byteLength(formBody)),
            ...(cookieHeader ? { Cookie: cookieHeader } : {}),
            ...(tokenMatch ? { "X-CSRF-TOKEN": tokenMatch[1] } : {}),
            Referer: SEARCH_URL,
          },
        },
        formBody,
        transport
      );
      if (dlRes.status >= 200 && dlRes.status < 300) return dlRes.body;
      const err = new Error(`HTTP ${dlRes.status} downloading NQR summary`);
      err.status = dlRes.status;
      throw err;
    } catch (err) {
      if (attempt === retries || !isRetryableError(err)) throw err;
    }
    const waitMs = waits[attempt - 1] ?? waits[waits.length - 1];
    await sleepFn(waitMs);
  }
}

function assertCountWithinDropLimit(prevCount, nextCount, label) {
  if (prevCount > 0 && nextCount < prevCount * 0.9) {
    throw new Error(`${label} count drop > 10% (${prevCount} -> ${nextCount}); refusing write`);
  }
}

function buildDatasets(rawColRows, fetchedAt = new Date().toISOString()) {
  const qualifications = rawColRows.map(parseQualificationRow).filter((r) => r.code && r.title);
  // NQR can publish two qualifications under one code; keep each reachable by its own slug.
  const slugCounts = new Map();
  for (const q of qualifications) {
    const n = (slugCounts.get(q.slug) || 0) + 1;
    slugCounts.set(q.slug, n);
    if (n > 1) q.slug = `${q.slug}-${n}`;
  }
  const sectorMap = new Map();
  const levelMap = new Map();
  for (const q of qualifications) {
    const sec = q.sector || "Unspecified";
    sectorMap.set(sec, (sectorMap.get(sec) || 0) + 1);
    const lvl = q.level || "Unspecified";
    levelMap.set(lvl, (levelMap.get(lvl) || 0) + 1);
  }
  const sectors = [...sectorMap.entries()].map(([sector, count]) => ({ sector, count })).sort((a, b) => b.count - a.count);
  const levels = [...levelMap.entries()].map(([level, count]) => ({ level, count })).sort((a, b) => a.level.localeCompare(b.level));

  return {
    qualifications,
    sectors,
    levels,
    meta: {
      source: "National Council for Vocational Education and Training (NCVET) — National Qualifications Register",
      attribution: "Data: National Qualifications Register (NQR), NCVET, Ministry of Skill Development and Entrepreneurship, nqr.gov.in.",
      source_url: "https://nqr.gov.in/qualifications-search",
      fetched_at: fetchedAt,
      counts: {
        qualifications: qualifications.length,
        sectors: sectors.length,
        levels: levels.length,
      },
    },
  };
}

/** True when every data file already holds this content, so a refresh with no news leaves no commit. */
function isUnchanged(outDir, files) {
  return Object.entries(files).every(([name, text]) => {
    const p = path.join(outDir, name);
    return fs.existsSync(p) && fs.readFileSync(p, "utf8").replaceAll("\r\n", "\n") === text;
  });
}

async function run({ outDir = DATA_DIR } = {}) {
  const xlsxBuf = await fetchSummaryXlsx();
  const sheetRows = parseXlsxRows(xlsxBuf).filter((r) => r.rowNum >= 4 && r.cols.C).map((r) => r.cols);
  const next = buildDatasets(sheetRows);

  const metaPath = path.join(outDir, "meta.json");
  if (fs.existsSync(metaPath)) {
    const prev = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    assertCountWithinDropLimit(prev.counts?.qualifications || 0, next.qualifications.length, "qualifications");
  }

  fs.mkdirSync(outDir, { recursive: true });
  const files = {
    "qualifications.json": `${JSON.stringify(next.qualifications)}\n`,
    "sectors.json": `${JSON.stringify(next.sectors, null, 2)}\n`,
    "levels.json": `${JSON.stringify(next.levels, null, 2)}\n`,
  };
  if (fs.existsSync(metaPath) && isUnchanged(outDir, files)) {
    next.meta.fetched_at = JSON.parse(fs.readFileSync(metaPath, "utf8")).fetched_at;
  }
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(outDir, name), text);
  fs.writeFileSync(metaPath, `${JSON.stringify(next.meta, null, 2)}\n`);
  console.log(`qualifications=${next.qualifications.length} sectors=${next.sectors.length}`);
  return next;
}

if (require.main === module) {
  run().catch((err) => {
    console.error(err);
    const metaPath = path.join(DATA_DIR, "meta.json");
    const fetchedAt = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")).fetched_at : undefined;
    if (isToleratedOutage(err, fetchedAt)) {
      console.log(`::warning::NQR unreachable; keeping data from ${fetchedAt}`);
      return;
    }
    process.exit(1);
  });
}

module.exports = { run, isUnchanged, buildDatasets, assertCountWithinDropLimit, fetchSummaryXlsx, httpRequest, isRetryableError, isToleratedOutage };
