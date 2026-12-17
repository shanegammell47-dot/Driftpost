import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share2, X } from 'lucide-react';
import {
  buildLinkedInShareHref,
  buildSocialCaption,
  buildXShareHref,
  canUseNativeShare,
  copyTextToClipboard,
  getShareUrl,
  triggerNativeShare,
  type SharePostcardPayload,
} from '../lib/socialShare';

interface ShareStudioModalProps {
  payload: SharePostcardPayload;
  onClose: () => void;
}

export function ShareStudioModal({ payload, onClose }: ShareStudioModalProps) {
  const [caption, setCaption] = useState(() => buildSocialCaption(payload));
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const shareUrl = getShareUrl();
  const nativeSupported = canUseNativeShare();

  const handleCopyCaption = async () => {
    const ok = await copyTextToClipboard(caption);
    if (ok) {
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    const result = await triggerNativeShare(payload, caption);
    if (result === 'shared') {
      setShareFeedback('Shared successfully.');
    } else if (result === 'unsupported') {
      setShareFeedback('Use Copy Caption or the social links below to post.');
    }
  };

  const handleDownloadImage = () => {
    if (!payload.imageUrl) return;
    const link = document.createElement('a');
    link.href = payload.imageUrl;
    const slug = payload.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `driftpost-${slug || 'postcard'}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share to Social Media"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-xl rounded-xl bg-[#181B1F] border border-white/12 text-[#F2F1EC] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F6F4EE]">
              Share to Social Media
            </h2>
            <p className="text-xs text-[#9EA3AA] mt-0.5">
              {payload.title} · {payload.region}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#C4C7CC] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Preview Strip */}
          {payload.imageUrl && (
            <div className="flex items-center gap-4 rounded-lg bg-[#111315] p-3 border border-white/10">
              <img
                src={payload.imageUrl}
                alt={payload.title}
                referrerPolicy="no-referrer"
                className="h-20 w-32 rounded object-cover shrink-0 border border-white/10"
              />
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-semibold text-[#F6F4EE] truncate">
                  {payload.title}
                </div>
                <div className="text-xs text-[#9EA3AA] truncate mt-0.5">
                  {payload.region} · {payload.atmosphere}
                </div>
                <button
                  type="button"
                  onClick={handleDownloadImage}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#E6E4DD] underline underline-offset-4 hover:text-[#D94A38] transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Postcard Image</span>
                </button>
              </div>
            </div>
          )}

          {/* Editable Social Caption */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="social-caption-box" className="text-xs font-medium text-[#C4C7CC]">
                Ready-to-Post Caption
              </label>
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F6F4EE] hover:text-[#D94A38] transition-colors cursor-pointer"
              >
                {copiedCaption ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#58C48B]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Caption</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              id="social-caption-box"
              rows={5}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full resize-none rounded-lg bg-[#111315] p-3 text-xs leading-relaxed text-[#F2F1EC] border border-white/12 focus:border-[#D94A38] focus:outline-none"
            />
          </div>

          {shareFeedback && (
            <p className="text-xs text-[#C99B3B]">{shareFeedback}</p>
          )}

          {/* Share Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {nativeSupported && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D94A38] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E25644] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share Postcard</span>
              </button>
            )}

            <a
              href={buildXShareHref(caption)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#23282E] px-4 py-2.5 text-xs font-semibold text-[#F6F4EE] border border-white/12 hover:bg-[#2E343C] transition-colors whitespace-nowrap"
            >
              <span>Post to X</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#9EA3AA]" />
            </a>

            <a
              href={buildLinkedInShareHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#23282E] px-4 py-2.5 text-xs font-semibold text-[#F6F4EE] border border-white/12 hover:bg-[#2E343C] transition-colors whitespace-nowrap"
            >
              <span>LinkedIn</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#9EA3AA]" />
            </a>

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-transparent px-3.5 py-2.5 text-xs font-medium text-[#C4C7CC] border border-white/12 hover:bg-white/5 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#58C48B]" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy App Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
