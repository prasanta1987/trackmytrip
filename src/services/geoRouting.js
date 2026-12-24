import { haversineMeters } from '../utils/timeSchedule'

const osrmGeometryCache = new Map()

function osrmCacheKey(lat1, lng1, lat2, lng2) {
  return `${Number(lat1).toFixed(5)},${Number(lng1).toFixed(5)}->${Number(lat2).toFixed(5)},${Number(lng2).toFixed(5)}`
}

async function queryOsrmRoute(lat1, lng1, lat2, lng2, includeGeometry = false) {
  const straightMeters = haversineMeters(lat1, lng1, lat2, lng2)
  const cacheKey = osrmCacheKey(lat1, lng1, lat2, lng2)

  if (includeGeometry && osrmGeometryCache.has(cacheKey)) {
    return osrmGeometryCache.get(cacheKey)
  }

  try {
    const overviewParam = includeGeometry
      ? 'overview=full&geometries=geojson&steps=true'
      : 'overview=false'
    const url = `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?${overviewParam}&alternatives=true&snapping=any`
    const res = await fetch(url)
    if (!res.ok) throw new Error('OSRM failed')
    const data = await res.json()
    const validRoutes = (data?.routes || [])
      .filter((r) => Number.isFinite(r?.distance) && r.distance >= straightMeters * 0.9)
      .sort((a, b) => a.distance - b.distance)

    if (validRoutes.length > 0) {
      const best = validRoutes[0]
      const coords = Array.isArray(best?.geometry?.coordinates)
        ? best.geometry.coordinates
            .filter((c) => Array.isArray(c) && c.length >= 2)
            .map(([lng, lat]) => ({ lat, lng }))
        : []
      const rawSteps = includeGeometry ? best?.legs?.[0]?.steps || [] : []
      const steps = rawSteps
        .filter((s) => Array.isArray(s?.maneuver?.location) && s.maneuver.location.length >= 2)
        .map((s) => ({
          lat: s.maneuver.location[1],
          lng: s.maneuver.location[0],
          type: s.maneuver.type || 'turn',
          modifier: s.maneuver.modifier || '',
          exit: s.maneuver.exit ?? null,
          name: s.name || s.ref || '',
          distance: Number.isFinite(s.distance) ? s.distance : 0,
        }))

      const payload = {
        distanceMeters: best.distance,
        durationSeconds: best.duration,
        points:
          coords.length >= 2
            ? coords
            : [
                { lat: lat1, lng: lng1 },
                { lat: lat2, lng: lng2 },
              ],
        steps,
        estimated: false,
      }
      if (includeGeometry) {
        if (osrmGeometryCache.size > 40) {
          const oldest = osrmGeometryCache.keys().next().value
          osrmGeometryCache.delete(oldest)
        }
        osrmGeometryCache.set(cacheKey, payload)
      }
      return payload
    }
  } catch {
    // Fallback below when offline, OSRM unavailable, or local lane unmapped.
  }

  const estMeters = straightMeters * 1.2
  const estSeconds = (estMeters / 1000 / 35) * 3600
  return {
    distanceMeters: estMeters,
    durationSeconds: estSeconds,
    points: [
      { lat: lat1, lng: lng1 },
      { lat: lat2, lng: lng2 },
    ],
    steps: [],
    estimated: true,
  }
}

/**
 * Fetch full OSRM driving route polyline points [{ lat, lng }, ...] and turn steps.
 */
export async function fetchOsrmRouteGeometry(lat1, lng1, lat2, lng2) {
  const result = await queryOsrmRoute(lat1, lng1, lat2, lng2, true)
  return {
    points: result.points,
    steps: result.steps || [],
    distanceMeters: result.distanceMeters,
    durationSeconds: result.durationSeconds,
    estimated: result.estimated,
  }
}

/**
 * Sample a coordinate along a polyline at fraction t in [0, 1] by cumulative distance.
 */
export function samplePolylineAtFraction(points, fraction) {
  if (!Array.isArray(points) || points.length === 0) return null
  if (points.length === 1) return points[0]
  const t = Math.max(0, Math.min(1, fraction))
  if (t <= 0) return points[0]
  if (t >= 1) return points[points.length - 1]

  const cumDist = [0]
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += haversineMeters(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng)
    cumDist.push(total)
  }
  if (total <= 0) return points[points.length - 1]

  const targetDist = total * t
  for (let i = 1; i < cumDist.length; i++) {
    if (cumDist[i] >= targetDist) {
      const segLen = cumDist[i] - cumDist[i - 1]
      const segRatio = segLen > 0 ? (targetDist - cumDist[i - 1]) / segLen : 0
      return {
        lat: points[i - 1].lat + (points[i].lat - points[i - 1].lat) * segRatio,
        lng: points[i - 1].lng + (points[i].lng - points[i - 1].lng) * segRatio,
      }
    }
  }
  return points[points.length - 1]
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