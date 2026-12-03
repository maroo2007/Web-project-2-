import { Link } from 'react-router-dom';
import { ScarabMark } from '../components/Logo.jsx';

export default function NotFound() {
  return (
    <div className="container not-found">
      <ScarabMark className="nf-mark" />
      <h1>This chamber is empty.</h1>
      <p className="muted">The page you were looking for is not here. It may have moved, or the link is mistyped.</p>
      <Link className="btn btn-primary" to="/">
        Back to the start
      </Link>
    </div>
  );
}
