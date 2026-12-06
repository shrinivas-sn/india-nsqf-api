import React, { useEffect, useRef, useState } from 'react';
import CodeSnippet from '../components/CodeSnippet';
import CustomSelect from '../components/CustomSelect';
import JsonViewer from '../components/JsonViewer';
import snapshot from '../generated/snapshot.json';
import { useSiteOrigin } from '../lib/site';

const ENDPOINTS = [
  { value: '/v1/qualifications', label: 'GET /v1/qualifications' },
  { value: '/v1/qualifications/by-code', label: 'GET /v1/qualifications/by-code' },
  { value: '/v1/qualifications/2020-hyc-hssci-3770', label: 'GET /v1/qualifications/2020-hyc-hssci-3770' },
  { value: '/v1/sectors', label: 'GET /v1/sectors' },
  { value: '/v1/levels', label: 'GET /v1/levels' },
  { value: '/v1/meta', label: 'GET /v1/meta' },
  { value: '/health', label: 'GET /health' },
];

export default function PlaygroundPage() {
  const origin = useSiteOrigin();
  const [endpoint, setEndpoint] = useState('/v1/qualifications');
  const [qVal, setQVal] = useState('');
  const [sectorVal, setSectorVal] = useState('');
  const [levelVal, setLevelVal] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [codeVal, setCodeVal] = useState('2020/HYC/HSSCI/3770');
  const [limitVal, setLimitVal] = useState('5');
  const [statusCode, setStatusCode] = useState(null);
  const [responseBody, setResponseBody] = useState(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function buildPath() {
    if (endpoint === '/v1/qualifications') {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set('q', qVal.trim());
      if (sectorVal) params.set('sector', sectorVal);
      if (levelVal) params.set('level', levelVal);
      if (statusFilter) params.set('status', statusFilter);
      if (limitVal.trim()) params.set('limit', limitVal.trim());
      const qs = params.toString();
      return qs ? `${endpoint}?${qs}` : endpoint;
    }
    if (endpoint === '/v1/qualifications/by-code') {
      return `${endpoint}?code=${encodeURIComponent(codeVal.trim())}`;
    }
    return endpoint;
  }

  const requestPath = buildPath();

  async function executeQuery(e) {
    e?.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    try {
      const res = await fetch(requestPath, { signal: ctrl.signal });
      setStatusCode(res.status);
      setResponseBody(await res.json());
    } catch (err) {
      if (err.name !== 'AbortError') {
        setStatusCode(null);
        setResponseBody({ success: false, error: { code: 'NETWORK_ERROR', message: err.message } });
      }
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>Interactive API Playground</h1>
        <p className="hero-lead">
          Filter NSQF qualifications, look up slash-delimited codes, and browse NCVET sector and level counts live.
        </p>

        <form className="playground-form" onSubmit={executeQuery}>
          <CustomSelect
            id="pg-endpoint"
            label="Endpoint"
            value={endpoint}
            onChange={setEndpoint}
            options={ENDPOINTS}
            placeholder="Select endpoint"
          />

          {endpoint === '/v1/qualifications' ? (
            <>
              <div className="field-group">
                <label htmlFor="pg-q">Search (q)</label>
                <input
                  id="pg-q"
                  type="text"
                  placeholder="e.g. Pipeline"
                  value={qVal}
                  onChange={(e) => setQVal(e.target.value)}
                />
              </div>
              <CustomSelect
                id="pg-sector"
                label="Sector"
                value={sectorVal}
                onChange={setSectorVal}
                options={snapshot.sectors.map((s) => s.sector)}
                placeholder="Any sector"
              />
              <CustomSelect
                id="pg-level"
                label="NSQF Level"
                value={levelVal}
                onChange={setLevelVal}
                options={snapshot.levels.map((l) => l.level)}
                placeholder="Any level"
              />
              <CustomSelect
                id="pg-status"
                label="Validity Status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={['all', 'active', 'expired']}
                placeholder="Default (all)"
              />
              <div className="field-group">
                <label htmlFor="pg-limit">Limit</label>
                <input
                  id="pg-limit"
                  type="number"
                  min="1"
                  max="100"
                  value={limitVal}
                  onChange={(e) => setLimitVal(e.target.value)}
                />
              </div>
            </>
          ) : null}

          {endpoint === '/v1/qualifications/by-code' ? (
            <div className="field-group">
              <label htmlFor="pg-code">Qualification Code</label>
              <input id="pg-code" type="text" value={codeVal} onChange={(e) => setCodeVal(e.target.value)} />
            </div>
          ) : null}

          <div className="lookup-submit">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Sending...' : 'Send Request'}
            </button>
          </div>
        </form>

        <CodeSnippet language="bash" code={`curl -s "${origin}${requestPath}"`} />

        {responseBody ? (
          <div className="response-panel" aria-live="polite">
            <div className="response-head">
              <strong>Response</strong>
              {statusCode ? <span className="mono">{`HTTP ${statusCode}`}</span> : null}
            </div>
            <JsonViewer data={responseBody} />
          </div>
        ) : (
          <p className="section-sub">Click Send Request to inspect the live JSON response.</p>
        )}
      </section>
    </div>
  );
}
