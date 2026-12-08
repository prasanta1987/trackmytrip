import { formatDurationHMM, formatMinsTo24H } from '../utils/timeSchedule'
import DurationInput from './DurationInput'

export default function MobileCardsView({
  rows,
  onUpdateRowField,
  onMoveRow,
  onDeleteRow,
  onStampNow,
  onOpenGpsModal,
  onOpenLegInGoogleMaps,
  onCalculateOsrmLegDistance,
  onApplyMapEtaSpeed,
}) {
  return (
    <div className="space-y-3">
      {rows.map((r, idx) => {
        const isDrive = r.type === 'drive'
        const hasFromCoords = r.fromLat != null && r.fromLng != null
        const hasCoords = r.lat != null && r.lng != null
        const canCalcRoad = isDrive && hasFromCoords && hasCoords

        return (
          <div
            key={r.id}
            className={`rounded-2xl border ${
              isDrive
                ? 'bg-slate-900/90 border-slate-800'
                : 'bg-amber-950/20 border-amber-800/50'
            } shadow-lg shadow-black/20 p-3.5 sm:p-4 transition`}
          >
            {/* Top Row: Badge, Type & Controls */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-lg ${
                    isDrive ? 'bg-indigo-600 text-white' : 'bg-amber-500 text-slate-950'
                  } text-xs font-extrabold flex items-center justify-center`}
                >
                  {idx + 1}
                </span>
                <span
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isDrive ? 'text-indigo-300' : 'text-amber-300'
                  }`}
                >
                  {isDrive ? '🚗 Drive Leg' : '☕ Break / Sightseeing'}
                </span>
                {r.actualReach ? (
                  <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    ✓ Arrived
                  </span>
                ) : r.actualStart ? (
                  <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full">
                    ● En Route
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenLegInGoogleMaps(r.id)}
                  title="Open Turn-by-Turn Navigation in Google Maps"
                  className="px-2 py-1 rounded-lg text-xs font-bold bg-blue-950/70 hover:bg-blue-900/80 text-blue-300 border border-blue-800/70 transition flex items-center gap-1"
                >
                  <span>🗺️ GMaps</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMoveRow(r.id, -1)}
                  title="Move Up"
                  className="p-1 text-slate-400 hover:text-slate-100 rounded"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onMoveRow(r.id, 1)}
                  title="Move Down"
                  className="p-1 text-slate-400 hover:text-slate-100 rounded"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRow(r.id)}
                  title="Delete"
                  className="p-1 text-slate-400 hover:text-rose-400 rounded"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Middle Row: Inputs */}
            {isDrive ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-3">
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-bold uppercase text-slate-400">
                      From
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenGpsModal(r.id, 'from')}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border transition ${
                        hasFromCoords
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70'
                          : 'bg-blue-950/70 text-blue-300 border-blue-800/70'
                      }`}
                    >
                      <span>{hasFromCoords ? '📍 GMaps Pinned' : '🗺️ Pick on GMaps'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Start town / landmark..."
                    value={r.from || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'from', e.target.value)}
                    className="w-full text-sm font-bold text-slate-100 bg-slate-950/80 border border-slate-700 rounded-xl px-2.5 py-1.5 focus:bg-slate-950 focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder-slate-500"
                  />
                </div>

                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-bold uppercase text-slate-400">To</label>
                    <button
                      type="button"
                      onClick={() => onOpenGpsModal(r.id, 'to')}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border transition ${
                        hasCoords
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70'
                          : 'bg-blue-950/70 text-blue-300 border-blue-800/70'
                      }`}
                    >
                      <span>{hasCoords ? '📍 GMaps Pinned' : '🗺️ Pick on GMaps'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Destination town / spot..."
                    value={r.to || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'to', e.target.value)}
                    className="w-full text-sm font-bold text-slate-100 bg-slate-950/80 border border-slate-700 rounded-xl px-2.5 py-1.5 focus:bg-slate-950 focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder-slate-500"
                  />
                </div>

                <div className="grid grid-cols-2 sm:col-span-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                      Dist (km)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      value={r.distance !== '' && r.distance != null ? r.distance : ''}
                      onChange={(e) => onUpdateRowField(r.id, 'distance', e.target.value)}
                      className="w-full font-mono text-sm font-semibold text-slate-100 bg-slate-950/80 border border-slate-700 rounded-xl px-2.5 py-1.5 focus:bg-slate-950 focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder-slate-500"
                    />
                    {canCalcRoad && (
                      <button
                        type="button"
                        onClick={() =>
                          onCalculateOsrmLegDistance(r.id, r.fromLat, r.fromLng, r.lat, r.lng)
                        }
                        title="Fetch road distance & Map ETA"
                        className="mt-1 w-full text-[10px] font-bold bg-indigo-950/80 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-700/60 rounded-lg py-0.5 transition"
                      >
                        🛣️ Calc Road &amp; ETA
                      </button>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                      Avg km/h
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="45"
                      value={r.speed !== '' && r.speed != null ? r.speed : ''}
                      onChange={(e) => onUpdateRowField(r.id, 'speed', e.target.value)}
                      className="w-full font-mono text-sm font-semibold text-slate-100 bg-slate-950/80 border border-slate-700 rounded-xl px-2.5 py-1.5 focus:bg-slate-950 focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder-slate-500"
                    />
                    {r.mapEtaMins ? (
                      <button
                        type="button"
                        onClick={() => onApplyMapEtaSpeed(r.id)}
                        title={`Tap to set speed from Map ETA (${formatDurationHMM(r.mapEtaMins)})`}
                        className="mt-1 w-full text-[10px] font-bold bg-emerald-950/80 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-700/60 rounded-lg py-0.5 transition"
                      >
                        ↺ Map ETA {formatDurationHMM(r.mapEtaMins)}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-3">
                <div className="sm:col-span-8">
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-bold uppercase text-slate-400">
                      Stop / Activity Description
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenGpsModal(r.id, 'to')}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border transition ${
                        hasCoords
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70'
                          : 'bg-blue-950/70 text-blue-300 border-blue-800/70'
                      }`}
                    >
                      <span>{hasCoords ? '📍 GMaps Pinned' : '🗺️ Pick on GMaps'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g., Breakfast, Fuel, Sightseeing..."
                    value={r.label || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'label', e.target.value)}
                    className="w-full text-sm font-bold text-slate-100 bg-slate-950/80 border border-amber-700/60 rounded-xl px-2.5 py-1.5 focus:ring-2 focus:ring-amber-500 focus:outline-none placeholder-slate-500"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                    Planned Duration (H:MM)
                  </label>
                  <DurationInput
                    mins={r.durMins}
                    onCommit={(val) => onUpdateRowField(r.id, 'plannedDurationHMM', val)}
                    className="w-full font-mono text-sm font-semibold text-slate-100 bg-slate-950/80 border border-amber-700/60 rounded-xl px-2.5 py-1.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Bottom Row: Planned Schedule vs Actual GPS Times */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mt-3 pt-3 border-t border-slate-800/80 items-center">
              <div className="lg:col-span-5 bg-slate-950/60 rounded-xl p-2.5 border border-slate-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Planned Start
                    </span>
                    {r.customPlannedStart && idx > 0 && (
                      <button
                        type="button"
                        onClick={() => onUpdateRowField(r.id, 'customPlannedStart', '')}
                        title="Reset to previous arrival time"
                        className="text-[9px] font-bold text-indigo-400 hover:underline"
                      >
                        ↺ Auto
                      </button>
                    )}
                  </div>
                  <input
                    type="time"
                    value={formatMinsTo24H(r.plannedStartMins)}
                    onChange={(e) => onUpdateRowField(r.id, 'customPlannedStart', e.target.value)}
                    className={`font-mono font-bold text-slate-100 bg-slate-900 border ${
                      r.customPlannedStart
                        ? 'border-indigo-500 ring-1 ring-indigo-500/30'
                        : 'border-slate-700'
                    } rounded-lg px-2 py-1 text-xs sm:text-sm tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none`}
                  />
                </div>
                <div className="text-center px-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-400 block">
                    Est. Dur
                  </span>
                  <span className="font-mono font-extrabold text-indigo-300 bg-indigo-500/20 border border-indigo-500/30 px-2 py-0.5 rounded">
                    {formatDurationHMM(r.durMins)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                    Planned Reach
                  </span>
                  <input
                    type="time"
                    value={formatMinsTo24H(r.plannedReachMins)}
                    onChange={(e) => onUpdateRowField(r.id, 'customPlannedReach', e.target.value)}
                    className="font-mono font-bold text-slate-100 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs sm:text-sm tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 bg-emerald-950/25 rounded-xl p-2.5 border border-emerald-800/50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                <div className="flex-1 min-w-[130px]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-300">
                      Actual Start
                    </span>
                    <button
                      type="button"
                      onClick={() => onStampNow(r.id, 'actualStart')}
                      className="bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-100 border border-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs transition"
                    >
                      📍 Depart Now
                    </button>
                  </div>
                  <input
                    type="time"
                    value={r.actualStart || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'actualStart', e.target.value)}
                    className="w-full font-mono text-xs sm:text-sm font-bold text-slate-100 bg-slate-900 border border-emerald-700/60 rounded-lg px-2 py-1 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex-1 min-w-[130px]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-300">
                      Actual Reach
                    </span>
                    <button
                      type="button"
                      onClick={() => onStampNow(r.id, 'actualReach')}
                      className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs transition"
                    >
                      🏁 Arrived Now
                    </button>
                  </div>
                  <input
                    type="time"
                    value={r.actualReach || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'actualReach', e.target.value)}
                    className="w-full font-mono text-xs sm:text-sm font-bold text-slate-100 bg-slate-900 border border-emerald-700/60 rounded-lg px-2 py-1 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="text-right min-w-[75px] pl-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Act. Dur
                  </span>
                  <span className="font-mono font-extrabold text-sm text-emerald-300 tabular-nums">
                    {formatDurationHMM(r.actualDurationMins)}
                  </span>
                  {r.actualAvgSpeed && (
                    <span className="block text-[10px] font-mono text-slate-400">
                      {r.actualAvgSpeed} km/h
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
