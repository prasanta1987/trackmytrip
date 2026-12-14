import {
  computeAirScaledLegProgress,
  formatDurationHMM,
  formatKmOrMeters,
  formatMinsTo12H,
  parseTimeToMins,
} from '../utils/timeSchedule'
import AddEventButtons from './AddEventButtons'
import { CarIcon, PlusIcon, RouteIcon } from './Icons'

export default function TripMetaSection({
  trip,
  day,
  schedule,
  gpsState,
  nextPendingWp,
  nowMins,
  viewMode,
  hasGmapsKey,
  onSwitchDay,
  onAddNewDay,
  onDeleteActiveDay,
  onUpdateTripMeta,
  onUpdateDayMeta,
  onSetViewMode,
  onOpenFullDayInGoogleMaps,
  onOpenExportModal,
  onOpenGmapsSettings,
  onAddRow,
}) {
  const stampedStarts = schedule.rows
    .map((r) => parseTimeToMins(r.actualStart))
    .filter((v) => v !== null)
  const stampedReaches = schedule.rows.filter((r) => parseTimeToMins(r.actualReach) !== null)

  let actualElapsedText = '--:--'
  let actualProgressText = 'No timestamps yet'
  let varianceText = 'Pending'
  let varianceColorClass = 'text-slate-400 dark:text-slate-500'
  let varianceSubText = 'Start driving to track'

  if (stampedStarts.length > 0 && stampedReaches.length > 0) {
    const firstStart = stampedStarts[0]
    const lastRow = stampedReaches[stampedReaches.length - 1]
    const lastReach = parseTimeToMins(lastRow.actualReach)
    const elapsed = lastReach >= firstStart ? lastReach - firstStart : 1440 - firstStart + lastReach
    actualElapsedText = formatDurationHMM(elapsed)
    actualProgressText = `Last: ${formatMinsTo12H(lastReach)}`

    const diff = lastReach - lastRow.plannedReachMins
    if (Math.abs(diff) <= 2) {
      varianceText = 'On Time'
      varianceColorClass = 'text-emerald-600 dark:text-emerald-400'
    } else if (diff > 0) {
      varianceText = `+${formatDurationHMM(diff)} behind`
      varianceColorClass = 'text-amber-600 dark:text-amber-400'
    } else {
      varianceText = `${formatDurationHMM(Math.abs(diff))} ahead`
      varianceColorClass = 'text-emerald-600 dark:text-emerald-400'
    }
    varianceSubText = 'At last completed stop'
  }

  // Live ETA KPI (Actual Start -> speed-based arrival prediction until geofence/arrival stamp)
  const startedRows = schedule.rows.filter((r) => parseTimeToMins(r.actualStart) !== null)
  const activeStartedRows = startedRows.filter((r) => parseTimeToMins(r.actualReach) === null)
  const hasTripActivity = startedRows.length > 0 || stampedReaches.length > 0

  let etaTitle = 'Live Arrival ETA'
  let etaValueText = '--:--'
  let etaBadgeText = ''
  let etaValueColorClass = 'text-slate-400 dark:text-slate-500'
  let etaSubPrimary = 'Set "Actual Start" to track'
  let etaSubSecondary = ''

  if (startedRows.length > 0 && activeStartedRows.length === 0) {
    const reachedRows = startedRows.filter((r) => parseTimeToMins(r.actualReach) !== null)
    const lastReached = reachedRows[reachedRows.length - 1]
    const firstStartMins = parseTimeToMins(startedRows[0].actualStart)
    const reachMins = parseTimeToMins(lastReached?.actualReach)
    const destName =
      lastReached?.type === 'drive'
        ? lastReached?.to || 'Destination'
        : lastReached?.label || 'Stop'

    etaTitle = 'Actual Arrival'
    etaValueText = reachMins !== null ? formatMinsTo12H(reachMins) : 'Reached'
    etaBadgeText = 'Reached'
    etaValueColorClass = 'text-emerald-600 dark:text-emerald-400'
    etaSubPrimary = `Started ${formatMinsTo12H(firstStartMins)}`
    etaSubSecondary = `Arrived at ${destName}`
  } else if (activeStartedRows.length > 0) {
    const activeRow = activeStartedRows[activeStartedRows.length - 1]
    const firstStartMins = parseTimeToMins(startedRows[0].actualStart)
    const activeStartMins = parseTimeToMins(activeRow.actualStart)
    const destName =
      activeRow.type === 'drive' ? activeRow.to || 'Destination' : activeRow.label || 'Stop'

    etaSubPrimary = `Started ${formatMinsTo12H(firstStartMins)}`

    if (activeRow.type !== 'drive') {
      const stopDur = Math.max(0, parseInt(activeRow.plannedDurationMins, 10) || 0)
      etaTitle = 'Stop Progress'
      etaValueText = formatMinsTo12H(activeStartMins + stopDur)
      etaValueColorClass = 'text-teal-600 dark:text-teal-400'
      etaSubSecondary = `Resuming from ${destName}`
    } else {
      let remKm = Math.max(0, parseFloat(activeRow.distance) || 0)
      if (
        gpsState?.lastLat != null &&
        gpsState?.lastLng != null &&
        nextPendingWp?.id === activeRow.id &&
        nextPendingWp?.lat != null &&
        nextPendingWp?.lng != null
      ) {
        remKm = computeAirScaledLegProgress(
          activeRow,
          gpsState.lastLat,
          gpsState.lastLng
        ).remainingKm
      }

      const gpsRunning = Boolean(gpsState?.isTracking || gpsState?.isSimulating)
      const liveSpeed = gpsState?.lastSpeedKmh
      const plannedSpeed = parseFloat(activeRow.speed) || 0

      if (gpsRunning && liveSpeed != null && liveSpeed >= 3) {
        const etaMins = Math.round(nowMins + (remKm / liveSpeed) * 60)
        etaValueText = formatMinsTo12H(etaMins)
        etaBadgeText = `${Math.round(liveSpeed)} km/h`
        etaValueColorClass = 'text-teal-600 dark:text-teal-400'
        etaSubSecondary = `${formatKmOrMeters(remKm)} left to ${destName}`
      } else if (gpsRunning && liveSpeed != null && liveSpeed < 3) {
        etaValueText = '0 km/h'
        etaBadgeText = 'Paused'
        etaValueColorClass = 'text-amber-600 dark:text-amber-400'
        etaSubSecondary = `${formatKmOrMeters(remKm)} left • Move to calc`
      } else if (plannedSpeed > 0 && remKm > 0) {
        const etaMins = Math.round(nowMins + (remKm / plannedSpeed) * 60)
        etaValueText = `~${formatMinsTo12H(etaMins)}`
        etaBadgeText = 'Est.'
        etaValueColorClass = 'text-teal-600 dark:text-teal-400'
        etaSubSecondary = `@ ${Math.round(plannedSpeed)} km/h (${formatKmOrMeters(remKm)})`
      } else {
        etaValueText = 'En Route'
        etaValueColorClass = 'text-teal-600 dark:text-teal-400'
        etaSubSecondary = gpsRunning ? 'Waiting for GPS speed' : 'Start Live GPS for ETA'
      }
    }
  }

  const totalDistText =
    schedule.totalDist > 0 && schedule.totalDist < 1
      ? formatKmOrMeters(schedule.totalDist)
      : `${Number.isInteger(schedule.totalDist) ? schedule.totalDist : schedule.totalDist.toFixed(1)} km`

  return (
    <>
      {/* Compact Grouped Summary Strip (placed above Day Tabs) */}
      <div className="bg-white/95 dark:bg-slate-800/80 backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-slate-700/70 shadow-xs overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-700/70">
          <div className="px-3 sm:px-4 py-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
              Total Dist
            </span>
            <div className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 leading-tight">
              {totalDistText}
            </div>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {schedule.driveCount} drive leg{schedule.driveCount === 1 ? '' : 's'}
            </span>
          </div>

          <div className="px-3 sm:px-4 py-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
              Planned Total
            </span>
            <div className="text-base sm:text-xl font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5 leading-tight">
              {formatDurationHMM(schedule.totalPlannedMins)}
            </div>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Drive {formatDurationHMM(schedule.totalDriveMins)} + Stop{' '}
              {formatDurationHMM(schedule.totalStopMins)}
            </span>
          </div>

          <div className="px-3 sm:px-4 py-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
              Planned Arrival
            </span>
            <div className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 leading-tight">
              {formatMinsTo12H(schedule.endMins)}
            </div>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
              From {formatMinsTo12H(schedule.startMins)}
            </span>
          </div>
        </div>

        {hasTripActivity && (
          <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-700/70 border-t border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="px-3 sm:px-4 py-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Actual Elapsed
              </span>
              <div className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 leading-tight">
                {actualElapsedText}
              </div>
              <span className="block text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {actualProgressText}
              </span>
            </div>

            <div className="px-3 sm:px-4 py-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Variance
              </span>
              <div className={`text-sm sm:text-base font-extrabold tabular-nums mt-0.5 leading-tight ${varianceColorClass}`}>
                {varianceText}
              </div>
              <span className="block text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {varianceSubText}
              </span>
            </div>

            <div className="px-3 sm:px-4 py-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                  {etaTitle}
                </span>
                {etaBadgeText && (
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                      etaBadgeText === 'Reached'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                        : etaBadgeText === 'Paused'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                          : 'bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30'
                    }`}
                  >
                    {etaBadgeText}
                  </span>
                )}
              </div>
              <div className={`text-sm sm:text-base font-extrabold tabular-nums mt-0.5 leading-tight ${etaValueColorClass}`}>
                {etaValueText}
              </div>
              <span className="block text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {etaSubSecondary || etaSubPrimary}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Day Tabs Bar */}
      <div className="flex items-center justify-between gap-2 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md p-2 rounded-2xl border border-slate-200/90 dark:border-slate-700/70 shadow-xs overflow-x-auto">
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
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-900/60 dark:hover:bg-slate-700/80 dark:text-slate-300'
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
            className="bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 active:scale-95 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition flex items-center gap-1"
          >
            <PlusIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>Add Day</span>
          </button>
          {trip.days.length > 1 && (
            <button
              type="button"
              onClick={onDeleteActiveDay}
              title="Delete Current Day"
              className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-800/50 text-xs font-semibold px-2.5 py-1.5 rounded-xl transition"
            >
              Remove Day
            </button>
          )}
        </div>
      </div>

      {/* Trip & Active Day Metadata Card */}
      <div className="bg-white/95 dark:bg-slate-800/80 backdrop-blur-md rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-700/70 p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Trip Name
            </label>
            <input
              type="text"
              value={trip.title || ''}
              onChange={(e) => onUpdateTripMeta('title', e.target.value)}
              placeholder="e.g., Jharsuguda to Netarhat"
              className="w-full text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 placeholder-slate-400 dark:placeholder-slate-500 transition"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Active Day Label
            </label>
            <input
              type="text"
              value={day.title || ''}
              onChange={(e) => onUpdateDayMeta('title', e.target.value)}
              placeholder="e.g., Day 1"
              className="w-full text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 placeholder-slate-400 dark:placeholder-slate-500 transition"
            />
          </div>
          <div className="grid grid-cols-2 md:col-span-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Day Date
              </label>
              <input
                type="date"
                value={day.date || ''}
                onChange={(e) => onUpdateDayMeta('date', e.target.value)}
                className="w-full text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Departure
              </label>
              <input
                type="time"
                value={day.startTime || '06:00'}
                onChange={(e) => onUpdateDayMeta('startTime', e.target.value)}
                className="w-full text-sm font-mono font-semibold text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition"
              />
            </div>
          </div>
        </div>

        {/* Utility Actions: Full Route, Sheet/Backup, GMaps */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/70 grid grid-cols-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            onClick={onOpenFullDayInGoogleMaps}
            title="Open all stops of this day as a multi-stop route in Google Maps"
            className="bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-semibold px-2.5 sm:px-3 py-2 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
          >
            <RouteIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Full Route</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            title="Export or Import CSV / JSON"
            className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-900 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition flex items-center justify-center gap-1.5"
          >
            <svg
              className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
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
            <span className="truncate sm:hidden">Sheet</span>
            <span className="hidden sm:inline">Sheet / Backup</span>
          </button>

          <button
            type="button"
            onClick={onOpenGmapsSettings}
            title="Configure Optional Google Maps API Key"
            className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-900 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition flex items-center justify-center gap-1.5"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                hasGmapsKey ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'
              }`}
            />
            <span>GMaps</span>
          </button>
        </div>
      </div>

      {/* Action Bar: View Toggle + Add Leg/Stop Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 bg-white/95 dark:bg-slate-800/80 backdrop-blur-md p-2.5 rounded-2xl border border-slate-200/90 dark:border-slate-700/70 shadow-xs">
        <div className="grid grid-cols-3 lg:inline-flex w-full lg:w-auto rounded-xl bg-slate-100 dark:bg-slate-900/70 p-1 border border-slate-200 dark:border-slate-700 gap-1">
          <button
            type="button"
            onClick={() => onSetViewMode('cards')}
            className={`px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
              viewMode === 'cards'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <svg
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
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
            <span className="sm:hidden">Cards</span>
            <span className="hidden sm:inline">Mobile Cards</span>
          </button>
          <button
            type="button"
            onClick={() => onSetViewMode('sheet')}
            className={`px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
              viewMode === 'sheet'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <svg
              className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0"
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
            <span className="sm:hidden">Sheet</span>
            <span className="hidden sm:inline">Spreadsheet View</span>
          </button>
          <button
            type="button"
            onClick={() => onSetViewMode('drive')}
            className={`px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
              viewMode === 'drive'
                ? 'bg-teal-600 text-white shadow-xs dark:bg-teal-600 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <CarIcon
              className={`w-4 h-4 shrink-0 ${
                viewMode === 'drive' ? 'text-white' : 'text-teal-600 dark:text-teal-400'
              }`}
            />
            <span className="sm:hidden">Drive</span>
            <span className="hidden sm:inline">Drive Mode</span>
          </button>
        </div>

        <div className="w-full lg:w-auto">
          <AddEventButtons onAddRow={onAddRow} />
        </div>
      </div>
    </>
  )
}
