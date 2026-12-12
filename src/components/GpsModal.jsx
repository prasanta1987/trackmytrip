import { useState } from 'react'
import { parseGmapsOrCoords, reverseGeocodeCoords } from '../services/geoRouting'

export default function GpsModal({ row, field, onClose, onSave, onToast }) {
  const isFrom = field === 'from'
  const curLat = isFrom ? row?.fromLat : row?.lat
  const curLng = isFrom ? row?.fromLng : row?.lng

  const [placeQuery, setPlaceQuery] = useState(
    isFrom ? row?.from || '' : row?.to || row?.label || ''
  )
  const [latInput, setLatInput] = useState(
    curLat !== null && curLat !== undefined ? String(curLat) : ''
  )
  const [lngInput, setLngInput] = useState(
    curLng !== null && curLng !== undefined ? String(curLng) : ''
  )
  const [pasteInput, setPasteInput] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [detectedPlaceName, setDetectedPlaceName] = useState('')

  if (!row) return null

  const subtitle =
    row.type === 'drive'
      ? isFrom
        ? `Origin (From): ${row.from || 'Not named yet'}`
        : `Destination (To): ${row.to || 'Not named yet'}`
      : row.label || 'Stop / Activity'

  async function handlePasteCoords(rawText) {
    setPasteInput(rawText)
    const parsed = parseGmapsOrCoords(rawText)
    if (!parsed) {
      if (!rawText.trim()) setStatusMessage('')
      return
    }

    setLatInput(parsed.lat.toFixed(6))
    setLngInput(parsed.lng.toFixed(6))

    if (parsed.extractedName) {
      setDetectedPlaceName(parsed.extractedName)
      setStatusMessage(`✅ Auto-detected location: "${parsed.extractedName}"`)
      return
    }

    setStatusMessage('⏳ Detecting location name from coordinates...')
    const foundName = await reverseGeocodeCoords(parsed.lat, parsed.lng)
    if (foundName) {
      setDetectedPlaceName(foundName)
      setStatusMessage(`✅ Auto-detected location: "${foundName}"`)
    } else {
      setStatusMessage('📍 Coordinates captured (type name manually if needed)')
    }
  }

  function handleUseCurrentGps() {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      onToast('GPS requires HTTPS (open https://startmytrip.web.app or localhost)', 'error')
      return
    }
    if (!navigator.geolocation) {
      onToast('Geolocation not supported by this browser', 'error')
      return
    }
    onToast('Fetching current phone GPS...', 'info')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setLatInput(lat.toFixed(6))
        setLngInput(lng.toFixed(6))
        setStatusMessage('⏳ Detecting current location name...')
        const foundName = await reverseGeocodeCoords(lat, lng)
        if (foundName) {
          setDetectedPlaceName(foundName)
          setStatusMessage(`✅ Current location: "${foundName}"`)
        } else {
          setStatusMessage('📍 Current GPS coordinates captured')
        }
      },
      (err) => {
        onToast(`GPS Error: ${err.message}`, 'error')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const parsedLat = parseFloat(latInput)
  const parsedLng = parseFloat(lngInput)
  const hasValidInputCoords =
    String(latInput).trim() !== '' &&
    String(lngInput).trim() !== '' &&
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng) &&
    Math.abs(parsedLat) <= 90 &&
    Math.abs(parsedLng) <= 180

  function handleOpenGoogleMapsPicker() {
    if (hasValidInputCoords) {
      window.open(
        `https://www.google.com/maps/search/?api=1&query=${parsedLat},${parsedLng}`,
        '_blank',
        'noopener'
      )
      return
    }
    const q = placeQuery.trim()
    const url = q
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
      : 'https://www.google.com/maps'
    window.open(url, '_blank', 'noopener')
  }

  function handleClear() {
    onSave({ lat: null, lng: null, detectedName: '' })
  }

  function handleSaveClick() {
    const latVal = parseFloat(latInput)
    const lngVal = parseFloat(lngInput)
    const hasValid = !Number.isNaN(latVal) && !Number.isNaN(lngVal)
    onSave({
      lat: hasValid ? latVal : null,
      lng: hasValid ? lngVal : null,
      detectedName: detectedPlaceName,
    })
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl max-w-lg w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Waypoint Location &amp; GPS Geofence
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 p-1 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-3">
          <div className="bg-blue-50/70 dark:bg-blue-950/35 p-3 rounded-xl border border-blue-200/80 dark:border-blue-800/60 space-y-2">
            <label className="block text-xs font-bold text-blue-950 dark:text-blue-300">
              🗺️ Find Pin in Google Maps
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleOpenGoogleMapsPicker()
                  }
                }}
                placeholder="e.g., Netarhat, Lodh Waterfall, Sugga Bandh..."
                className="flex-1 text-xs sm:text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/60 rounded-xl px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
              />
              <button
                type="button"
                onClick={handleOpenGoogleMapsPicker}
                title={
                  hasValidInputCoords
                    ? `Open exact coordinates (${parsedLat}, ${parsedLng}) in Google Maps`
                    : 'Search this place in Google Maps'
                }
                className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition shrink-0"
              >
                Open GMaps ↗
              </button>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Drop or select a pin in Google Maps, then copy the link or coordinates and paste
              below.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Paste Google Maps URL or &quot;lat, lng&quot;
            </label>
            <input
              type="text"
              value={pasteInput}
              onChange={(e) => handlePasteCoords(e.target.value)}
              placeholder="Paste Google Maps link (/@23.48,84.13) or 23.4832, 84.1398"
              className="w-full font-mono text-xs text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
            />
            {statusMessage && (
              <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 mt-1">
                {statusMessage}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Latitude
              </label>
              <input
                type="number"
                step="any"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                placeholder="e.g. 23.4832"
                className="w-full font-mono text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Longitude
              </label>
              <input
                type="number"
                step="any"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                placeholder="e.g. 84.1398"
                className="w-full font-mono text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentGps}
            className="w-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold text-xs py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 transition flex items-center justify-center gap-2"
          >
            <svg
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>Use My Current Phone GPS Location</span>
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
          <button
            type="button"
            onClick={handleClear}
            className="text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60 px-3 py-2 rounded-xl"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 px-3 py-2 rounded-xl"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveClick}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl shadow"
          >
            Save Coordinates
          </button>
        </div>
      </div>
    </div>
  )
}
