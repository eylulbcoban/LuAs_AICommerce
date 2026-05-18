/** AI Commerce Guard — koruma kalkanı marka ikonu */
export default function GuardLogo({ size = 24, className = '' }) {
  const fillId = `guard-fill-${size}`;
  const shineId = `guard-shine-${size}`;
  const glowId = `guard-glow-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fillId} x1="16" y1="2" x2="16" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10b981" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={shineId} x1="10" y1="4" x2="22" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6ee7b7" stopOpacity="0.9" />
          <stop offset="1" stopColor="#10b981" stopOpacity="0" />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <path
        d="M16 2.5L26 7.2V15.8C26 21.4 21.8 26.2 16 29.5C10.2 26.2 6 21.4 6 15.8V7.2L16 2.5Z"
        stroke={`url(#${fillId})`}
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill="rgba(5, 5, 5, 0.9)"
        filter={`url(#${glowId})`}
      />

      <path
        d="M16 5.5L23 9.2V15.2C23 19.5 20 23.2 16 25.8C12 23.2 9 19.5 9 15.2V9.2L16 5.5Z"
        fill={`url(#${shineId})`}
        opacity="0.35"
      />

      <path
        d="M16 4L24 8V15C24 19.8 20.5 24 16 26.5C11.5 24 8 19.8 8 15V8L16 4Z"
        fill={`url(#${fillId})`}
        fillOpacity="0.18"
        stroke={`url(#${fillId})`}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      <path
        d="M12.5 15.2L14.8 17.8L19.8 11.5"
        stroke="#EBEBEB"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M16 6.5V10"
        stroke="#6ee7b7"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}
