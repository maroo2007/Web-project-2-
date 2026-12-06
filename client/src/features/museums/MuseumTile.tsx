import { Link } from 'react-router-dom';
import { MapPin, ArrowRight } from 'lucide-react';
import type { Museum } from '../../lib/types';
import { img } from '../../lib/format';

/** Artifact-on-black tile, after the museum's own collection pages. */
export function MuseumTile({ museum }: { museum: Museum }) {
  return (
    <article className="tile">
      <Link to={`/museums/${museum.slug}`} className="tile__link">
        <div className="tile__media">
          {museum.coverUrl ? (
            <img src={img(museum.coverUrl, 900)} alt="" loading="lazy" decoding="async" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
          ) : null}
        </div>
        <div className="tile__body">
          <h3>{museum.name}</h3>
          <p className="tile__meta">
            <MapPin aria-hidden="true" /> {museum.city}
            <span aria-hidden="true">·</span>
            {museum.questCount} {museum.questCount === 1 ? 'trail' : 'trails'}
            <span aria-hidden="true">·</span>
            {museum.artifactCount} objects
          </p>
          <span className="tile__cta">
            Discover <ArrowRight aria-hidden="true" />
          </span>
        </div>
      </Link>
    </article>
  );
}

export function MuseumTileSkeleton() {
  return (
    <div className="tile" aria-hidden="true">
      <div className="tile__media skeleton skeleton--night" />
      <div className="tile__body">
        <div className="skeleton skeleton--night" style={{ height: 24, width: '70%' }} />
        <div className="skeleton skeleton--night" style={{ height: 14, width: '50%', marginTop: 12 }} />
      </div>
    </div>
  );
}
