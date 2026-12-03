import { useMuseum } from '../lib/museum.jsx';
import { EmptyState } from './States.jsx';

// Page header for staff screens with the museum switcher.
export function StaffHeader({ title, children }) {
  const { museums, museum, setMuseumId } = useMuseum();
  return (
    <header className="page-head staff-head">
      <div>
        <h1>{title}</h1>
        {museums.length > 1 ? (
          <div className="museum-switch">
            <label htmlFor="museum-switch">Museum</label>
            <select id="museum-switch" className="input" value={museum?.id ?? ''} onChange={(e) => setMuseumId(Number(e.target.value))}>
              {museums.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          museum && <p className="muted">{museum.name}</p>
        )}
      </div>
      {children && <div className="head-actions">{children}</div>}
    </header>
  );
}

export function NeedsMuseum({ children }) {
  const { museums, museum } = useMuseum();
  if (!museums.length) {
    return <EmptyState title="No museum assigned yet">Ask a platform administrator to add you to a museum's staff.</EmptyState>;
  }
  if (!museum) return null;
  return children(museum);
}
