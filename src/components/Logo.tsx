export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 select-none whitespace-nowrap shrink-0">
      <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg overflow-hidden bg-white border border-white/15 shadow-xs shrink-0">
        <img
          src="/assets/aistudio/souklive_logo_48f23bfe.jpeg"
          alt=""
          className="w-full h-full object-cover"
        />
      </span>
      <span className="text-base sm:text-xl font-bold tracking-tight text-ink">
        SOUKLIVE<span className="text-ink-muted font-medium">.ma</span>
      </span>
    </span>
  );
}
