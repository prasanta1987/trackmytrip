import { PlusIcon, RouteIcon } from './Icons'

export default function HeaderBar({
  trips,
  activeTripId,
  hasGmapsKey,
  onSwitchTrip,
  onOpenTripLibrary,
  onOpenGmapsSettings,
  onCreateNewTrip,
  onOpenExportModal,
}) {
  return (
    <header className="bg-slate-950/80 backdrop-blur-xl text-white sticky top-0 z-30 shadow-xl shadow-black/30 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-slate-950 font-extrabold shadow-lg shadow-emerald-950/60 ring-1 ring-white/20">
              <RouteIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight">
                RoutePulse <span className="text-emerald-400">GPS</span>
              </h1>
              <p className="text-[11px] text-slate-400 leading-none">
                Multi-Trip Road Planner &amp; Live Logger
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <select
              value={activeTripId || ''}
              onChange={(e) => onSwitchTrip(e.target.value)}
              aria-label="Select Saved Trip"
              className="bg-slate-900/90 text-slate-100 text-xs sm:text-sm font-medium rounded-xl px-3 py-2 border border-slate-700/80 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 max-w-[155px] sm:max-w-[230px] truncate"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenTripLibrary}
              title="Manage All Trips, Duplicate or Reverse Return Route"
              className="bg-slate-900/90 hover:bg-slate-800 active:scale-95 text-slate-200 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-700/80 transition flex items-center gap-1.5"
            >
              <svg
                className="w-4 h-4 text-emerald-400"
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
              onClick={onOpenGmapsSettings}
              title="Configure Optional Google Maps API Key"
              className="bg-slate-900/90 hover:bg-slate-800 active:scale-95 text-slate-200 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-700/80 transition flex items-center gap-1.5"
            >
              <span
                className={`w-2 h-2 rounded-full ${hasGmapsKey ? 'bg-emerald-400 shadow-sm shadow-emerald-400/60' : 'bg-slate-500'}`}
              />
              <span className="hidden sm:inline">Google Maps</span>
              <span className="sm:hidden">GMaps</span>
            </button>

            <button
              type="button"
              onClick={onCreateNewTrip}
              title="Start a Blank Road Trip"
              className="bg-indigo-600/90 hover:bg-indigo-500 active:scale-95 text-white text-xs font-semibold px-2.5 py-2 rounded-xl border border-indigo-400/25 shadow-sm transition flex items-center gap-1"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>New Trip</span>
            </button>

            <button
              type="button"
              onClick={onOpenExportModal}
              title="Export or Import CSV / JSON"
              className="bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 text-xs font-bold px-3 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              <span className="hidden sm:inline">Sheet / Backup</span>
              <span className="sm:hidden">Sheet</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
