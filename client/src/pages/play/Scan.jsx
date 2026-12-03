import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, CameraOff, Lock, CheckCircle2, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api.js';
import { rules } from '../../lib/validators.js';

// Pull an artifact code out of whatever the QR contains: a MuseQuest URL
// (…/play/scan?code=NVM-001) or the bare code.
export function parseCode(text) {
  const raw = String(text || '').trim();
  try {
    const url = new URL(raw);
    return (url.searchParams.get('code') || '').toUpperCase();
  } catch {
    return raw.toUpperCase();
  }
}

const STATUS = { open: 'Ready to solve', done: 'Solved', locked: 'Locked: finish the earlier steps first' };

export default function Scan() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState('off'); // off | starting | on | blocked
  const scanner = useRef(null);

  async function lookup(raw, source) {
    const c = parseCode(raw);
    const problem = rules.artifactCode(c);
    if (problem) {
      setCodeError(problem);
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const data = await api.post('/play/scan', { code: c, source });
      const open = data.challenges.filter((x) => x.status === 'open');
      // One open riddle: go straight to it, as a visitor standing at the object expects.
      if (open.length === 1 && data.challenges.length === 1) navigate(`/play/challenges/${open[0].id}`, { state: { artifact: data.artifact } });
      else setResult(data);
    } catch (err) {
      setError(err.status === 404 ? 'That code is not part of any MuseQuest trail. Check the label beside the artifact.' : err.message);
    } finally {
      setBusy(false);
    }
  }

  // A QR printed by MuseQuest opens /play/scan?code=…; treat that as a real scan.
  useEffect(() => {
    const c = params.get('code');
    if (c) lookup(c, 'qr');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startCamera() {
    setCamera('starting');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      scanner.current = new Html5Qrcode('qr-reader', { verbose: false });
      await scanner.current.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (text) => {
          stopCamera();
          lookup(text, 'qr');
        },
        () => {},
      );
      setCamera('on');
    } catch {
      setCamera('blocked');
    }
  }

  function stopCamera() {
    const s = scanner.current;
    scanner.current = null;
    if (s) s.stop().then(() => s.clear()).catch(() => {});
    setCamera('off');
  }

  useEffect(() => () => scanner.current?.stop().catch(() => {}), []);

  return (
    <div className="container scan-page">
      <header className="page-head">
        <h1>Scan an artifact</h1>
        <p className="muted measure">Find the MuseQuest code beside the object. Scanning it with the camera earns a bonus; typing it works too.</p>
      </header>

      <div className="scan-grid">
        <section className="panel" aria-labelledby="cam-title">
          <h2 id="cam-title" className="h3">Camera</h2>
          <div id="qr-reader" className={`qr-reader ${camera === 'on' ? 'is-on' : ''}`} />
          {camera === 'blocked' && <p className="form-error" role="alert">The camera is blocked or unavailable. Allow camera access in your browser, or type the code instead.</p>}
          {camera === 'on' || camera === 'starting' ? (
            <button type="button" className="btn btn-secondary" onClick={stopCamera}>
              <CameraOff aria-hidden="true" /> Stop camera
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={startCamera}>
              <Camera aria-hidden="true" /> Start camera
            </button>
          )}
        </section>

        <section className="panel" aria-labelledby="code-title">
          <h2 id="code-title" className="h3">Type the code</h2>
          <form
            className="stack"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              lookup(code, 'code');
            }}
          >
            <div className="field">
              <label htmlFor="code">Artifact code</label>
              <input
                id="code"
                className="input code-input"
                value={code}
                placeholder="NVM-001"
                autoCapitalize="characters"
                autoComplete="off"
                aria-invalid={codeError ? 'true' : undefined}
                aria-describedby={codeError ? 'code-error' : 'code-help'}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setCodeError(e.target.value ? rules.artifactCode(e.target.value) : null);
                }}
              />
              {codeError ? <span id="code-error" className="error" role="alert">{codeError}</span> : <span id="code-help" className="help">Printed under the QR square.</span>}
            </div>
            <button type="submit" className="btn btn-secondary" disabled={busy || !code}>
              {busy ? 'Looking it up…' : 'Open'}
            </button>
          </form>
        </section>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {result && (
        <section className="panel scan-result" aria-live="polite" aria-labelledby="found-title">
          <p className="muted">{result.artifact.museumName} · {result.artifact.gallery}</p>
          <h2 id="found-title">{result.artifact.name}</h2>
          {result.artifact.imageUrl && <img src={result.artifact.imageUrl} alt={result.artifact.name} className="artifact-photo" />}
          <p className="measure">{result.artifact.description}</p>
          {result.challenges.length === 0 ? (
            <p className="muted">This artifact is not on a trail right now.</p>
          ) : (
            <ul className="found-list">
              {result.challenges.map((c) => (
                <li key={c.id} className={`st-${c.status}`}>
                  {c.status === 'locked' ? <Lock aria-hidden="true" /> : c.status === 'done' ? <CheckCircle2 aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                  <span>
                    <strong>{c.questTitle}</strong>
                    <span className="muted"> · {STATUS[c.status]}</span>
                  </span>
                  {c.status === 'open' && (
                    <Link className="btn btn-primary btn-sm" to={`/play/challenges/${c.id}`}>
                      Solve
                    </Link>
                  )}
                  {c.status !== 'open' && (
                    <Link className="btn btn-ghost btn-sm" to={`/play/quests/${c.questId}`}>
                      View trail
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
