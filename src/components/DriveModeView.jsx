import { useEffect } from 'react'
import {
  formatDurationHMM,
  formatMinsTo12H,
  haversineMeters,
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
} from './Icons'

export default function DriveModeView({
  trip,
  day,
  schedule,
  gpsState,
  gpsPermission,
  liveRoadState,
  nextWaypointInfo,
  autoGeofence,
  geofenceRadiusMeters,
  nowMins,
  theme,
  unsavedCount,
  syncStatus,
  onExitDriveMode,
  onSwitchDay,
  onToggleTheme,
  onCloudSave,
  onRequestGpsPermission,
  onOpenGpsHelp,
  onToggleAutoGeofence,
  onChangeGeofenceRadius,
  onRefreshRoadDistance,
  onStampNow,
  onOpenLegInGoogleMaps,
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

  // Distance & progress calculation
  const plannedLegKm = activeRow && isDriveLeg ? Math.max(0, parseFloat(activeRow.distance) || 0) : 0
  const coordLegKm =
    activeRow?.fromLat != null &&
    activeRow?.fromLng != null &&
    activeRow?.lat != null &&
    activeRow?.lng != null
      ? haversineMeters(activeRow.fromLat, activeRow.fromLng, activeRow.lat, activeRow.lng) / 1000
      : 0
  const totalLegKm = plannedLegKm > 0 ? plannedLegKm : coordLegKm

  let remainingKm = totalLegKm
  let hasLiveDistance = false
  if (
    activeRow &&
    gpsState.lastLat != null &&
    gpsState.lastLng != null &&
    activeRow.lat != null &&
    activeRow.lng != null
  ) {
    const wpKey = `${activeRow.id}:${activeRow.lat},${activeRow.lng}`
    if (liveRoadState?.wpKey === wpKey && liveRoadState?.distanceMeters != null) {
      remainingKm = liveRoadState.distanceMeters / 1000
      hasLiveDistance = true
    } else {
      remainingKm =
        haversineMeters(gpsState.lastLat, gpsState.lastLng, activeRow.lat, activeRow.lng) / 1000
      hasLiveDistance = true
    }
  }

  let progressPct = 0
  if (activeRow?.actualReach || isAllDone) {
    progressPct = 100
    remainingKm = 0
  } else if (totalLegKm > 0 && hasLiveDistance) {
    progressPct = Math.max(
      0,
      Math.min(98, Math.round(((totalLegKm - remainingKm) / totalLegKm) * 100))
    )
  }

  const coveredKm = Math.max(0, totalLegKm - remainingKm)

  // Speed, ETA, elapsed & variance stats
  const gpsRunning = Boolean(gpsState.isTracking || gpsState.isSimulating)
  const liveSpeedKmh = gpsState.lastSpeedKmh
  const plannedSpeed = parseFloat(activeRow?.speed) || 0

  const speedDisplay =
    liveSpeedKmh != null
      ? `${Math.round(liveSpeedKmh)}`
      : plannedSpeed > 0
        ? `${Math.round(plannedSpeed)}`
        : '--'
  const speedSub =
    liveSpeedKmh != null
      ? gpsState.isSimulating
        ? 'Simulated speed'
        : 'Live GPS speed'
      : plannedSpeed > 0
        ? 'Planned speed'
        : 'Start GPS for speed'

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
    etaDisplay = 'Paused'
    etaSub = `${remainingKm.toFixed(1)} km left • 0 km/h`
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

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Slim Full-Screen Driver Top Bar */}
      <header className="sticky top-0 z-10 bg-white/90 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onExitDriveMode}
              className="bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-white text-xs sm:text-sm font-bold px-3 py-2 rounded-xl transition flex items-center gap-1.5 shrink-0"
            >
              <span>←</span>
              <span>Exit Drive Mode</span>
            </button>

            <div className="min-w-0 hidden sm:block">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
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
                className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl px-2.5 py-2 text-slate-800 dark:text-slate-100"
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
            {/* Live GPS status pill */}
            <div className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 rounded-xl text-xs font-bold">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  gpsState.isTracking
                    ? 'bg-emerald-500 gps-pulse'
                    : gpsState.isSimulating
                      ? 'bg-indigo-500 gps-pulse'
                      : 'bg-slate-400'
                }`}
              />
              <span className="hidden md:inline">
                {gpsState.isTracking
                  ? 'GPS Active'
                  : gpsState.isSimulating
                    ? 'Simulating'
                    : 'GPS Standby'}
              </span>
              {gpsState.lastAccuracy !== null && (
                <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  ±{Math.round(gpsState.lastAccuracy)}m
                </span>
              )}
            </div>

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

            {/* Quick Auto-Geofence control */}
            <label className="hidden sm:flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={autoGeofence}
                onChange={(e) => onToggleAutoGeofence(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 rounded"
              />
              <span>Geofence</span>
              <select
                value={String(geofenceRadiusMeters)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onChangeGeofenceRadius(e.target.value)}
                className="bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono rounded-lg px-1 py-0.5 border border-slate-200 dark:border-slate-700"
              >
                <option value="100">100m</option>
                <option value="250">250m</option>
                <option value="500">500m</option>
                <option value="1000">1km</option>
              </select>
            </label>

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
              className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 p-2 rounded-xl border border-slate-200 dark:border-slate-700 transition"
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

      {/* Main Full-Screen Cockpit Body */}
      {!activeRow ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 max-w-md w-full text-center space-y-3 shadow-lg">
            <div className="text-lg font-extrabold">No itinerary legs yet in {day.title}</div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Add a Drive Leg or Break/Stop first, then open Drive Mode.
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
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 flex flex-col justify-between gap-4">
          {/* Mobile Title Badge */}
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

          {/* HERO SINGLE-CARD ROUTE PROGRESS SECTION
              PC / Tablet (md+): Single card with FROM (left) + Stats (center) + TO (right) above a full-width left->right progress bar.
              Mobile (< md): Single card vertical view with bottom->top progress bar on the left alongside TO (top) + Stats (middle) + FROM (bottom). */}
          <section className="flex-1 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4 sm:p-6 flex flex-col justify-center">
            {/* MOBILE VERTICAL SINGLE-CARD VIEW */}
            <div className="md:hidden flex items-stretch gap-4 min-h-[280px] flex-1">
              {/* Vertical Bottom -> Top Progress Bar Column */}
              <div className="relative w-14 shrink-0 flex flex-col items-center justify-between py-1">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center border shrink-0 z-10 ${
                    isAllDone || activeRow.actualReach
                      ? 'bg-emerald-600 border-emerald-200 text-white'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <FlagIcon className="w-3.5 h-3.5" />
                </div>

                <div className="relative flex-1 w-3 my-2 rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-full bg-gradient-to-t from-indigo-500 via-teal-500 to-emerald-400 transition-all duration-700 ease-out"
                    style={{ height: `${progressPct}%` }}
                  />

                  {/* Moving Car sliding UP from 0% (bottom) -> 100% (top) */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 transition-all duration-700 ease-out z-10"
                    style={{ bottom: `${Math.max(4, Math.min(96, progressPct))}%` }}
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl shadow-lg border-2 flex items-center justify-center ${
                        isAllDone || activeRow.actualReach
                          ? 'bg-emerald-600 border-emerald-200 text-white'
                          : 'bg-teal-600 border-white dark:border-slate-900 text-white'
                      } ${gpsRunning && !activeRow.actualReach ? 'ring-4 ring-teal-500/35' : ''}`}
                    >
                      <CarIcon className="w-6 h-6" />
                    </div>
                  </div>
                </div>

                <span className="w-4 h-4 rounded-full bg-indigo-500 ring-4 ring-indigo-500/20 shrink-0 z-10" />
              </div>

              {/* Mobile Stacked Content: TO (top) -> Stats (middle) -> FROM (bottom) */}
              <div className="flex-1 flex flex-col justify-between gap-3 min-w-0">
                {/* TOP: Destination */}
                <div className="rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                      Next To / Destination
                    </span>
                    <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {actualReachMins !== null
                        ? `✓ ${formatMinsTo12H(actualReachMins)}`
                        : `Plan ${formatMinsTo12H(activeRow.plannedReachMins)}`}
                    </span>
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight break-words mt-0.5">
                    {toLabel}
                  </div>
                </div>

                {/* MIDDLE: Live Progress Statistics */}
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      {legKindLabel}
                    </span>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] uppercase text-slate-400 font-sans font-bold">
                        Remaining
                      </span>
                      <span className="font-bold text-teal-700 dark:text-teal-300">
                        {remainingKm.toFixed(1)} km
                        {totalLegKm > 0 ? ` / ${totalLegKm.toFixed(1)}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-400 font-sans font-bold">
                        Covered
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {coveredKm.toFixed(1)} km
                      </span>
                    </div>
                  </div>
                </div>

                {/* BOTTOM: Current From */}
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                      Current From
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {actualStartMins !== null
                        ? `Started ${formatMinsTo12H(actualStartMins)}`
                        : `Plan ${formatMinsTo12H(activeRow.plannedStartMins)}`}
                    </span>
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight break-words mt-0.5">
                    {fromLabel}
                  </div>
                </div>
              </div>
            </div>

            {/* PC / TABLET HORIZONTAL SINGLE-CARD VIEW */}
            <div className="hidden md:flex md:flex-col md:justify-between gap-6">
              {/* Top Row: FROM (Left) + Statistics (Center) + TO (Right) */}
              <div className="grid grid-cols-12 items-start gap-4">
                {/* FROM */}
                <div className="col-span-4 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
                    <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                      Current From
                    </span>
                  </div>
                  <div className="text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight break-words">
                    {fromLabel}
                  </div>
                  <div className="text-xs sm:text-sm font-mono text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-3">
                    <span>Plan: {formatMinsTo12H(activeRow.plannedStartMins)}</span>
                    {actualStartMins !== null && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        Act: {formatMinsTo12H(actualStartMins)}
                      </span>
                    )}
                  </div>
                </div>

                {/* CENTER STATISTICS */}
                <div className="col-span-4 flex flex-col items-center text-center gap-2 pt-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                    {isDriveLeg ? (
                      <CarIcon className="w-3.5 h-3.5 text-teal-500" />
                    ) : (
                      <CoffeeIcon className="w-3.5 h-3.5 text-amber-500" />
                    )}
                    <span>{legKindLabel}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-mono">
                    <span className="font-bold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-xl">
                      {coveredKm.toFixed(1)} km covered
                    </span>
                    <span className="font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 px-3 py-1 rounded-xl inline-flex items-center gap-1.5">
                      <span>
                        {progressPct}% • {remainingKm.toFixed(1)} km left
                        {totalLegKm > 0 ? ` / ${totalLegKm.toFixed(1)} km` : ''}
                      </span>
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
                    </span>
                  </div>
                </div>

                {/* TO / DESTINATION */}
                <div className="col-span-4 min-w-0 text-right">
                  <div className="flex items-center justify-end gap-2 mb-1">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                      Next To / Destination
                    </span>
                    <FlagIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight break-words">
                    {toLabel}
                  </div>
                  <div className="text-xs sm:text-sm font-mono text-slate-500 dark:text-slate-400 mt-1.5 flex items-center justify-end gap-3">
                    <span>Plan: {formatMinsTo12H(activeRow.plannedReachMins)}</span>
                    {actualReachMins !== null ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        ✓ {formatMinsTo12H(actualReachMins)}
                      </span>
                    ) : (
                      <span className="text-teal-700 dark:text-teal-300 font-bold">
                        {nextWaypointInfo.roadDistText !== '-- km'
                          ? nextWaypointInfo.roadDistText
                          : `${remainingKm.toFixed(1)} km`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Full-Width Left -> Right Progress Track */}
              <div className="px-2 pt-3 pb-1">
                <div className="relative w-full h-4 rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="absolute top-0 bottom-0 left-0 rounded-full bg-gradient-to-r from-indigo-500 via-teal-500 to-emerald-400 transition-all duration-700 ease-out"
                    style={{ width: `${progressPct}%` }}
                  />

                  {/* Start Pin */}
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-indigo-500 ring-4 ring-indigo-500/20" />

                  {/* Destination Pin */}
                  <span
                    className={`absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full ${
                      isAllDone || activeRow.actualReach
                        ? 'bg-emerald-500 ring-4 ring-emerald-500/30'
                        : 'bg-emerald-500/80 ring-4 ring-emerald-500/15'
                    }`}
                  />

                  {/* Moving Car sliding LEFT (0%) -> RIGHT (100%) */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-700 ease-out z-10"
                    style={{ left: `${Math.max(3, Math.min(97, progressPct))}%` }}
                  >
                    <div
                      className={`w-14 h-14 rounded-2xl shadow-xl border-2 flex items-center justify-center ${
                        isAllDone || activeRow.actualReach
                          ? 'bg-emerald-600 border-emerald-200 text-white'
                          : 'bg-teal-600 border-white dark:border-slate-900 text-white'
                      } ${gpsRunning && !activeRow.actualReach ? 'ring-4 ring-teal-500/35' : ''}`}
                    >
                      <CarIcon className="w-7 h-7" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-4">
                  <span>Start</span>
                  <span className="font-mono normal-case text-slate-500 dark:text-slate-400">
                    Speed: <strong className="text-teal-600 dark:text-teal-400">{speedDisplay} km/h</strong> • ETA:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">{etaDisplay}</strong>
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400">Destination →</span>
                </div>
              </div>
            </div>
          </section>

          {/* ALL TRIP STATS GRID */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-teal-500 p-3.5 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Current Speed
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-teal-600 dark:text-teal-400 tabular-nums mt-0.5">
                {speedDisplay}{' '}
                <span className="text-xs font-semibold text-slate-400">km/h</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{speedSub}</div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-sky-500 p-3.5 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Distance Left
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums mt-0.5">
                {remainingKm.toFixed(1)}{' '}
                <span className="text-xs font-semibold text-slate-400">km</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Air: {nextWaypointInfo.airDistText}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-emerald-500 p-3.5 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Live Arrival ETA
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {etaDisplay}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{etaSub}</div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-indigo-500 p-3.5 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Actual Elapsed
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                {elapsedDisplay}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {stampedStarts.length > 0
                  ? `Started ${formatMinsTo12H(stampedStarts[0])}`
                  : 'Not departed yet'}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-amber-500 p-3.5 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Schedule Variance
              </span>
              <div className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-0.5 ${varianceTone}`}>
                {varianceDisplay}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Plan end: {formatMinsTo12H(schedule.endMins)}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-violet-500 p-3.5 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Day Progress
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-violet-600 dark:text-violet-400 tabular-nums mt-0.5">
                {schedule.totalDist}{' '}
                <span className="text-xs font-semibold text-slate-400">km</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {stampedReaches.length}/{rows.length} legs done
              </div>
            </div>
          </section>

          {/* UPCOMING STOPS PREVIEW (Compact) */}
          {upcomingRows.length > 0 && (
            <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Up Next After This Stop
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
                      className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {activeIdx + offset + 2}. {title}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {formatMinsTo12H(row.plannedStartMins)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* LARGE TOUCH-FRIENDLY DRIVER CONTROLS FOOTER */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-3 sm:p-4 shadow-sm flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            {!activeRow.actualStart && (
              <button
                type="button"
                onClick={() => onStampNow(activeRow.id, 'actualStart')}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 active:scale-95 text-white text-xs sm:text-sm font-bold px-4 py-3 rounded-2xl shadow-xs transition flex items-center gap-2"
              >
                <MapPinIcon className="w-4 h-4 text-emerald-400" />
                <span>Depart Now</span>
              </button>
            )}
            {!activeRow.actualReach && (
              <button
                type="button"
                onClick={() => onStampNow(activeRow.id, 'actualReach')}
                className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs sm:text-sm font-bold px-4 py-3 rounded-2xl shadow-xs transition flex items-center gap-2"
              >
                <FlagIcon className="w-4 h-4" />
                <span>Arrived Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenLegInGoogleMaps(activeRow.id)}
              className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 dark:text-blue-300 dark:border-blue-500/30 active:scale-95 text-xs sm:text-sm font-bold px-4 py-3 rounded-2xl transition flex items-center gap-2"
            >
              <RouteIcon className="w-4 h-4" />
              <span>Navigate GMaps</span>
            </button>
          </section>
        </main>
      )}
    </div>
  )
}
