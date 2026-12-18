import { useState } from 'react';

const LOGO_CANDIDATES = [
  '/souklive-logo.jpeg',
  '/souklive%20logo.jpeg',
  '/assets/aistudio/souklive_logo_48f23bfe.jpeg',
] as const;

export function Logo() {
  const [candidateIdx, setCandidateIdx] = useState(0);
  const activeSrc = candidateIdx < LOGO_CANDIDATES.length ? LOGO_CANDIDATES[candidateIdx] : null;

  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 select-none whitespace-nowrap shrink-0">
      {activeSrc ? (
        <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg overflow-hidden bg-white border border-white/15 shadow-xs shrink-0">
          <img
            src={activeSrc}
            alt=""
            className="w-full h-full object-cover"
            onError={() => setCandidateIdx((idx) => idx + 1)}
          />
        </span>
      ) : (
        <span
          className="w-2.5 h-2.5 rounded-full bg-live-red live-dot-pulse shrink-0"
          aria-hidden="true"
        />
      )}
      <span className="text-base sm:text-xl font-bold tracking-tight text-ink">
        SOUKLIVE<span className="text-ink-muted font-medium">.ma</span>
      </span>
    </span>
  );
}
