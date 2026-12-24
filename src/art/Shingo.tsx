/** Shingo the signal. "Shingo" sounds like the Japanese word for a railway signal. */
export type Pose = 'point' | 'call' | 'look' | 'stop' | 'salute' | 'wait'

const LAMP: Record<Pose, string> = { point: 'var(--go)', call: 'var(--go)', look: 'var(--caution)', stop: 'var(--stop)', salute: 'var(--go)', wait: 'var(--caution)' }

function Glove({ x, y, turn = 0, shape }: { x: number; y: number; turn?: number; shape: 'point' | 'palm' | 'fist' }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect x="-12" y="-7" width="24" height="14" rx="5" fill="var(--go-deep)" />
      {shape === 'point' && <path d="M-13 -4v-15q0 -7 6 -7V-52a6.500 6.500 0 0 1 13 0V-27q8 0 8 8v15z" fill="#fff" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />}
      {shape === 'palm' && <path d="M-14 -4v-34a5 5 0 0 1 10 0v-8a5 5 0 0 1 10 0v7a5 5 0 0 1 10 1v12l4 -5a5 5 0 0 1 8 6l-12 21z" fill="#fff" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />}
      {shape === 'fist' && <rect x="-14" y="-31" width="28" height="29" rx="11" fill="#fff" stroke="var(--ink)" strokeWidth="4" />}
    </g>
  )
}

const Arm = ({ d }: { d: string }) => <path d={d} fill="none" stroke="var(--ink)" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />

export function Shingo({ pose = 'point', className }: { pose?: Pose; className?: string }) {
  const lamp = LAMP[pose]
  return (
    <svg className={className} viewBox="0 0 260 300" aria-hidden="true" focusable="false">
      <g className="shingo-body">
        <path d="M93 250v26M137 250v26" stroke="var(--ink)" strokeWidth="17" strokeLinecap="round" />
        <path d="M72 290q0 -16 20 -16t20 16zM118 290q0 -16 20 -16t20 16z" fill="var(--stop)" />
        {pose === 'salute' ? <Arm d="M60 178q-22 8 -16 34" /> : <Arm d="M60 178q-26 14 -14 42" />}
        <Glove x={pose === 'salute' ? 44 : 46} y={pose === 'salute' ? 216 : 224} turn={172} shape="fist" />
        <rect x="55" y="92" width="120" height="166" rx="38" fill="var(--ink)" />
        <path d="M61 212h108v8q0 32 -32 32H93q-32 0 -32 -32z" fill="#fff" /><circle cx="115" cy="222" r="4.500" fill="var(--ink)" /><circle cx="115" cy="238" r="4.500" fill="var(--ink)" />
        <circle cx="115" cy="152" r="45" fill="#fff" />
        <circle cx="115" cy="152" r="37" fill={lamp} />
        {pose === 'stop' ? (
          <path d="M96 143h12M122 143h12" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" />
        ) : (
          <g className="shingo-eyes" fill="var(--ink)">
            <ellipse cx={pose === 'look' ? 108 : 103} cy="146" rx="5.500" ry="8" />
            <ellipse cx={pose === 'look' ? 132 : 127} cy="146" rx="5.500" ry="8" />
          </g>
        )}
        {pose === 'call' && <ellipse cx="115" cy="169" rx="8" ry="9" fill="var(--ink)" />}
        {pose === 'stop' && <path d="M106 170q9 -7 18 0" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />}
        {(pose === 'point' || pose === 'salute' || pose === 'wait') && <path d="M105 164q10 9 20 0" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />}
        {pose === 'look' && <circle cx="117" cy="169" r="4.500" fill="var(--ink)" />}
        <path d="M56 98q-2 -46 59 -46t59 46z" fill="var(--go-deep)" />
        <path d="M54 86h122v16H54z" fill="#fff" />
        <path d="M62 102h106q8 0 6 7q-3 9 -59 9t-59 -9q-2 -7 6 -7z" fill="var(--ink)" />
        <circle cx="115" cy="71" r="9" fill="#fff" />
      </g>
      <g className="shingo-arm">
        {(pose === 'point' || pose === 'call' || pose === 'look') && <><Arm d="M170 178q26 0 34 -30" /><Glove x={207} y={140} turn={24} shape="point" /></>}
        {pose === 'stop' && <><Arm d="M170 178q32 -4 34 -42" /><Glove x={204} y={128} shape="palm" /></>}
        {pose === 'salute' && <><Arm d="M170 178q48 -18 20 -58" /><Glove x={186} y={116} turn={-48} shape="palm" /></>}
        {pose === 'wait' && <><Arm d="M170 178q26 14 14 42" /><Glove x={184} y={224} turn={188} shape="fist" /></>}
      </g>
    </svg>
  )
}
