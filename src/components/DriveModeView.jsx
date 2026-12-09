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

          {/* HERO ROUTE PROGRESS SECTION
              Mobile (< md): Destination TOP (order-1), Moving Car Track MIDDLE (order-2, bottom -> top), FROM BOTTOM (order-3)
              Tablet / PC (md+): FROM LEFT (md:order-1), Moving Car Track MIDDLE (md:order-2, left -> right), Destination RIGHT (md:order-3) */}
          <section className="flex-1 flex flex-col md:flex-row items-stretch gap-3.5 sm:gap-5 min-h-0">
            {/* FROM Endpoint: Bottom on Mobile, Left on PC/Tablet */}
            <div className="order-3 md:order-1 md:w-64 lg:w-72 shrink-0 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                    Current From
                  </span>
                  <span className="w-3 h-3 rounded-full bg-indigo-500 shrink-0" />
                </div>
                <div className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight break-words">
                  {fromLabel}
                </div>
              </div>
              <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 font-mono">
                <span>Plan: {formatMinsTo12H(activeRow.plannedStartMins)}</span>
                {actualStartMins !== null && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    Act: {formatMinsTo12H(actualStartMins)}
                  </span>
                )}
              </div>
            </div>

            {/* MIDDLE Track with Moving Car */}
            <div className="order-2 md:order-2 flex-1 flex items-stretch justify-center min-h-[240px] md:min-h-[260px]">
              {/* Mobile Vertical Highway Track (Bottom FROM -> Top NEXT TO) */}
              <div className="md:hidden relative w-full min-h-[240px] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center px-4 overflow-hidden">
                <div className="relative h-[78%] w-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-full bg-gradient-to-t from-indigo-500 via-teal-500 to-emerald-400 transition-all duration-700 ease-out"
                    style={{ height: `${progressPct}%` }}
                  />
                </div>

                {/* Car moves smoothly UPWARD from bottom (0%) to top (100%) */}
                <div
                  className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 transition-all duration-700 ease-out flex items-center gap-3 pointer-events-none"
                  style={{ bottom: `${Math.max(14, Math.min(86, 14 + progressPct * 0.72))}%` }}
                >
                  <span className="text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-xl shadow-xs whitespace-nowrap">
                    {coveredKm.toFixed(1)} km
                  </span>
                  <div
                    className={`w-14 h-14 rounded-2xl shadow-xl border-2 flex items-center justify-center ${
                      isAllDone || activeRow.actualReach
                        ? 'bg-emerald-600 border-emerald-200 text-white'
                        : 'bg-teal-600 border-white dark:border-slate-900 text-white'
                    } ${gpsRunning && !activeRow.actualReach ? 'ring-4 ring-teal-500/35' : ''}`}
                  >
                    <CarIcon className="w-7 h-7" />
                  </div>
                  <span className="text-xs font-mono font-bold bg-teal-50 dark:bg-teal-950/90 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-700/60 px-2.5 py-1 rounded-xl shadow-xs whitespace-nowrap">
                    {remainingKm.toFixed(1)} left
                  </span>
                </div>

                <span className="absolute top-3 left-4 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  ↑ Approaching Destination
                </span>
                <span className="absolute bottom-3 left-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Origin
                </span>
              </div>

              {/* Tablet / PC Horizontal Highway Track (Left FROM -> Right NEXT TO) */}
              <div className="hidden md:flex flex-col justify-between relative w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm px-7 py-6">
                <div className="flex items-center justify-between text-xs sm:text-sm font-mono font-bold text-slate-500 dark:text-slate-400">
                  <span>{coveredKm.toFixed(1)} km covered</span>
                  <span className="text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 px-3 py-1 rounded-full">
                    {progressPct}% • {remainingKm.toFixed(1)} km left
                    {totalLegKm > 0 ? ` / ${totalLegKm.toFixed(1)} km` : ''}
                  </span>
                </div>

                <div className="relative w-full h-3.5 rounded-full bg-slate-200 dark:bg-slate-800 my-8">
                  <div
                    className="absolute top-0 bottom-0 left-0 rounded-full bg-gradient-to-r from-indigo-500 via-teal-500 to-emerald-400 transition-all duration-700 ease-out"
                    style={{ width: `${progressPct}%` }}
                  />

                  {/* Car moves smoothly LEFT -> RIGHT */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-700 ease-out"
                    style={{ left: `${Math.max(4, Math.min(96, progressPct))}%` }}
                  >
                    <div
                      className={`w-16 h-16 rounded-2xl shadow-xl border-2 flex items-center justify-center ${
                        isAllDone || activeRow.actualReach
                          ? 'bg-emerald-600 border-emerald-200 text-white'
                          : 'bg-teal-600 border-white dark:border-slate-900 text-white'
                      } ${gpsRunning && !activeRow.actualReach ? 'ring-4 ring-teal-500/35' : ''}`}
                    >
                      <CarIcon className="w-8 h-8" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                  <span>Start</span>
                  <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                    {isDriveLeg ? <CarIcon className="w-4 h-4 text-teal-500" /> : <CoffeeIcon className="w-4 h-4 text-amber-500" />}
                    <span>{legKindLabel}</span>
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400">Next Stop →</span>
                </div>
              </div>
            </div>

            {/* NEXT TO / Destination Endpoint: Top on Mobile, Right on PC/Tablet */}
            <div className="order-1 md:order-3 md:w-64 lg:w-72 shrink-0 rounded-3xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-700/60 shadow-sm p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                    Next To / Destination
                  </span>
                  <FlagIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                </div>
                <div className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight break-words">
                  {toLabel}
                </div>
              </div>
              <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-3 pt-3 border-t border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between gap-2 font-mono">
                <span>Plan: {formatMinsTo12H(activeRow.plannedReachMins)}</span>
                {actualReachMins !== null ? (
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    ✓ {formatMinsTo12H(actualReachMins)}
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="text-teal-700 dark:text-teal-300 font-bold">
                      {nextWaypointInfo.roadDistText !== '-- km'
                        ? nextWaypointInfo.roadDistText
                        : `${remainingKm.toFixed(1)} km`}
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
                  </div>
                )}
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
