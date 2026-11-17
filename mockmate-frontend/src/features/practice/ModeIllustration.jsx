/**
 * Minimal line illustrations for the three practice modes.
 * Pure SVG in brand colours — no image files needed.
 *
 * @param {'interview'|'group-discussion'|'quiz'} mode
 */
export default function ModeIllustration({ mode, className }) {
  const common = {
    viewBox: '0 0 200 140',
    fill: 'none',
    className,
    'aria-hidden': true,
  };

  if (mode === 'group-discussion') {
    return (
      <svg {...common}>
        <ellipse cx="100" cy="76" rx="52" ry="26" fill="#e9f5fd" stroke="#bcd7e6" strokeWidth="2" />
        <text x="100" y="81" textAnchor="middle" fontSize="11" fontWeight="700" fill="#087f91" fontFamily="Plus Jakarta Sans, sans-serif">
          TOPIC
        </text>
        {/* four seats */}
        <circle cx="100" cy="30" r="14" fill="#d8f5f1" stroke="#16bfae" strokeWidth="2" />
        <circle cx="34" cy="76" r="14" fill="#e3f1fc" stroke="#5fb8f0" strokeWidth="2" />
        <circle cx="166" cy="76" r="14" fill="#d9f4f7" stroke="#35c6d6" strokeWidth="2" />
        <circle cx="100" cy="122" r="14" fill="#087f91" />
        <path d="M94 122h12" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        {/* speech arcs */}
        <path d="M118 22c6 3 9 8 9 14" stroke="#16bfae" strokeWidth="2" strokeLinecap="round" />
        <path d="M124 15c9 5 14 13 14 22" stroke="#16bfae" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      </svg>
    );
  }

  if (mode === 'quiz') {
    return (
      <svg {...common}>
        <rect x="46" y="14" width="108" height="114" rx="10" fill="#fff" stroke="#bcd7e6" strokeWidth="2" />
        {[0, 1, 2, 3].map((row) => (
          <g key={row} transform={`translate(0 ${row * 24})`}>
            <rect x="60" y="30" width="14" height="14" rx="4" fill={row === 1 ? '#087f91' : '#e9f5fd'} stroke={row === 1 ? '#087f91' : '#bcd7e6'} strokeWidth="2" />
            {row === 1 && <path d="m63.5 37 2.5 2.5 4.5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            <rect x="82" y="34" width={row === 2 ? 42 : 58} height="6" rx="3" fill={row === 1 ? '#35c6d6' : '#daeaf3'} />
          </g>
        ))}
        <circle cx="152" cy="22" r="17" fill="#fff" stroke="#16bfae" strokeWidth="2" />
        <path d="M152 13v9l6 4" stroke="#16bfae" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // Default: interview — a camera frame with a person and a question bubble.
  return (
    <svg {...common}>
      <rect x="28" y="22" width="104" height="96" rx="12" fill="#e9f5fd" stroke="#bcd7e6" strokeWidth="2" />
      <circle cx="80" cy="62" r="16" fill="#fff" stroke="#087f91" strokeWidth="2.5" />
      <path d="M52 116c4-17 15-26 28-26s24 9 28 26" fill="#fff" stroke="#087f91" strokeWidth="2.5" />
      <circle cx="42" cy="34" r="4" fill="#c2413b" opacity="0.85" />
      <rect x="112" y="12" width="66" height="40" rx="10" fill="#087f91" />
      <path d="m126 52 4 10 8-10" fill="#087f91" />
      <rect x="122" y="24" width="44" height="5" rx="2.5" fill="#fff" opacity="0.9" />
      <rect x="122" y="35" width="30" height="5" rx="2.5" fill="#fff" opacity="0.55" />
      <g stroke="#35c6d6" strokeWidth="3" strokeLinecap="round">
        <path d="M146 92v12" /><path d="M154 86v24" /><path d="M162 94v8" /><path d="M170 89v18" />
      </g>
    </svg>
  );
}
