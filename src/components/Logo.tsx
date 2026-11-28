type LogoProps = {
  size?: number;
  className?: string;
};

export function Logo({ size = 40, className = '' }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      role="img"
      aria-label="4 Bricks Marketing logo"
    >
      <rect x="2" y="2" width="44" height="44" rx="10" fill="#101820" />
      <rect x="8" y="10" width="11" height="9" rx="1.5" fill="#C9A44D" />
      <rect x="21" y="10" width="11" height="9" rx="1.5" fill="#F4E2A9" />
      <rect x="8" y="21" width="11" height="9" rx="1.5" fill="#F4E2A9" />
      <rect x="21" y="21" width="11" height="9" rx="1.5" fill="#C9A44D" />
      <rect x="14.5" y="32" width="11" height="9" rx="1.5" fill="#DDBF5A" />
      <text x="36" y="17" fill="#C9A44D" fontSize="9" fontWeight="700" fontFamily="serif">4</text>
    </svg>
  );
}

export function LogoFull({ size = 40, className = '' }: LogoProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <Logo size={size} />
      <div className="leading-tight">
        <div className="font-serif font-semibold text-brand-800 text-lg">4 Bricks Marketing</div>
        <div className="text-2xs text-gold-600 font-medium tracking-wide uppercase">Property Management</div>
      </div>
    </div>
  );
}
