import { BookImage, Check, Download, RotateCcw, Share2 } from 'lucide-react';
import type { CapturedPostcard, ExpeditionObjective } from '../data/destinations';

interface ExpeditionSummaryModalProps {
  destinationTitle: string;
  regionLabel: string;
  endedReason: string;
  objectives: ExpeditionObjective[];
  sessionPostcards: CapturedPostcard[];
  onPlayAgain: () => void;
  onReturnToStudio: () => void;
  onOpenAlbum: () => void;
  onShareCard: (card: CapturedPostcard) => void;
}

export function ExpeditionSummaryModal({
  destinationTitle,
  regionLabel,
  endedReason,
  objectives,
  sessionPostcards,
  onPlayAgain,
  onReturnToStudio,
  onOpenAlbum,
  onShareCard,
}: ExpeditionSummaryModalProps) {
  const stampsEarned = objectives.filter((o) => o.completed).length;

  const handleDownload = (card: CapturedPostcard) => {
    const link = document.createElement('a');
    link.href = card.imageUrl;
    const slug = card.destinationTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `driftpost-${slug || 'postcard'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Expedition Complete"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0F11]/95 p-4 sm:p-8"
    >
      <div className="w-full max-w-3xl rounded-xl bg-[#181B1F] border border-white/12 p-6 sm:p-8 text-[#F2F1EC]">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 border-b border-white/10 pb-5">
          <div>
            <div className="text-xs font-mono text-[#C99B3B]">{endedReason}</div>
            <h2 className="font-display text-3xl font-semibold text-[#F6F4EE] mt-1">
              {destinationTitle}
            </h2>
            <p className="text-xs text-[#9EA3AA] mt-0.5">{regionLabel}</p>
          </div>
          <div className="text-left sm:text-right font-mono tabular-nums">
            <div className="text-2xl font-semibold text-[#F6F4EE]">{stampsEarned}/3</div>
            <div className="text-xs text-[#9EA3AA]">Stamps Earned</div>
          </div>
        </div>

        {/* Expedition Stamps Checklist */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {objectives.map((obj) => (
            <div
              key={obj.id}
              className={`rounded-lg p-3 border text-xs ${
                obj.completed
                  ? 'bg-[#211E17] border-[#C99B3B]/45 text-[#F6F4EE]'
                  : 'bg-[#121417] border-white/10 text-[#8F949C]'
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                <span
                  className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm ${
                    obj.completed
                      ? 'bg-[#C99B3B] text-[#111315]'
                      : 'border border-white/20'
                  }`}
                >
                  {obj.completed && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span>{obj.label}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Captured Postcards Grid */}
        <div className="mt-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[#C4C7CC]">
              Postcards Developed This Run ({sessionPostcards.length})
            </span>
            {sessionPostcards.length > 0 && (
              <button
                type="button"
                onClick={onOpenAlbum}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6E4DD] underline underline-offset-4 hover:text-white cursor-pointer"
              >
                <BookImage className="h-3.5 w-3.5" />
                <span>Open Full Album & Write Notes</span>
              </button>
            )}
          </div>

          {sessionPostcards.length === 0 ? (
            <div className="rounded-lg bg-[#121417] border border-white/10 px-5 py-8 text-center text-xs text-[#9EA3AA]">
              No postcards were captured during this expedition. Press Space while exploring
              to snap and develop framed postcards.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
              {sessionPostcards.map((card) => (
                <div
                  key={card.id}
                  className="group relative rounded-lg overflow-hidden border border-white/12 bg-[#111315]"
                >
                  <img
                    src={card.imageUrl}
                    alt={card.destinationTitle}
                    className="aspect-[3/2] w-full object-cover"
                  />
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <span className="text-[11px] font-mono text-[#C4C7CC] truncate">
                      {card.atmosphereLabel}
                    </span>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onShareCard(card)}
                        aria-label={`Share ${card.destinationTitle} postcard`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C99B3B] hover:text-white transition-colors cursor-pointer"
                      >
                        <Share2 className="h-3 w-3" />
                        <span>Share</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(card)}
                        aria-label={`Download ${card.destinationTitle} postcard`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F6F4EE] hover:text-[#D94A38] transition-colors cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>PNG</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onReturnToStudio}
            className="rounded-lg bg-[#23282E] px-5 py-3 text-xs font-semibold text-[#F2F1EC] border border-white/12 hover:bg-[#2E343C] transition-colors cursor-pointer"
          >
            Choose Another Destination
          </button>

          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D94A38] px-6 py-3 text-xs font-semibold text-white hover:bg-[#E25644] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Explore Again</span>
          </button>
        </div>
      </div>
    </div>
  );
}
