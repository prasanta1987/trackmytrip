import { useState } from 'react'

function CloseButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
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
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full p-5 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-base text-slate-900">My Saved Road Trips</h3>
            <p className="text-xs text-slate-500">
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
                  isCurrent ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <div className="font-bold text-sm text-slate-900">{t.title}</div>
                  <div className="text-xs text-slate-500">{totalDays} day(s)</div>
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
                      : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
                  } text-xs font-bold px-3 py-1.5 rounded-lg`}
                >
                  {isCurrent ? 'Active' : 'Open'}
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              onResetToSampleTrip()
              onClose()
            }}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
          >
            Restore Jharsuguda–Netarhat Sample
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-4 py-2 rounded-xl"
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
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-bold text-base text-slate-900">Excel / CSV &amp; Trip Backups</h3>
          <CloseButton onClick={onClose} />
        </div>

        <div className="space-y-2.5">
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
            className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold text-sm py-2.5 px-4 rounded-xl flex items-center justify-between transition"
          >
            <span>Download Full Multi-Day Trip (.csv)</span>
            <span className="text-xs text-emerald-700">All Days</span>
          </button>

          <button
            type="button"
            onClick={onCopySummary}
            className="w-full bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm py-3 px-4 rounded-xl flex items-center justify-between transition"
          >
            <span>Copy WhatsApp / Text Summary</span>
            <span className="text-xs bg-slate-700 px-2 py-0.5 rounded">Clipboard</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-semibold text-sm py-3 px-4 rounded-xl border border-indigo-200 flex items-center justify-between transition"
          >
            <span>Download Full JSON Backup</span>
            <span className="text-xs text-indigo-600">Includes GPS</span>
          </button>

          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Import Itinerary from Excel/Sheets CSV (.csv)
              </label>
              <input
                type="file"
                accept=".csv"
                onChange={onImportCsv}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-800 hover:file:bg-emerald-100 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Restore Trip from JSON Backup (.json)
              </label>
              <input
                type="file"
                accept=".json"
                onChange={onImportJson}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onDeleteCurrentTrip}
            className="text-xs font-semibold text-rose-600 hover:underline"
          >
            Delete Current Trip
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-4 py-2 rounded-xl"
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
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-base text-slate-900">Google Maps Integration</h3>
            <p className="text-xs text-slate-500">
              Use Google&apos;s exact road network for rural &amp; ghat routes
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3 text-xs text-blue-950 space-y-1.5 leading-relaxed">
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
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Google Maps JavaScript API Key (Stored Only on This Device)
          </label>
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="AIzaSy..."
            className="w-full font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClearKey}
            className="text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-2 rounded-xl"
          >
            Remove Key
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-semibold text-slate-600 hover:bg-slate-100 px-3 py-2 rounded-xl"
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
