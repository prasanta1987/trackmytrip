import { CloudSaveIcon, InstallIcon, MoonIcon, PlusIcon, RefreshIcon, SunIcon } from './Icons'

export default function HeaderBar({
  trips,
  activeTripId,
  hasGmapsKey,
  theme,
  authUser,
  authLoading,
  pageView,
  unsavedCount,
  conflictCount = 0,
  syncStatus,
  appVersion,
  checkingUpdate,
  isStandalone,
  hasNativeInstallPrompt,
  onInstallApp,
  onCheckUpdate,
  onToggleTheme,
  onGoHome,
  onSignIn,
  onSignOut,
  onCloudSave,
  onOpenConflicts,
  onCloudPull,
  onDiscardLocal,
  onSwitchTrip,
  onOpenTripLibrary,
  onOpenGmapsSettings,
  onCreateNewTrip,
  onOpenExportModal,
}) {
  const isSaving = syncStatus === 'saving'
  const isLoading = syncStatus === 'loading'
  const hasUnsaved = unsavedCount > 0

  return (
    <header className="bg-white/85 dark:bg-slate-900/90 backdrop-blur-xl text-slate-900 dark:text-white sticky top-0 z-30 shadow-sm dark:shadow-lg dark:shadow-black/20 border-b border-slate-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (authUser) onGoHome()
              }}
              className="flex items-center gap-3 text-left group"
            >
              <img
                src="/icon.svg"
                alt="RoutePulse GPS"
                className="w-9 h-9 rounded-xl shadow-sm group-hover:scale-105 transition-transform"
              />
              <div>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight">
                  RoutePulse <span className="text-teal-600 dark:text-teal-400">GPS</span>
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none">
                  Multi-Trip Road Planner &amp; Live Logger
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onCheckUpdate}
              disabled={checkingUpdate}
              title={`Running v${appVersion} — Click to check for PWA updates`}
              className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30 transition disabled:opacity-60"
            >
              <span>v{appVersion}</span>
              {checkingUpdate && <RefreshIcon className="w-2.5 h-2.5 animate-spin" />}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {authUser && pageView === 'editor' && (
              <>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition"
                >
                  ← All Trips
                </button>

                {trips.length > 0 && (
                  <select
                    value={activeTripId || ''}
                    onChange={(e) => onSwitchTrip(e.target.value)}
                    aria-label="Select Saved Trip"
                    className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium rounded-xl px-3 py-2 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 max-w-[140px] sm:max-w-[200px] truncate"
                  >
                    {trips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={onOpenTripLibrary}
                  title="Manage All Trips, Duplicate or Reverse Return Route"
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition hidden sm:flex items-center gap-1.5"
                >
                  <svg
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                    />
                  </svg>
                  <span>Trips</span>
                </button>

                <button
                  type="button"
                  onClick={onCreateNewTrip}
                  title="Start a Blank Road Trip"
                  className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-semibold px-2.5 py-2 rounded-xl shadow-xs transition flex items-center gap-1"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Trip</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenExportModal}
                  title="Export or Import CSV / JSON"
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5"
                >
                  <svg
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                    />
                  </svg>
                  <span className="hidden lg:inline">Sheet / Backup</span>
                  <span className="lg:hidden">Sheet</span>
                </button>
              </>
            )}

            {authUser && (
              <button
                type="button"
                onClick={onOpenGmapsSettings}
                title="Configure Optional Google Maps API Key"
                className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5"
              >
                <span
                  className={`w-2 h-2 rounded-full ${hasGmapsKey ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'}`}
                />
                <span className="hidden md:inline">GMaps</span>
              </button>
            )}

            {authUser ? (
              <div className="flex items-center gap-1.5">
                {conflictCount > 0 ? (
                  <button
                    type="button"
                    onClick={onOpenConflicts}
                    disabled={isSaving || isLoading}
                    title={`${conflictCount} sync conflict(s) between this device and Firebase`}
                    className="bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <span>⇄ Conflict ({conflictCount})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCloudSave}
                    disabled={isSaving || isLoading}
                    title={
                      hasUnsaved
                        ? `Push ${unsavedCount} outgoing change(s) to Firebase`
                        : 'All trips synced with Firebase'
                    }
                    className={`${
                      hasUnsaved
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 dark:border-emerald-700/60'
                    } active:scale-95 text-xs font-bold px-3 py-2 rounded-xl transition flex items-center gap-1.5 disabled:opacity-60`}
                  >
                    <CloudSaveIcon className="w-4 h-4" />
                    <span>
                      {isSaving
                        ? 'Saving...'
                        : hasUnsaved
                          ? `↑ Save (${unsavedCount})`
                          : '✓ Synced'}
                    </span>
                  </button>
                )}

                {(hasUnsaved || conflictCount > 0) && (
                  <button
                    type="button"
                    onClick={onDiscardLocal}
                    disabled={isSaving || isLoading}
                    title="Discard all local edits made after last Firebase save and restore synced data"
                    aria-label="Discard unsaved local changes"
                    className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-700/60 active:scale-95 text-xs font-bold px-2.5 py-2 rounded-xl transition flex items-center gap-1 disabled:opacity-60"
                  >
                    <span>↺</span>
                    <span className="hidden sm:inline">Discard</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onCloudPull}
                  disabled={isSaving || isLoading}
                  title="Reload latest trips from Firebase"
                  aria-label="Reload latest trips from Firebase"
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 p-2 rounded-xl border border-slate-200 dark:border-slate-700 transition disabled:opacity-60"
                >
                  <RefreshIcon className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={onSignOut}
                  title={`Signed in as ${authUser.email || authUser.displayName || 'User'} — Click to sign out`}
                  className="bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-700 hover:text-rose-700 dark:text-slate-200 dark:hover:text-rose-300 text-xs font-semibold px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5"
                >
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt=""
                      className="w-5 h-5 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {(authUser.displayName || authUser.email || 'U')[0].toUpperCase()}
                    </span>
                  )}
                  <span className="hidden xl:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                title="Sign in with Google to access your private trips"
                className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-60"
              >
                <CloudSaveIcon className="w-4 h-4" />
                <span>{authLoading ? 'Loading...' : 'Sign In'}</span>
              </button>
            )}

            {!isStandalone && (
              <button
                type="button"
                onClick={onInstallApp}
                title={
                  hasNativeInstallPrompt
                    ? 'Install RoutePulse GPS on this device'
                    : 'View install instructions for PC & Mobile'
                }
                aria-label="Install App"
                className="bg-teal-50 hover:bg-teal-100 dark:bg-teal-500/15 dark:hover:bg-teal-500/25 active:scale-95 text-teal-700 dark:text-teal-300 text-xs font-bold px-2.5 py-2 rounded-xl border border-teal-200 dark:border-teal-500/30 transition flex items-center gap-1.5"
              >
                <InstallIcon className="w-4 h-4" />
                <span className="hidden lg:inline">Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-amber-300 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5"
            >
              {theme === 'dark' ? (
                <>
                  <SunIcon className="w-4 h-4" />
                  <span className="hidden xl:inline text-slate-200">Light</span>
                </>
              ) : (
                <>
                  <MoonIcon className="w-4 h-4 text-indigo-600" />
                  <span className="hidden xl:inline text-slate-700">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
