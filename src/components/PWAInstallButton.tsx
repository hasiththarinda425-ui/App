import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'default' | 'header' | 'banner';
}

export function PWAInstallButton({ compact = false, variant = 'default' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  // Hide completely when already running as an installed app
  if (isInstalled) {
    return null;
  }

  if (variant === 'banner' && bannerDismissed) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setCopied(false);
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    const url = window.location.origin;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
    }
    setTimeout(() => setCopied(false), 2500);
  };

  const buttonClassName =
    variant === 'header'
      ? 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#1E5631]/45 bg-[#E7F0EA] px-2.5 py-2 text-xs font-semibold text-[#143B21] transition-colors hover:bg-[#D8E8DD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2 sm:px-3'
      : `inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#1E5631]/40 bg-[#F2F7F4] font-semibold text-[#143B21] transition-colors hover:bg-[#E4EFE7] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`;

  return (
    <>
      {variant === 'banner' ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#BDD4C3] bg-[#F2F7F4] px-3.5 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#143B21] sm:text-sm">
              දුරකථනයට ඇප් එකක් ලෙස Install කරන්න
            </div>
            <div className="truncate text-[11px] text-[#3B5242] sm:text-xs">
              {isInstallable
                ? 'එක් ක්ලික් එකකින් Home Screen එකට දාගෙන offline භාවිතා කරන්න.'
                : 'Home Screen එකට දාගැනීමේ පියවර බැලීමට Install ඔබන්න.'}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleClick}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1E5631] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#143B21] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Install</span>
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="වසන්න"
              className="cursor-pointer rounded p-1 text-[#525E55] hover:bg-[#E2ECE5]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="ඇප් එක Install කරන්න"
          className={buttonClassName}
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {variant === 'header' ? (
            <>
              <span className="hidden xl:inline">ඇප් එක Install</span>
              <span className="xl:hidden">Install</span>
            </>
          ) : (
            <span>ඇප් එක Install</span>
          )}
        </button>
      )}

      {showGuide &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
            className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-lg border border-[#D4DAD2] bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-[#E6EAE5] px-5 py-4">
                <h2 id="pwa-guide-title" className="text-base font-bold text-[#17201A]">
                  දුරකථනයට ඇප් එකක් ලෙස දාගන්න
                </h2>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="වසන්න"
                  className="cursor-pointer rounded p-1 text-[#525E55] hover:bg-[#EEF2EE]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-3 px-5 py-4 text-sm text-[#37423A]">
                {isInIframe && (
                  <p className="rounded-md border border-[#E7D3A3] bg-[#FFFBEB] px-3 py-2 text-xs text-[#784900]">
                    මෙම preview කවුළුව ඇතුළේ Install popup එක ස්වයංක්‍රීයව එන්නේ නැත. පළමුව ඇප් එක Publish කර, එම ලින්ක් එක Google Chrome හෝ Safari හි වෙනම tab එකක විවෘත කරන්න.
                  </p>
                )}

                {isIOS ? (
                  <ol className="list-decimal space-y-2 pl-5 text-xs">
                    <li>Safari බ්‍රවුසරයේ යට තියෙන <strong>Share</strong> බොත්තම ඔබන්න.</li>
                    <li>පහළට ගොස් <strong>Add to Home Screen</strong> තෝරන්න.</li>
                    <li>දකුණු පැත්තේ උඩ <strong>Add</strong> ඔබන්න — දැන් Home Screen එකේ ඇප් එකක් වගේ පෙනේ.</li>
                  </ol>
                ) : (
                  <>
                    <p className="text-xs font-semibold text-[#17201A]">Android (Google Chrome):</p>
                    <ol className="list-decimal space-y-1.5 pl-5 text-xs">
                      <li>ඇප් ලින්ක් එක <strong>Google Chrome</strong> එකේ වෙනම tab එකක විවෘත කරන්න.</li>
                      <li>උඩ දකුණු කෙළවරේ තිත් 3 (⋮) මෙනුව ඔබන්න.</li>
                      <li><strong>Install app</strong> හෝ <strong>Add to Home screen</strong> තෝරන්න.</li>
                    </ol>
                    <p className="pt-1 text-xs font-semibold text-[#17201A]">iPhone / iPad (Safari):</p>
                    <ol className="list-decimal space-y-1.5 pl-5 text-xs">
                      <li><strong>Share</strong> බොත්තම ඔබා <strong>Add to Home Screen</strong> තෝරන්න.</li>
                    </ol>
                  </>
                )}

                <p className="rounded-md bg-[#F2F7F4] px-3 py-2 text-xs text-[#143B21]">
                  Install කළ පසු internet නැතිවත් (offline) දළු සටහන් දාන්න සහ බලන්න පුළුවන්.
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#E6EAE5] px-5 py-3">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-2 text-xs font-semibold text-[#17201A] hover:bg-[#F5F6F4]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#1E5631]" aria-hidden="true" />
                      <span>Copy කළා</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>ලින්ක් එක Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="cursor-pointer rounded-md bg-[#1E5631] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143B21]"
                >
                  හරි
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
