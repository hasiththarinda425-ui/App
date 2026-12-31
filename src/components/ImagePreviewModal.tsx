import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, Share2, X } from 'lucide-react';
import {
  hasNativeAndroidBridge,
  isAndroidWebView,
  trySaveViaNativeAndroidBridge,
  type GeneratedSheetImage,
} from '../utils/exportImage';

interface ImagePreviewModalProps {
  image: GeneratedSheetImage;
  onClose: () => void;
}

export function ImagePreviewModal({ image, onClose }: ImagePreviewModalProps) {
  const [downloaded, setDownloaded] = useState(false);
  const [shareNote, setShareNote] = useState('');
  const [webViewDataUrl, setWebViewDataUrl] = useState<string>('');
  const [inWebView] = useState<boolean>(() => isAndroidWebView() || hasNativeAndroidBridge());

  // Precompute base64 data URL only inside Android WebView so APK DownloadListener/bridge never hits blob: URIs
  useEffect(() => {
    if (!inWebView) return;
    let active = true;
    image
      .getDataUrl()
      .then((url) => {
        if (active) setWebViewDataUrl(url);
      })
      .catch(() => {
        // Keep blob URL if FileReader fails
      });
    return () => {
      active = false;
    };
  }, [image, inWebView]);

  const canShareFile =
    typeof navigator !== 'undefined' &&
    Boolean(image.file) &&
    typeof navigator.share === 'function' &&
    (typeof navigator.canShare !== 'function' ||
      navigator.canShare({ files: [image.file as File] }));

  const handleShare = async () => {
    if (!image.file || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: 'ඇහැලකන්ද ගොමිල දළු කිරීම් ලේඛණය',
        files: [image.file],
      });
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setShareNote('Share කළ නොහැකි විය. Download බොත්තම ඔබන්න.');
        setTimeout(() => setShareNote(''), 3000);
      }
    }
  };

  const handleWebViewDownloadClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!inWebView) {
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 3000);
      return;
    }

    // If the APK provides a native JS bridge, save directly via Android MediaStore/Downloads (zero logout/crash)
    if (hasNativeAndroidBridge()) {
      e.preventDefault();
      e.stopPropagation();
      try {
        const dataUrl = webViewDataUrl || (await image.getDataUrl());
        const saved = trySaveViaNativeAndroidBridge(dataUrl, image.filename, 'image/png');
        if (saved) {
          setDownloaded(true);
          setShareNote('පින්තූරය දුරකථනයට Save කිරීමට යවන ලදී.');
          setTimeout(() => {
            setDownloaded(false);
            setShareNote('');
          }, 3500);
          return;
        }
      } catch {
        // Fall through to gentle guidance below
      }
      setShareNote('Save කිරීමට නොහැකි විය. පින්තූරය දිගු වේලාවක් ඔබා Save image තෝරන්න.');
      setTimeout(() => setShareNote(''), 4000);
      return;
    }

    // No native bridge detected inside WebView:
    // If data URL isn't ready yet, prevent clicking a blob: link that Android DownloadManager cannot handle
    if (!webViewDataUrl) {
      e.preventDefault();
      try {
        const readyUrl = await image.getDataUrl();
        setWebViewDataUrl(readyUrl);
        setShareNote('පින්තූරය සූදානම්! නැවත PNG Download බොත්තම ඔබන්න.');
        setTimeout(() => setShareNote(''), 3500);
      } catch {
        setShareNote('පින්තූරය දිගු වේලාවක් ඔබාගෙන "Download image" තෝරන්න.');
        setTimeout(() => setShareNote(''), 4000);
      }
      return;
    }

    // Allow the real anchor download using data:image/png;base64,... (safe for WebView DownloadListener)
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  // Use data URL for preview/download inside Android WebView, keep fast blob URL in normal browsers
  const imgSrc = inWebView && webViewDataUrl ? webViewDataUrl : image.url;
  const downloadHref = inWebView && webViewDataUrl ? webViewDataUrl : image.url;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="png-preview-title"
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#E6EAE5] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 id="png-preview-title" className="truncate text-sm font-bold text-[#17201A] sm:text-base">
              වගුවේ පින්තූරය (PNG)
            </h2>
            <p className="text-[11px] text-[#525E55] sm:text-xs">
              සටහන් {image.rowCount} · සියලුම තීරු සහ පේළි ඇතුළත් · {image.filename}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="වසන්න"
            className="cursor-pointer rounded p-1.5 text-[#525E55] hover:bg-[#EEF2EE] hover:text-[#17201A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-[#EEF2EE] p-3 sm:p-5">
          <div className="mx-auto w-fit max-w-full overflow-hidden rounded border border-[#C8D0C7] bg-white shadow-sm">
            <img
              src={imgSrc}
              alt="ඇහැලකන්ද ගොමිල දළු කිරීම් ලේඛණය"
              className="block h-auto w-full max-w-full select-auto"
            />
          </div>
          <p className="mt-3 text-center text-[11px] text-[#525E55]">
            Android / iPhone හි බාගත කිරීමට පහත <strong>PNG Download</strong> බොත්තම ඔබන්න (හෝ පින්තූරය දිගු වේලාවක් ඔබාගෙන <strong>Download image / Save image</strong> තෝරන්න).
          </p>
          {shareNote && (
            <p className="mt-2 text-center text-xs font-medium text-[#143B21]">
              {shareNote}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EAE5] bg-white px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md border border-[#CDD4CC] bg-white px-4 py-2 text-xs font-semibold text-[#37423A] hover:bg-[#F5F6F4]"
          >
            වසන්න
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {canShareFile && (
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#1E5631]/40 bg-[#F2F7F4] px-3.5 py-2 text-xs font-semibold text-[#143B21] hover:bg-[#E4EFE7]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share / WhatsApp
              </button>
            )}
            <a
              href={downloadHref}
              download={image.filename}
              rel="noopener noreferrer"
              onClick={handleWebViewDownloadClick}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#1E5631] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143B21]"
            >
              {downloaded ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Save වෙමින්...
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  PNG Download
                </>
              )}
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
