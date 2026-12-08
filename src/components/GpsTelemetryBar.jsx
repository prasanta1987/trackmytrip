import { useState } from 'react'
import { MapPinIcon } from './Icons'

export default function GpsTelemetryBar({
  gpsState,
  nextWaypointInfo,
  autoGeofence,
  geofenceRadiusMeters,
  onToggleLiveGps,
  onToggleAutoGeofence,
  onChangeGeofenceRadius,
  onToggleSimulatedDrive,
}) {
  const [showHttpsInfo, setShowHttpsInfo] = useState(false)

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
      : 'Tap "Start Live GPS" or "Simulate Drive"'

  const speedLabel =
    gpsState.lastSpeedKmh !== null ? `${gpsState.lastSpeedKmh.toFixed(0)} km/h` : '-- km/h'

  return (
    <section className="bg-slate-100/80 dark:bg-slate-800/75 backdrop-blur-md text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-2xs">
                <span className={dotClass} />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span>{statusLabel}</span>
                  {gpsState.lastAccuracy !== null && (
                    <span className="text-[10px] bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/25 px-1.5 py-0.5 rounded font-mono">
                      ±{Math.round(gpsState.lastAccuracy)}m
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-mono text-slate-700 dark:text-slate-200 tabular-nums">
                  {coordsLabel}
                </div>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block" />

            <div className="flex items-center gap-4 text-xs sm:text-sm">
              <div className="bg-white/90 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-2.5 py-1">
                <span className="text-slate-400 block text-[10px] uppercase tracking-wider">
                  Speed
                </span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {speedLabel}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase tracking-wider">
                  Next Waypoint
                </span>
                <span className="font-semibold text-amber-700 dark:text-amber-300 truncate max-w-[140px] sm:max-w-[200px] inline-block align-bottom">
                  {nextWaypointInfo.name}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase tracking-wider">
                  GPS Dist. Left
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {nextWaypointInfo.distText}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLiveGps}
              className={`${
                gpsState.isTracking
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              } active:scale-95 font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5`}
            >
              <MapPinIcon className="w-4 h-4" />
              <span>{gpsState.isTracking ? 'Stop Live GPS' : 'Start Live GPS'}</span>
            </button>

            <label className="flex items-center gap-2 bg-white/90 hover:bg-white dark:bg-slate-900/70 dark:hover:bg-slate-900 px-3 py-1.5 rounded-xl cursor-pointer border border-slate-200 dark:border-slate-700 select-none transition">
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
                className="bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono rounded-lg px-1.5 py-0.5 border border-slate-200 dark:border-slate-700"
              >
                <option value="100">100m</option>
                <option value="250">250m</option>
                <option value="500">500m</option>
                <option value="1000">1km</option>
              </select>
            </label>

            <button
              type="button"
              onClick={onToggleSimulatedDrive}
              className="bg-white hover:bg-indigo-50 dark:bg-slate-900/70 dark:hover:bg-slate-900 active:scale-95 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/35 font-semibold text-xs px-3 py-2 rounded-xl shadow-2xs transition flex items-center gap-1.5"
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

            <div className="relative group">
              <button
                type="button"
                onClick={() => setShowHttpsInfo((prev) => !prev)}
                aria-label="Phone GPS Hosting Note"
                className="bg-white hover:bg-slate-50 dark:bg-slate-900/70 dark:hover:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs font-bold w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center transition"
              >
                ?
              </button>
              <div
                className={`${showHttpsInfo ? 'block' : 'hidden'} group-hover:block absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs p-3.5 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 z-40 leading-relaxed`}
              >
                <strong className="text-emerald-600 dark:text-emerald-400 block mb-1">
                  Phone GPS &amp; Offline Note
                </strong>
                Modern mobile browsers require <strong>HTTPS</strong> (Firebase Hosting, GitHub
                Pages, Netlify, or localhost) to unlock live phone GPS. In zero-signal ghat/hill
                zones, use <strong>Depart Now</strong> / <strong>Arrived Now</strong>—everything
                saves locally on your device.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
