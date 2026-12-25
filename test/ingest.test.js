"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { EventEmitter } = require("node:events");
const { isUnchanged, buildDatasets, assertCountWithinDropLimit, fetchSummaryXlsx, isToleratedOutage } = require("../ingest/run.js");

function makeFakeTransport(handler) {
  return (url, options, onRes) => {
    const req = new EventEmitter();
    req.write = () => {};
    req.destroy = (err) => {
      if (err) queueMicrotask(() => req.emit("error", err));
    };
    req.end = () => {
      queueMicrotask(() => handler(url, options, req, onRes));
    };
    return req;
  };
}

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

  it("flags rows NQR publishes with minimum hours above maximum hours", () => {
    const { qualifications } = buildDatasets([
      { B: "Odd", C: "X1", G: "510 Hours", H: "870 Hours" },
      { B: "Fine", C: "X2", G: "510 Hours", H: "510 Hours" },
    ]);
    assert.deepEqual(qualifications.map((q) => q.notional_hours_conflict), [true, false]);
    assert.equal(qualifications[0].min_notional_hours, 870);
  });

  it("serves no raw HTML entities in committed text", () => {
    const text = fs.readFileSync(path.join(__dirname, "..", "data", "qualifications.json"), "utf8");
    assert.doesNotMatch(text, /&#\d+;/);
  });

  it("throws and refuses write on >10% accidental count drop", () => {
    assert.throws(() => assertCountWithinDropLimit(2800, 2400, "qualifications"), /drop/i);
    assert.doesNotThrow(() => assertCountWithinDropLimit(2800, 2600, "qualifications"));
  });

  it("recognises a refresh that changed nothing", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "same-"));
    try {
      fs.writeFileSync(path.join(dir, "a.json"), "[1]\n");
      assert.equal(isUnchanged(dir, { "a.json": "[1]\n" }), true);
      assert.equal(isUnchanged(dir, { "a.json": "[2]\n" }), false);
      assert.equal(isUnchanged(dir, { "a.json": "[1]\n", "b.json": "[]\n" }), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("ingest retries a socket timeout then succeeds", async () => {
    const sleeps = [];
    const seenTimeouts = [];
    let searchCalls = 0;
    const expected = Buffer.from("xlsx-third-attempt");
    const transport = makeFakeTransport((url, options, req, onRes) => {
      seenTimeouts.push(options.timeout);
      if (url.includes("qualifications-search")) {
        searchCalls += 1;
        if (searchCalls <= 2) {
          req.emit("timeout");
          return;
        }
        const res = new EventEmitter();
        res.statusCode = 200;
        res.headers = { "set-cookie": ["laravel_session=abc; Path=/"] };
        onRes(res);
        res.emit("data", Buffer.from('<meta name="csrf-token" content="tok123"><input name="qualificationids" value="1,2">'));
        res.emit("end");
        return;
      }
      const res = new EventEmitter();
      res.statusCode = 200;
      res.headers = {};
      onRes(res);
      res.emit("data", expected);
      res.emit("end");
    });

    const result = await fetchSummaryXlsx({
      transport,
      sleep: async (ms) => sleeps.push(ms),
    });
    assert.deepEqual(result, expected);
    assert.deepEqual(sleeps, [15000, 45000]);
    assert.ok(seenTimeouts.every((t) => t === 90000));
  });

  it("ingest fails loudly after 3 timeouts", async () => {
    const sleeps = [];
    const transport = makeFakeTransport((_url, _options, req) => {
      req.emit("timeout");
    });
    await assert.rejects(
      () => fetchSummaryXlsx({ transport, sleep: async (ms) => sleeps.push(ms) }),
      (err) => err instanceof Error && err.message.startsWith("Timeout requesting ")
    );
    assert.deepEqual(sleeps, [15000, 45000]);
  });
});

describe("source outage tolerance", () => {
  const now = Date.parse("2026-12-25T00:00:00Z");
  const down = new Error("Timeout requesting https://nqr.gov.in/qualifications-search");

  it("tolerates an unreachable source while the data is under 30 days old", () => {
    assert.equal(isToleratedOutage(down, "2026-12-06T17:34:59.059Z", now), true);
  });

  it("fails once the data is 30 days old or has no date", () => {
    assert.equal(isToleratedOutage(down, "2026-11-25T00:00:00Z", now), false);
    assert.equal(isToleratedOutage(down, undefined, now), false);
  });

  it("never tolerates a fault that is not the source being unreachable", () => {
    assert.equal(isToleratedOutage(new Error("qualifications count drop > 10%"), "2026-12-24T00:00:00Z", now), false);
  });
});
