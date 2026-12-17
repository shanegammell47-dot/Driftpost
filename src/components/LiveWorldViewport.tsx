import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pause,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ATMOSPHERE_PRESETS,
  type AtmospherePreset,
  type ExpeditionObjective,
} from '../data/destinations';
import type { MoveControlKey } from '../lib/worldEngine';

interface LiveWorldViewportProps {
  canvasMountRef: React.RefObject<HTMLDivElement | null>;
  isLoading: boolean;
  loadingStage: string;
  backdropPreviewUrl: string;
  destinationTitle: string;
  regionLabel: string;
  currentAtmosphere: string;
  headingDeg: number;
  distanceMeters: number;
  capturedCount: number;
  objectives: ExpeditionObjective[];
  activeKeys: Set<MoveControlKey>;
  steeringStatus: string | null;
  isDirectingWeather: boolean;
  shutterFlashKey: number;
  toastMessage: string | null;
  muted: boolean;
  hudCollapsed: boolean;
  onToggleHudCollapsed: () => void;
  promptInputRef: React.RefObject<HTMLInputElement | null>;
  livePromptValue: string;
  onLivePromptChange: (val: string) => void;
  onSubmitLivePrompt: (e: React.FormEvent) => void;
  onSelectAtmospherePreset: (preset: AtmospherePreset) => void;
  onVirtualKeyDown: (key: MoveControlKey) => void;
  onVirtualKeyUp: (key: MoveControlKey) => void;
  onSnapPostcard: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onEndSession: () => void;
  onCancelLoading: () => void;
}

function formatCompass(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return `${dirs[idx]} · ${String(Math.round(deg) % 360).padStart(3, '0')}°`;
}

export function LiveWorldViewport({
  canvasMountRef,
  isLoading,
  loadingStage,
  backdropPreviewUrl,
  destinationTitle,
  regionLabel,
  currentAtmosphere,
  headingDeg,
  distanceMeters,
  capturedCount,
  objectives,
  activeKeys,
  steeringStatus,
  isDirectingWeather,
  shutterFlashKey,
  toastMessage,
  muted,
  hudCollapsed,
  onToggleHudCollapsed,
  promptInputRef,
  livePromptValue,
  onLivePromptChange,
  onSubmitLivePrompt,
  onSelectAtmospherePreset,
  onVirtualKeyDown,
  onVirtualKeyUp,
  onSnapPostcard,
  onToggleMute,
  onPause,
  onEndSession,
  onCancelLoading,
}: LiveWorldViewportProps) {
  const [showObjectives, setShowObjectives] = useState(true);
  const completedStamps = objectives.filter((obj) => obj.completed).length;

  const renderKeyCap = (
    keyId: MoveControlKey,
    label: React.ReactNode,
    ariaLabel: string,
  ) => {
    const active = activeKeys.has(keyId);
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        onPointerDown={(e) => {
          e.preventDefault();
          onVirtualKeyDown(keyId);
        }}
        onPointerUp={() => onVirtualKeyUp(keyId)}
        onPointerLeave={() => onVirtualKeyUp(keyId)}
        onPointerCancel={() => onVirtualKeyUp(keyId)}
        className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md border text-xs font-mono font-semibold select-none transition-colors cursor-pointer ${
          active
            ? 'bg-[#D94A38] border-[#F28B82] text-white'
            : 'bg-[#14171A]/90 border-white/15 text-[#DCE0E5] hover:bg-[#22262B]'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0B0D0F] text-[#F2F1EC]">
      {/* Isolated WebGL canvas mount — sibling HUD updates never re-render Three.js */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Loading Curtain while Gemini Flash composes custom prompt/photo worlds */}
      {isLoading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#111315]">
          <img
            src={backdropPreviewUrl}
            alt={destinationTitle}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-[#111315]/75" />
          <div className="relative z-10 flex flex-col items-center text-center max-w-md px-6">
            <Loader2 className="h-8 w-8 animate-spin text-[#D94A38] mb-4" />
            <h2 className="font-display text-2xl font-semibold text-[#F6F4EE]">
              {destinationTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#C4C7CC]">{loadingStage}</p>
            <button
              type="button"
              onClick={onCancelLoading}
              className="mt-6 rounded-lg bg-[#1D2126] px-5 py-2.5 text-xs font-semibold text-[#F2F1EC] border border-white/15 hover:bg-[#282D34] transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Subtle viewfinder corner marks (no backdrop-filter over active WebGL canvas) */}
      <div className="pointer-events-none absolute inset-4 sm:inset-5 z-10">
        <div className="absolute top-0 left-0 h-5 w-5 border-t border-l border-white/30" />
        <div className="absolute top-0 right-0 h-5 w-5 border-t border-r border-white/30" />
        <div className="absolute bottom-0 left-0 h-5 w-5 border-b border-l border-white/30" />
        <div className="absolute bottom-0 right-0 h-5 w-5 border-b border-r border-white/30" />
      </div>

      {/* Camera shutter flash */}
      {shutterFlashKey > 0 && (
        <div
          key={shutterFlashKey}
          className="pointer-events-none absolute inset-0 z-40 bg-[#F6F4EE] animate-shutter-flash"
        />
      )}

      {/* Measured top & bottom edge scrims keeping center 3D viewport crystal clear */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 via-black/25 to-transparent z-10" />
      {!hudCollapsed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/82 via-black/35 to-transparent z-10" />
      )}

      {/* Low-occlusion HUD overlay */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
        {/* TOP PERIMETER CLUSTER */}
        <div className="flex items-start justify-between gap-4">
          {/* Top-Left: Destination, Compass & Stamps */}
          <div className="pointer-events-auto max-w-sm">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className="font-display text-lg sm:text-xl font-semibold text-[#F6F4EE] tracking-tight">
                {destinationTitle}
              </h1>
              <span className="font-mono tabular-nums text-xs font-medium text-[#E6E4DD]">
                {formatCompass(headingDeg)}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#D1D4D9]">
              <span>{regionLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{currentAtmosphere}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{distanceMeters}m</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {capturedCount} {capturedCount === 1 ? 'Postcard' : 'Postcards'}
              </span>
            </div>

            {!hudCollapsed && (
              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={() => setShowObjectives((prev) => !prev)}
                  className="text-[11px] font-mono text-[#D1D4D9] hover:text-white transition-colors cursor-pointer"
                >
                  Expedition Stamps ({completedStamps}/3) {showObjectives ? '▾' : '▸'}
                </button>
                {showObjectives && (
                  <ul className="mt-1.5 space-y-1 text-xs">
                    {objectives.map((obj) => (
                      <li
                        key={obj.id}
                        className={`flex items-center gap-2 ${
                          obj.completed ? 'text-[#C99B3B]' : 'text-[#C4C7CC]'
                        }`}
                      >
                        <span
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border ${
                            obj.completed
                              ? 'bg-[#C99B3B] border-[#C99B3B] text-[#111315]'
                              : 'border-white/25 bg-[#111315]/75'
                          }`}
                        >
                          {obj.completed && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className={obj.completed ? 'line-through opacity-85' : ''}>
                          {obj.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Top-Right: Audio, Pause, Finish */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#14171A]/90 text-[#F2F1EC] border border-white/15 hover:bg-[#23272D] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#A4A8AE]" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14171A]/90 px-3.5 py-2.5 text-xs font-semibold text-[#F2F1EC] border border-white/15 hover:bg-[#23272D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pause className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>

            <button
              type="button"
              onClick={onEndSession}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2A1716]/92 px-3.5 py-2.5 text-xs font-semibold text-[#FADAD6] border border-[#D94A38]/40 hover:bg-[#3A1E1C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Finish</span>
            </button>
          </div>
        </div>

        {/* BOTTOM COLLAPSIBLE CONTROL DOCK */}
        <div className="flex flex-col items-center gap-2">
          {/* Live Toast / Status */}
          {(toastMessage || steeringStatus) && (
            <div className="pointer-events-auto rounded-md bg-[#14171A]/94 px-3.5 py-1.5 text-xs text-[#F2F1EC] border border-white/15">
              {toastMessage ?? steeringStatus}
            </div>
          )}

          {/* Collapse / Expand HUD toggle (H shortcut) */}
          <button
            type="button"
            onClick={onToggleHudCollapsed}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md bg-[#14171A]/88 px-3 py-1 text-[11px] font-mono text-[#D1D4D9] border border-white/12 hover:text-white hover:bg-[#22262B] transition-colors cursor-pointer"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show Controls (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide Controls (H)</span>
              </>
            )}
          </button>

          {!hudCollapsed && (
            <div className="pointer-events-auto w-full max-w-[960px] rounded-xl bg-[#14171A]/92 border border-white/14 p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              {/* Left: Movement & Look Keycaps */}
              <div className="flex items-center justify-center lg:justify-start gap-3 shrink-0">
                <div className="flex flex-col items-center gap-1">
                  {renderKeyCap('key_w', 'W', 'Move forward')}
                  <div className="flex items-center gap-1">
                    {renderKeyCap('key_a', 'A', 'Strafe left')}
                    {renderKeyCap('key_s', 'S', 'Move backward')}
                    {renderKeyCap('key_d', 'D', 'Strafe right')}
                  </div>
                </div>

                <div className="flex flex-col items-center gap-1">
                  {renderKeyCap('arrow_up', <ArrowUp className="h-3.5 w-3.5" />, 'Look up')}
                  <div className="flex items-center gap-1">
                    {renderKeyCap('arrow_left', <ArrowLeft className="h-3.5 w-3.5" />, 'Turn left')}
                    {renderKeyCap('arrow_down', <ArrowDown className="h-3.5 w-3.5" />, 'Look down')}
                    {renderKeyCap('arrow_right', <ArrowRight className="h-3.5 w-3.5" />, 'Turn right')}
                  </div>
                </div>
              </div>

              {/* Center/Right: Weather Presets + Gemini Flash Prompt + Snap Shutter */}
              <div className="flex flex-1 flex-col gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {ATMOSPHERE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => onSelectAtmospherePreset(preset)}
                      className="rounded-md bg-[#1E2228] px-2.5 py-1.5 text-xs font-medium text-[#E6E4DD] border border-white/12 hover:border-[#C99B3B] hover:text-white transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <form
                    onSubmit={onSubmitLivePrompt}
                    className="flex flex-1 items-center rounded-lg bg-[#0E1012] border border-white/14 focus-within:border-[#C99B3B] overflow-hidden"
                  >
                    <input
                      ref={promptInputRef}
                      type="text"
                      value={livePromptValue}
                      onChange={(e) => onLivePromptChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          e.currentTarget.blur();
                        }
                      }}
                      placeholder="Prompt any weather or time of day (/ to focus)..."
                      className="w-full bg-transparent px-3 py-2 text-xs text-[#F6F4EE] placeholder:text-[#8E949C] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isDirectingWeather || !livePromptValue.trim() || isLoading}
                      aria-label="Apply live weather prompt"
                      className="inline-flex h-8 w-9 shrink-0 items-center justify-center text-[#E6E4DD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-35"
                    >
                      {isDirectingWeather ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </form>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onSnapPostcard}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#D94A38] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E25644] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Snap Postcard</span>
                    <span className="hidden sm:inline font-mono text-[10px] opacity-85">
                      Space
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
