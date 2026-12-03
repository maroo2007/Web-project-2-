// Section navigation down the right edge: shows where you are and jumps on click.
export function SectionDots({ sections, active }) {
  return (
    <nav className="section-dots" aria-label="Page sections">
      <ol>
        {sections.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={i === active ? 'true' : undefined} className={i <= active ? 'passed' : undefined}>
              <span className="visually-hidden">{s.label}</span>
              <span className="section-dots-label" aria-hidden="true">
                {s.label}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
