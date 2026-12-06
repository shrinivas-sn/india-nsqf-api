"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildDatasets, assertCountWithinDropLimit } = require("../ingest/run.js");

const FIXTURES_DIR = path.join(__dirname, "fixtures");

describe("india-nsqf ingest pipeline", () => {
  it("normalises shifted-column fixtures and summarises sectors & levels", () => {
    const sampleRows = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, "nsqf-sample-rows.json"), "utf8"));
    const out = buildDatasets(sampleRows);
    assert.ok(out.qualifications.length >= 3);
    assert.ok(out.sectors.length >= 1);
    assert.ok(out.levels.length >= 2);
  });

  it("gives two qualifications that share one code separate slugs", () => {
    const row = { B: "First", C: "QG-04-ES-00913" };
    const out = buildDatasets([row, { ...row, B: "Second" }]);
    assert.deepEqual(out.qualifications.map((q) => q.slug), ["qg-04-es-00913", "qg-04-es-00913-2"]);
  });

  it("serves no raw HTML entities in committed text", () => {
    const text = fs.readFileSync(path.join(__dirname, "..", "data", "qualifications.json"), "utf8");
    assert.doesNotMatch(text, /&#\d+;/);
  });

  it("throws and refuses write on >10% accidental count drop", () => {
    assert.throws(() => assertCountWithinDropLimit(2800, 2400, "qualifications"), /drop/i);
    assert.doesNotThrow(() => assertCountWithinDropLimit(2800, 2600, "qualifications"));
  });
});
