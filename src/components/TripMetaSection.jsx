import { formatDurationHMM, formatMinsTo12H, parseTimeToMins } from '../utils/timeSchedule'
import AddEventButtons from './AddEventButtons'
import { PlusIcon, RouteIcon, SwapIcon } from './Icons'

export default function TripMetaSection({
  trip,
  day,
  schedule,
  viewMode,
  onSwitchDay,
  onAddNewDay,
  onDeleteActiveDay,
  onUpdateTripMeta,
  onUpdateDayMeta,
  onSetViewMode,
  onOpenFullDayInGoogleMaps,
  onAddRow,
  onDuplicateAndReverseTrip,
}) {
  const stampedStarts = schedule.rows
    .map((r) => parseTimeToMins(r.actualStart))
    .filter((v) => v !== null)
  const stampedReaches = schedule.rows.filter((r) => parseTimeToMins(r.actualReach) !== null)

  let actualElapsedText = '--:--'
  let actualProgressText = 'No timestamps yet'
  let varianceText = 'Pending'
  let varianceColorClass = 'text-slate-500'
  let varianceAccent = 'border-t-slate-700'
  let varianceSubText = 'Start driving to track'

  if (stampedStarts.length > 0 && stampedReaches.length > 0) {
    const firstStart = stampedStarts[0]
    const lastRow = stampedReaches[stampedReaches.length - 1]
    const lastReach = parseTimeToMins(lastRow.actualReach)
    const elapsed = lastReach >= firstStart ? lastReach - firstStart : 1440 - firstStart + lastReach
    actualElapsedText = formatDurationHMM(elapsed)
    actualProgressText = `Last stamp: ${formatMinsTo12H(lastReach)}`

    const diff = lastReach - lastRow.plannedReachMins
    if (Math.abs(diff) <= 2) {
      varianceText = 'On Time'
      varianceColorClass = 'text-emerald-400'
      varianceAccent = 'border-t-emerald-500/80'
    } else if (diff > 0) {
      varianceText = `+${formatDurationHMM(diff)} behind`
      varianceColorClass = 'text-amber-400'
      varianceAccent = 'border-t-amber-500/80'
    } else {
      varianceText = `${formatDurationHMM(Math.abs(diff))} ahead`
      varianceColorClass = 'text-emerald-400'
      varianceAccent = 'border-t-emerald-500/80'
    }
    varianceSubText = 'At last completed stop'
  }

  return (
    <>
      {/* Multi-Day Tabs Bar */}
      <div className="flex items-center justify-between gap-2 bg-slate-900/75 backdrop-blur-md p-2 rounded-2xl border border-slate-800/80 ring-1 ring-inset ring-white/5 shadow-lg shadow-black/25 overflow-x-auto">
        <div className="flex items-center gap-1.5 flex-nowrap">
          {trip.days.map((d) => {
            const active = d.id === trip.activeDayId
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSwitchDay(d.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-950/60'
                    : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-300'
                }`}
              >
                {d.title}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onAddNewDay}
            className="bg-slate-800/90 hover:bg-slate-700 active:scale-95 text-slate-100 border border-slate-700/80 text-xs font-semibold px-3 py-1.5 rounded-xl transition flex items-center gap-1"
          >
            <PlusIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>Add Day</span>
          </button>
          {trip.days.length > 1 && (
            <button
              type="button"
              onClick={onDeleteActiveDay}
              title="Delete Current Day"
              className="bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-800/60 text-xs font-semibold px-2.5 py-1.5 rounded-xl transition"
            >
              Remove Day
            </button>
          )}
        </div>
      </div>

      {/* Trip & Active Day Metadata Card */}
      <div className="bg-slate-900/75 backdrop-blur-md rounded-2xl shadow-lg shadow-black/25 border border-slate-800/80 ring-1 ring-inset ring-white/5 p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Trip Name
            </label>
            <input
              type="text"
              value={trip.title || ''}
              onChange={(e) => onUpdateTripMeta('title', e.target.value)}
              placeholder="e.g., Jharsuguda to Netarhat"
              className="w-full text-base sm:text-lg font-bold text-slate-100 bg-slate-950/75 border border-slate-700/80 rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 focus:bg-slate-950 placeholder-slate-500 transition"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Active Day Label
            </label>
            <input
              type="text"
              value={day.title || ''}
              onChange={(e) => onUpdateDayMeta('title', e.target.value)}
              placeholder="e.g., Day 1"
              className="w-full text-sm font-semibold text-slate-100 bg-slate-950/75 border border-slate-700/80 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 focus:bg-slate-950 placeholder-slate-500 transition"
            />
          </div>
          <div className="grid grid-cols-2 md:col-span-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Day Date
              </label>
              <input
                type="date"
                value={day.date || ''}
                onChange={(e) => onUpdateDayMeta('date', e.target.value)}
                className="w-full text-sm font-medium text-slate-100 bg-slate-950/75 border border-slate-700/80 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 focus:bg-slate-950 transition"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Departure
              </label>
              <input
                type="time"
                value={day.startTime || '06:00'}
                onChange={(e) => onUpdateDayMeta('startTime', e.target.value)}
                className="w-full text-sm font-mono font-semibold text-slate-100 bg-slate-950/75 border border-slate-700/80 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 focus:bg-slate-950 transition"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <div className="bg-slate-900/75 backdrop-blur-md rounded-2xl p-3.5 border border-slate-800/80 border-t-2 border-t-sky-500/70 ring-1 ring-inset ring-white/5 shadow-lg shadow-black/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Distance
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums mt-0.5">
            {schedule.totalDist} <span className="text-sm font-semibold text-slate-400">km</span>
          </div>
          <span className="text-xs text-slate-400">
            {schedule.driveCount} drive leg{schedule.driveCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="bg-slate-900/75 backdrop-blur-md rounded-2xl p-3.5 border border-slate-800/80 border-t-2 border-t-indigo-500/80 ring-1 ring-inset ring-white/5 shadow-lg shadow-black/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Planned Total
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-indigo-400 tabular-nums mt-0.5">
            {formatDurationHMM(schedule.totalPlannedMins)}
          </div>
          <span className="text-xs text-slate-400">
            Drive {formatDurationHMM(schedule.totalDriveMins)} + Stop{' '}
            {formatDurationHMM(schedule.totalStopMins)}
          </span>
        </div>

        <div className="bg-slate-900/75 backdrop-blur-md rounded-2xl p-3.5 border border-slate-800/80 border-t-2 border-t-violet-500/70 ring-1 ring-inset ring-white/5 shadow-lg shadow-black/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Planned Arrival
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums mt-0.5">
            {formatMinsTo12H(schedule.endMins)}
          </div>
          <span className="text-xs text-slate-400">
            From {formatMinsTo12H(schedule.startMins)}
          </span>
        </div>

        <div className="bg-slate-900/75 backdrop-blur-md rounded-2xl p-3.5 border border-slate-800/80 border-t-2 border-t-emerald-500/80 ring-1 ring-inset ring-white/5 shadow-lg shadow-black/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Actual Elapsed
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-emerald-400 tabular-nums mt-0.5">
            {actualElapsedText}
          </div>
          <span className="text-xs text-slate-400">{actualProgressText}</span>
        </div>

        <div
          className={`col-span-2 lg:col-span-1 bg-slate-900/75 backdrop-blur-md rounded-2xl p-3.5 border border-slate-800/80 border-t-2 ${varianceAccent} ring-1 ring-inset ring-white/5 shadow-lg shadow-black/20`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Schedule Variance
          </span>
          <div className={`text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5 ${varianceColorClass}`}>
            {varianceText}
          </div>
          <span className="text-xs text-slate-400">{varianceSubText}</span>
        </div>
      </div>

      {/* Action Bar: View Toggle + Add Leg/Stop Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/75 backdrop-blur-md p-2.5 rounded-2xl border border-slate-800/80 ring-1 ring-inset ring-white/5 shadow-lg shadow-black/20">
        <div className="inline-flex rounded-xl bg-slate-950/90 p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => onSetViewMode('cards')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
              viewMode === 'cards'
                ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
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
                d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
              />
            </svg>
            <span>Mobile Cards</span>
          </button>
          <button
            type="button"
            onClick={() => onSetViewMode('sheet')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
              viewMode === 'sheet'
                ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <svg
              className="w-4 h-4 text-indigo-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
            <span>Spreadsheet View</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenFullDayInGoogleMaps}
            title="Open all stops of this day as a multi-stop route in Google Maps"
            className="bg-blue-600/90 hover:bg-blue-500 active:scale-95 text-white text-xs font-semibold px-3 py-2 rounded-xl border border-blue-400/25 shadow-sm transition flex items-center gap-1.5"
          >
            <RouteIcon className="w-3.5 h-3.5" />
            <span>Open Full Route</span>
          </button>
          <AddEventButtons onAddRow={onAddRow} />
          <button
            type="button"
            onClick={onDuplicateAndReverseTrip}
            title="Duplicate this trip and reverse From/To order for your return journey"
            className="bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-700/80 transition flex items-center gap-1.5"
          >
            <SwapIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>Reverse Return</span>
          </button>
        </div>
      </div>
    </>
  )
}
