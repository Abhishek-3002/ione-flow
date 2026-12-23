interface BrandLogoProps {
  variant?: 'full' | 'mark';
  tone?: 'auto' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandLogo({variant = 'full', tone = 'auto', size = 'md', className = ''}: BrandLogoProps) {
  const heightMap = {
    sm: variant === 'mark' ? 'h-8 w-8' : 'h-7',
    md: variant === 'mark' ? 'h-9 w-9' : 'h-8',
    lg: variant === 'mark' ? 'h-12 w-12' : 'h-11',
  };

  const inkClass =
    tone === 'dark'
      ? 'text-white'
      : tone === 'light'
      ? 'text-[#0B1F3A]'
      : 'text-[#0B1F3A] dark:text-white';

  const waveId = `ione-wave-${variant}-${size}-${tone}`;
  const arcId = `ione-arc-${variant}-${size}-${tone}`;

  if (variant === 'mark') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="ione flow"
        className={`${heightMap[size]} ${inkClass} shrink-0 ${className}`}
      >
        <defs>
          <linearGradient id={waveId} x1="8" y1="42" x2="58" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="55%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#14B8A6" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" rx="16" fill="#0B1F3A" />
        {/* Stylized 'i' */}
        <path d="M18.5 22.5L26 18.5V23.5L18.5 27.5V22.5Z" fill="#FFFFFF" />
        <path d="M18.5 29.8L26 25.8V41.5C26 44.5 27.2 46.8 29.6 47.7C23 47.5 18.5 43.3 18.5 36.8V29.8Z" fill="#FFFFFF" />
        {/* Stylized '1' */}
        <path d="M30 16.5L39.5 12V36.8C39.5 42.6 36.1 46.6 31.2 47.5C32.4 45.7 32.8 43.5 32.8 40.5V21.5L30 22.9V16.5Z" fill="#FFFFFF" />
        {/* Flowing wave swoosh */}
        <path
          d="M12 41.2C20 33.8 29 34.8 36.5 40.4C43.2 45.4 49.2 45.8 56 38.2C49.6 48.2 42.2 49.6 34.2 43.8C27.5 39 20.4 37.6 12 41.2Z"
          fill={`url(#${waveId})`}
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 264 68"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ione flow"
      className={`${heightMap[size]} ${inkClass} w-auto shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={waveId} x1="22" y1="45" x2="178" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="48%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
        <linearGradient id={arcId} x1="184" y1="18" x2="246" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
      </defs>

      {/* Left geometric 'i1' emblem */}
      <path d="M9.5 23.5L19.5 18.2V24.2L9.5 29.5V23.5Z" fill="currentColor" />
      <path
        d="M9.5 32.8L19.5 27.5V43.8C19.5 47.7 21.3 50.6 24.4 51.8C15.8 51.5 9.5 45.9 9.5 37.6V32.8Z"
        fill="currentColor"
      />
      <path
        d="M24.2 14.5L36.5 9V38.2C36.5 45.4 31.8 50.4 25.4 51.7C27.2 49.4 27.8 46.6 27.8 42.9V21L24.2 22.8V14.5Z"
        fill="currentColor"
      />
      {/* Wave curve flowing right into wordmark */}
      <path
        d="M20 44.6C31.5 35.8 44 36.2 58 42.6C74 50 92 52.8 112 48.2C125 45.2 136 41.2 146 37.8C136 44.8 122 51.8 103 54.4C83 57.1 66 52.2 52 45.4C40.5 39.8 30.2 39.8 20 44.6Z"
        fill={`url(#${waveId})`}
      />

      {/* Teal arc over 'flow' */}
      <path
        d="M179 20.5C194 9.5 224 9.5 243 20.5C224 13.5 196 13.5 179 20.5Z"
        fill={`url(#${arcId})`}
      />

      {/* Lowercase wordmark: i one flow */}
      <text
        x="52"
        y="43"
        fill="currentColor"
        fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        fontSize="31"
        fontWeight="500"
        letterSpacing="-0.03em"
      >
        i one flow
      </text>
    </svg>
  );
}
