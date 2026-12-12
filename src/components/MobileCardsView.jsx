import { Fragment } from 'react'
import {
  formatDurationHMM,
  formatMinsTo24H,
  isOsrmDistanceActive,
} from '../utils/timeSchedule'
import AddEventButtons from './AddEventButtons'
import DurationInput from './DurationInput'
import { CarIcon, CoffeeIcon, FlagIcon, MapPinIcon, RouteIcon } from './Icons'

export default function MobileCardsView({
  rows,
  onUpdateRowField,
  onMoveRow,
  onDeleteRow,
  onStampNow,
  onOpenGpsModal,
  onOpenLegInGoogleMaps,
  onApplyMapEtaSpeed,
  onRecalculateLegDistance,
  onInsertRow,
}) {
  return (
    <div className="space-y-3">
      {rows.map((r, idx) => {
        const isDrive = r.type === 'drive'
        const hasFromCoords = r.fromLat != null && r.fromLng != null
        const hasCoords = r.lat != null && r.lng != null
        const mapImpliedSpeed =
          isDrive && r.mapEtaMins && r.distance
            ? Math.max(5, Math.round(r.distance / (r.mapEtaMins / 60)))
            : null
        const isCustomSpeedDifferent =
          mapImpliedSpeed !== null && Number(r.speed) !== mapImpliedSpeed

        const cardAccent = r.actualReach
          ? 'border-l-emerald-500'
          : isDrive
            ? 'border-l-indigo-500'
            : 'border-l-amber-400'

        const cardSurface = isDrive
          ? 'bg-white/95 border-slate-200/90 dark:bg-slate-800/85 dark:border-slate-700/75'
          : 'bg-amber-50/50 border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-700/40'

        return (
          <Fragment key={r.id}>
            <div
              className={`rounded-2xl border border-l-4 ${cardAccent} ${cardSurface} backdrop-blur-md shadow-xs dark:shadow-lg dark:shadow-black/15 p-4 transition`}
            >
            {/* Top Row: Badge, Type & Controls */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700/70">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-7 h-7 rounded-xl ${
                    isDrive
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/35'
                      : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/35'
                  } text-xs font-extrabold flex items-center justify-center tabular-nums`}
                >
                  {idx + 1}
                </span>
                <div className="flex items-center gap-1.5">
                  {isDrive ? (
                    <CarIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  ) : (
                    <CoffeeIcon className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  )}
                  <span
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      isDrive
                        ? 'text-indigo-700 dark:text-indigo-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {isDrive ? 'Drive Leg' : 'Break / Sightseeing'}
                  </span>
                </div>
                {r.actualReach ? (
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30 px-2 py-0.5 rounded-full">
                    ✓ Arrived
                  </span>
                ) : r.actualStart ? (
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30 px-2 py-0.5 rounded-full">
                    ● En Route
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenLegInGoogleMaps(r.id)}
                  title="Open Turn-by-Turn Navigation in Google Maps"
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 dark:text-blue-300 dark:border-blue-500/30 transition flex items-center gap-1.5"
                >
                  <RouteIcon className="w-3.5 h-3.5" />
                  <span>GMaps</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMoveRow(r.id, -1)}
                  title="Move Up"
                  className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-700 rounded-lg transition"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onMoveRow(r.id, 1)}
                  title="Move Down"
                  className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-700 rounded-lg transition"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRow(r.id)}
                  title="Delete"
                  className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/50 rounded-lg transition"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Middle Row: Inputs */}
            {isDrive ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3">
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      From
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenGpsModal(r.id, 'from')}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition flex items-center gap-1 ${
                        hasFromCoords
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                          : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                      }`}
                    >
                      <MapPinIcon className="w-3 h-3" />
                      <span>{hasFromCoords ? 'Pinned' : 'Pick Pin'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Start town / landmark..."
                    value={r.from || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'from', e.target.value)}
                    className="w-full text-sm font-bold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 transition"
                  />
                </div>

                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      To
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenGpsModal(r.id, 'to')}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition flex items-center gap-1 ${
                        hasCoords
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                          : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                      }`}
                    >
                      <MapPinIcon className="w-3 h-3" />
                      <span>{hasCoords ? 'Pinned' : 'Pick Pin'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Destination town / spot..."
                    value={r.to || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'to', e.target.value)}
                    className="w-full text-sm font-bold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 transition"
                  />
                </div>

                <div className="grid grid-cols-2 sm:col-span-4 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Dist (km)
                      </label>
                      {hasFromCoords && hasCoords && onRecalculateLegDistance && (
                        <button
                          type="button"
                          onClick={() => onRecalculateLegDistance(r.id)}
                          title="Recalculate road distance & Map ETA from pinned coordinates"
                          className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-500/30 transition"
                        >
                          ↻
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      value={r.distance !== '' && r.distance != null ? r.distance : ''}
                      onChange={(e) => onUpdateRowField(r.id, 'distance', e.target.value)}
                      className="w-full font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 transition"
                    />
                    {hasFromCoords && hasCoords && (
                      <div className="mt-1.5 text-center text-[10px] font-medium text-slate-400 dark:text-slate-500 py-1">
                        {isOsrmDistanceActive(r) ? 'Progress: OSRM' : 'Progress: Air-scaled'}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Avg km/h
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="45"
                      value={r.speed !== '' && r.speed != null ? r.speed : ''}
                      onChange={(e) => onUpdateRowField(r.id, 'speed', e.target.value)}
                      className="w-full font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 transition"
                    />
                    {isCustomSpeedDifferent ? (
                      <button
                        type="button"
                        onClick={() => onApplyMapEtaSpeed(r.id)}
                        title={`Tap to set Avg km/h to Map ETA speed (${mapImpliedSpeed} km/h)`}
                        className="mt-1.5 w-full text-[10px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-300 dark:border-emerald-500/30 rounded-lg py-1 transition"
                      >
                        ↺ Use Map ETA ({mapImpliedSpeed} km/h)
                      </button>
                    ) : r.mapEtaMins ? (
                      <div className="mt-1.5 text-center text-[10px] font-medium text-slate-400 dark:text-slate-500 py-1">
                        Map ETA: {formatDurationHMM(r.mapEtaMins)}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3">
                <div className="sm:col-span-8">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Stop / Activity Description
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenGpsModal(r.id, 'to')}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition flex items-center gap-1 ${
                        hasCoords
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                          : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                      }`}
                    >
                      <MapPinIcon className="w-3 h-3" />
                      <span>{hasCoords ? 'Pinned' : 'Pick Pin'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g., Breakfast, Fuel, Sightseeing..."
                    value={r.label || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'label', e.target.value)}
                    className="w-full text-sm font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900/65 border border-amber-200 dark:border-amber-700/50 rounded-xl px-3 py-2 focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 transition"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Planned Duration (H:MM)
                  </label>
                  <DurationInput
                    mins={r.durMins}
                    onCommit={(val) => onUpdateRowField(r.id, 'plannedDurationHMM', val)}
                    className="w-full font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900/65 border border-amber-200 dark:border-amber-700/50 rounded-xl px-3 py-2 focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:outline-none transition"
                  />
                </div>
              </div>
            )}

            {/* Bottom Row: Planned Schedule vs Actual GPS Times */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-700/70 items-center">
              <div className="lg:col-span-5 bg-slate-50/90 dark:bg-slate-900/55 rounded-xl p-2.5 border border-slate-200/80 dark:border-slate-700/60 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Planned Start
                    </span>
                    {r.customPlannedStart && idx > 0 && (
                      <button
                        type="button"
                        onClick={() => onUpdateRowField(r.id, 'customPlannedStart', '')}
                        title="Reset to previous arrival time"
                        className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        ↺ Auto
                      </button>
                    )}
                  </div>
                  <input
                    type="time"
                    value={formatMinsTo24H(r.plannedStartMins)}
                    onChange={(e) => onUpdateRowField(r.id, 'customPlannedStart', e.target.value)}
                    className={`font-mono font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border ${
                      r.customPlannedStart
                        ? 'border-indigo-400 ring-1 ring-indigo-200 dark:border-indigo-500 dark:ring-indigo-500/30'
                        : 'border-slate-200 dark:border-slate-700'
                    } rounded-lg px-2 py-1 text-xs sm:text-sm tabular-nums focus:ring-2 focus:ring-indigo-500/40 focus:outline-none`}
                  />
                </div>
                <div className="text-center px-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400 block mb-0.5">
                    Est. Dur
                  </span>
                  <span className="font-mono font-extrabold text-indigo-700 dark:text-indigo-300 bg-indigo-100/80 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-2.5 py-0.5 rounded-lg inline-block">
                    {formatDurationHMM(r.durMins)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 block mb-0.5">
                    Planned Reach
                  </span>
                  <input
                    type="time"
                    value={formatMinsTo24H(r.plannedReachMins)}
                    onChange={(e) => onUpdateRowField(r.id, 'customPlannedReach', e.target.value)}
                    className="font-mono font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs sm:text-sm tabular-nums focus:ring-2 focus:ring-indigo-500/40 focus:outline-none"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 bg-emerald-50/55 dark:bg-emerald-950/20 rounded-xl p-2.5 border border-emerald-200/80 dark:border-emerald-800/40 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                <div className="flex-1 min-w-[130px]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                      Actual Start
                    </span>
                    <button
                      type="button"
                      onClick={() => onStampNow(r.id, 'actualStart')}
                      className="bg-slate-800 hover:bg-slate-700 active:scale-95 text-white text-[10px] font-semibold px-2 py-0.5 rounded-md shadow-2xs transition flex items-center gap-1"
                    >
                      <MapPinIcon className="w-3 h-3 text-emerald-400" />
                      <span>Depart Now</span>
                    </button>
                  </div>
                  <input
                    type="time"
                    value={r.actualStart || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'actualStart', e.target.value)}
                    className="w-full font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700/50 rounded-lg px-2 py-1 focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>

                <div className="flex-1 min-w-[130px]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                      Actual Reach
                    </span>
                    <button
                      type="button"
                      onClick={() => onStampNow(r.id, 'actualReach')}
                      className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-2xs transition flex items-center gap-1"
                    >
                      <FlagIcon className="w-3 h-3" />
                      <span>Arrived Now</span>
                    </button>
                  </div>
                  <input
                    type="time"
                    value={r.actualReach || ''}
                    onChange={(e) => onUpdateRowField(r.id, 'actualReach', e.target.value)}
                    className="w-full font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700/50 rounded-lg px-2 py-1 focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>

                <div className="text-right min-w-[75px] pl-1">
                  <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 block">
                    Act. Dur
                  </span>
                  <span className="font-mono font-extrabold text-sm text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatDurationHMM(r.actualDurationMins)}
                  </span>
                  {r.actualAvgSpeed && (
                    <span className="block text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {r.actualAvgSpeed} km/h
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {idx < rows.length - 1 && (
            <AddEventButtons
              variant="divider"
              onAddRow={(type) => onInsertRow(type, idx + 1)}
            />
          )}
          </Fragment>
        )
      })}
    </div>
  )
}
