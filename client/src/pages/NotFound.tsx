import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePageTitle } from '../lib/usePageTitle';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <section className="lost" aria-labelledby="lost-title">
      <div className="wrap lost__inner">
        <p className="lost__code" aria-hidden="true">
          404
        </p>
        <div>
          <h1 id="lost-title">This room isn’t on any trail.</h1>
          <p>The link is old or mistyped, or the page has moved. Start again from the home page or pick a museum.</p>
          <div className="form-actions" style={{ marginTop: 'var(--s-6)' }}>
            <Link to="/" className="btn">
              Back to home
            </Link>
            <Link to="/museums" className="text-link">
              Browse museums <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
