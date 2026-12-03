// The MuseQuest mark: a scarab drawn as a single gold line, with a faience sun.
export function ScarabMark({ className, title }) {
  return (
    <svg className={className} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-hidden={title ? undefined : 'true'} aria-label={title}>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="32" cy="38" rx="11" ry="14" />
        <path d="M32 24v28M24.5 19.5c2.5-4.2 12.5-4.2 15 0M21.5 31l-8.5-4.5M42.5 31l8.5-4.5M21.5 41l-8.5 3.5M42.5 41l8.5 3.5M23 50l-5 6M41 50l5 6" />
      </g>
      <circle cx="32" cy="12" r="4.5" fill="var(--faience-400)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <ScarabMark className="wordmark-mark" />
      <span>
        Muse<span className="wordmark-q">Quest</span>
      </span>
    </span>
  );
}
