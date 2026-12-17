export interface SeedReferenceImage {
  mime_type: 'image/jpeg';
  data: string;
}

// Keep base64 payload lightweight for fast uploads and Gemini Flash vision analysis.
const MAX_BASE64_CHARS = 52_000;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode landscape image.'));
    img.src = src;
  });
}

function drawCover16x9(
  img: HTMLImageElement,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const targetRatio = width / height;
  const sourceRatio = img.naturalWidth / img.naturalHeight;

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (sourceRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
  return canvas;
}

export interface PreparedSeedImage {
  referenceImage: SeedReferenceImage;
  previewDataUrl: string;
  byteSize: number;
}

export async function prepareSeedImageFromUrl(url: string): Promise<PreparedSeedImage> {
  const img = await loadImageElement(url);
  return compressImageElementToSeed(img);
}

export async function prepareSeedImageFromFile(file: File): Promise<PreparedSeedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return compressImageElementToSeed(img);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function compressImageElementToSeed(img: HTMLImageElement): PreparedSeedImage {
  // High-res preview for the Studio UI
  const previewCanvas = drawCover16x9(img, 960, 540);
  const previewDataUrl = previewCanvas.toDataURL('image/jpeg', 0.86);

  // Iterative compression for WebRTC DataChannel (< 64 KB total JSON)
  const dimensionSteps: Array<[number, number]> = [
    [640, 360],
    [512, 288],
    [448, 252],
    [384, 216],
  ];
  const qualitySteps = [0.76, 0.66, 0.56, 0.46, 0.36];

  let bestBase64 = '';

  for (const [w, h] of dimensionSteps) {
    const canvas = drawCover16x9(img, w, h);
    for (const quality of qualitySteps) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const base64 = dataUrl.split(',')[1] ?? '';
      bestBase64 = base64;
      if (base64.length <= MAX_BASE64_CHARS) {
        return {
          referenceImage: {
            mime_type: 'image/jpeg',
            data: base64,
          },
          previewDataUrl,
          byteSize: Math.round((base64.length * 3) / 4),
        };
      }
    }
  }

  return {
    referenceImage: {
      mime_type: 'image/jpeg',
      data: bestBase64,
    },
    previewDataUrl,
    byteSize: Math.round((bestBase64.length * 3) / 4),
  };
}

export interface PostcardCaptureMetadata {
  destinationTitle: string;
  regionLabel: string;
  coordinates: string;
  atmosphereLabel: string;
  dateLabel: string;
  serialNumber: string;
}

export function renderFramedPostcardFromSource(
  source: HTMLCanvasElement | HTMLVideoElement,
  meta: PostcardCaptureMetadata,
): { fullDataUrl: string; storageDataUrl: string } | null {
  const srcW =
    source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const srcH =
    source instanceof HTMLVideoElement ? source.videoHeight : source.height;

  if (source instanceof HTMLVideoElement && source.readyState < 2) {
    return null;
  }
  if (srcW === 0 || srcH === 0) {
    return null;
  }

  // Capture raw clean frame onto archival postcard stock (1440 x 960)
  const cardW = 1440;
  const cardH = 960;
  const padX = 56;
  const padTop = 56;
  const frameW = cardW - padX * 2;
  const frameH = Math.round((frameW * 9) / 16);

  const canvas = document.createElement('canvas');
  canvas.width = cardW;
  canvas.height = cardH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Archival warm-white postcard paper stock
  ctx.fillStyle = '#F6F4EE';
  ctx.fillRect(0, 0, cardW, cardH);

  // Subtle double hairline border
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, cardW - 40, cardH - 40);

  // Draw cover-cropped 16:9 frame
  const sourceRatio = srcW / srcH;
  const targetRatio = frameW / frameH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (sourceRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, padTop, frameW, frameH);
  ctx.clip();
  ctx.drawImage(source, sx, sy, sw, sh, padX, padTop, frameW, frameH);
  ctx.restore();

  // Thin crisp frame line around photograph
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(padX, padTop, frameW, frameH);

  // Bottom typography band
  const footerTop = padTop + frameH + 34;

  ctx.fillStyle = '#181A1D';
  ctx.font = '600 36px "Fraunces", Georgia, serif';
  ctx.textBaseline = 'top';
  ctx.fillText(meta.destinationTitle, padX, footerTop);

  ctx.fillStyle = '#52575F';
  ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `${meta.regionLabel}  ·  ${meta.atmosphereLabel}`,
    padX,
    footerTop + 48,
  );

  // Right-side postmark and coordinates
  ctx.textAlign = 'right';
  ctx.fillStyle = '#B83D2D';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(`DRIFTPOST  ${meta.serialNumber}`, cardW - padX, footerTop + 6);

  ctx.fillStyle = '#52575F';
  ctx.font = '400 16px "JetBrains Mono", monospace';
  ctx.fillText(
    `${meta.coordinates}  ·  ${meta.dateLabel}`,
    cardW - padX,
    footerTop + 34,
  );

  // Circular postmark cancellation mark
  const markX = cardW - padX - 245;
  const markY = footerTop + 30;
  ctx.save();
  ctx.strokeStyle = 'rgba(184, 61, 45, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(markX, markY, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(markX, markY, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const fullDataUrl = canvas.toDataURL('image/png');

  // Smaller JPEG copy for localStorage album persistence
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 720;
  thumbCanvas.height = 480;
  const tctx = thumbCanvas.getContext('2d');
  if (tctx) {
    tctx.drawImage(canvas, 0, 0, 720, 480);
  }
  const storageDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.82);

  return { fullDataUrl, storageDataUrl };
}
