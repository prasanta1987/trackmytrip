import { InstallIcon } from './Icons'

export default function PwaInstallPrompt({
  showBanner,
  guideMode,
  platform,
  hasNativePrompt,
  onInstall,
  onDismissBanner,
  onCloseGuide,
}) {
  return (
    <>
      {showBanner && (
        <div
          role="region"
          aria-label="Install RoutePulse GPS"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-sm z-40 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-2xl p-4"
        >
          <div className="flex items-start gap-3">
            <img
              src="/pwa-192x192.png"
              alt="RoutePulse GPS icon"
              className="w-12 h-12 rounded-xl border border-teal-500/30 shadow-sm shrink-0 bg-slate-900"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Install RoutePulse GPS
                </h3>
                <button
                  type="button"
                  onClick={onDismissBanner}
                  aria-label="Dismiss install banner"
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold px-1.5 py-0.5 rounded-md transition"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                Install as a standalone app on your {platform.isMobile ? 'phone' : 'computer'} for faster launch, full-screen maps, and offline trip access.
              </p>
              <div className="flex items-center justify-end gap-2 mt-3">
                <button
                  type="button"
                  onClick={onDismissBanner}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={onInstall}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 shadow-sm transition inline-flex items-center gap-1.5"
                >
                  <InstallIcon className="w-3.5 h-3.5" />
                  Install App
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {guideMode && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onCloseGuide}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <img
                src="/pwa-192x192.png"
                alt="RoutePulse GPS"
                className="w-11 h-11 rounded-xl border border-teal-500/30 shrink-0 bg-slate-900"
              />
              <div className="flex-1 min-w-0">
                <h2
                  id="pwa-install-guide-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  {guideMode === 'ios'
                    ? 'Install on iPhone / iPad'
                    : 'Install RoutePulse GPS on PC & Mobile'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {guideMode === 'ios'
                    ? 'Safari uses the Share menu to install web apps.'
                    : 'Use your browser’s built-in install option to add the app.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseGuide}
                aria-label="Close install instructions"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-sm font-bold px-2 py-1 rounded-lg transition"
              >
                ✕
              </button>
            </div>

            {guideMode === 'ios' ? (
              <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 rounded-xl p-3.5">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>
                    Open this site in <strong>Safari</strong> (iOS requires Safari to install PWAs).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Tap the <strong>Share</strong> icon (square with upward arrow) in the Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Windows / Mac PC (Chrome or Edge)
                  </div>
                  <p className="leading-relaxed">
                    Click the <strong>Install</strong> icon on the right side of the address bar, or open the browser menu (<strong>⋮</strong> / <strong>⋯</strong>) → <strong>Cast, save, and share</strong> / <strong>Apps</strong> → <strong>Install RoutePulse GPS</strong>.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Android Phone (Chrome or Edge)
                  </div>
                  <p className="leading-relaxed">
                    Tap the browser menu (<strong>⋮</strong>) → <strong>Add to Home screen</strong> → <strong>Install app</strong>.
                  </p>
                </div>

                {!hasNativePrompt && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2 leading-relaxed">
                    Tip: If Chrome/Edge does not show the install option on a local dev IP (due to a self-signed certificate), open your deployed HTTPS site (<code>https://startmytrip.web.app</code>) to enable 1-click installation on both PC and Android.
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onCloseGuide}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 transition"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
