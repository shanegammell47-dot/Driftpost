import { useState } from 'react';
import { Download, RotateCw, Share2, Trash2, X } from 'lucide-react';
import type { CapturedPostcard } from '../data/destinations';

interface PostcardAlbumModalProps {
  cards: CapturedPostcard[];
  onClose: () => void;
  onUpdateNote: (id: string, note: string) => void;
  onDeleteCard: (id: string) => void;
  onShareCard: (card: CapturedPostcard) => void;
}

export function PostcardAlbumModal({
  cards,
  onClose,
  onUpdateNote,
  onDeleteCard,
  onShareCard,
}: PostcardAlbumModalProps) {
  const [selectedId, setSelectedId] = useState<string>(cards[0]?.id ?? '');
  const [flipped, setFlipped] = useState(false);

  const activeCard = cards.find((c) => c.id === selectedId) ?? cards[0] ?? null;

  const handleDownload = (card: CapturedPostcard) => {
    const link = document.createElement('a');
    link.href = card.imageUrl;
    const slug = card.destinationTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `driftpost-${slug || 'postcard'}-${card.serialNumber.replace(/\s+/g, '').toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Postcard Album"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-8"
    >
      <div className="flex h-full max-h-[820px] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-[#181B1F] border border-white/12 text-[#F2F1EC]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F6F4EE]">
              Postcard Album
            </h2>
            <p className="text-xs text-[#9EA3AA] font-mono tabular-nums mt-0.5">
              {cards.length} {cards.length === 1 ? 'saved postcard' : 'saved postcards'} · Click flip to write a message on the back
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close postcard album"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#C4C7CC] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        {!activeCard ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="font-display text-2xl text-[#F6F4EE]">No postcards stamped yet</p>
            <p className="mt-2 max-w-md text-sm text-[#9EA3AA]">
              Enter any destination world and press Space or click Snap Postcard to frame a
              moment from your live exploration.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-lg bg-[#D94A38] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#E25644] transition-colors cursor-pointer"
            >
              Return to Studio
            </button>
          </div>
        ) : (
          <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
            {/* Active 3D Flip Postcard Viewer */}
            <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-8 bg-[#121417]">
              <div className="postcard-perspective w-full max-w-[620px] aspect-[3/2]">
                <div
                  className={`postcard-card-inner relative h-full w-full ${
                    flipped ? 'is-flipped' : ''
                  }`}
                >
                  {/* Front face */}
                  <div className="postcard-face absolute inset-0 overflow-hidden rounded-md shadow-2xl border border-black/20 bg-[#F6F4EE]">
                    <img
                      src={activeCard.imageUrl}
                      alt={activeCard.destinationTitle}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  {/* Back face (divided archival airmail postcard) */}
                  <div className="postcard-face postcard-back absolute inset-0 rounded-md shadow-2xl bg-[#F4F1E8] text-[#1A1C1F] p-6 sm:p-8 flex flex-col justify-between border border-black/15">
                    <div className="flex items-start justify-between border-b border-[#1A1C1F]/15 pb-3">
                      <div>
                        <div className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[#B83D2D]">
                          DRIFTPOST · AIR MAIL
                        </div>
                        <div className="font-display text-lg font-semibold mt-0.5">
                          {activeCard.destinationTitle}
                        </div>
                      </div>
                      {/* Engraved SVG stamp */}
                      <div className="h-14 w-12 border border-dashed border-[#B83D2D]/60 p-1 flex flex-col items-center justify-center text-[#B83D2D]">
                        <span className="font-mono text-[9px] font-semibold">POST</span>
                        <span className="font-display text-sm font-bold leading-none mt-0.5">
                          26¢
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6 flex-1 py-5 min-h-0">
                      <div className="flex flex-col border-r border-[#1A1C1F]/15 pr-5">
                        <label
                          htmlFor="postcard-note-input"
                          className="text-[11px] font-mono text-[#5B6068] mb-1.5"
                        >
                          Field Note
                        </label>
                        <textarea
                          id="postcard-note-input"
                          value={activeCard.note}
                          onChange={(e) => onUpdateNote(activeCard.id, e.target.value)}
                          placeholder="Write a memory from this place..."
                          className="flex-1 w-full resize-none bg-transparent text-sm leading-relaxed text-[#1A1C1F] placeholder:text-[#8A8F97] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-col justify-end space-y-3 text-xs font-mono text-[#484D54]">
                        <div className="border-b border-[#1A1C1F]/20 pb-1">
                          {activeCard.regionLabel}
                        </div>
                        <div className="border-b border-[#1A1C1F]/20 pb-1">
                          {activeCard.atmosphereLabel}
                        </div>
                        <div className="border-b border-[#1A1C1F]/20 pb-1 tabular-nums">
                          {activeCard.coordinates}
                        </div>
                        <div className="text-[11px] text-[#B83D2D] tabular-nums">
                          {activeCard.dateLabel} · {activeCard.serialNumber}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card Action Bar */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#23282E] px-4 py-2 text-xs font-semibold text-[#F6F4EE] border border-white/12 hover:bg-[#2E343C] transition-colors cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{flipped ? 'Show Photo Front' : 'Flip & Write Note'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onShareCard(activeCard)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D94A38] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E25644] transition-colors cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(activeCard)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#23282E] px-4 py-2 text-xs font-semibold text-[#F6F4EE] border border-white/12 hover:bg-[#2E343C] transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = cards.find((c) => c.id !== activeCard.id);
                    setSelectedId(next?.id ?? '');
                    setFlipped(false);
                    onDeleteCard(activeCard.id);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-transparent px-3.5 py-2 text-xs font-medium text-[#A4A8AE] hover:text-[#F28B82] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>

            {/* Right Filmstrip Selector */}
            <div className="w-full lg:w-64 border-t lg:border-t-0 lg:border-l border-white/10 p-4 overflow-y-auto space-y-2.5 bg-[#181B1F]">
              {cards.map((card) => {
                const isSelected = card.id === activeCard.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(card.id);
                      setFlipped(false);
                    }}
                    className={`w-full text-left rounded-lg overflow-hidden border transition-colors cursor-pointer bg-[#111315] ${
                      isSelected
                        ? 'border-[#D94A38]'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <img
                      src={card.imageUrl}
                      alt={card.destinationTitle}
                      className="aspect-[3/2] w-full object-cover"
                    />
                    <div className="px-2.5 py-2">
                      <div className="text-xs font-semibold text-[#F6F4EE] truncate">
                        {card.destinationTitle}
                      </div>
                      <div className="text-[11px] text-[#9EA3AA] font-mono tabular-nums truncate">
                        {card.serialNumber} · {card.atmosphereLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
