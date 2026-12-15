export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 select-none whitespace-nowrap shrink-0">
      <span
        className="w-2.5 h-2.5 rounded-full bg-live-red live-dot-pulse shrink-0"
        aria-hidden="true"
      />
      <span className="text-base sm:text-xl font-bold tracking-tight text-ink">
        SOUKLIVE<span className="text-ink-muted font-medium">.ma</span>
      </span>
    </span>
  );
}
