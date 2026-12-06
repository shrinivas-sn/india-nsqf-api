"use strict";

const zlib = require("node:zlib");

function decodeXmlEntities(s) {
  return String(s || "")
    .replaceAll("&amp;", "&")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", "\"")
    .replaceAll("&apos;", "'");
}

function parseHoursNumber(text) {
  const m = /(\d+(?:\.\d+)?)/.exec(String(text || ""));
  return m ? Number(m[1]) : null;
}

function parseDeliveryHours(raw) {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  const s = String(raw).trim();
  if (!s.startsWith("{")) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function slugifyCode(code) {
  return String(code || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseQualificationRow(cols) {
  const get = (k) => {
    const v = cols && cols[k] !== undefined && cols[k] !== null ? String(cols[k]).trim() : "";
    return v === "" || v === "N.A." ? null : v;
  };
  const code = get("C");
  const maxHours = parseHoursNumber(get("G"));
  const minHours = parseHoursNumber(get("H"));
  return {
    serial_no: cols && cols.A ? Number(cols.A) || null : null,
    slug: code ? slugifyCode(code) : null,
    code,
    title: get("B"),
    description: get("D"),
    sector: get("E"),
    level: get("F"),
    max_notional_hours: maxHours,
    min_notional_hours: minHours,
    // NQR publishes a few rows with the minimum above the maximum; kept as published and flagged.
    notional_hours_conflict: maxHours !== null && minHours !== null && minHours > maxHours,
    version: get("I"),
    originally_approved: get("J"),
    valid_till: get("K"),
    awarding_body: get("L"),
    certifying_bodies: get("M"),
    proposed_occupation: get("N"),
    progression_pathway: get("O"),
    qualification_type: get("P"),
    adopted_qualification: get("Q"),
    training_delivery_hours: parseDeliveryHours(cols && cols.R),
    source_url: "https://nqr.gov.in/qualifications-search",
    attribution: "Data: National Qualifications Register (NQR), NCVET, Ministry of Skill Development and Entrepreneurship, nqr.gov.in.",
  };
}

/** Minimal pure-Node ZIP entry reader for reading xl/sharedStrings.xml and xl/worksheets/sheet1.xml without external deps. */
function readZipEntries(buffer) {
  const eocdSig = 0x06054b50;
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65558); i -= 1) {
    if (buffer.readUInt32LE(i) === eocdSig) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error("Invalid XLSX/ZIP: missing EOCD");
  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  const entries = new Map();
  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i += 1) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(pos + 10);
    const compSize = buffer.readUInt32LE(pos + 20);
    const nameLen = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const commentLen = buffer.readUInt16LE(pos + 32);
    const localHeaderOffset = buffer.readUInt32LE(pos + 42);
    const name = buffer.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    const lNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compressed = buffer.subarray(dataStart, dataStart + compSize);
    const data = method === 8 ? zlib.inflateRawSync(compressed) : compressed;
    entries.set(name, data);
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function parseSharedStrings(xml) {
  const strings = [];
  for (const si of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    const parts = [];
    for (const t of si[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) {
      parts.push(decodeXmlEntities(t[1]));
    }
    strings.push(parts.join(""));
  }
  return strings;
}

function parseXlsxRows(xlsxBuffer) {
  const entries = readZipEntries(xlsxBuffer);
  const ssXml = entries.get("xl/sharedStrings.xml")?.toString("utf8") || "";
  const sheetXml = entries.get("xl/worksheets/sheet1.xml")?.toString("utf8");
  if (!sheetXml) throw new Error("XLSX missing xl/worksheets/sheet1.xml");
  const shared = parseSharedStrings(ssXml);
  const rows = [];
  for (const rowMatch of sheetXml.matchAll(/<row\b[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowNum = Number(rowMatch[1]);
    const cols = {};
    for (const cellMatch of rowMatch[2].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cellMatch[1];
      const refM = /\br="([A-Z]+)\d+"/.exec(attrs);
      if (!refM) continue;
      const col = refM[1];
      const tM = /\bt="([^"]+)"/.exec(attrs);
      const valM = /<v>([\s\S]*?)<\/v>/.exec(cellMatch[2]);
      let val = valM ? decodeXmlEntities(valM[1]) : "";
      if (tM && tM[1] === "s" && /^\d+$/.test(val)) {
        val = shared[Number(val)] ?? "";
      }
      cols[col] = val;
    }
    rows.push({ rowNum, cols });
  }
  return rows;
}

module.exports = { parseQualificationRow, parseXlsxRows, slugifyCode, parseDeliveryHours };
