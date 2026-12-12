import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CodeSnippet from '../components/CodeSnippet';
import CustomSelect from '../components/CustomSelect';
import StatusBadge from '../components/StatusBadge';
import snapshot from '../generated/snapshot.json';
import { useSiteOrigin } from '../lib/site';

export default function HomePage() {
  const origin = useSiteOrigin();
  const [queryText, setQueryText] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [items, setItems] = useState(snapshot.qualifications);
  const [totalMatched, setTotalMatched] = useState(snapshot.meta.counts.qualifications);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function runFilter(e) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (queryText.trim()) params.set('q', queryText.trim());
    if (sectorFilter) params.set('sector', sectorFilter);
    if (levelFilter) params.set('level', levelFilter);
    params.set('limit', '12');

    try {
      const res = await fetch(`/v1/qualifications?${params.toString()}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || `HTTP ${res.status}`);
      } else {
        setItems(json.data);
        setTotalMatched(json.meta?.total_matched ?? json.data.length);
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>NSQF Qualifications and Levels API (NCVET)</h1>
        <p className="hero-lead">
          Keyless JSON REST API serving {snapshot.meta.counts.qualifications.toLocaleString('en-IN')} NCVET National Skills Qualifications Framework records across {snapshot.meta.counts.sectors} sectors and {snapshot.meta.counts.levels} competency levels.
        </p>

        <div className="metric-grid">
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.qualifications.toLocaleString('en-IN')}</span>
            <span className="metric-label">Qualifications Indexed</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.sectors}</span>
            <span className="metric-label">Industry Sectors</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.levels}</span>
            <span className="metric-label">NSQF Levels (1–7)</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">100 / 15m</span>
            <span className="metric-label">Keyless IP Rate Limit</span>
          </div>
        </div>

        <div className="hero-actions">
          <Link to="/playground" className="btn-primary">
            Open Playground
          </Link>
          <Link to="/docs" className="btn-secondary">
            Read API Docs
          </Link>
        </div>
      </section>

      <section className="card">
        <h2>Qualifications Register</h2>
        <p className="section-sub">
          Filter NQR records live via <code>GET /v1/qualifications</code>. Showing up to 12 of {totalMatched.toLocaleString('en-IN')} matching records.
        </p>

        <form className="lookup-form" onSubmit={runFilter}>
          <div className="field-group">
            <label htmlFor="home-query">Code or Keyword</label>
            <input
              id="home-query"
              type="text"
              placeholder="e.g. Pipeline, 3770, Solar"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
            />
          </div>

          <CustomSelect
            id="home-sector"
            label="Sector"
            value={sectorFilter}
            onChange={setSectorFilter}
            options={snapshot.sectors.map((s) => s.sector)}
            placeholder="All sectors"
          />

          <CustomSelect
            id="home-level"
            label="NSQF Level"
            value={levelFilter}
            onChange={setLevelFilter}
            options={snapshot.levels.map((l) => l.level)}
            placeholder="All levels"
          />

          <div className="lookup-submit">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Searching...' : 'Filter Qualifications'}
            </button>
          </div>
        </form>

        {error ? (
          <p className="inline-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Qualification Title</th>
                <th>Sector</th>
                <th>Level</th>
                <th>Hours (Min–Max)</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5}>No qualifications matched those filters. Clear a field and try again.</td>
                </tr>
              ) : (
                items.slice(0, 12).map((q) => (
                  <tr key={q.slug}>
                    <td className="mono">{q.code}</td>
                    <td>{q.title}</td>
                    <td>{q.sector || '—'}</td>
                    <td>
                      <StatusBadge level={q.level} />
                    </td>
                    <td className="mono">
                      {q.min_notional_hours ?? '—'}–{q.max_notional_hours ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="split-grid">
        <div className="card">
          <h2>Top NCVET Sectors</h2>
          <p className="section-sub">
            Counts returned by <code>GET /v1/sectors</code>.
          </p>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sector</th>
                  <th>Qualifications</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.sectors.slice(0, 6).map((s) => (
                  <tr key={s.sector}>
                    <td>{s.sector}</td>
                    <td className="mono">{s.count.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2>Quickstart Request</h2>
          <p className="section-sub">
            Look up any qualification code without URL path escaping ambiguity via <code>by-code</code>.
          </p>
          <CodeSnippet language="bash" code={`curl -s "${origin}/v1/qualifications/by-code?code=2020/HYC/HSSCI/3770"`} />
          <p className="section-sub">
            Read <Link to="/guides/lookup-qualification-codes-and-slugs">code &amp; slug lookup guide</Link> or inspect <Link to="/status">dataset status</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
