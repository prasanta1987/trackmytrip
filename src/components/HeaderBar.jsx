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
    <header className="bg-slate-900 text-white sticky top-0 z-30 shadow-lg border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center text-slate-950 font-extrabold shadow-inner">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.3" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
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
              className="bg-slate-800 text-white text-xs sm:text-sm rounded-lg px-2.5 py-2 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 max-w-[155px] sm:max-w-[230px] truncate"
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
              className="bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-100 text-xs font-semibold px-2.5 py-2 rounded-lg border border-slate-700 transition flex items-center gap-1.5"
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
              className="bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-100 text-xs font-semibold px-2.5 py-2 rounded-lg border border-slate-700 transition flex items-center gap-1.5"
            >
              <span
                className={`w-2 h-2 rounded-full ${hasGmapsKey ? 'bg-emerald-400' : 'bg-slate-500'}`}
              />
              <span className="hidden sm:inline">Google Maps</span>
              <span className="sm:hidden">GMaps</span>
            </button>

            <button
              type="button"
              onClick={onCreateNewTrip}
              title="Start a Blank Road Trip"
              className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-semibold px-2.5 py-2 rounded-lg shadow transition flex items-center gap-1"
            >
              <span>+ New Trip</span>
            </button>

            <button
              type="button"
              onClick={onOpenExportModal}
              title="Export or Import CSV / JSON"
              className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-semibold px-3 py-2 rounded-lg shadow transition flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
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
