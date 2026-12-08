import { CarIcon, CloudSaveIcon, MapPinIcon, RouteIcon } from './Icons'

export default function SignedOutLanding({ onSignIn, authLoading }) {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="bg-white/90 dark:bg-slate-800/80 backdrop-blur-md rounded-3xl border border-slate-200/90 dark:border-slate-700/80 shadow-sm dark:shadow-xl dark:shadow-black/20 p-6 sm:p-10 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold tracking-wide">
          <RouteIcon className="w-4 h-4" />
          <span>RoutePulse GPS • Private Road Trip Workspace</span>
        </div>

        <div className="space-y-3 max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Plan every highway leg. Log every stop live.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Sign in with your Google account to view your saved trips, create multi-day road
            itineraries, track live phone GPS distances, and save changes to Firebase only when
            you click Save.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onSignIn}
            disabled={authLoading}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-bold text-sm px-6 py-3.5 rounded-2xl shadow-sm transition flex items-center justify-center gap-2.5 disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z" />
            </svg>
            <span>{authLoading ? 'Checking Session...' : 'Sign In with Google'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-4 text-left">
          <div className="bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl p-4 space-y-1.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <CloudSaveIcon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Private Per-User Trips
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Only you can read or edit your trips, protected by Firebase Auth &amp; Firestore rules.
            </p>
          </div>

          <div className="bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl p-4 space-y-1.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
              <CarIcon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Forward &amp; Backward Planning
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Edit Planned Start or Planned Reach on any leg to automatically cascade or back-calculate.
            </p>
          </div>

          <div className="bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl p-4 space-y-1.5">
            <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 flex items-center justify-center">
              <MapPinIcon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Live GPS &amp; Road Distance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Check straight-line Air Dist, OSRM Road Left, and auto-geofence arrivals on your phone.
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
