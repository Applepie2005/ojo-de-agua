export function LogoMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 29V14.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16 16.5C16 10 20.2 5.6 27.5 5.5 27.6 12.6 23.2 16.8 16 16.5Z" fill="currentColor" />
      <path d="M16 20.5C16 15 12.4 11.2 5.8 11.1 5.7 17.2 9.4 20.8 16 20.5Z" fill="currentColor" opacity="0.72" />
    </svg>
  );
}

function Plant({ x, y, s = 1, light = "#8FB25E", dark = "#5F7E39", stem = "#6B8B42" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0C0.5 -22 -0.5 -42 0.5 -64" stroke={stem} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M0 -12C-10 -22 -25 -25 -38 -19 -26 -12 -12 -8 0 -12Z" fill={light} />
      <path d="M0 -22C10 -34 26 -39 40 -33 27 -25 13 -20 0 -22Z" fill={dark} />
      <path d="M0 -36C-8 -48 -20 -55 -32 -55 -23 -45 -11 -38 0 -36Z" fill={light} />
      <path d="M0.5 -46C6 -57 15 -64 25 -67 20 -57 11 -50 0.5 -46Z" fill={dark} />
      <path d="M0.5 -58C-3 -66 -8 -71 -13 -73 -11 -66 -6 -61 0.5 -58Z" fill={light} />
    </g>
  );
}

export function SidebarField() {
  return (
    <svg className="sidebar-field" viewBox="0 0 248 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sf-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#33271E" stopOpacity="1" />
          <stop offset="0.45" stopColor="#33271E" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 120C40 96 90 92 140 104S220 118 248 100V210H0Z" fill="#3D3026" />
      <path d="M0 150C50 132 110 130 160 140S226 150 248 138V210H0Z" fill="#46372A" />
      <Plant x={52} y={172} s={0.62} light="#7E9F51" dark="#56722F" stem="#5E7C38" />
      <Plant x={190} y={168} s={0.52} light="#7E9F51" dark="#56722F" stem="#5E7C38" />
      <Plant x={118} y={190} s={0.95} />
      <path d="M0 186C60 176 180 176 248 186V210H0Z" fill="#2A2018" />
      <g fill="#5A4636">
        <circle cx="30" cy="196" r="1.6" />
        <circle cx="84" cy="200" r="1.2" />
        <circle cx="150" cy="198" r="1.5" />
        <circle cx="206" cy="201" r="1.2" />
      </g>
      <rect width="248" height="210" fill="url(#sf-fade)" />
    </svg>
  );
}

export function HeaderFoliage() {
  return (
    <svg className="header-foliage" viewBox="0 0 520 240" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
      <g opacity="0.9">
        <path d="M520 240C470 170 430 120 350 70 420 96 470 140 520 200Z" fill="#C9D7AE" />
        <path d="M500 240C480 160 470 90 420 10 470 60 500 140 512 240Z" fill="#B7CB91" />
        <path d="M470 240C430 190 380 160 300 150 380 140 440 170 480 220Z" fill="#D6E1BF" />
        <path d="M430 240C420 180 400 130 360 90 400 120 428 170 440 240Z" fill="#A9C17F" />
        <path d="M520 120C480 100 450 60 440 0 470 50 500 80 520 90Z" fill="#C2D3A3" />
        <path d="M390 240C360 200 330 186 270 190 330 176 370 196 400 232Z" fill="#E1E9CD" />
      </g>
    </svg>
  );
}

export function HeroSprout() {
  return (
    <svg className="hero-sprout" viewBox="0 0 260 220" aria-hidden="true">
      <defs>
        <radialGradient id="hs-glow" cx="0.5" cy="0.62" r="0.55">
          <stop offset="0" stopColor="#789B4B" stopOpacity="0.38" />
          <stop offset="1" stopColor="#789B4B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="130" cy="140" rx="130" ry="100" fill="url(#hs-glow)" />
      <path d="M10 220C40 176 90 166 130 168S220 180 250 220Z" fill="#4A3A2C" />
      <path d="M40 220C70 192 100 186 130 188S196 196 222 220Z" fill="#5A4635" />
      <g fill="#6E5743">
        <circle cx="78" cy="204" r="3" />
        <circle cx="168" cy="200" r="2.4" />
        <circle cx="122" cy="212" r="2" />
        <circle cx="196" cy="212" r="2.6" />
      </g>
      <Plant x={130} y={182} s={1.65} light="#9CBC69" dark="#789B4B" stem="#86A85A" />
    </svg>
  );
}

export function FieldRows() {
  const rows = Array.from({ length: 14 }, (_, index) => index);
  return (
    <svg className="field-rows" viewBox="0 0 420 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <rect width="420" height="120" fill="#E5EDD3" />
      <path d="M0 46C70 40 140 38 210 40S350 44 420 40V0H0Z" fill="#F1F4E4" />
      <g fill="#A5BE7E">
        {Array.from({ length: 18 }, (_, index) => (
          <ellipse key={index} cx={index * 26 + 6} cy={42 - (index % 3) * 2} rx={14} ry={8 + (index % 2) * 3} />
        ))}
      </g>
      <path d="M0 50H420V120H0Z" fill="#B9CC93" />
      <g stroke="#789B4B" strokeWidth="5" strokeLinecap="round" opacity="0.85">
        {rows.map((index) => {
          const spread = (index - 6.5) * 34;
          return <line key={index} x1={210 + spread * 0.18} y1={54} x2={210 + spread * 2.4} y2={124} />;
        })}
      </g>
      <g stroke="#5F7E39" strokeWidth="2" strokeLinecap="round" opacity="0.5">
        {rows.map((index) => {
          const spread = (index - 6.5) * 34 + 17;
          return <line key={index} x1={210 + spread * 0.18} y1={54} x2={210 + spread * 2.4} y2={124} />;
        })}
      </g>
    </svg>
  );
}
