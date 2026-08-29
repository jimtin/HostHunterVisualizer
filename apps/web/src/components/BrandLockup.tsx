export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-label="HostHunter by Catalyst Group Solutions"
      className={`brand-lockup ${compact ? "brand-lockup-compact" : ""}`}
      role="img"
    >
      <svg className="brand-target" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="15" />
        <circle cx="24" cy="24" r="7" />
        <path d="M24 2v11M24 35v11M2 24h11M35 24h11" />
        <path d="m16 8 3 5M32 40l-3-5M8 32l5-3M40 16l-5 3" />
      </svg>
      <span className="brand-copy">
        <strong>HostHunter</strong>
        <span>by Catalyst Group Solutions</span>
      </span>
    </div>
  );
}
