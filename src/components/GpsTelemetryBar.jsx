import { useState } from 'react'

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

  let dotClass = 'w-3 h-3 rounded-full bg-slate-500 inline-block'
  let statusLabel = 'GPS Standby'
  if (gpsState.isTracking) {
    dotClass = 'w-3 h-3 rounded-full bg-emerald-400 gps-pulse inline-block'
    statusLabel = 'Live GPS Active'
  } else if (gpsState.isSimulating) {
    dotClass = 'w-3 h-3 rounded-full bg-indigo-400 gps-pulse inline-block'
    statusLabel = 'Simulating Drive'
  }

  const coordsLabel =
    gpsState.lastLat !== null && gpsState.lastLng !== null
      ? `${gpsState.lastLat.toFixed(5)}, ${gpsState.lastLng.toFixed(5)}`
      : 'Tap "Start Live GPS" or "Simulate Drive"'

  const speedLabel =
    gpsState.lastSpeedKmh !== null ? `${gpsState.lastSpeedKmh.toFixed(0)} km/h` : '-- km/h'

  return (
    <section className="bg-slate-800 text-slate-100 border-b border-slate-700 shadow-inner">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2.5">
              <span className={dotClass} />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <span>{statusLabel}</span>
                  {gpsState.lastAccuracy !== null && (
                    <span className="text-[10px] bg-slate-700 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                      ±{Math.round(gpsState.lastAccuracy)}m
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-mono text-slate-200 tabular-nums">
                  {coordsLabel}
                </div>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-700 hidden sm:block" />

            <div className="flex items-center gap-4 text-xs sm:text-sm">
              <div>
                <span className="text-slate-400 block text-[11px]">Speed</span>
                <span className="font-mono font-bold text-white tabular-nums">{speedLabel}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Next Waypoint</span>
                <span className="font-semibold text-amber-300 truncate max-w-[140px] sm:max-w-[200px] inline-block align-bottom">
                  {nextWaypointInfo.name}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">GPS Dist. Left</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums">
                  {nextWaypointInfo.distText}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLiveGps}
              className="bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs px-3.5 py-2.5 rounded-xl shadow transition flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>{gpsState.isTracking ? 'Stop Live GPS' : 'Start Live GPS'}</span>
            </button>

            <label className="flex items-center gap-2 bg-slate-700/80 hover:bg-slate-700 px-3 py-2 rounded-xl cursor-pointer border border-slate-600 select-none">
              <input
                type="checkbox"
                checked={autoGeofence}
                onChange={(e) => onToggleAutoGeofence(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
              />
              <span className="text-xs font-medium text-slate-200">Auto-Geofence</span>
              <select
                value={String(geofenceRadiusMeters)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onChangeGeofenceRadius(e.target.value)}
                className="bg-slate-800 text-emerald-300 text-[11px] font-mono rounded px-1.5 py-0.5 border border-slate-600"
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
              className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-semibold text-xs px-3 py-2.5 rounded-xl shadow transition flex items-center gap-1.5"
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
                className="bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs font-bold w-8 h-9 rounded-xl border border-slate-600 flex items-center justify-center"
              >
                ?
              </button>
              <div
                className={`${showHttpsInfo ? 'block' : 'hidden'} group-hover:block absolute right-0 mt-2 w-72 sm:w-80 bg-slate-900 text-slate-200 text-xs p-3 rounded-xl shadow-2xl border border-slate-700 z-40 leading-relaxed`}
              >
                <strong className="text-emerald-400 block mb-1">📱 Phone GPS &amp; Offline Note:</strong>
                Modern mobile browsers require <strong>HTTPS</strong> (e.g., GitHub Pages, Firebase
                Hosting, Netlify, or localhost) to unlock live phone GPS—opening as a local{' '}
                <code className="text-amber-300">file://</code> blocks GPS. In remote ghat/hill zones
                with zero signal, use the big <strong>Depart Now</strong> /{' '}
                <strong>Arrived Now</strong> buttons—everything saves offline on your phone.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
