import { haversineMeters } from '../utils/timeSchedule'

async function queryOsrmRoute(lat1, lng1, lat2, lng2) {
  const straightMeters = haversineMeters(lat1, lng1, lat2, lng2)

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=false&alternatives=true&snapping=any`
    const res = await fetch(url)
    if (!res.ok) throw new Error('OSRM failed')
    const data = await res.json()
    const validRoutes = (data?.routes || [])
      .filter((r) => Number.isFinite(r?.distance) && r.distance >= straightMeters * 0.9)
      .sort((a, b) => a.distance - b.distance)

    if (validRoutes.length > 0) {
      return {
        distanceMeters: validRoutes[0].distance,
        durationSeconds: validRoutes[0].duration,
        estimated: false,
      }
    }
  } catch {
    // Fallback below when offline, OSRM unavailable, or local lane unmapped.
  }

  const estMeters = straightMeters * 1.2
  const estSeconds = (estMeters / 1000 / 35) * 3600
  return {
    distanceMeters: estMeters,
    durationSeconds: estSeconds,
    estimated: true,
  }
}

/**
 * Fetch road distance & ETA via OSRM, with haversine fallback.
 */
export async function fetchOsrmLegRoute(lat1, lng1, lat2, lng2) {
  const { distanceMeters, durationSeconds, estimated } = await queryOsrmRoute(
    lat1,
    lng1,
    lat2,
    lng2
  )
  const km = Math.max(1, Math.round(distanceMeters / 1000))
  const etaMins = Math.max(1, Math.round(durationSeconds / 60))
  const impliedSpeed = estimated ? 35 : Math.max(10, Math.round(km / (etaMins / 60)))
  return { km, etaMins, impliedSpeed, estimated }
}

/**
 * Fetch live remaining road distance & ETA from current GPS fix to next waypoint.
 */
export async function fetchOsrmLiveRemaining(lat1, lng1, lat2, lng2) {
  const { distanceMeters, durationSeconds, estimated } = await queryOsrmRoute(
    lat1,
    lng1,
    lat2,
    lng2
  )
  return {
    distanceMeters,
    etaMins: Math.max(1, Math.round(durationSeconds / 60)),
    estimated,
  }
}

export function extractPlaceNameFromGmapsText(text) {
  if (!text) return ''
  const placeMatch = text.match(/\/maps\/place\/([^/@?]+)/i)
  if (placeMatch?.[1]) {
    const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim()
    if (decoded && !/^[-+]?\d+(\.\d+)?,\s*[-+]?\d+(\.\d+)?$/.test(decoded)) {
      return decoded
    }
  }
  const qMatch = text.match(/[?&](?:q|query)=([^&]+)/i)
  if (qMatch?.[1]) {
    const decoded = decodeURIComponent(qMatch[1].replace(/\+/g, ' ')).trim()
    if (decoded && !/^[-+]?\d+(\.\d+)?,\s*[-+]?\d+(\.\d+)?$/.test(decoded)) {
      return decoded
    }
  }
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length >= 2 && !lines[0].startsWith('http')) {
    return lines[0]
  }
  return ''
}

export function parseGmapsOrCoords(rawText) {
  const text = (rawText || '').trim()
  if (!text) return null

  const allPins = [...text.matchAll(/!3d([-+]?\d+\.\d+)!4d([-+]?\d+\.\d+)/g)]
  const pinMatch = allPins.length > 0 ? allPins[allPins.length - 1] : null
  const atMatch = text.match(/@([-+]?\d+\.\d+),([-+]?\d+\.\d+)/)
  const pairMatch = text.match(/([-+]?\d{1,2}\.\d+)\s*,\s*([-+]?\d{1,3}\.\d+)/)

  const match = pinMatch || atMatch || pairMatch
  if (!match) return null

  const lat = parseFloat(match[1])
  const lng = parseFloat(match[2])
  if (Number.isNaN(lat) || Number.isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null
  }

  return {
    lat,
    lng,
    extractedName: extractPlaceNameFromGmapsText(text),
  }
}

export async function reverseGeocodeCoords(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
    )
    if (res.ok) {
      const data = await res.json()
      const a = data.address || {}
      const name =
        data.name || a.tourism || a.amenity || a.village || a.town || a.city || a.suburb || a.county
      if (name) return name
    }
  } catch {
    // Ignore reverse geocode errors.
  }

  return ''
}

export function buildGoogleMapsLegUrl(row) {
  if (!row) return null
  if (row.type === 'drive') {
    const origin =
      row.fromLat != null && row.fromLng != null
        ? `${row.fromLat},${row.fromLng}`
        : encodeURIComponent(row.from || '')
    const dest =
      row.lat != null && row.lng != null ? `${row.lat},${row.lng}` : encodeURIComponent(row.to || '')
    if (!dest) return null
    return origin
      ? `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`
      : `https://www.google.com/maps/search/?api=1&query=${dest}`
  }

  const dest =
    row.lat != null && row.lng != null ? `${row.lat},${row.lng}` : encodeURIComponent(row.label || '')
  if (!dest) return null
  return `https://www.google.com/maps/search/?api=1&query=${dest}`
}

export function buildGoogleMapsDayUrl(day) {
  const points = []
  ;(day?.rows || []).forEach((r, idx) => {
    if (r.type === 'drive') {
      if (idx === 0 && (r.from || r.fromLat != null)) {
        points.push(r.fromLat != null ? `${r.fromLat},${r.fromLng}` : r.from)
      }
      if (r.to || r.lat != null) {
        points.push(r.lat != null ? `${r.lat},${r.lng}` : r.to)
      }
    }
  })
  if (points.length < 2) return null

  const origin = encodeURIComponent(points[0])
  const destination = encodeURIComponent(points[points.length - 1])
  const midpoints = points
    .slice(1, -1)
    .slice(0, 8)
    .map((p) => encodeURIComponent(p))
    .join('|')

  let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=driving`
  if (midpoints) url += `&waypoints=${midpoints}`
  return url
}