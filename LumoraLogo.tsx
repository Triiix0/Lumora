export function LumoraLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-3 select-none shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="4" fill="#111114" stroke="#27272A" strokeWidth="1.5" />
        <rect x="7" y="7" width="18" height="18" rx="2" stroke="#FAFAFA" strokeWidth="1.8" />
        <rect x="13" y="13" width="6" height="6" fill="#FACC15" />
      </svg>
      {!compact && (
        <span className="font-display text-[16px] font-bold tracking-[0.12em] text-[#FAFAFA]">
          LUMORA
        </span>
      )}
    </div>
  );
}
