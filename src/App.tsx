import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CURATED_DESTINATIONS,
  createExpeditionObjectives,
  formatPostmarkDate,
  formatSerialNumber,
  loadSavedPostcards,
  persistPostcards,
  type AtmospherePreset,
  type CapturedPostcard,
  type CuratedDestination,
  type ExpeditionObjective,
} from './data/destinations';
import {
  prepareSeedImageFromFile,
  renderFramedPostcardFromSource,
  type PreparedSeedImage,
} from './lib/imagePrep';
import { soundFx } from './lib/soundFx';
import type { SharePostcardPayload } from './lib/socialShare';
import { composeWorldWithFlash, directWeatherWithFlash } from './lib/worldApi';
import { DriftpostWorldEngine, type MoveControlKey } from './lib/worldEngine';
import type { WorldSceneSpec } from './types/world';
import { ExpeditionSummaryModal } from './components/ExpeditionSummaryModal';
import { LiveWorldViewport } from './components/LiveWorldViewport';
import { PauseModal } from './components/PauseModal';
import { PostcardAlbumModal } from './components/PostcardAlbumModal';
import { ShareStudioModal } from './components/ShareStudioModal';
import { TitleStudioScreen, type StudioMode } from './components/TitleStudioScreen';

type GamePhase = 'TITLE' | 'LOADING' | 'PLAYING' | 'PAUSED' | 'SUMMARY';

const KEY_CODE_TO_MOVE: Record<string, MoveControlKey> = {
  KeyW: 'key_w',
  KeyA: 'key_a',
  KeyS: 'key_s',
  KeyD: 'key_d',
  ArrowUp: 'arrow_up',
  ArrowDown: 'arrow_down',
  ArrowLeft: 'arrow_left',
  ArrowRight: 'arrow_right',
};

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [studioMode, setStudioMode] = useState<StudioMode>('curated');
  const [selectedDestination, setSelectedDestination] = useState<CuratedDestination>(
    CURATED_DESTINATIONS[0],
  );
  const [customTitle, setCustomTitle] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [uploadedSeed, setUploadedSeed] = useState<PreparedSeedImage | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessingUpload, setIsProcessingUpload] = useState(false);

  const [activeSpec, setActiveSpec] = useState<WorldSceneSpec | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadingStage, setLoadingStage] = useState('Composing 3D landscape...');
  const [currentAtmosphere, setCurrentAtmosphere] = useState('Opening Light');
  const [hasShiftedAtmosphere, setHasShiftedAtmosphere] = useState(false);
  const [headingDeg, setHeadingDeg] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [endedReason, setEndedReason] = useState('Expedition Complete');

  const [activeKeys, setActiveKeys] = useState<Set<MoveControlKey>>(() => new Set());
  const [livePromptValue, setLivePromptValue] = useState('');
  const [steeringStatus, setSteeringStatus] = useState<string | null>(null);
  const [isDirectingWeather, setIsDirectingWeather] = useState(false);
  const [shutterFlashKey, setShutterFlashKey] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);

  const [objectives, setObjectives] = useState<ExpeditionObjective[]>(() =>
    createExpeditionObjectives(),
  );
  const [albumCards, setAlbumCards] = useState<CapturedPostcard[]>(() =>
    loadSavedPostcards(),
  );
  const [sessionPostcards, setSessionPostcards] = useState<CapturedPostcard[]>([]);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePostcardPayload | null>(null);
  const [muted, setMuted] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const promptInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<DriftpostWorldEngine | null>(null);
  const abortLoadRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const previewTitle =
    studioMode === 'curated'
      ? selectedDestination.title
      : customTitle.trim() ||
        (studioMode === 'photo' && uploadedFileName
          ? uploadedFileName.replace(/\.[^.]+$/, '')
          : 'Dream Destination');

  const previewRegion =
    studioMode === 'curated'
      ? selectedDestination.region
      : studioMode === 'photo'
        ? 'Uploaded Landscape'
        : 'Custom Dream World';

  const activeTitle = activeSpec?.title ?? previewTitle;
  const activeRegion = activeSpec?.region ?? previewRegion;
  const activeCoordinates = activeSpec?.coordinates ?? selectedDestination.coordinates;

  const activeBackdropUrl =
    studioMode === 'photo' && uploadedSeed
      ? uploadedSeed.previewDataUrl
      : selectedDestination.imageUrl;

  const canEnterWorld =
    studioMode === 'curated'
      ? true
      : studioMode === 'prompt'
        ? customPrompt.trim().length >= 5
        : uploadedSeed !== null;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const destroyEngine = useCallback(() => {
    const eng = engineRef.current;
    engineRef.current = null;
    setActiveKeys(new Set());
    if (eng) {
      eng.dispose();
    }
  }, []);

  // Mount Three.js engine when activeSpec is ready and viewport is active
  useEffect(() => {
    const isWorldMounted = phase === 'PLAYING' || phase === 'PAUSED';
    if (!isWorldMounted || !activeSpec || !canvasMountRef.current) {
      return;
    }

    const engine = new DriftpostWorldEngine(canvasMountRef.current, activeSpec, {
      onTelemetry: ({ headingDeg: h, distanceMeters: d }) => {
        setHeadingDeg(h);
        setDistanceMeters(d);
      },
      onFootstep: () => {
        soundFx.playFootstep();
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
  }, [activeSpec, phase === 'PLAYING' || phase === 'PAUSED']);

  // Keep engine paused state synced cleanly without tearing down WebGL
  useEffect(() => {
    engineRef.current?.setPaused(phase === 'PAUSED');
  }, [phase]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      destroyEngine();
    };
  }, [destroyEngine]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundFx.setMuted(next);
      return next;
    });
  }, []);

  const handleUploadFile = useCallback(
    async (file: File) => {
      setUploadError(null);
      setIsProcessingUpload(true);
      try {
        const prepared = await prepareSeedImageFromFile(file);
        setUploadedSeed(prepared);
        setUploadedFileName(file.name);
        if (!customTitle.trim()) {
          setCustomTitle(file.name.replace(/\.[^.]+$/, ''));
        }
        soundFx.playUiTick();
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Unable to process this image file.',
        );
      } finally {
        setIsProcessingUpload(false);
      }
    },
    [customTitle],
  );

  const handleEnterWorld = useCallback(async () => {
    if (!canEnterWorld) return;
    soundFx.playUiTick();
    setErrorMessage(null);
    setSessionPostcards([]);
    setObjectives(createExpeditionObjectives());
    setHasShiftedAtmosphere(false);
    setHeadingDeg(0);
    setDistanceMeters(0);
    setHudCollapsed(false);
    setSteeringStatus(null);
    abortLoadRef.current = false;

    if (studioMode === 'curated') {
      const spec = selectedDestination.sceneSpec;
      setActiveSpec(spec);
      setCurrentAtmosphere(spec.atmosphereLabel);
      setPhase('PLAYING');
      return;
    }

    setLoadingStage(
      studioMode === 'photo'
        ? 'Analyzing your landscape photo with Gemini Flash...'
        : 'Directing your dream destination with Gemini Flash...',
    );
    setPhase('LOADING');

    try {
      const composed = await composeWorldWithFlash({
        title: customTitle.trim() || undefined,
        prompt: customPrompt.trim() || undefined,
        imageBase64: studioMode === 'photo' ? uploadedSeed?.referenceImage.data : undefined,
        mimeType: studioMode === 'photo' ? 'image/jpeg' : undefined,
        panoramaUrl: studioMode === 'photo' ? uploadedSeed?.previewDataUrl : undefined,
      });

      if (abortLoadRef.current) return;

      setActiveSpec(composed);
      setCurrentAtmosphere(composed.atmosphereLabel);
      setPhase('PLAYING');
    } catch (err) {
      if (!abortLoadRef.current) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not compose world with Gemini Flash.',
        );
        setPhase('TITLE');
      }
    }
  }, [canEnterWorld, studioMode, selectedDestination, customTitle, customPrompt, uploadedSeed]);

  const handleCancelLoading = useCallback(() => {
    abortLoadRef.current = true;
    setPhase('TITLE');
  }, []);

  const handleEndSession = useCallback(() => {
    setEndedReason('Expedition Finished');
    destroyEngine();
    soundFx.playExpeditionComplete();
    setPhase('SUMMARY');
  }, [destroyEngine]);

  const handleVirtualKeyDown = useCallback((key: MoveControlKey) => {
    engineRef.current?.setKeyState(key, true);
    setActiveKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const handleVirtualKeyUp = useCallback((key: MoveControlKey) => {
    engineRef.current?.setKeyState(key, false);
    setActiveKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const handleSelectAtmospherePreset = useCallback(
    (preset: AtmospherePreset) => {
      engineRef.current?.applyAtmosphere(preset.patch);
      setCurrentAtmosphere(preset.patch.atmosphereLabel);
      setHasShiftedAtmosphere(true);
      soundFx.playAtmosphereShift();
      showToast(`Atmosphere shifted to ${preset.patch.atmosphereLabel}`);
    },
    [showToast],
  );

  const handleSubmitLivePrompt = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = livePromptValue.trim();
      if (!trimmed || !activeSpec || isDirectingWeather) return;

      setLivePromptValue('');
      promptInputRef.current?.blur();
      setIsDirectingWeather(true);
      setSteeringStatus('Directing live weather with Gemini Flash...');

      try {
        const patch = await directWeatherWithFlash({
          prompt: trimmed,
          worldTitle: activeSpec.title,
          biome: activeSpec.biome,
        });
        engineRef.current?.applyAtmosphere(patch);
        setCurrentAtmosphere(patch.atmosphereLabel);
        setHasShiftedAtmosphere(true);
        soundFx.playAtmosphereShift();
        showToast(`Weather shifted to ${patch.atmosphereLabel}`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to apply weather prompt right now.',
        );
      } finally {
        setIsDirectingWeather(false);
        setSteeringStatus(null);
      }
    },
    [livePromptValue, activeSpec, isDirectingWeather, showToast],
  );

  const handleSnapPostcard = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const canvas = engine.getCanvasForCapture();
    const serialNumber = formatSerialNumber(albumCards.length + 1);
    const dateLabel = formatPostmarkDate();

    const captured = renderFramedPostcardFromSource(canvas, {
      destinationTitle: activeTitle,
      regionLabel: activeRegion,
      coordinates: activeCoordinates,
      atmosphereLabel: currentAtmosphere,
      dateLabel,
      serialNumber,
    });

    if (!captured) return;

    soundFx.playShutter();
    setShutterFlashKey((k) => k + 1);

    const newCard: CapturedPostcard = {
      id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      destinationTitle: activeTitle,
      regionLabel: activeRegion,
      coordinates: activeCoordinates,
      atmosphereLabel: currentAtmosphere,
      dateLabel,
      serialNumber,
      imageUrl: captured.storageDataUrl,
      note: activeSpec?.suggestedNote ?? '',
      createdAt: Date.now(),
    };

    const nextRunCount = sessionPostcards.length + 1;
    setSessionPostcards((prev) => [newCard, ...prev]);
    setAlbumCards((prev) => {
      const updated = [newCard, ...prev];
      persistPostcards(updated);
      return updated;
    });

    let earnedNewStamp = false;
    setObjectives((prev) =>
      prev.map((obj) => {
        if (obj.completed) return obj;
        if (obj.id === 'first-shot') {
          earnedNewStamp = true;
          return { ...obj, completed: true };
        }
        if (obj.id === 'atmosphere-shot' && hasShiftedAtmosphere) {
          earnedNewStamp = true;
          return { ...obj, completed: true };
        }
        if (obj.id === 'explorer-shot' && nextRunCount >= 3 && distanceMeters >= 15) {
          earnedNewStamp = true;
          return { ...obj, completed: true };
        }
        return obj;
      }),
    );

    if (earnedNewStamp) {
      window.setTimeout(() => soundFx.playStamp(), 140);
      showToast(`Postcard ${serialNumber} developed · Expedition stamp earned`);
    } else {
      showToast(`Postcard ${serialNumber} saved to album`);
    }
  }, [
    albumCards.length,
    activeTitle,
    activeRegion,
    activeCoordinates,
    currentAtmosphere,
    activeSpec,
    sessionPostcards.length,
    hasShiftedAtmosphere,
    distanceMeters,
    showToast,
  ]);

  // Global keyboard bindings: Title Start, WASD/Arrows movement, Space shutter, / weather prompt, H HUD toggle, Esc pause
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (sharePayload) {
        if (e.key === 'Escape') setSharePayload(null);
        return;
      }
      if (albumOpen) {
        if (e.key === 'Escape') setAlbumOpen(false);
        return;
      }

      if (phase === 'TITLE') {
        if (e.key === 'Enter' && !isTypingTarget(e.target) && canEnterWorld) {
          e.preventDefault();
          void handleEnterWorld();
        }
        return;
      }

      if (phase === 'PAUSED') {
        if (e.key === 'Escape') {
          e.preventDefault();
          setPhase('PLAYING');
        }
        return;
      }

      if (phase !== 'PLAYING') return;
      if (isTypingTarget(e.target)) return;

      if (e.key === '/') {
        e.preventDefault();
        engineRef.current?.releaseAllKeys();
        setActiveKeys(new Set());
        setHudCollapsed(false);
        window.requestAnimationFrame(() => promptInputRef.current?.focus());
        return;
      }

      if (e.code === 'KeyH') {
        if (e.repeat) return;
        e.preventDefault();
        setHudCollapsed((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        engineRef.current?.releaseAllKeys();
        setActiveKeys(new Set());
        setPhase('PAUSED');
        return;
      }

      if (e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        handleSnapPostcard();
        return;
      }

      const moveKey = KEY_CODE_TO_MOVE[e.code];
      if (moveKey) {
        e.preventDefault();
        if (e.repeat) return;
        handleVirtualKeyDown(moveKey);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const moveKey = KEY_CODE_TO_MOVE[e.code];
      if (moveKey) {
        handleVirtualKeyUp(moveKey);
      }
    };

    const handleWindowBlur = () => {
      engineRef.current?.releaseAllKeys();
      setActiveKeys(new Set());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    phase,
    albumOpen,
    sharePayload,
    canEnterWorld,
    handleEnterWorld,
    handleSnapPostcard,
    handleVirtualKeyDown,
    handleVirtualKeyUp,
  ]);

  const handleUpdatePostcardNote = useCallback((id: string, note: string) => {
    setAlbumCards((prev) => {
      const updated = prev.map((card) => (card.id === id ? { ...card, note } : card));
      persistPostcards(updated);
      return updated;
    });
    setSessionPostcards((prev) =>
      prev.map((card) => (card.id === id ? { ...card, note } : card)),
    );
  }, []);

  const handleDeletePostcard = useCallback((id: string) => {
    setAlbumCards((prev) => {
      const updated = prev.filter((card) => card.id !== id);
      persistPostcards(updated);
      return updated;
    });
    setSessionPostcards((prev) => prev.filter((card) => card.id !== id));
  }, []);

  return (
    <main className="h-screen w-screen overflow-hidden bg-[#111315]">
      {phase === 'TITLE' && (
        <TitleStudioScreen
          mode={studioMode}
          onModeChange={(nextMode) => {
            soundFx.playUiTick();
            setStudioMode(nextMode);
            setErrorMessage(null);
          }}
          selectedDestination={selectedDestination}
          onSelectDestination={(dest) => {
            soundFx.playUiTick();
            setSelectedDestination(dest);
            setErrorMessage(null);
          }}
          customTitle={customTitle}
          onCustomTitleChange={setCustomTitle}
          customPrompt={customPrompt}
          onCustomPromptChange={setCustomPrompt}
          uploadedSeed={uploadedSeed}
          uploadedFileName={uploadedFileName}
          uploadError={uploadError}
          isProcessingUpload={isProcessingUpload}
          onUploadFile={handleUploadFile}
          onClearUpload={() => {
            setUploadedSeed(null);
            setUploadedFileName('');
            setUploadError(null);
          }}
          albumCount={albumCards.length}
          onOpenAlbum={() => {
            soundFx.playUiTick();
            setAlbumOpen(true);
          }}
          onOpenShare={() => {
            soundFx.playUiTick();
            setSharePayload({
              title: previewTitle,
              region: previewRegion,
              atmosphere:
                studioMode === 'curated' ? selectedDestination.atmosphere : 'Interactive 3D',
              imageUrl: activeBackdropUrl,
            });
          }}
          onEnterWorld={() => void handleEnterWorld()}
          canEnterWorld={canEnterWorld}
          errorMessage={errorMessage}
          onDismissError={() => setErrorMessage(null)}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {(phase === 'LOADING' || phase === 'PLAYING' || phase === 'PAUSED') && (
        <LiveWorldViewport
          canvasMountRef={canvasMountRef}
          isLoading={phase === 'LOADING'}
          loadingStage={loadingStage}
          backdropPreviewUrl={activeBackdropUrl}
          destinationTitle={activeTitle}
          regionLabel={activeRegion}
          currentAtmosphere={currentAtmosphere}
          headingDeg={headingDeg}
          distanceMeters={distanceMeters}
          capturedCount={sessionPostcards.length}
          objectives={objectives}
          activeKeys={activeKeys}
          steeringStatus={steeringStatus}
          isDirectingWeather={isDirectingWeather}
          shutterFlashKey={shutterFlashKey}
          toastMessage={toastMessage}
          muted={muted}
          hudCollapsed={hudCollapsed}
          onToggleHudCollapsed={() => setHudCollapsed((prev) => !prev)}
          promptInputRef={promptInputRef}
          livePromptValue={livePromptValue}
          onLivePromptChange={setLivePromptValue}
          onSubmitLivePrompt={(e) => void handleSubmitLivePrompt(e)}
          onSelectAtmospherePreset={handleSelectAtmospherePreset}
          onVirtualKeyDown={handleVirtualKeyDown}
          onVirtualKeyUp={handleVirtualKeyUp}
          onSnapPostcard={handleSnapPostcard}
          onToggleMute={handleToggleMute}
          onPause={() => {
            engineRef.current?.releaseAllKeys();
            setActiveKeys(new Set());
            setPhase('PAUSED');
          }}
          onEndSession={handleEndSession}
          onCancelLoading={handleCancelLoading}
        />
      )}

      {phase === 'PAUSED' && (
        <PauseModal
          destinationTitle={activeTitle}
          distanceMeters={distanceMeters}
          objectives={objectives}
          sessionPostcards={sessionPostcards}
          onResume={() => setPhase('PLAYING')}
          onEndSession={handleEndSession}
        />
      )}

      {phase === 'SUMMARY' && (
        <ExpeditionSummaryModal
          destinationTitle={activeTitle}
          regionLabel={activeRegion}
          endedReason={endedReason}
          objectives={objectives}
          sessionPostcards={sessionPostcards}
          onPlayAgain={() => void handleEnterWorld()}
          onReturnToStudio={() => setPhase('TITLE')}
          onOpenAlbum={() => setAlbumOpen(true)}
          onShareCard={(card) => {
            setSharePayload({
              title: card.destinationTitle,
              region: card.regionLabel,
              atmosphere: card.atmosphereLabel,
              imageUrl: card.imageUrl,
              note: card.note,
            });
          }}
        />
      )}

      {albumOpen && (
        <PostcardAlbumModal
          cards={albumCards}
          onClose={() => setAlbumOpen(false)}
          onUpdateNote={handleUpdatePostcardNote}
          onDeleteCard={handleDeletePostcard}
          onShareCard={(card) => {
            setSharePayload({
              title: card.destinationTitle,
              region: card.regionLabel,
              atmosphere: card.atmosphereLabel,
              imageUrl: card.imageUrl,
              note: card.note,
            });
          }}
        />
      )}

      {sharePayload && (
        <ShareStudioModal
          payload={sharePayload}
          onClose={() => setSharePayload(null)}
        />
      )}
    </main>
  );
}
