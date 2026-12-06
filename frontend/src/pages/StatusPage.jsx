import React, { useEffect, useRef, useState } from 'react';
import JsonViewer from '../components/JsonViewer';
import { DISPLAY_UPDATED } from '../content/site';
import snapshot from '../generated/snapshot.json';

export default function StatusPage() {
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function runHealthCheck() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setChecking(true);
    try {
      const res = await fetch('/health', { signal: ctrl.signal });
      const data = await res.json();
      setHealth({ status: res.status, payload: data });
    } catch (err) {
      if (err.name !== 'AbortError') {
        setHealth({ status: 'error', payload: { message: err.message } });
      }
    } finally {
      if (abortRef.current === ctrl) setChecking(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>Dataset &amp; Service Status</h1>
        <p className="hero-lead">
          National Qualifications Register (NQR) dataset normalized from official NCVET exports and refreshed quarterly.
        </p>
        <p className="about-updated">{`Last updated: ${DISPLAY_UPDATED}`}</p>

        <div className="metric-grid">
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.qualifications.toLocaleString('en-IN')}</span>
            <span className="metric-label">Qualifications</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.sectors}</span>
            <span className="metric-label">Sectors</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.levels}</span>
            <span className="metric-label">NSQF Levels</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">100 / 15m</span>
            <span className="metric-label">IP Rate Limit</span>
          </div>
        </div>

        <div className="status-actions">
          <button type="button" className="btn-primary" onClick={runHealthCheck} disabled={checking}>
            {checking ? 'Checking /health...' : 'Check Live /health'}
          </button>
          <span className="mono">{`Snapshot fetched: ${snapshot.meta.fetched_at}`}</span>
        </div>

        {health ? (
          <div className="response-panel" aria-live="polite">
            <div className="response-head">
              <strong>Live /health response</strong>
              <span className="mono">{`HTTP ${health.status}`}</span>
            </div>
            <JsonViewer data={health.payload} />
          </div>
        ) : null}
      </section>
    </div>
  );
}
