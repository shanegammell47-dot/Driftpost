import React, { useRef } from 'react';
import {
  AlertCircle,
  BookImage,
  Compass,
  ImagePlus,
  Play,
  Share2,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CURATED_DESTINATIONS,
  DREAM_PROMPT_EXAMPLES,
  type CuratedDestination,
} from '../data/destinations';
import type { PreparedSeedImage } from '../lib/imagePrep';
import { BrandLockup } from './BrandLockup';

export type StudioMode = 'curated' | 'prompt' | 'photo';

interface TitleStudioScreenProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  selectedDestination: CuratedDestination;
  onSelectDestination: (dest: CuratedDestination) => void;
  customTitle: string;
  onCustomTitleChange: (val: string) => void;
  customPrompt: string;
  onCustomPromptChange: (val: string) => void;
  uploadedSeed: PreparedSeedImage | null;
  uploadedFileName: string;
  uploadError: string | null;
  isProcessingUpload: boolean;
  onUploadFile: (file: File) => void;
  onClearUpload: () => void;
  albumCount: number;
  onOpenAlbum: () => void;
  onOpenShare: () => void;
  onEnterWorld: () => void;
  canEnterWorld: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function TitleStudioScreen({
  mode,
  onModeChange,
  selectedDestination,
  onSelectDestination,
  customTitle,
  onCustomTitleChange,
  customPrompt,
  onCustomPromptChange,
  uploadedSeed,
  uploadedFileName,
  uploadError,
  isProcessingUpload,
  onUploadFile,
  onClearUpload,
  albumCount,
  onOpenAlbum,
  onOpenShare,
  onEnterWorld,
  canEnterWorld,
  errorMessage,
  onDismissError,
  muted,
  onToggleMute,
}: TitleStudioScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const backdropSrc =
    mode === 'photo' && uploadedSeed
      ? uploadedSeed.previewDataUrl
      : selectedDestination.imageUrl;

  const activeCaptionTitle =
    mode === 'curated'
      ? selectedDestination.title
      : customTitle.trim() ||
        (mode === 'photo' && uploadedFileName
          ? uploadedFileName.replace(/\.[^.]+$/, '')
          : 'Custom Dream World');

  const activeCaptionMeta =
    mode === 'curated'
      ? `${selectedDestination.region} · ${selectedDestination.coordinates}`
      : mode === 'photo' && uploadedSeed
        ? `Uploaded 16:9 Vista · ${(uploadedSeed.byteSize / 1024).toFixed(1)} KB`
        : 'Interactive 3D World · Gemini Flash Director';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFile(file);
    }
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#111315] text-[#F2F1EC]">
      {/* Full-viewport atmospheric destination backdrop with subtle continuous drift */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          key={backdropSrc}
          src={backdropSrc}
          alt={activeCaptionTitle}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover animate-hero-drift"
        />
        {/* Measured contrast scrim preserving open negative space on right */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(17,19,21,0.95) 0%, rgba(17,19,21,0.84) 40%, rgba(17,19,21,0.34) 72%, rgba(17,19,21,0.18) 100%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#111315]/90 via-[#111315]/40 to-transparent" />
      </div>

      {/* Top-right quiet utility controls */}
      <div className="absolute top-6 right-6 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenShare}
          className="inline-flex items-center gap-2 rounded-lg bg-[#181B1F]/90 px-3.5 py-2.5 text-sm font-medium text-[#F2F1EC] border border-white/12 hover:bg-[#23282E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Share2 className="h-4 w-4 text-[#D94A38]" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={onOpenAlbum}
          className="inline-flex items-center gap-2 rounded-lg bg-[#181B1F]/90 px-4 py-2.5 text-sm font-medium text-[#F2F1EC] border border-white/12 hover:bg-[#23282E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookImage className="h-4 w-4 text-[#C99B3B]" />
          <span>Postcard Album</span>
          <span className="font-mono tabular-nums text-xs text-[#A4A8AE]">
            {albumCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute studio sound effects' : 'Mute studio sound effects'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#181B1F]/90 text-[#F2F1EC] border border-white/12 hover:bg-[#23282E] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="h-4 w-4 text-[#A4A8AE]" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Left Studio Command Column (leaves right 40%+ open for scenic key art) */}
      <div className="relative z-10 flex h-full w-full max-w-[600px] flex-col justify-between overflow-y-auto px-6 pt-20 pb-8 sm:px-8 sm:pt-8 lg:px-12 lg:py-10">
        <div className="space-y-6">
          <BrandLockup />

          <div className="space-y-2.5">
            <h1
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F6F4EE] leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Step inside any landscape postcard.
            </h1>
            <p className="text-[15px] leading-relaxed text-[#C4C7CC] max-w-[48ch]">
              Choose a destination, describe a dream scene, or upload a landscape photo to
              walk through it live and shift the weather as you explore.
            </p>
          </div>

          {/* Mode Selector Tabs */}
          <div
            role="tablist"
            aria-label="World source"
            className="grid grid-cols-3 gap-1 rounded-lg bg-[#181B1F]/95 p-1 border border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'curated'}
              onClick={() => onModeChange('curated')}
              className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'curated'
                  ? 'bg-[#F2F1EC] text-[#111315]'
                  : 'text-[#B5B9BF] hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>Curated Worlds</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'prompt'}
              onClick={() => onModeChange('prompt')}
              className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'prompt'
                  ? 'bg-[#F2F1EC] text-[#111315]'
                  : 'text-[#B5B9BF] hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Dream Prompt</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'photo'}
              onClick={() => onModeChange('photo')}
              className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'photo'
                  ? 'bg-[#F2F1EC] text-[#111315]'
                  : 'text-[#B5B9BF] hover:text-white'
              }`}
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0" />
              <span>Upload Photo</span>
            </button>
          </div>

          {/* Active Mode Panel */}
          <div className="min-h-[236px]">
            {mode === 'curated' && (
              <div className="grid grid-cols-2 gap-3">
                {CURATED_DESTINATIONS.map((dest) => {
                  const isSelected = dest.id === selectedDestination.id;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => onSelectDestination(dest)}
                      className={`group text-left rounded-lg overflow-hidden border transition-all cursor-pointer bg-[#181B1F]/90 ${
                        isSelected
                          ? 'border-[#D94A38] ring-1 ring-[#D94A38]'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1D2126]">
                        <img
                          src={dest.imageUrl}
                          alt={dest.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="px-3 py-2.5">
                        <div className="text-sm font-semibold text-[#F6F4EE] truncate">
                          {dest.title}
                        </div>
                        <div className="mt-0.5 text-xs text-[#9EA3AA] truncate">
                          {dest.region} · {dest.atmosphere}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {mode === 'prompt' && (
              <div className="space-y-3 rounded-lg bg-[#181B1F]/92 p-4 border border-white/10">
                <div>
                  <label
                    htmlFor="destination-title"
                    className="block text-xs font-medium text-[#B5B9BF] mb-1.5"
                  >
                    Postcard Title
                  </label>
                  <input
                    id="destination-title"
                    type="text"
                    value={customTitle}
                    onChange={(e) => onCustomTitleChange(e.target.value)}
                    placeholder="e.g. Marrakech Orange Courtyard"
                    maxLength={48}
                    className="w-full rounded-md bg-[#111315] px-3 py-2 text-sm text-[#F6F4EE] placeholder:text-[#686D75] border border-white/12 focus:border-[#D94A38] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="dream-prompt"
                    className="block text-xs font-medium text-[#B5B9BF] mb-1.5"
                  >
                    Describe the landscape to walk through
                  </label>
                  <textarea
                    id="dream-prompt"
                    rows={3}
                    value={customPrompt}
                    onChange={(e) => onCustomPromptChange(e.target.value)}
                    placeholder="A sunlit stone path winding past olive groves overlooking turquoise coves, soft Mediterranean breeze..."
                    className="w-full resize-none rounded-md bg-[#111315] px-3 py-2 text-sm text-[#F6F4EE] placeholder:text-[#686D75] border border-white/12 focus:border-[#D94A38] focus:outline-none leading-relaxed"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-xs text-[#9EA3AA]">
                  <span>Try:</span>
                  {DREAM_PROMPT_EXAMPLES.map((example) => (
                    <button
                      key={example.label}
                      type="button"
                      onClick={() => {
                        onCustomTitleChange(example.title);
                        onCustomPromptChange(example.prompt);
                      }}
                      className="text-[#E6E4DD] underline decoration-white/25 underline-offset-4 hover:decoration-[#D94A38] transition-colors cursor-pointer"
                    >
                      {example.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === 'photo' && (
              <div className="space-y-3 rounded-lg bg-[#181B1F]/92 p-4 border border-white/10">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {!uploadedSeed ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="flex flex-col items-center justify-center rounded-md border border-dashed border-white/20 bg-[#111315]/80 px-5 py-7 text-center"
                  >
                    <ImagePlus className="h-7 w-7 text-[#C99B3B] mb-2.5" />
                    <p className="text-sm font-medium text-[#F2F1EC]">
                      Drop a landscape photo or select a file
                    </p>
                    <p className="mt-1 text-xs text-[#9EA3AA]">
                      Analyzed by Gemini Flash to sculpt a matching 3D landscape and panoramic horizon
                    </p>
                    <button
                      type="button"
                      disabled={isProcessingUpload}
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-4 rounded-md bg-[#262B31] px-4 py-2 text-xs font-semibold text-[#F6F4EE] border border-white/12 hover:bg-[#30363E] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isProcessingUpload ? 'Preparing Photo...' : 'Choose Landscape Photo'}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3.5 rounded-md bg-[#111315] p-2.5 border border-white/10">
                    <img
                      src={uploadedSeed.previewDataUrl}
                      alt="Uploaded landscape preview"
                      className="h-16 w-28 rounded object-cover shrink-0 border border-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#F6F4EE] truncate">
                        {uploadedFileName || 'Uploaded landscape'}
                      </div>
                      <div className="mt-0.5 font-mono tabular-nums text-xs text-[#9EA3AA]">
                        16:9 JPEG · {(uploadedSeed.byteSize / 1024).toFixed(1)} KB seed ready
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded px-2.5 py-1.5 text-xs font-medium text-[#E6E4DD] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={onClearUpload}
                        aria-label="Remove uploaded photo"
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-[#9EA3AA] hover:text-[#F2F1EC] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {uploadError && (
                  <p className="text-xs text-[#F28B82]" role="alert">
                    {uploadError}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="photo-note"
                    className="block text-xs font-medium text-[#B5B9BF] mb-1.5"
                  >
                    Optional Atmosphere Direction
                  </label>
                  <input
                    id="photo-note"
                    type="text"
                    value={customPrompt}
                    onChange={(e) => onCustomPromptChange(e.target.value)}
                    placeholder="e.g. Gentle morning breeze, distant waves, crisp footsteps on sand"
                    className="w-full rounded-md bg-[#111315] px-3 py-2 text-sm text-[#F6F4EE] placeholder:text-[#686D75] border border-white/12 focus:border-[#D94A38] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Connection Error Feedback (real server/API errors, never mocked) */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg bg-[#2A1716]/95 px-4 py-3 border border-[#D94A38]/45 text-sm text-[#FADAD6]"
            >
              <AlertCircle className="h-4 w-4 text-[#F28B82] shrink-0 mt-0.5" />
              <div className="flex-1 leading-snug text-xs">{errorMessage}</div>
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs font-medium text-[#F2F1EC] underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Primary Action */}
          <div className="flex items-center gap-4 pt-1">
            <button
              type="button"
              disabled={!canEnterWorld}
              onClick={onEnterWorld}
              className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#D94A38] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#E25644] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Enter World</span>
            </button>
            <span className="text-xs text-[#9EA3AA] font-mono tabular-nums">
              Interactive 3D · Drag or Arrows to look
            </span>
          </div>
        </div>

        {/* Single flat control-hint line matched to exploration game genre */}
        <div className="pt-4 text-xs text-[#A9AEB5] font-mono tracking-tight">
          WASD Move · Arrows/Drag Look · Space Snap Postcard · / Weather · H Hide HUD · Esc Pause
        </div>
      </div>

      {/* Quiet scenic attribution in bottom-right corner over open backdrop */}
      <div className="hidden lg:block absolute bottom-8 right-8 z-10 text-right pointer-events-none">
        <div className="font-display text-lg font-medium text-[#F6F4EE]">
          {activeCaptionTitle}
        </div>
        <div className="mt-0.5 font-mono text-xs text-[#D0D3D8] tabular-nums">
          {activeCaptionMeta}
        </div>
      </div>
    </div>
  );
}
