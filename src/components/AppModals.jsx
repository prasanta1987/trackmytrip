import { useEffect, useState } from 'react'

function CloseButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 p-1 rounded-lg"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  )
}

export function TripLibraryModal({
  isOpen,
  trips,
  activeTripId,
  onClose,
  onSwitchTrip,
  onCreateNewTrip,
  onDuplicateAndReverseTrip,
  onResetToSampleTrip,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl max-w-xl w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              My Saved Road Trips
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch trips, clone routes, or generate return journeys
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onCreateNewTrip()
              onClose()
            }}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs py-2.5 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
          >
            <span>+ Start Blank Road Trip</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onDuplicateAndReverseTrip()
              onClose()
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
          >
            <span>⇄ Duplicate &amp; Reverse Active Trip</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {trips.map((t) => {
            const isCurrent = t.id === activeTripId
            const totalDays = (t.days || []).length
            return (
              <div
                key={t.id}
                className={`flex items-center justify-between p-3 rounded-xl border ${
                  isCurrent
                    ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/35 dark:border-emerald-700/70'
                    : 'bg-slate-50 border-slate-200 dark:bg-slate-900/60 dark:border-slate-700'
                }`}
              >
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{t.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {totalDays} day(s)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchTrip(t.id)
                    onClose()
                  }}
                  className={`${
                    isCurrent
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-600'
                  } text-xs font-bold px-3 py-1.5 rounded-lg`}
                >
                  {isCurrent ? 'Active' : 'Open'}
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
          <button
            type="button"
            onClick={() => {
              onResetToSampleTrip()
              onClose()
            }}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 underline"
          >
            Restore Jharsuguda–Netarhat Sample
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-100 text-xs font-bold px-4 py-2 rounded-xl"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

export function ExportModal({
  isOpen,
  hasActiveTrip = true,
  onClose,
  onExportCsv,
  onCopySummary,
  onExportJson,
  onImportCsv,
  onImportJson,
  onDeleteCurrentTrip,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            Excel / CSV &amp; Trip Backups
          </h3>
          <CloseButton onClick={onClose} />
        </div>

        <div className="space-y-2.5">
          {hasActiveTrip && (
            <>
              <button
                type="button"
                onClick={() => onExportCsv(false)}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm py-3 px-4 rounded-xl shadow flex items-center justify-between transition"
              >
                <span>Download Active Day (.csv)</span>
                <span className="text-xs bg-emerald-700 px-2 py-0.5 rounded">Excel / Sheets</span>
              </button>

              <button
                type="button"
                onClick={() => onExportCsv(true)}
                className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 dark:border-emerald-700/60 font-bold text-sm py-2.5 px-4 rounded-xl flex items-center justify-between transition"
              >
                <span>Download Full Multi-Day Trip (.csv)</span>
                <span className="text-xs text-emerald-700 dark:text-emerald-400">All Days</span>
              </button>

              <button
                type="button"
                onClick={onCopySummary}
                className="w-full bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-900 dark:hover:bg-slate-700 dark:border dark:border-slate-700 font-semibold text-sm py-3 px-4 rounded-xl flex items-center justify-between transition"
              >
                <span>Copy WhatsApp / Text Summary</span>
                <span className="text-xs bg-slate-700 px-2 py-0.5 rounded">Clipboard</span>
              </button>

              <button
                type="button"
                onClick={onExportJson}
                className="w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 dark:text-indigo-300 dark:border-indigo-700/60 font-semibold text-sm py-3 px-4 rounded-xl flex items-center justify-between transition"
              >
                <span>Download Full JSON Backup</span>
                <span className="text-xs text-indigo-600 dark:text-indigo-400">Includes GPS</span>
              </button>
            </>
          )}

          <div
            className={`${hasActiveTrip ? 'pt-2 border-t border-slate-100 dark:border-slate-700' : ''} space-y-2.5`}
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Import Itinerary from Excel/Sheets CSV (.csv)
              </label>
              <input
                type="file"
                accept=".csv"
                onChange={onImportCsv}
                className="block w-full text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-800 hover:file:bg-emerald-100 dark:file:bg-emerald-950 dark:file:text-emerald-300 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Restore Trip from JSON Backup (.json)
              </label>
              <input
                type="file"
                accept=".json"
                onChange={onImportJson}
                className="block w-full text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 dark:file:bg-slate-900 dark:file:text-slate-200 cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-700">
          {hasActiveTrip ? (
            <button
              type="button"
              onClick={onDeleteCurrentTrip}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
            >
              Delete Current Trip
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-100 text-xs font-bold px-4 py-2 rounded-xl"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

export function GmapsSettingsModal({ initialKey, onClose, onSaveKey, onClearKey }) {
  const [keyInput, setKeyInput] = useState(initialKey || '')

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Google Maps Integration
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use Google&apos;s exact road network for rural &amp; ghat routes
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        <div className="bg-blue-50/80 border border-blue-200 text-blue-950 dark:bg-blue-950/35 dark:border-blue-800/60 dark:text-blue-200 rounded-xl p-3 text-xs space-y-1.5 leading-relaxed">
          <p>
            <strong>1. Built-in (Free, No Key Needed):</strong> Every drive leg includes{' '}
            <strong>🗺️ GMaps</strong> turn-by-turn navigation links, Google Maps coordinate/link
            capture, and automatic <strong>OSRM</strong> road distance and Map ETA.
          </p>
          <p>
            <strong>2. Optional Google API Key:</strong> If you have a Google Maps API key, paste it
            below to unlock Google Places search.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Google Maps JavaScript API Key (Stored Only on This Device)
          </label>
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="AIzaSy..."
            className="w-full font-mono text-xs text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
          <button
            type="button"
            onClick={onClearKey}
            className="text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60 px-3 py-2 rounded-xl"
          >
            Remove Key
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 px-3 py-2 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSaveKey(keyInput.trim())}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded-xl shadow"
            >
              Save &amp; Load Google Maps
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return
    function onKeyDown(e) {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onCancel])

  if (!isOpen) return null

  const isDanger = tone === 'danger'

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs z-[60] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isDanger
                ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30'
                : 'bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30'
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
              />
            </svg>
          </div>
          <div className="space-y-1 min-w-0">
            <h3 id="confirm-modal-title" className="font-bold text-base text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 px-3.5 py-2 rounded-xl transition"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`${
              isDanger
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            } text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition active:scale-95`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export function GpsPermissionModal({
  isOpen,
  permissionState,
  onRetry,
  onClose,
}) {
  useEffect(() => {
    if (!isOpen) return
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const isInsecure = permissionState === 'insecure'
  const isUnsupported = permissionState === 'unsupported'
  const isDenied = permissionState === 'denied'

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs z-[60] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gps-permission-modal-title"
        className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                isDenied || isInsecure || isUnsupported
                  ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30'
                  : 'bg-teal-50 text-teal-600 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                />
              </svg>
            </div>
            <div>
              <h3 id="gps-permission-modal-title" className="font-bold text-base text-slate-900 dark:text-white">
                {isInsecure
                  ? 'HTTPS Required for GPS'
                  : isUnsupported
                    ? 'GPS Not Supported'
                    : isDenied
                      ? 'Location Permission Blocked'
                      : 'Allow GPS Location Access'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live GPS speed, distance left, and Auto-Geofence arrival need location access.
              </p>
            </div>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        {isInsecure ? (
          <div className="text-xs text-slate-700 dark:text-slate-300 bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 rounded-xl p-3.5 leading-relaxed">
            Browsers block GPS location on non-HTTPS addresses. Open the app over{' '}
            <strong>HTTPS</strong> (such as{' '}
            <code className="font-mono font-semibold">https://startmytrip.web.app</code> or{' '}
            <code className="font-mono font-semibold">https://localhost:5173</code>) so the browser
            can ask for GPS permission.
          </div>
        ) : isUnsupported ? (
          <div className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 leading-relaxed">
            This browser or device does not expose the Geolocation API. Try Chrome, Edge, or Safari
            on a phone or location-enabled computer.
          </div>
        ) : isDenied ? (
          <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">
                Android / Desktop Chrome &amp; Edge
              </div>
              <p className="leading-relaxed">
                Tap the <strong>Lock / Site Settings icon</strong> in the address bar →{' '}
                <strong>Permissions → Location → Allow</strong>, then tap <strong>Retry GPS</strong>.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">
                iPhone / iPad (iOS Safari &amp; Home Screen App)
              </div>
              <p className="leading-relaxed">
                Open <strong>Settings → Privacy &amp; Security → Location Services</strong> (ensure{' '}
                <strong>ON</strong>), then set <strong>Safari Websites</strong> to{' '}
                <strong>While Using the App</strong>.
              </p>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-700 dark:text-slate-300 bg-teal-50 dark:bg-teal-950/35 border border-teal-200 dark:border-teal-800/60 rounded-xl p-3.5 leading-relaxed">
            Click <strong>Allow &amp; Start GPS</strong> below and choose <strong>Allow</strong>{' '}
            in the browser popup to enable live speed (km/h), live distance countdown, and{' '}
            <strong>Auto-Geofence</strong> arrival stamping.
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 px-3.5 py-2 rounded-xl transition"
          >
            Close
          </button>
          {!isInsecure && !isUnsupported && (
            <button
              type="button"
              onClick={onRetry}
              className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition active:scale-95"
            >
              {isDenied ? 'Retry GPS Permission' : 'Allow & Start GPS'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
