export interface SharePostcardPayload {
  title: string;
  region: string;
  atmosphere: string;
  imageUrl?: string;
  note?: string;
}

export function getShareUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildSocialCaption(payload: SharePostcardPayload): string {
  const url = getShareUrl();
  const noteLine = payload.note?.trim() ? `\n"${payload.note.trim()}"\n` : '\n';
  return `Stepped inside "${payload.title}" (${payload.region} · ${payload.atmosphere}) in Driftpost — a real-time playable world postcard studio where you walk through any dream destination or landscape photo and shift the weather live.${noteLine}\nExplore it live: ${url}\n#Driftpost #PlayableWorlds #InteractiveArt`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function dataUrlOrPathToFile(
  imageUrl: string,
  filename: string,
): Promise<File | null> {
  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    const type = blob.type || 'image/png';
    return new File([blob], filename, { type });
  } catch {
    return null;
  }
}

export function canUseNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function triggerNativeShare(
  payload: SharePostcardPayload,
  caption: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canUseNativeShare()) return 'unsupported';

  const url = getShareUrl();
  const baseData: ShareData = {
    title: `${payload.title} · Driftpost`,
    text: caption,
    url,
  };

  if (payload.imageUrl && typeof navigator.canShare === 'function') {
    const slug = payload.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const file = await dataUrlOrPathToFile(
      payload.imageUrl,
      `driftpost-${slug || 'postcard'}.png`,
    );
    if (file && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          ...baseData,
          files: [file],
        });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
      }
    }
  }

  try {
    await navigator.share(baseData);
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export function buildXShareHref(caption: string): string {
  const params = new URLSearchParams({ text: caption });
  return `https://x.com/intent/post?${params.toString()}`;
}

export function buildLinkedInShareHref(): string {
  const params = new URLSearchParams({ url: getShareUrl() });
  return `https://www.linkedin.com/sharing/share-offsite/?${params.toString()}`;
}
