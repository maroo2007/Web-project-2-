import { Printer } from 'lucide-react';
import type { Certificate as Cert } from '../lib/types';
import { fmtDate, fmtNum } from '../lib/format';
import { LogoMark } from './Logo';
import { BadgeSeal } from './BadgeSeal';

export function Certificate({ cert, onPrint = () => window.print() }: { cert: Cert; onPrint?: () => void }) {
  return (
    <article className="cert" aria-labelledby="cert-title">
      <div className="cert__frame">
        <header className="cert__head">
          <LogoMark size={34} />
          <span>MuseQuest certificate of completion</span>
          <span className="cert__code">{cert.code}</span>
        </header>
        <p className="cert__lead">This certifies that</p>
        <h2 id="cert-title" className="cert__name">
          {cert.visitorName}
        </h2>
        <p className="cert__lead">
          walked every step of <strong>{cert.questTitle}</strong> at {cert.museumName}, read {cert.stepCount} riddles and found every
          statue they described.
        </p>
        <div className="cert__foot">
          <BadgeSeal name={cert.badge.name} imageUrl={cert.badge.imageUrl} size={96} />
          <dl>
            <div>
              <dt>Issued</dt>
              <dd>{fmtDate(cert.issuedAt)}</dd>
            </div>
            <div>
              <dt>Points</dt>
              <dd>{fmtNum(cert.points)}</dd>
            </div>
            <div>
              <dt>Badge</dt>
              <dd>{cert.badge.name}</dd>
            </div>
          </dl>
        </div>
      </div>
      <button type="button" className="btn btn--night no-print" onClick={onPrint}>
        <Printer aria-hidden="true" /> Print certificate
      </button>
    </article>
  );
}
