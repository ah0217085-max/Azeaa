interface Props {
  size?: number;
  className?: string;
}

export function MonogramEmblem({ size = 180, className = '' }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MODEX monogram"
      role="img"
    >
      <defs>
        <linearGradient id="mx-gold" x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#F3E2A2" />
        </linearGradient>
        <linearGradient id="mx-gold-soft" x1="0" y1="0" x2="200" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F3E2A2" />
          <stop offset="1" stopColor="#D4AF37" />
        </linearGradient>
      </defs>

      {/* Outer faceted diamond frame */}
      <path
        d="M100 10 L190 100 L100 190 L10 100 Z"
        stroke="url(#mx-gold)"
        strokeWidth="1.5"
      />
      {/* Inner faceted diamond frame */}
      <path
        d="M100 26 L174 100 L100 174 L26 100 Z"
        stroke="url(#mx-gold-soft)"
        strokeWidth="0.75"
        opacity="0.7"
      />
      {/* Facet hairlines connecting frames */}
      <path d="M100 10 L100 26 M190 100 L174 100 M100 190 L100 174 M10 100 L26 100" stroke="url(#mx-gold)" strokeWidth="0.75" opacity="0.6" />

      {/* Sculptural geometric M */}
      <path
        d="M62 132 L62 76 L100 116 L138 76 L138 132"
        stroke="url(#mx-gold)"
        strokeWidth="4"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M74 120 L74 90 L100 116 L126 90 L126 120"
        stroke="url(#mx-gold-soft)"
        strokeWidth="1"
        opacity="0.55"
      />
    </svg>
  );
}

export function MonogramMark({ size = 28, className = '' }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MODEX"
      role="img"
    >
      <defs>
        <linearGradient id="mx-mark-gold" x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#F3E2A2" />
        </linearGradient>
      </defs>
      <path d="M100 10 L190 100 L100 190 L10 100 Z" stroke="url(#mx-mark-gold)" strokeWidth="6" />
      <path
        d="M62 132 L62 76 L100 116 L138 76 L138 132"
        stroke="url(#mx-mark-gold)"
        strokeWidth="8"
        strokeLinecap="square"
      />
    </svg>
  );
}
