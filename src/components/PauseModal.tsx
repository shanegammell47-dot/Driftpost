import { Play, Square } from 'lucide-react';
import type { CapturedPostcard, ExpeditionObjective } from '../data/destinations';

interface PauseModalProps {
  destinationTitle: string;
  distanceMeters: number;
  objectives: ExpeditionObjective[];
  sessionPostcards: CapturedPostcard[];
  onResume: () => void;
  onEndSession: () => void;
}

export function PauseModal({
  destinationTitle,
  distanceMeters,
  objectives,
  sessionPostcards,
  onResume,
  onEndSession,
}: PauseModalProps) {
  const completedCount = objectives.filter((o) => o.completed).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Expedition Paused"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#181B1F] border border-white/12 p-6 sm:p-7 text-[#F2F1EC]">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-[#F6F4EE]">
            Expedition Paused
          </h2>
          <span className="font-mono tabular-nums text-sm text-[#C99B3B]">
            {distanceMeters}m walked
          </span>
        </div>

        <p className="mt-1 text-xs text-[#A4A8AE]">
          {destinationTitle} · {completedCount}/3 Stamps · {sessionPostcards.length}{' '}
          {sessionPostcards.length === 1 ? 'Postcard' : 'Postcards'} captured
        </p>

        {/* Controls Reference */}
        <div className="mt-5 grid grid-cols-2 gap-y-2.5 gap-x-4 border-y border-white/10 py-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#9EA3AA]">Walk</span>
            <span className="font-mono text-[#F2F1EC]">W A S D</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9EA3AA]">Look Around</span>
            <span className="font-mono text-[#F2F1EC]">Arrow Keys</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9EA3AA]">Snap Postcard</span>
            <span className="font-mono text-[#F2F1EC]">Space</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9EA3AA]">Live Weather Prompt</span>
            <span className="font-mono text-[#F2F1EC]">/ then Enter</span>
          </div>
        </div>

        {/* Captured Filmstrip Preview */}
        {sessionPostcards.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-medium text-[#C4C7CC] mb-2">
              Captured this session
            </div>
            <div className="grid grid-cols-3 gap-2">
              {sessionPostcards.slice(0, 3).map((card) => (
                <img
                  key={card.id}
                  src={card.imageUrl}
                  alt={card.destinationTitle}
                  className="aspect-[3/2] w-full rounded object-cover border border-white/10"
                />
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#D94A38] px-4 py-3 text-xs font-semibold text-white hover:bg-[#E25644] transition-colors cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Resume Exploring</span>
          </button>

          <button
            type="button"
            onClick={onEndSession}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#23282E] px-4 py-3 text-xs font-semibold text-[#F2F1EC] border border-white/12 hover:bg-[#2E343C] transition-colors cursor-pointer"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>End Session</span>
          </button>
        </div>
      </div>
    </div>
  );
}
