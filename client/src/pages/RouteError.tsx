import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';

/** Shown when a page fails while rendering. Kept free of app data so it can't fail itself. */
export function RouteError() {
  const error = useRouteError();
  useEffect(() => {
    document.title = 'Something went wrong · MuseQuest';
    console.warn(error);
  }, [error]);
  return (
    <main id="main" className="lost" aria-labelledby="crash-title">
      <div className="wrap lost__inner">
        <p className="lost__code" aria-hidden="true">
          !
        </p>
        <div>
          <h1 id="crash-title">This page tripped over something.</h1>
          <p>It isn't you. Reload to try again, or go back to the home page.</p>
          <div className="form-actions" style={{ marginTop: 'var(--s-6)' }}>
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Reload
            </button>
            <a href="/" className="text-link">
              Back to home
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
