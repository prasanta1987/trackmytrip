import { useEffect } from 'react'
import {
  computeAirScaledLegProgress,
  formatDurationHMM,
  formatKmOrMeters,
  formatKmOrMetersParts,
  formatMinsTo12H,
  parseTimeToMins,
} from '../utils/timeSchedule'
import {
  CarIcon,
  CloudSaveIcon,
  CoffeeIcon,
  FlagIcon,
  MapPinIcon,
  MoonIcon,
  RouteIcon,
  SunIcon,
  TopDownCarIcon,
} from './Icons'

export default function DriveModeView({
  trip,
  day,
  schedule,
  gpsState,
  gpsPermission,
  nextWaypointInfo,
  geofenceRadiusMeters,
  nowMins,
  theme,
  unsavedCount,
  syncStatus,
  onExitDriveMode,
  onToggleLiveGps,
  onSwitchDay,
  onToggleTheme,
  onCloudSave,
  onRequestGpsPermission,
  onOpenGpsHelp,
  onChangeGeofenceRadius,
  onRefreshRoadDistance,
  onStampNow,
  onOpenLegInGoogleMaps,
  onToggleSimulatedDrive,
}) {
  // Keep phone/tablet screen awake while driving if Screen Wake Lock is supported
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return undefined

    let sentinel = null
    let released = false

    async function acquireWakeLock() {
      if (released || document.visibilityState !== 'visible') return
      try {
        sentinel = await navigator.wakeLock.request('screen')
      } catch {
        // Ignore if battery saver or browser blocks wake lock
      }
    }

    void acquireWakeLock()

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      released = true
      document.removeEventListener('visibilitychange', handleVisibility)
      void sentinel?.release?.().catch(() => {})
    }
  }, [])

  const rows = schedule.rows || []
  const activeIdx = (() => {
    const startedPending = rows.findIndex(
      (r) => parseTimeToMins(r.actualStart) !== null && parseTimeToMins(r.actualReach) === null
    )
    if (startedPending >= 0) return startedPending
    const firstPending = rows.findIndex((r) => parseTimeToMins(r.actualReach) === null)
    if (firstPending >= 0) return firstPending
    return rows.length - 1
  })()

  const activeRow = activeIdx >= 0 ? rows[activeIdx] : null
  const isAllDone = rows.length > 0 && rows.every((r) => parseTimeToMins(r.actualReach) !== null)

  let fromLabel = 'Start Point'
  let toLabel = 'No Destination Set'
  let legKindLabel = 'Ready to Drive'
  let isDriveLeg = true

  if (activeRow) {
    isDriveLeg = activeRow.type === 'drive'
    if (isDriveLeg) {
      fromLabel = activeRow.from || 'Origin'
      toLabel = activeRow.to || 'Next Destination'
      legKindLabel = `Leg ${activeIdx + 1} of ${rows.length} • Drive Leg`
    } else {
      const prevDrive = [...rows.slice(0, activeIdx)].reverse().find((r) => r.type === 'drive')
      fromLabel = prevDrive?.to || 'Current Area'
      toLabel = activeRow.label || 'Break / Stop'
      legKindLabel = `Leg ${activeIdx + 1} of ${rows.length} • Break / Stop`
    }
  }

  // Progress & remaining/covered km scaled proportionally by air distance against configured/OSRM distance
  const {
    coveredKm: rawCoveredKm,
    remainingKm: rawRemainingKm,
    progressPct: rawProgressPct,
    totalLegKm,
  } = computeAirScaledLegProgress(activeRow, gpsState.lastLat, gpsState.lastLng)

  const progressPct = isAllDone ? 100 : rawProgressPct
  const remainingKm = isAllDone ? 0 : rawRemainingKm
  const coveredKm = isAllDone ? totalLegKm : rawCoveredKm
  const remainingDisplay = formatKmOrMetersParts(remainingKm)
  const coveredDisplay = formatKmOrMeters(coveredKm)

  // Speed, ETA, elapsed & variance stats
  const gpsRunning = Boolean(gpsState.isTracking || gpsState.isSimulating)
  const liveSpeedKmh = gpsState.lastSpeedKmh
  const plannedSpeed = parseFloat(activeRow?.speed) || 0

  const numericSpeed =
    liveSpeedKmh != null ? Math.round(liveSpeedKmh) : plannedSpeed > 0 ? Math.round(plannedSpeed) : null
  const speedDisplay = numericSpeed !== null ? `${numericSpeed}` : '--'
  const speedTag =
    liveSpeedKmh != null
      ? gpsState.isSimulating
        ? 'SIM'
        : 'LIVE'
      : plannedSpeed > 0
        ? 'PLAN'
        : 'IDLE'
  const speedSub =
    liveSpeedKmh != null
      ? gpsState.isSimulating
        ? 'Simulated telemetry'
        : 'Live GPS velocity'
      : plannedSpeed > 0
        ? 'Target cruise speed'
        : 'Acquiring GPS speed'

  const actualStartMins = parseTimeToMins(activeRow?.actualStart)
  const actualReachMins = parseTimeToMins(activeRow?.actualReach)
  const stampedStarts = rows.map((r) => parseTimeToMins(r.actualStart)).filter((v) => v !== null)
  const stampedReaches = rows.filter((r) => parseTimeToMins(r.actualReach) !== null)

  let etaDisplay = '--:--'
  let etaSub = 'Set Actual Start or start GPS'
  if (actualReachMins !== null) {
    etaDisplay = formatMinsTo12H(actualReachMins)
    etaSub = 'Reached destination'
  } else if (!isDriveLeg && activeRow) {
    const stopDur = Math.max(0, parseInt(activeRow.plannedDurationMins, 10) || 0)
    const base = actualStartMins ?? activeRow.plannedStartMins
    etaDisplay = formatMinsTo12H(base + stopDur)
    etaSub = `Stop duration ${formatDurationHMM(stopDur)}`
  } else if (gpsRunning && liveSpeedKmh != null && liveSpeedKmh >= 3) {
    const minsLeft = (remainingKm / liveSpeedKmh) * 60
    etaDisplay = formatMinsTo12H(Math.round(nowMins + minsLeft))
    etaSub = `${formatDurationHMM(minsLeft)} left @ ${Math.round(liveSpeedKmh)} km/h`
  } else if (gpsRunning && liveSpeedKmh != null && liveSpeedKmh < 3) {
    if (plannedSpeed > 0 && remainingKm > 0) {
      const minsLeft = (remainingKm / plannedSpeed) * 60
      etaDisplay = `~${formatMinsTo12H(Math.round(nowMins + minsLeft))}`
      etaSub = `0 km/h • est. @ ${Math.round(plannedSpeed)} km/h`
    } else {
      etaDisplay = 'Paused'
      etaSub = `${remainingDisplay.text} left • 0 km/h`
    }
  } else if (plannedSpeed > 0 && remainingKm > 0) {
    const minsLeft = (remainingKm / plannedSpeed) * 60
    etaDisplay = `~${formatMinsTo12H(Math.round(nowMins + minsLeft))}`
    etaSub = `${formatDurationHMM(minsLeft)} @ est. ${Math.round(plannedSpeed)} km/h`
  }

  let elapsedDisplay = '--:--'
  let varianceDisplay = 'On Plan'
  let varianceTone = 'text-slate-700 dark:text-slate-200'
  if (stampedStarts.length > 0 && stampedReaches.length > 0) {
    const firstStart = stampedStarts[0]
    const lastRow = stampedReaches[stampedReaches.length - 1]
    const lastReach = parseTimeToMins(lastRow.actualReach)
    const elapsed = lastReach >= firstStart ? lastReach - firstStart : 1440 - firstStart + lastReach
    elapsedDisplay = formatDurationHMM(elapsed)
    const diff = lastReach - lastRow.plannedReachMins
    if (Math.abs(diff) <= 2) {
      varianceDisplay = 'On Time'
      varianceTone = 'text-emerald-600 dark:text-emerald-400'
    } else if (diff > 0) {
      varianceDisplay = `+${formatDurationHMM(diff)} behind`
      varianceTone = 'text-amber-600 dark:text-amber-400'
    } else {
      varianceDisplay = `${formatDurationHMM(Math.abs(diff))} ahead`
      varianceTone = 'text-emerald-600 dark:text-emerald-400'
    }
  } else if (actualStartMins !== null) {
    const runningElapsed =
      nowMins >= actualStartMins ? nowMins - actualStartMins : 1440 - actualStartMins + nowMins
    elapsedDisplay = formatDurationHMM(runningElapsed)
  }

  const upcomingRows = activeIdx >= 0 ? rows.slice(activeIdx + 1, activeIdx + 4) : []
  const speedPct = numericSpeed !== null ? Math.min(100, Math.round((numericSpeed / 120) * 100)) : 0
  const hudMilestones = [20, 40, 60, 80]

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-gradient-to-br from-slate-100 via-teal-50/40 to-indigo-50/60 dark:from-[#030712] dark:via-[#07111f] dark:to-[#090d1f] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Slim Futuristic Glass Header */}
      <header className="sticky top-0 z-10 bg-white/80 dark:bg-slate-950/75 backdrop-blur-2xl border-b border-slate-200/80 dark:border-teal-500/20 px-3 sm:px-6 py-2.5 shadow-xs dark:shadow-lg dark:shadow-black/30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onExitDriveMode}
              className="bg-slate-900 hover:bg-slate-800 dark:bg-white/10 dark:hover:bg-white/15 dark:border dark:border-white/15 active:scale-95 text-white text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 shrink-0"
            >
              <span>←</span>
              <span>Exit Cockpit</span>
            </button>

            <div className="min-w-0 hidden sm:block">
              <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                {trip.title}
              </div>
              <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 truncate">
                {day.title} • {legKindLabel}
              </div>
            </div>

            {trip.days.length > 1 && (
              <select
                value={day.id}
                onChange={(e) => onSwitchDay(e.target.value)}
                aria-label="Switch trip day"
                className="bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 text-xs font-bold rounded-xl px-2.5 py-2 text-slate-800 dark:text-slate-100"
              >
                {trip.days.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Telemetry Signal Badge */}
            <div className="inline-flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/90 border border-slate-200 dark:border-teal-500/25 px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  gpsState.isTracking
                    ? 'bg-emerald-500 gps-pulse shadow-[0_0_8px_rgba(16,185,129,0.9)]'
                    : gpsState.isSimulating
                      ? 'bg-indigo-500 gps-pulse'
                      : 'bg-slate-400'
                }`}
              />
              <span className="hidden md:inline">
                {gpsState.isTracking
                  ? 'GPS LOCK'
                  : gpsState.isSimulating
                    ? 'SIM HUD'
                    : 'GPS STANDBY'}
              </span>
              {gpsState.lastAccuracy !== null && (
                <span className="text-[11px] font-mono text-teal-600 dark:text-teal-400">
                  ±{Math.round(gpsState.lastAccuracy)}m
                </span>
              )}
            </div>

            {onToggleLiveGps && (
              <button
                type="button"
                onClick={onToggleLiveGps}
                className={`${
                  gpsState.isTracking
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                } active:scale-95 font-bold text-xs px-3 py-1.5 rounded-xl shadow-2xs transition flex items-center gap-1.5`}
              >
                <MapPinIcon className="w-3.5 h-3.5" />
                <span>{gpsState.isTracking ? 'Stop GPS' : 'Start GPS'}</span>
              </button>
            )}

            {onToggleSimulatedDrive && (
              <button
                type="button"
                onClick={onToggleSimulatedDrive}
                title="Simulate driving along your route to test GPS countdown & auto-arrival"
                className={`${
                  gpsState.isSimulating
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:text-indigo-300 dark:border-indigo-500/35'
                } active:scale-95 font-bold text-xs px-2.5 sm:px-3 py-1.5 rounded-xl transition flex items-center gap-1`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span>{gpsState.isSimulating ? 'Stop Sim' : 'Sim'}</span>
              </button>
            )}

            {(gpsPermission === 'prompt' || gpsPermission === 'checking') && !gpsState.isTracking && (
              <button
                type="button"
                onClick={onRequestGpsPermission}
                className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35 text-xs font-bold px-2.5 py-1.5 rounded-xl transition"
              >
                Allow GPS
              </button>
            )}

            {(gpsPermission === 'denied' ||
              gpsPermission === 'insecure' ||
              gpsPermission === 'unsupported') && (
              <button
                type="button"
                onClick={onOpenGpsHelp}
                className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35 text-xs font-bold px-2.5 py-1.5 rounded-xl transition"
              >
                GPS Blocked
              </button>
            )}

            {/* Quick Geofence radius selector (always auto-active) */}
            <div
              title={`Auto-geofence active: triggers arrival within ${geofenceRadiusMeters}m`}
              className="flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/90 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs font-semibold"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
              <span className="hidden sm:inline">Geofence</span>
              <select
                aria-label="Geofence radius"
                value={String(geofenceRadiusMeters)}
                onChange={(e) => onChangeGeofenceRadius(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 text-teal-700 dark:text-teal-300 text-[11px] font-mono rounded-lg px-1 py-0.5 border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <option value="50">50m</option>
                <option value="100">100m</option>
                <option value="200">200m</option>
              </select>
            </div>

            {activeRow && (
              <button
                type="button"
                onClick={() => onOpenLegInGoogleMaps(activeRow.id)}
                title="Navigate current leg in Google Maps"
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 dark:text-blue-300 dark:border-blue-500/35 active:scale-95 text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl transition flex items-center gap-1.5"
              >
                <RouteIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Navigate GMaps</span>
                <span className="sm:hidden">GMaps</span>
              </button>
            )}

            {unsavedCount > 0 && (
              <button
                type="button"
                onClick={onCloudSave}
                disabled={syncStatus === 'saving'}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-2.5 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1 disabled:opacity-60"
              >
                <CloudSaveIcon className="w-3.5 h-3.5" />
                <span>{syncStatus === 'saving' ? 'Saving...' : `↑ Save (${unsavedCount})`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle Light/Dark theme"
              className="bg-white/80 hover:bg-slate-100 dark:bg-slate-900/90 dark:hover:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-700/80 transition"
            >
              {theme === 'dark' ? (
                <SunIcon className="w-4 h-4 text-amber-300" />
              ) : (
                <MoonIcon className="w-4 h-4 text-indigo-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Cockpit Body */}
      {!activeRow ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl p-8 max-w-md w-full text-center space-y-3 shadow-xl">
            <div className="text-lg font-extrabold">No itinerary legs yet in {day.title}</div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Add a Drive Leg or Break/Stop first, then launch Drive Mode.
            </p>
            <button
              type="button"
              onClick={onExitDriveMode}
              className="bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold px-5 py-2.5 rounded-xl transition"
            >
              Back to Itinerary
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 flex flex-col justify-between gap-3.5 sm:gap-4">
          {/* Mobile Title Pill */}
          <div className="flex items-center justify-between gap-2 sm:hidden">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-teal-600 dark:text-teal-400 uppercase tracking-wider truncate">
                {trip.title} • {day.title}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {legKindLabel}
              </div>
            </div>
            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30 shrink-0">
              {progressPct}%
            </span>
          </div>

          {/* FUTURISTIC SINGLE-CARD ROUTE HUD */}
          <section className="relative overflow-hidden flex-1 rounded-3xl cockpit-grid bg-white/90 dark:bg-slate-900/85 backdrop-blur-2xl border border-slate-200/90 dark:border-teal-500/25 shadow-xl dark:shadow-[0_20px_60px_-15px_rgba(0,0,0,0.75)] p-4 sm:p-6 lg:p-7 flex flex-col justify-center">
            {/* Subtle Futuristic Ambient Glows */}
            <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-teal-500/10 dark:bg-teal-400/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-indigo-500/10 dark:bg-indigo-500/15 blur-3xl" />
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[2px] bg-gradient-to-r from-transparent via-teal-400/70 to-transparent" />

            {/* MOBILE VERTICAL COCKPIT HUD (< md) */}
            <div className="md:hidden relative z-10 flex items-stretch gap-4 min-h-[290px] flex-1">
              {/* Vertical Energy Highway Bar (Bottom -> Top) */}
              <div className="relative w-14 shrink-0 flex flex-col items-center justify-between py-1">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 z-10 shadow-sm ${
                    isAllDone || activeRow.actualReach
                      ? 'bg-emerald-500 border-emerald-200 text-white shadow-[0_0_16px_rgba(16,185,129,0.65)]'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/50 dark:text-emerald-300'
                  }`}
                >
                  <FlagIcon className="w-4 h-4" />
                </div>

                <div className="relative flex-1 w-3 my-2.5 rounded-full bg-slate-200/90 dark:bg-slate-800/90 border border-slate-300/60 dark:border-white/10">
                  {hudMilestones.map((m) => (
                    <span
                      key={m}
                      className="absolute left-0 right-0 h-px bg-slate-400/40 dark:bg-white/15"
                      style={{ bottom: `${m}%` }}
                    />
                  ))}

                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-full bg-gradient-to-t from-indigo-600 via-blue-500 to-sky-400/90 transition-all duration-700 ease-out shadow-[0_0_12px_rgba(59,130,246,0.5)]"
                    style={{ height: `${progressPct}%` }}
                  />

                  {/* Moving Top-Down Car */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 transition-all duration-700 ease-out z-10 pointer-events-none"
                    style={{ bottom: `${Math.max(4, Math.min(96, progressPct))}%` }}
                  >
                    <div
                      className={`transition-all ${
                        isAllDone || activeRow.actualReach
                          ? 'text-emerald-500 dark:text-emerald-300 drop-shadow-[0_2px_6px_rgba(2,6,23,0.75)]'
                          : 'text-teal-500 dark:text-teal-300 drop-shadow-[0_2px_6px_rgba(2,6,23,0.75)]'
                      } ${gpsRunning && !activeRow.actualReach ? 'scale-110' : ''}`}
                    >
                      <TopDownCarIcon className="w-8 h-8" />
                    </div>
                  </div>
                </div>

                <span className="w-4 h-4 rounded-full bg-indigo-500 ring-4 ring-indigo-500/25 shadow-[0_0_12px_rgba(99,102,241,0.7)] shrink-0 z-10" />
              </div>

              {/* Mobile Stacked Telemetry: TO (top) -> HUD Stats (middle) -> FROM (bottom) */}
              <div className="flex-1 flex flex-col justify-between gap-3 min-w-0">
                {/* TOP: Destination */}
                <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 to-teal-50/60 dark:from-emerald-950/45 dark:to-slate-900/80 border border-emerald-200/90 dark:border-emerald-500/30 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                      Target Waypoint
                    </span>
                    <FlagIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-xl font-black text-slate-900 dark:text-white leading-tight break-words mt-0.5">
                    {toLabel}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span>Plan {formatMinsTo12H(activeRow.plannedReachMins)}</span>
                      {actualReachMins !== null ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                          • ✓ {formatMinsTo12H(actualReachMins)}
                        </span>
                      ) : (
                        <span className="text-teal-700 dark:text-teal-300 font-bold">
                          • ETA {etaDisplay}
                        </span>
                      )}
                    </div>
                    {!activeRow.actualReach && (
                      <button
                        type="button"
                        onClick={() => onStampNow(activeRow.id, 'actualReach')}
                        className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5 shrink-0"
                      >
                        <FlagIcon className="w-3.5 h-3.5" />
                        <span>{isDriveLeg ? 'Arrived Now' : 'Finish Break & Depart'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* MIDDLE: Futuristic HUD Readout */}
                <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-teal-500/20 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {legKindLabel}
                    </span>
                    <span className="text-xs font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-sans font-bold">
                        Remaining
                      </span>
                      <span className="text-sm font-extrabold text-teal-700 dark:text-teal-300">
                        {remainingDisplay.text}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-sans font-bold">
                        Covered
                      </span>
                      <span className="text-sm font-extrabold text-slate-700 dark:text-slate-200">
                        {coveredDisplay}
                      </span>
                    </div>
                  </div>
                </div>

                {/* BOTTOM: Current Origin */}
                <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/90 dark:border-indigo-500/25 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
                      Origin Point
                    </span>
                    <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                  </div>
                  <div className="text-xl font-black text-slate-900 dark:text-white leading-tight break-words mt-0.5">
                    {fromLabel}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span>Plan {formatMinsTo12H(activeRow.plannedStartMins)}</span>
                      {actualStartMins !== null && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          • Act {formatMinsTo12H(actualStartMins)}
                        </span>
                      )}
                    </div>
                    {!activeRow.actualStart && (
                      <button
                        type="button"
                        onClick={() => onStampNow(activeRow.id, 'actualStart')}
                        className="bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5 shrink-0"
                      >
                        <MapPinIcon className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Depart Now</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* PC / TABLET HORIZONTAL EV COCKPIT HUD (md+) */}
            <div className="hidden md:flex md:flex-col md:justify-between gap-7 relative z-10">
              {/* Top Telemetry Header Row: FROM (Left) + HUD Ring/Stats (Center) + TO (Right) */}
              <div className="grid grid-cols-12 items-center gap-4">
                {/* FROM */}
                <div className="col-span-4 min-w-0">
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 mb-2">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.9)]" />
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">
                      Current From
                    </span>
                  </div>
                  <div className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight break-words">
                    {fromLabel}
                  </div>
                  <div className="text-xs sm:text-sm font-mono text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-3">
                    <span>Plan {formatMinsTo12H(activeRow.plannedStartMins)}</span>
                    {actualStartMins !== null && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        • Act {formatMinsTo12H(actualStartMins)}
                      </span>
                    )}
                  </div>
                  {!activeRow.actualStart && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => onStampNow(activeRow.id, 'actualStart')}
                        className="bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm transition inline-flex items-center gap-1.5"
                      >
                        <MapPinIcon className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Depart Now</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* CENTER HUD CORE */}
                <div className="col-span-4 flex flex-col items-center text-center gap-2.5">
                  <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-600 dark:text-slate-300 bg-slate-100/90 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-3.5 py-1 rounded-full">
                    {isDriveLeg ? (
                      <CarIcon className="w-3.5 h-3.5 text-teal-500" />
                    ) : (
                      <CoffeeIcon className="w-3.5 h-3.5 text-amber-500" />
                    )}
                    <span>{legKindLabel}</span>
                  </div>

                  {/* Digital Distance & Completion Core */}
                  <div className="inline-flex items-center gap-3 bg-slate-50/90 dark:bg-slate-950/75 border border-slate-200 dark:border-teal-500/30 rounded-2xl px-4 py-2 shadow-inner">
                    <div className="text-left">
                      <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                        Covered
                      </div>
                      <div className="text-xs sm:text-sm font-mono font-bold text-slate-700 dark:text-slate-200">
                        {coveredDisplay}
                      </div>
                    </div>

                    <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />

                    <div className="text-center px-1">
                      <div className="text-lg sm:text-xl font-black font-mono text-teal-600 dark:text-teal-300 leading-none">
                        {progressPct}%
                      </div>
                    </div>

                    <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />

                    <div className="text-right">
                      <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                        Remaining
                      </div>
                      <div className="text-xs sm:text-sm font-mono font-bold text-teal-700 dark:text-teal-300 inline-flex items-center gap-1">
                        <span>{remainingDisplay.text}</span>
                        {nextWaypointInfo.canRefreshRoad && (
                          <button
                            type="button"
                            onClick={onRefreshRoadDistance}
                            title="Refresh live road distance"
                            className={`text-emerald-600 dark:text-emerald-400 font-bold ${
                              nextWaypointInfo.roadLoading ? 'animate-spin' : ''
                            }`}
                          >
                            ↻
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* TO / DESTINATION */}
                <div className="col-span-4 min-w-0 text-right">
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 mb-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-300">
                      Next To / Target
                    </span>
                    <FlagIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight break-words">
                    {toLabel}
                  </div>
                  <div className="text-xs sm:text-sm font-mono text-slate-500 dark:text-slate-400 mt-1.5 flex items-center justify-end gap-3">
                    <span>Plan {formatMinsTo12H(activeRow.plannedReachMins)}</span>
                    {actualReachMins !== null ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        • ✓ {formatMinsTo12H(actualReachMins)}
                      </span>
                    ) : (
                      <span className="text-teal-700 dark:text-teal-300 font-bold">
                        • ETA {etaDisplay}
                      </span>
                    )}
                  </div>
                  {!activeRow.actualReach && (
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onStampNow(activeRow.id, 'actualReach')}
                        className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm transition inline-flex items-center gap-1.5"
                      >
                        <FlagIcon className="w-3.5 h-3.5" />
                        <span>{isDriveLeg ? 'Arrived Now' : 'Finish Break & Depart'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Full-Width Futuristic Neon Energy Track */}
              <div className="px-3 pt-4 pb-1">
                <div className="relative w-full h-4 rounded-full bg-slate-200/90 dark:bg-slate-950/90 border border-slate-300/60 dark:border-white/10 shadow-inner">
                  {/* Subtle Highway Tick Marks */}
                  {hudMilestones.map((m) => (
                    <span
                      key={m}
                      className="absolute top-1 bottom-1 w-px bg-slate-400/40 dark:bg-white/15"
                      style={{ left: `${m}%` }}
                    />
                  ))}

                  {/* Animated Flowing Progress Beam */}
                  <div
                    className="absolute top-0 bottom-0 left-0 rounded-full bg-gradient-to-r from-indigo-600 via-blue-500 to-sky-400/90 hud-beam-x transition-all duration-700 ease-out shadow-[0_0_16px_rgba(59,130,246,0.5)]"
                    style={{ width: `${progressPct}%` }}
                  />

                  {/* Start Beacon */}
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-indigo-500 ring-4 ring-indigo-500/20 shadow-[0_0_12px_rgba(99,102,241,0.85)]" />

                  {/* Target Beacon */}
                  <span
                    className={`absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full ${
                      isAllDone || activeRow.actualReach
                        ? 'bg-emerald-400 ring-4 ring-emerald-400/35 shadow-[0_0_16px_rgba(16,185,129,0.95)]'
                        : 'bg-emerald-500/90 ring-4 ring-emerald-500/20 shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                    }`}
                  />

                  {/* Moving Top-Down Car */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-700 ease-out z-10 pointer-events-none"
                    style={{ left: `${Math.max(4, Math.min(96, progressPct))}%` }}
                  >
                    <div
                      className={`transition-all ${
                        isAllDone || activeRow.actualReach
                          ? 'text-emerald-500 dark:text-emerald-300 drop-shadow-[0_2px_6px_rgba(2,6,23,0.75)]'
                          : 'text-teal-500 dark:text-teal-300 drop-shadow-[0_2px_6px_rgba(2,6,23,0.75)]'
                      } ${gpsRunning && !activeRow.actualReach ? 'scale-110' : ''}`}
                    >
                      <TopDownCarIcon className="w-10 h-10 rotate-90" />
                    </div>
                  </div>
                </div>

                {/* Clean Non-Overlapping Footer Strip Below Track */}
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 mt-6">
                  <span>Origin Beacon</span>
                  <span className="font-mono normal-case tracking-normal text-xs text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-3 py-1 rounded-full">
                    Velocity{' '}
                    <strong className="text-teal-600 dark:text-teal-300">
                      {speedDisplay} km/h
                    </strong>{' '}
                    • Predicted Arrival{' '}
                    <strong className="text-slate-900 dark:text-white">{etaDisplay}</strong>
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400">Target Beacon →</span>
                </div>
              </div>
            </div>
          </section>

          {/* FUTURISTIC TELEMETRY INSTRUMENT GRID */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            {/* Speed Instrument with Micro Bar */}
            <div className="relative overflow-hidden rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/90 dark:border-teal-500/25 p-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Speed
                </span>
                <span className="text-[9px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/25">
                  {speedTag}
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-teal-600 dark:text-teal-300 tabular-nums mt-1">
                {speedDisplay}{' '}
                <span className="text-xs font-semibold text-slate-400">km/h</span>
              </div>
              <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-cyan-400 transition-all duration-500"
                  style={{ width: `${speedPct}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                {speedSub}
              </div>
            </div>

            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/90 dark:border-sky-500/20 p-3.5 shadow-sm flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Distance Left
              </span>
              <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums mt-1">
                {remainingDisplay.value}{' '}
                <span className="text-xs font-semibold text-slate-400">
                  {remainingDisplay.unit}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                Air: {nextWaypointInfo.airDistText}
                {nextWaypointInfo.roadDistText &&
                  nextWaypointInfo.roadDistText !== '-- km' &&
                  nextWaypointInfo.roadDistText !== '...' && (
                    <span> • OSM: {nextWaypointInfo.roadDistText}</span>
                  )}
              </div>
            </div>

            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/90 dark:border-emerald-500/25 p-3.5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Live Arrival ETA
                </span>
                {actualStartMins !== null && actualReachMins === null && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 gps-pulse" />
                )}
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                {etaDisplay}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                {etaSub}
              </div>
            </div>

            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/90 dark:border-indigo-500/20 p-3.5 shadow-sm flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Actual Elapsed
              </span>
              <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums mt-1">
                {elapsedDisplay}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                {stampedStarts.length > 0
                  ? `Started ${formatMinsTo12H(stampedStarts[0])}`
                  : 'Not departed yet'}
              </div>
            </div>

            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/90 dark:border-amber-500/20 p-3.5 shadow-sm flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Schedule Variance
              </span>
              <div className={`text-2xl sm:text-3xl font-black tabular-nums mt-1 ${varianceTone}`}>
                {varianceDisplay}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                Plan end: {formatMinsTo12H(schedule.endMins)}
              </div>
            </div>

            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/90 dark:border-violet-500/20 p-3.5 shadow-sm flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Day Progress
              </span>
              <div className="text-2xl sm:text-3xl font-black text-violet-600 dark:text-violet-400 tabular-nums mt-1">
                {schedule.totalDist}{' '}
                <span className="text-xs font-semibold text-slate-400">km</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                {stampedReaches.length}/{rows.length} legs done
              </div>
            </div>
          </section>

          {/* UPCOMING STOPS QUEUE */}
          {upcomingRows.length > 0 && (
            <section className="rounded-2xl bg-white/85 dark:bg-slate-900/75 backdrop-blur-xl border border-slate-200/90 dark:border-white/10 px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 mb-2">
                Up Next After This Waypoint
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {upcomingRows.map((row, offset) => {
                  const title =
                    row.type === 'drive'
                      ? `${row.from || 'Origin'} → ${row.to || 'Dest'}`
                      : row.label || 'Stop'
                  return (
                    <div
                      key={row.id}
                      className="rounded-xl bg-slate-50/90 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {activeIdx + offset + 2}. {title}
                      </span>
                      <span className="font-mono text-[11px] text-teal-700 dark:text-teal-300 shrink-0">
                        {formatMinsTo12H(row.plannedStartMins)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </main>
      )}
    </div>
  )
}