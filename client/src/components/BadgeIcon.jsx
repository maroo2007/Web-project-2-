// Badge emblems drawn as gold line marks in one stroke weight.
const PATHS = {
  first_discovery: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  sharp_eye: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6zM12 18v3M8 21l1.5-3M16 21l-1.5-3',
  unaided: 'M12 2v6M12 22v-6M5 12H2M22 12h-3M12 16a4 4 0 100-8 4 4 0 000 8z',
  trail_complete: 'M9 3h6M10 3v4l-4 13h12L14 7V3M8 14h8',
};

export function BadgeIcon({ code, size = 40 }) {
  return (
    <svg className="badge-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />
      <path d={PATHS[code]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" transform="translate(2.4 2.4) scale(0.8)" />
    </svg>
  );
}
