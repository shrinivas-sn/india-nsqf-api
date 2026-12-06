'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../src/app');
const { ATTRIBUTION } = require('../src/nsqf-service');

const readData = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', name), 'utf8'));

function listen(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function getJson(baseUrl, path) {
  const res = await fetch(`${baseUrl}${path}`);
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test('known-truth NSQF qualifications: 3770, 3769, and 3612 by code and slug', async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  const { server, url } = await listen(app);
  try {
    const q3770 = await getJson(url, '/v1/qualifications/by-code?code=2020/HYC/HSSCI/3770');
    assert.equal(q3770.status, 200);
    assert.equal(q3770.body.success, true);
    assert.equal(q3770.body.data.slug, '2020-hyc-hssci-3770');
    assert.equal(q3770.body.data.level, 'Level 3');
    assert.equal(q3770.body.meta.attribution, ATTRIBUTION);

    const q3769 = await getJson(url, '/v1/qualifications/2020-hyc-hssci-3769');
    assert.equal(q3769.status, 200);
    assert.equal(q3769.body.data.code, '2020/HYC/HSSCI/3769');
    assert.equal(q3769.body.data.level, 'Level 4');

    const q3612 = await getJson(url, '/v1/qualifications/2020-hyc-hssci-3612');
    assert.equal(q3612.status, 200);
    assert.equal(q3612.body.data.code, '2020/HYC/HSSCI/3612');
    assert.equal(q3612.body.data.min_notional_hours, 240);

    // Codes, titles and levels as printed in NCVET's 45th NSQC agenda (ncvet.gov.in).
    for (const [code, title, level] of [
      ['QG-3.5-EH-01401-2023-V1-NTTF', 'Assistant Technician Electronics Assembly', 'Level 3.5'],
      ['QG-04-EH-01402-2023-V1-NTTF', 'Technician Electronics and Instrumentation', 'Level 4'],
    ]) {
      const { data } = (await getJson(url, `/v1/qualifications/by-code?code=${code}`)).body;
      assert.equal(data.title, title);
      assert.equal(data.level, level);
    }
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('filtering, sectors, levels, active/expired status, and CORS *', async () => {
  const refMs = Date.UTC(2026, 0, 1);
  const { app } = createApp({ rateLimit: false, quiet: true, nowMs: () => refMs });
  const { server, url } = await listen(app);
  try {
    const health = await getJson(url, '/health');
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('access-control-allow-origin'), '*');
    assert.equal(health.body.meta.latest_fetched_at, readData('meta.json').fetched_at);
    assert.equal(health.body.data.counts.qualifications, readData('qualifications.json').length);

    const filtered = await getJson(url, '/v1/qualifications?sector=Hydrocarbon&level=3&status=expired&limit=5');
    assert.equal(filtered.status, 200);
    assert.ok(filtered.body.data.length >= 1);
    assert.ok(filtered.body.data.every((x) => x.level === 'Level 3'));

    const active = await getJson(url, '/v1/qualifications?status=active&limit=5');
    assert.equal(active.status, 200);
    assert.equal(active.body.data.length, 5);

    const officeLigature = await getJson(url, '/v1/qualifications?sector=Office&limit=5');
    assert.equal(officeLigature.status, 200);
    assert.ok(officeLigature.body.meta.total_matched >= 50);

    const sectors = await getJson(url, '/v1/sectors');
    assert.equal(sectors.status, 200);
    assert.equal(sectors.body.data.length, readData('sectors.json').length);

    const levels = await getJson(url, '/v1/levels');
    assert.equal(levels.status, 200);
    assert.equal(levels.body.data.length, readData('levels.json').length);

    const meta = await getJson(url, '/v1/meta');
    assert.equal(meta.status, 200);
    assert.equal(meta.body.data.counts.sectors, readData('sectors.json').length);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('validation returns 400 on bad level/status/limit/hostile params, 404 on unknown slug/code, and 429 on rate limit', async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  const { server, url } = await listen(app);
  try {
    for (const bad of [
      '/v1/qualifications?limit=101',
      '/v1/qualifications?limit=0',
      '/v1/qualifications?sector[a]=b',
      '/v1/qualifications/by-code',
      '/v1/qualifications/%',
    ]) {
      const res = await getJson(url, bad);
      assert.equal(res.status, 400, bad);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'INVALID_PARAM');
    }

    for (const [path404, code] of [
      ['/v1/qualifications?level=invalid', 'UNKNOWN_LEVEL'],
      ['/v1/qualifications?level=99', 'UNKNOWN_LEVEL'],
      ['/v1/qualifications?status=archived', 'UNKNOWN_STATUS'],
      ['/v1/qualifications?sector=Astrology', 'UNKNOWN_SECTOR'],
    ]) {
      const res = await getJson(url, path404);
      assert.equal(res.status, 404, path404);
      assert.equal(res.body.error.code, code);
      assert.match(res.body.error.message, /Valid values: /);
    }

    const notFoundCode = await getJson(url, '/v1/qualifications/by-code?code=NOPE/0000');
    assert.equal(notFoundCode.status, 404);
    assert.equal(notFoundCode.body.error.code, 'NOT_FOUND');

    const notFoundSlug = await getJson(url, '/v1/qualifications/does-not-exist');
    assert.equal(notFoundSlug.status, 404);
    assert.equal(notFoundSlug.body.error.code, 'NOT_FOUND');
  } finally {
    await new Promise((r) => server.close(r));
  }

  const rlApp = createApp({ rateLimitMax: 1, quiet: true }).app;
  const rl = await listen(rlApp);
  try {
    const first = await getJson(rl.url, '/v1/levels');
    assert.equal(first.status, 200);
    const second = await getJson(rl.url, '/v1/levels');
    assert.equal(second.status, 429);
    assert.equal(second.body.error.code, 'RATE_LIMITED');
  } finally {
    await new Promise((r) => rl.server.close(r));
  }
});
