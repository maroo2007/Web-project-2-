export function AuthArt({ src, quote, source }: { src: string; quote: string; source: string }) {
  return (
    <figure className="auth__art" aria-hidden="true" style={{ margin: 0 }}>
      <img src={src} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
      <figcaption>
        “{quote}”<span>{source}</span>
      </figcaption>
    </figure>
  );
}
