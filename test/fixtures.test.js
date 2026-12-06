"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseQualificationRow } = require("../ingest/parse.js");

const FIXTURES_DIR = path.join(__dirname, "fixtures");

describe("india-nsqf cell-reference fixture parser", () => {
  it("maps exact Excel column letters A..R even when intermediate cells are omitted", () => {
    const raw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, "nsqf-sample-rows.json"), "utf8"));
    const rows = raw.map(parseQualificationRow);
    assert.ok(rows.length >= 3, "expected 3 real qualification fixtures");

    const r1 = rows.find((r) => r.code === "2020/HYC/HSSCI/3770");
    assert.ok(r1, "2020/HYC/HSSCI/3770 missing");
    assert.equal(r1.sector, "Hydrocarbon");
    assert.equal(r1.level, "Level 3");
    assert.equal(r1.max_notional_hours, 330);
    assert.ok(r1.training_delivery_hours && Number(r1.training_delivery_hours.Theory) === 90);

    const sparse = parseQualificationRow({
      A: "99",
      B: "Sparse Qualification",
      C: "2024/TEST/0001",
      E: "IT-ITeS",
      F: "Level 5",
      G: "420 Hours",
    });
    assert.equal(sparse.description, null);
    assert.equal(sparse.sector, "IT-ITeS");
    assert.equal(sparse.max_notional_hours, 420);
  });
});
