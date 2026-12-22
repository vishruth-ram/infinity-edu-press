// Original maths drawings for the floating cards. Decorative: the card caption carries the meaning.
const Frame = ({ fill, children }: { fill: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 120 120" className="block w-full rounded-xl" style={{ background: fill }} aria-hidden="true" fill="none" stroke="var(--color-night)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const ParabolaArt = () => (
  <Frame fill="var(--color-lilac)">
    <path d="M14 92H106M60 16V106" strokeWidth="2" opacity="0.45" />
    <path className="draw" pathLength="100" d="M22 24Q60 160 98 24" strokeWidth="6" />
    <circle className="bob" cx="60" cy="92" r="7" fill="white" />
  </Frame>
);

export const CircleArt = () => (
  <Frame fill="var(--color-mint)">
    <path d="M12 60H108M60 12V108" strokeWidth="2" opacity="0.45" />
    <circle cx="60" cy="60" r="38" fill="white" fillOpacity="0.55" />
    <g className="spin">
      <path d="M60 60L87 33" strokeWidth="5" />
      <circle cx="87" cy="33" r="8" fill="var(--color-coral)" />
    </g>
    <circle cx="60" cy="60" r="4" fill="var(--color-night)" />
  </Frame>
);

export const StairsArt = () => (
  <Frame fill="var(--color-sky)">
    {[24, 38, 52, 66, 80].map((height, i) => (
      <rect key={height} className="grow" style={{ animationDelay: `${i * 0.18}s` }} x={14 + i * 19} y={102 - height} width="15" height={height} rx="3" fill={i === 4 ? "var(--color-lime)" : "white"} strokeWidth="3" />
    ))}
  </Frame>
);

export const ClockArt = () => (
  <Frame fill="var(--color-coral)">
    <path d="M50 14H70M60 14V24" />
    <circle cx="60" cy="64" r="39" fill="white" />
    <path className="tick" d="M60 64V36" strokeWidth="5" />
    <path d="M60 64H76" strokeWidth="5" />
  </Frame>
);

export const IntegralArt = () => (
  <Frame fill="var(--color-lime)">
    <path className="draw" pathLength="100" d="M74 20C52 16 60 46 60 60C60 74 68 104 46 100" strokeWidth="7" />
    <text className="bob" x="80" y="72" fill="var(--color-night)" stroke="none" fontSize="30" fontStyle="italic" fontFamily="serif">dx</text>
  </Frame>
);
