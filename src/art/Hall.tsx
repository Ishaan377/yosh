import type { Morning } from '../core/morning.ts'

/** The hallway in the morning test. Small things change every day, as they do at home, so the one that matters has company. */
export function Hall({ day, morning }: { day: number; morning: Morning }) {
  const sky = ['#9bd3f2', '#c4d3de', '#8ec5ea', '#f4c98a'][day % 4]
  const pan = day % 3 !== 1, mug = day % 2 === 0, coat = ['#d9493f', '#2f7fb8', '#16233f'][day % 3]!
  const lit = morning.lamp === 'unsafe', running = morning.tap === 'unsafe', flame = morning.stove === 'unsafe', ajar = morning.door === 'unsafe'
  return (
    <svg viewBox="0 0 360 400" role="img" aria-label={`Hallway and kitchen, morning ${day + 1}`} className="hall">
      <rect width="360" height="400" fill="#dbe6ee" />
      <rect y="330" width="360" height="70" fill="#a9bac8" />
      <rect y="324" width="360" height="8" fill="#fff" />

      <rect x="22" y="40" width="104" height="92" rx="6" fill="#fff" />
      <rect x="30" y="48" width="88" height="76" fill={sky} />
      {day % 4 === 0 && <circle cx="96" cy="68" r="11" fill="var(--platform)" />}
      {day % 4 === 1 && <path d="M46 92a12 12 0 0 1 12 -14a15 15 0 0 1 28 4a10 10 0 0 1 4 19H54a9 9 0 0 1 -8 -9z" fill="#fff" />}
      {day % 4 === 2 && <path d="M44 68h22M58 82h26M84 66h18" stroke="#fff" strokeWidth="5" strokeLinecap="round" />}
      <path d="M74 48v76M30 86h88" stroke="#fff" strokeWidth="5" />

      <rect x="140" y="70" width="46" height="52" rx="5" fill="#fff" />
      <path d="M140 75a5 5 0 0 1 5 -5h36a5 5 0 0 1 5 5v11h-46z" fill="var(--stop)" />
      <text x="163" y="112" textAnchor="middle" fontSize="23" fontWeight="800" fill="var(--ink)">{day + 1}</text>

      <g transform="translate(8 0)">
      {lit && <path d="M196 86L150 226h112L244 86z" fill="#ffe08a" opacity="0.55" />}
      <path d="M220 0v56" stroke="var(--ink)" strokeWidth="4" />
      <circle cx="220" cy="88" r="9" fill={lit ? '#ffd23f' : '#c3cfd9'} />
      <path d="M204 54h32l14 32h-60z" fill="var(--ink)" />
      </g>

      <rect x="16" y="226" width="214" height="102" fill="#fff" />
      <path d="M88 226v102M158 226v102" stroke="#c3cfd9" strokeWidth="3" />
      <path d="M96 250h14M136 250h14M166 250h14" stroke="#8fa1b1" strokeWidth="5" strokeLinecap="round" />
      <rect x="8" y="216" width="230" height="12" rx="4" fill="var(--ink)" />

      <rect x="22" y="208" width="60" height="9" rx="3" fill="#5a6b7d" />
      <circle cx="40" cy="242" r="7" fill="#5a6b7d" /><circle cx="64" cy="242" r="7" fill="#5a6b7d" />
      <path d={flame ? 'M36 242h8M64 238v8' : 'M40 238v8M64 238v8'} stroke="#fff" strokeWidth="2.500" strokeLinecap="round" />
      {flame && <path d="M36 208q-4 -8 2 -13q5 5 3 13zM47 208q-4 -10 3 -16q6 6 3 16zM59 208q-4 -8 2 -13q5 5 3 13z" fill="#2a7de1" />}
      {pan && <><rect x="28" y={flame ? 178 : 194} width="46" height="14" rx="4" fill="#8fa1b1" /><path d={flame ? 'M74 183h20' : 'M74 199h20'} stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" /></>}

      {running && <rect x="133" y="180" width="6" height="38" rx="3" fill="#4fb0e8" />}
      <path d="M116 216v-34q0 -16 14 -16q10 0 10 14" fill="none" stroke="#7b8fa1" strokeWidth="7" strokeLinecap="round" />
      <path d={running ? 'M106 194l12 -8' : 'M104 200h13'} stroke="#7b8fa1" strokeWidth="6" strokeLinecap="round" />
      <path d="M112 216h52v-1h-52z" fill="#fff" />
      {mug && <><rect x="178" y="198" width="19" height="19" rx="4" fill={coat} /><path d="M197 202q9 0 7 7q-1 5 -7 4" fill="none" stroke={coat} strokeWidth="4" /></>}

      <rect x="256" y="112" width="92" height="218" fill="#fff" />
      {ajar ? (
        <><rect x="264" y="120" width="76" height="210" fill="var(--ink)" /><path d="M280 120h60v210l-60 0z" fill="#2f8f6b" /><path d="M264 120v210l16 0v-210z" fill="#8bd0f0" /></>
      ) : (
        <rect x="264" y="120" width="76" height="210" fill="#2f8f6b" />
      )}
      <rect x={ajar ? 290 : 276} y="138" width={ajar ? 40 : 52} height="62" rx="4" fill="#277a5b" />
      <rect x={ajar ? 290 : 276} y="216" width={ajar ? 40 : 52} height="92" rx="4" fill="#277a5b" />
      <circle cx={ajar ? 288 : 274} cy="232" r="5.500" fill="var(--platform)" />
      {day % 5 !== 3 && <><path d="M233 152h18l-6 62h-6z" fill={coat} /><path d="M242 212v8q0 7 -7 7" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" /></>}
      <circle cx="242" cy="149" r="4" fill="var(--ink)" />
    </svg>
  )
}
