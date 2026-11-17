import styles from './InterviewSceneFallback.module.css';

/**
 * Static SVG version of the Interview Workspace.
 * Shown while the 3D code loads, on phones, when WebGL is unavailable,
 * or if the 3D scene fails. Same composition and colours as InterviewScene.
 */
export default function InterviewSceneFallback() {
  return (
    <div className={styles.fallback} aria-hidden="true">
      <svg viewBox="0 0 600 230" className={styles.svg}>
        {/* floor */}
        <ellipse cx="300" cy="206" rx="210" ry="16" fill="#e3f1fc" />
        <ellipse cx="300" cy="206" rx="140" ry="8" fill="#0b5566" opacity="0.08" />

        {/* desk */}
        <rect x="180" y="128" width="250" height="9" rx="4" fill="#ffffff" stroke="#d9ecf6" />
        <rect x="190" y="137" width="7" height="68" rx="3" fill="#e9f5fd" />
        <rect x="413" y="137" width="7" height="68" rx="3" fill="#e9f5fd" />

        {/* plant */}
        <rect x="196" y="110" width="16" height="18" rx="4" fill="#ffffff" stroke="#d9ecf6" />
        <path d="M204 110c-8-14-2-22 0-24 2 2 8 10 0 24zm0 0c-12-6-14-14-13-16 3 0 12 3 13 16zm0 0c4-12 12-14 14-13-1 3-4 11-14 13z" fill="#16bfae" />

        {/* laptop */}
        <path d="M270 128h120l-6 -6h-108z" fill="#dfeef6" />
        <rect x="276" y="62" width="108" height="62" rx="5" fill="#dfeef6" />
        <rect x="281" y="67" width="98" height="52" rx="2" fill="#f7fcff" />
        <rect x="281" y="67" width="98" height="6" fill="#087f91" />
        <rect x="285" y="77" width="44" height="32" rx="2" fill="#d9f4f7" />
        <circle cx="307" cy="87" r="5" fill="#087f91" />
        <path d="M297 104a10 10 0 0 1 20 0z" fill="#087f91" />
        <rect x="334" y="77" width="40" height="12" rx="2" fill="#e3f1fc" />
        <rect x="337" y="80" width="28" height="2.5" rx="1" fill="#087f91" />
        <rect x="337" y="84.5" width="20" height="2.5" rx="1" fill="#5fb8f0" />
        <rect x="334" y="93" width="38" height="2.5" rx="1" fill="#daeaf3" />
        <rect x="334" y="98" width="32" height="2.5" rx="1" fill="#daeaf3" />
        <circle cx="323" cy="114" r="2.5" fill="#e0625a" />
        <circle cx="331" cy="114" r="2.5" fill="#087f91" />

        {/* microphone */}
        <rect x="402" y="125" width="18" height="3" rx="1.5" fill="#123e55" />
        <rect x="410" y="104" width="2" height="22" fill="#123e55" />
        <rect x="405" y="94" width="12" height="16" rx="6" fill="#e9f5fd" stroke="#087f91" strokeWidth="2" />

        {/* chair + candidate (seen from behind, left of the laptop so the screen stays visible) */}
        <g transform="translate(-62 0)">
        <rect x="296" y="152" width="58" height="8" rx="4" fill="#087f91" />
        <rect x="322" y="160" width="5" height="38" fill="#9fb6c3" />
        <ellipse cx="324" cy="200" rx="26" ry="4" fill="#0b5566" />
        <path d="M300 152c0-30 8-46 25-46s25 16 25 46z" fill="#087f91" />
        {/* back of the head: neck, ears and hair */}
        <rect x="320" y="104" width="10" height="8" rx="3" fill="#e2a77f" />
        <circle cx="310.5" cy="98" r="3.5" fill="#e2a77f" />
        <circle cx="339.5" cy="98" r="3.5" fill="#e2a77f" />
        <circle cx="325" cy="95" r="15" fill="#2b2f3a" />
        <rect x="292" y="140" width="66" height="22" rx="10" fill="#087f91" opacity="0.9" />
        </g>

        {/* briefcase */}
        <rect x="206" y="176" width="40" height="28" rx="5" fill="#0b5566" />
        <path d="M220 176v-5a6 6 0 0 1 12 0v5" stroke="#123e55" strokeWidth="3" fill="none" />
        <rect x="206" y="186" width="40" height="2" fill="#087f91" />

        {/* floating resume */}
        <g transform="rotate(-6 120 90)">
          <rect x="88" y="34" width="66" height="90" rx="6" fill="#fbfeff" stroke="#d9ecf6" />
          <rect x="88" y="34" width="66" height="5" rx="2" fill="#087f91" />
          <circle cx="104" cy="54" r="8" fill="#d9f4f7" />
          <circle cx="104" cy="53" r="3.5" fill="#087f91" />
          <rect x="116" y="49" width="30" height="4" rx="2" fill="#123e55" />
          <rect x="116" y="56" width="20" height="3" rx="1.5" fill="#5fb8f0" />
          {[70, 78, 86, 94, 102].map((y, i) => (
            <rect key={y} x="96" y={y} width={[48, 40, 46, 36, 44][i]} height="3" rx="1.5" fill="#daeaf3" />
          ))}
          <rect x="96" y="110" width="14" height="6" rx="3" fill="#d9f4f7" />
          <rect x="114" y="110" width="14" height="6" rx="3" fill="#d9f4f7" />
        </g>

        {/* career progress card */}
        <rect x="186" y="18" width="62" height="46" rx="6" fill="#ffffff" stroke="#d9ecf6" />
        <rect x="198" y="46" width="9" height="10" rx="2" fill="#5fb8f0" />
        <rect x="212" y="38" width="9" height="18" rx="2" fill="#35c6d6" />
        <rect x="226" y="30" width="9" height="26" rx="2" fill="#087f91" />
        <path d="M232 22l8 0 0 8" stroke="#16bfae" strokeWidth="2.5" fill="none" strokeLinecap="round" />

        {/* question bubble */}
        <rect x="448" y="20" width="52" height="44" rx="8" fill="#087f91" />
        <path d="M458 64l4 9 8-9z" fill="#087f91" />
        <path d="M467 35a7 7 0 1 1 9 7c-2 1-2 3-2 5" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <circle cx="474" cy="54" r="2.5" fill="#fff" />

        {/* job offer card */}
        <rect x="462" y="92" width="74" height="40" rx="6" fill="#ffffff" stroke="#d9ecf6" />
        <rect x="470" y="106" width="16" height="12" rx="2" fill="#087f91" />
        <path d="M474 106v-3h8v3" stroke="#087f91" strokeWidth="2" fill="none" />
        <rect x="492" y="104" width="30" height="4" rx="2" fill="#123e55" />
        <rect x="492" y="112" width="22" height="3" rx="1.5" fill="#daeaf3" />
        <circle cx="532" cy="94" r="8" fill="#16bfae" />
        <path d="M528.5 94l2.5 2.5 4.5-5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}
