import { getEffectiveGeofenceRadius } from '../utils/timeSchedule'
import { MapPinIcon } from './Icons'

export default function GpsTelemetryBar({
  gpsState,
  gpsPermission,
  nextWaypointInfo,
  autoGeofence,
  geofenceRadiusMeters,
  onToggleLiveGps,
  onRequestGpsPermission,
  onOpenGpsHelp,
  onToggleAutoGeofence,
  onChangeGeofenceRadius,
  onToggleSimulatedDrive,
  onRefreshRoadDistance,
}) {
  let dotClass = 'w-2.5 h-2.5 rounded-full bg-slate-400 dark:bg-slate-500 inline-block'
  let statusLabel = 'GPS Standby'
  if (gpsState.isTracking) {
    dotClass = 'w-2.5 h-2.5 rounded-full bg-emerald-500 gps-pulse inline-block'
    statusLabel = 'Live GPS Active'
  } else if (gpsState.isSimulating) {
    dotClass = 'w-2.5 h-2.5 rounded-full bg-indigo-500 gps-pulse inline-block'
    statusLabel = 'Simulating Drive'
  }

  const coordsLabel =
    gpsState.lastLat !== null && gpsState.lastLng !== null
      ? `${gpsState.lastLat.toFixed(5)}, ${gpsState.lastLng.toFixed(5)}`
      : 'Waiting for GPS fix'

  const speedLabel =
    gpsState.lastSpeedKmh !== null ? `${gpsState.lastSpeedKmh.toFixed(0)} km/h` : '-- km/h'

  const effectiveGeofenceRadius = getEffectiveGeofenceRadius(
    geofenceRadiusMeters,
    gpsState.lastAccuracy
  )

  return (
    <section className="bg-white/70 dark:bg-slate-800/65 backdrop-blur-md text-slate-800 dark:text-slate-100 border-b border-slate-200/80 dark:border-slate-700/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          {/* Left: GPS Status + Unified 4-Metric Telemetry Pill */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5 min-w-[175px]">
              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                <span className={dotClass} />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span>{statusLabel}</span>
                  {gpsState.lastAccuracy !== null && (
                    <span className="text-[10px] bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/25 px-1.5 py-0.5 rounded font-mono">
                      ±{Math.round(gpsState.lastAccuracy)}m
                    </span>
                  )}
                </div>
                <div className="text-xs font-mono font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                  {coordsLabel}
                </div>
              </div>
            </div>

            <div className="inline-flex flex-wrap items-center bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-700/80 rounded-xl divide-x divide-slate-200 dark:divide-slate-700/80 text-xs">
              <div className="px-3 py-1.5">
                <span className="text-slate-400 block text-[10px] font-semibold uppercase tracking-wider leading-tight">
                  Speed
                </span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {speedLabel}
                </span>
              </div>
              <div className="px-3 py-1.5">
                <span className="text-slate-400 block text-[10px] font-semibold uppercase tracking-wider leading-tight">
                  Next Stop
                </span>
                <span className="font-semibold text-amber-700 dark:text-amber-300 truncate max-w-[115px] sm:max-w-[155px] block">
                  {nextWaypointInfo.name}
                </span>
              </div>
              <div
                className="px-3 py-1.5"
                title="Straight-line GPS distance (used offline and for Auto-Geofence)"
              >
                <span className="text-slate-400 block text-[10px] font-semibold uppercase tracking-wider leading-tight">
                  Air Dist.
                </span>
                <span className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                  {nextWaypointInfo.airDistText}
                </span>
              </div>
              <div
                className="px-3 py-1.5"
                title="Driving road distance & ETA via OSRM from your current GPS position"
              >
                <div className="flex items-center gap-1">
                  <span className="text-slate-400 text-[10px] font-semibold uppercase tracking-wider leading-tight">
                    Road Left
                  </span>
                  {nextWaypointInfo.canRefreshRoad && (
                    <button
                      type="button"
                      onClick={onRefreshRoadDistance}
                      title="Refresh live OSRM road distance"
                      className={`text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 transition ${nextWaypointInfo.roadLoading ? 'animate-spin' : ''
                        }`}
                    >
                      ↻
                    </button>
                  )}
                </div>
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums flex items-center gap-1.5">
                  <span>{nextWaypointInfo.roadDistText}</span>
                  {nextWaypointInfo.roadEtaText && (
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      ({nextWaypointInfo.roadEtaText})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right: GPS & Geofence Action Controls */}
          <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
            {(gpsPermission === 'prompt' || gpsPermission === 'checking') && !gpsState.isTracking && (
              <button
                type="button"
                onClick={onRequestGpsPermission}
                className="bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 active:scale-95 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/35 font-bold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5"
                title="Grant browser GPS location permission for speed & geofencing"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Allow GPS</span>
              </button>
            )}

            {(gpsPermission === 'denied' ||
              gpsPermission === 'insecure' ||
              gpsPermission === 'unsupported') && (
                <button
                  type="button"
                  onClick={onOpenGpsHelp}
                  className="bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 active:scale-95 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/35 font-bold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5"
                  title="GPS location access is blocked or unavailable — click for fix"
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span>
                    {gpsPermission === 'denied'
                      ? 'GPS Blocked — Fix'
                      : gpsPermission === 'insecure'
                        ? 'HTTPS Needed'
                        : 'GPS Unavailable'}
                  </span>
                </button>
              )}

            <button
              type="button"
              onClick={onToggleLiveGps}
              className={`${gpsState.isTracking
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                } active:scale-95 font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5`}
            >
              <MapPinIcon className="w-4 h-4" />
              <span>{gpsState.isTracking ? 'Stop Live GPS' : 'Start Live GPS'}</span>
            </button>

            <label
              title={
                gpsState.lastAccuracy != null && gpsState.lastAccuracy > 0
                  ? `Triggers arrival within min(120% of GPS accuracy, 50m) = ${effectiveGeofenceRadius}m`
                  : `Triggers arrival within ${geofenceRadiusMeters}m (when GPS accuracy is unavailable)`
              }
              className="flex items-center gap-2 bg-slate-50 hover:bg-white dark:bg-slate-900/70 dark:hover:bg-slate-900 px-3 py-1.5 rounded-xl cursor-pointer border border-slate-200 dark:border-slate-700 select-none transition"
            >
              <input
                type="checkbox"
                checked={autoGeofence}
                onChange={(e) => onToggleAutoGeofence(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Auto-Geofence
              </span>
              <select
                value={String(geofenceRadiusMeters)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onChangeGeofenceRadius(e.target.value)}
                className="bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono rounded-lg px-1.5 py-0.5 border border-slate-200 dark:border-slate-700"
              >
                <option value="100">100m</option>
                <option value="250">250m</option>
                <option value="500">500m</option>
                <option value="1000">1km</option>
              </select>
              {effectiveGeofenceRadius !== geofenceRadiusMeters && (
                <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-300">
                  →{effectiveGeofenceRadius}m
                </span>
              )}
            </label>

            <button
              type="button"
              onClick={onToggleSimulatedDrive}
              className="bg-indigo-50/80 hover:bg-indigo-100 dark:bg-slate-900/70 dark:hover:bg-slate-900 active:scale-95 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/35 font-semibold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5"
              title="Simulate driving along your route to test GPS countdown & auto-arrival"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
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
              <span>{gpsState.isSimulating ? 'Stop Sim' : 'Simulate Drive'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
