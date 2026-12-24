import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchOsrmRouteGeometry } from '../services/geoRouting'
import { formatKmOrMeters, haversineMeters } from '../utils/timeSchedule'
import { FlagIcon, MapPinIcon, RouteIcon, TopDownCarIcon } from './Icons'

const TILE_SIZE = 256
const MIN_ZOOM = 4
const MAX_ZOOM = 18

function clampLat(lat) {
  return Math.max(-85.05112878, Math.min(85.05112878, lat))
}

function lngToWorldX(lng, zoom) {
  return ((lng + 180) / 360) * TILE_SIZE * 2 ** zoom
}

function latToWorldY(lat, zoom) {
  const sinLat = Math.sin((clampLat(lat) * Math.PI) / 180)
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)
  return y * TILE_SIZE * 2 ** zoom
}

function worldXToLng(worldX, zoom) {
  return (worldX / (TILE_SIZE * 2 ** zoom)) * 360 - 180
}

function worldYToLat(worldY, zoom) {
  const worldSize = TILE_SIZE * 2 ** zoom
  const n = Math.PI - (2 * Math.PI * worldY) / worldSize
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

function metersPerPixelAtLat(lat, zoom) {
  return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (TILE_SIZE * 2 ** zoom)
}

function computeBearingDeg(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const toDeg = (rad) => (rad * 180) / Math.PI
  const dLng = toRad(lng2 - lng1)
  const phi1 = toRad(lat1)
  const phi2 = toRad(lat2)
  const y = Math.sin(dLng) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLng)
  return ((toDeg(Math.atan2(y, x)) % 360) + 360) % 360
}

function shortestAngleDelta(fromDeg, toDeg) {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180
}

function computeFitView(points, width, height) {
  if (!points || points.length === 0) {
    return { centerLat: 21.8554, centerLng: 84.0062, zoom: 11 }
  }
  if (points.length === 1) {
    return { centerLat: points[0].lat, centerLng: points[0].lng, zoom: 14 }
  }

  let minLat = Infinity
  let maxLat = -Infinity
  let minLng = Infinity
  let maxLng = -Infinity
  for (const pt of points) {
    if (pt.lat < minLat) minLat = pt.lat
    if (pt.lat > maxLat) maxLat = pt.lat
    if (pt.lng < minLng) minLng = pt.lng
    if (pt.lng > maxLng) maxLng = pt.lng
  }

  const padTop = 88
  const padBottom = 42
  const padLeft = 56
  const padRight = 84
  const padW = Math.max(110, width - padLeft - padRight)
  const padH = Math.max(84, height - padTop - padBottom)
  const offsetPxX = (padRight - padLeft) / 2
  const offsetPxY = (padTop - padBottom) / 2

  for (let z = 16; z >= MIN_ZOOM; z--) {
    const x1 = lngToWorldX(minLng, z)
    const x2 = lngToWorldX(maxLng, z)
    const y1 = latToWorldY(maxLat, z)
    const y2 = latToWorldY(minLat, z)
    if (Math.abs(x2 - x1) <= padW && Math.abs(y2 - y1) <= padH) {
      const midWorldX = (x1 + x2) / 2 + offsetPxX
      const midWorldY = (y1 + y2) / 2 - offsetPxY
      const worldSize = TILE_SIZE * 2 ** z
      return {
        centerLat: worldYToLat(Math.max(0, Math.min(worldSize, midWorldY)), z),
        centerLng: worldXToLng(((midWorldX % worldSize) + worldSize) % worldSize, z),
        zoom: z,
      }
    }
  }

  return { centerLat: (minLat + maxLat) / 2, centerLng: (minLng + maxLng) / 2, zoom: MIN_ZOOM }
}

/**
 * Compute cumulative route distance array (meters) for a polyline.
 */
function buildCumDistances(points) {
  if (!points || points.length === 0) return []
  const cum = [0]
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += haversineMeters(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng)
    cum.push(total)
  }
  return cum
}

/**
 * Project any coordinate onto the closest segment of `points` and return cumulative route meters.
 */
function projectOntoPolyline(points, cumDist, targetLat, targetLng) {
  if (!points || points.length < 2 || targetLat == null || targetLng == null) {
    return { bestIdx: 0, bestT: 0, bestProj: points?.[0] || null, routeMeters: 0, distMeters: Infinity }
  }

  const cosLat = Math.cos((targetLat * Math.PI) / 180) || 1
  let bestDistSq = Infinity
  let bestIdx = 0
  let bestT = 0
  let bestProj = points[0]

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const ax = (a.lng - targetLng) * cosLat
    const ay = a.lat - targetLat
    const bx = (b.lng - targetLng) * cosLat
    const by = b.lat - targetLat
    const dx = bx - ax
    const dy = by - ay
    const lenSq = dx * dx + dy * dy
    const t = lenSq > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0
    const px = ax + dx * t
    const py = ay + dy * t
    const dSq = px * px + py * py
    if (dSq < bestDistSq) {
      bestDistSq = dSq
      bestIdx = i
      bestT = t
      bestProj = {
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
      }
    }
  }

  const segStartM = cumDist[bestIdx] || 0
  const segEndM = cumDist[bestIdx + 1] || segStartM
  const routeMeters = segStartM + (segEndM - segStartM) * bestT
  const distMeters = haversineMeters(targetLat, targetLng, bestProj.lat, bestProj.lng)

  return { bestIdx, bestT, bestProj, routeMeters, distMeters }
}

/**
 * Split polyline at closest point to (carLat, carLng) so passed and upcoming segments
 * render distinctly, and extract local road tangent bearing & route progress meters.
 */
function splitRouteAtPoint(points, cumDist, carLat, carLng) {
  if (!points || points.length < 2 || carLat == null || carLng == null) {
    const fallbackBearing =
      points && points.length >= 2
        ? computeBearingDeg(points[0].lat, points[0].lng, points[1].lat, points[1].lng)
        : 0
    return {
      passed: [],
      remaining: points || [],
      tangentBearing: fallbackBearing,
      snappedDistMeters: Infinity,
      carRouteMeters: 0,
    }
  }

  const proj = projectOntoPolyline(points, cumDist, carLat, carLng)
  const segStart = points[proj.bestIdx]
  const segEnd = points[Math.min(points.length - 1, proj.bestIdx + 1)]
  const tangentBearing = computeBearingDeg(segStart.lat, segStart.lng, segEnd.lat, segEnd.lng)

  const passed =
    proj.bestIdx === 0 && proj.bestT <= 0.01
      ? []
      : [...points.slice(0, proj.bestIdx + 1), proj.bestProj]
  const remaining = [proj.bestProj, ...points.slice(proj.bestIdx + 1)]

  return {
    passed,
    remaining,
    tangentBearing,
    snappedDistMeters: proj.distMeters,
    carRouteMeters: proj.routeMeters,
  }
}

function isActionableTurnStep(step) {
  if (!step) return false
  if (step.type === 'depart') return false
  if (step.type === 'arrive') return true
  if (
    (step.type === 'new name' || step.type === 'continue' || step.type === 'notification') &&
    (!step.modifier || step.modifier === 'straight')
  ) {
    return false
  }
  return true
}

function formatManeuverLabel(step) {
  if (!step) return 'Follow Route'
  if (step.type === 'arrive') return 'Arrive at Target'
  if (step.type === 'roundabout' || step.type === 'rotary') {
    return step.exit ? `Roundabout • Exit ${step.exit}` : 'Enter Roundabout'
  }
  if (step.type === 'exit roundabout' || step.type === 'exit rotary') {
    return 'Exit Roundabout'
  }

  const mod = step.modifier || ''
  if (mod === 'sharp left') return 'Sharp Left'
  if (mod === 'left') return 'Turn Left'
  if (mod === 'slight left') return 'Keep Left'
  if (mod === 'sharp right') return 'Sharp Right'
  if (mod === 'right') return 'Turn Right'
  if (mod === 'slight right') return 'Keep Right'
  if (mod === 'uturn') return 'Make U-Turn'
  if (step.type === 'fork') return mod.includes('left') ? 'Take Left Fork' : mod.includes('right') ? 'Take Right Fork' : 'Take Fork'
  if (step.type === 'merge') return mod.includes('left') ? 'Merge Left' : mod.includes('right') ? 'Merge Right' : 'Merge'
  if (step.type === 'off ramp' || step.type === 'ramp') {
    return mod.includes('left') ? 'Exit Left Ramp' : mod.includes('right') ? 'Exit Right Ramp' : 'Take Ramp'
  }
  return 'Continue Straight'
}

function TurnArrowIcon({ type, modifier, className = 'w-5 h-5' }) {
  if (type === 'arrive') {
    return <FlagIcon className={className} />
  }

  const mod = modifier || ''
  if (type === 'roundabout' || type === 'rotary') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <circle cx="12" cy="13" r="4.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 17.5V21M15.2 9.8L19 6m0 0h-3.5M19 6v3.5" />
      </svg>
    )
  }
  if (mod === 'uturn') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 20V9a4 4 0 00-8 0v8m0 0l-3-3m3 3l3-3" />
      </svg>
    )
  }
  if (mod === 'sharp left') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 20V8L7 15m0 0v-4.5M7 15h4.5" />
      </svg>
    )
  }
  if (mod === 'left') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 20v-9a2 2 0 00-2-2H6m0 0l4-4M6 9l4 4" />
      </svg>
    )
  }
  if (mod === 'slight left') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M14 20v-6l-6-8m0 0h4.5M8 6v4.5" />
      </svg>
    )
  }
  if (mod === 'sharp right') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 20V8l9 7m0 0v-4.5M17 15h-4.5" />
      </svg>
    )
  }
  if (mod === 'right') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 20v-9a2 2 0 012-2h8m0 0l-4-4m4 4l-4 4" />
      </svg>
    )
  }
  if (mod === 'slight right') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 20v-6l6-8m0 0h-4.5M16 6v4.5" />
      </svg>
    )
  }

  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20V5m0 0l-4.5 4.5M12 5l4.5 4.5" />
    </svg>
  )
}

export default function LiveOsrmMapCard({
  embedded = false,
  originCoords,
  destCoords,
  gpsLat,
  gpsLng,
  gpsAccuracy,
  gpsRunning,
  isSimulating,
  geofenceRadiusMeters,
  speedDisplay,
  etaDisplay,
  isAllDone,
  isActiveReached,
  isDriveLeg,
}) {
  const viewportRef = useRef(null)
  const [viewportSize, setViewportSize] = useState({ width: 720, height: 290 })
  const [isExpanded, setIsExpanded] = useState(false)
  // Show OpenStreetMap tiles with OSRM route by default; user can toggle Lite (0 KB) mode anytime
  const [showTiles, setShowTiles] = useState(true)
  const [headingUp, setHeadingUp] = useState(true)
  const [controlsAwake, setControlsAwake] = useState(false)
  const controlsWakeTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (controlsWakeTimerRef.current) clearTimeout(controlsWakeTimerRef.current)
    }
  }, [])

  function wakeControls() {
    setControlsAwake(true)
    if (controlsWakeTimerRef.current) clearTimeout(controlsWakeTimerRef.current)
    controlsWakeTimerRef.current = setTimeout(() => {
      setControlsAwake(false)
    }, 2600)
  }
  const [followMode, setFollowMode] = useState('auto') // 'auto' | 'car' | 'route' | 'manual'
  const [manualView, setManualView] = useState({
    centerLat: 21.8554,
    centerLng: 84.0062,
    zoom: 13,
    headingDeg: 0,
  })
  const [carZoom, setCarZoom] = useState(15)
  const [osrmState, setOsrmState] = useState({
    key: '',
    points: [],
    steps: [],
    estimated: true,
    loading: false,
  })

  // Measure viewport dimensions accurately for tile & SVG projection
  useEffect(() => {
    const el = viewportRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.round(entry.contentRect.width))
        const h = Math.max(180, Math.round(entry.contentRect.height))
        setViewportSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }))
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const originLat = originCoords?.lat ?? null
  const originLng = originCoords?.lng ?? null
  const destLat = destCoords?.lat ?? null
  const destLng = destCoords?.lng ?? null

  const hasOrigin = originLat != null && originLng != null
  const hasDest = destLat != null && destLng != null
  const hasGps = gpsLat != null && gpsLng != null

  // Determine OSRM route endpoints: prefer pinned Origin -> Dest, or Live GPS -> Dest
  const routeStart = useMemo(() => {
    if (hasOrigin) return { lat: originLat, lng: originLng }
    if (hasGps && hasDest) return { lat: gpsLat, lng: gpsLng }
    return null
  }, [hasOrigin, originLat, originLng, hasGps, gpsLat, gpsLng, hasDest])

  const routeEnd = useMemo(() => {
    if (hasDest) return { lat: destLat, lng: destLng }
    return null
  }, [hasDest, destLat, destLng])

  const routeKey = useMemo(() => {
    if (!routeStart || !routeEnd) return ''
    return `${routeStart.lat.toFixed(5)},${routeStart.lng.toFixed(5)}->${routeEnd.lat.toFixed(5)},${routeEnd.lng.toFixed(5)}`
  }, [routeStart, routeEnd])

  // Fetch single compact OSRM route geometry + turn steps per leg
  useEffect(() => {
    if (!routeStart || !routeEnd || !routeKey) return undefined

    let cancelled = false
    const startTimer = setTimeout(() => {
      if (!cancelled) {
        setOsrmState((prev) =>
          prev.key === routeKey ? prev : { ...prev, key: routeKey, loading: true }
        )
      }
    }, 0)

    fetchOsrmRouteGeometry(routeStart.lat, routeStart.lng, routeEnd.lat, routeEnd.lng)
      .then((res) => {
        if (cancelled) return
        setOsrmState({
          key: routeKey,
          points: res.points,
          steps: res.steps || [],
          estimated: res.estimated,
          loading: false,
        })
      })
      .catch(() => {
        if (cancelled) return
        setOsrmState({
          key: routeKey,
          points: [routeStart, routeEnd],
          steps: [],
          estimated: true,
          loading: false,
        })
      })

    return () => {
      cancelled = true
      clearTimeout(startTimer)
    }
  }, [routeKey, routeStart, routeEnd])

  const activePolyline = useMemo(() => {
    if (routeKey && osrmState.key === routeKey && osrmState.points.length >= 2) {
      return osrmState.points
    }
    if (routeStart && routeEnd) {
      return [routeStart, routeEnd]
    }
    return []
  }, [routeKey, osrmState, routeStart, routeEnd])

  const activeSteps = useMemo(() => {
    if (routeKey && osrmState.key === routeKey) {
      return osrmState.steps || []
    }
    return []
  }, [routeKey, osrmState])

  const isRouteEstimated = osrmState.key === routeKey ? osrmState.estimated : true
  const isRouteLoading = osrmState.key === routeKey ? osrmState.loading : Boolean(routeKey)

  const cumDistances = useMemo(() => buildCumDistances(activePolyline), [activePolyline])

  // Map actionable OSRM turn steps onto cumulative route distance
  const mappedTurnSteps = useMemo(() => {
    if (activePolyline.length < 2 || activeSteps.length === 0) return []
    return activeSteps
      .filter(isActionableTurnStep)
      .map((s) => {
        const proj = projectOntoPolyline(activePolyline, cumDistances, s.lat, s.lng)
        return {
          ...s,
          routeMeters: proj.routeMeters,
          label: formatManeuverLabel(s),
        }
      })
  }, [activePolyline, activeSteps, cumDistances])

  // Live or fallback target car position
  const targetCar = useMemo(() => {
    if (hasGps) return { lat: gpsLat, lng: gpsLng, source: gpsRunning ? 'live' : 'fix' }
    if (isActiveReached && hasDest) return { lat: destLat, lng: destLng, source: 'done' }
    if (hasOrigin) return { lat: originLat, lng: originLng, source: 'origin' }
    if (hasDest) return { lat: destLat, lng: destLng, source: 'dest' }
    return null
  }, [
    hasGps,
    gpsLat,
    gpsLng,
    gpsRunning,
    isActiveReached,
    hasDest,
    destLat,
    destLng,
    hasOrigin,
    originLat,
    originLng,
  ])

  // Split OSRM polyline at car projection & compute road tangent bearing
  const routeSplit = useMemo(
    () =>
      splitRouteAtPoint(
        activePolyline,
        cumDistances,
        targetCar ? targetCar.lat : null,
        targetCar ? targetCar.lng : null
      ),
    [activePolyline, cumDistances, targetCar]
  )

  // Identify upcoming turn & distance from car
  const nextTurn = useMemo(() => {
    if (isAllDone || isActiveReached) return null

    if (mappedTurnSteps.length > 0) {
      const carMeters = hasGps ? routeSplit.carRouteMeters : 0
      const upcoming =
        mappedTurnSteps.find((s) => s.routeMeters > carMeters + 15) ||
        mappedTurnSteps[mappedTurnSteps.length - 1]
      if (upcoming) {
        const distMeters =
          hasGps && routeSplit.snappedDistMeters > 150
            ? haversineMeters(gpsLat, gpsLng, upcoming.lat, upcoming.lng)
            : Math.max(0, upcoming.routeMeters - carMeters)
        return {
          ...upcoming,
          distMeters,
          distText: formatKmOrMeters(distMeters / 1000),
        }
      }
    }

    if (hasDest) {
      const refLat = hasGps ? gpsLat : originLat
      const refLng = hasGps ? gpsLng : originLng
      const distMeters =
        refLat != null && refLng != null ? haversineMeters(refLat, refLng, destLat, destLng) : null
      return {
        lat: destLat,
        lng: destLng,
        type: 'arrive',
        modifier: '',
        name: destCoords?.label || 'Target',
        label: isRouteEstimated ? 'Head to Target' : 'Follow Route to Target',
        distMeters,
        distText: distMeters != null ? formatKmOrMeters(distMeters / 1000) : '',
      }
    }

    return null
  }, [
    isAllDone,
    isActiveReached,
    mappedTurnSteps,
    hasGps,
    routeSplit.carRouteMeters,
    routeSplit.snappedDistMeters,
    gpsLat,
    gpsLng,
    hasDest,
    originLat,
    originLng,
    destLat,
    destLng,
    destCoords?.label,
    isRouteEstimated,
  ])

  // Compute live GPS heading when moving, else fall back to nearest OSRM tangent
  const prevFixRef = useRef(null)
  const [motionBearing, setMotionBearing] = useState(null)

  useEffect(() => {
    if (!hasGps) return undefined
    const prev = prevFixRef.current
    if (prev && haversineMeters(prev.lat, prev.lng, gpsLat, gpsLng) >= 3) {
      const nextBearing = computeBearingDeg(prev.lat, prev.lng, gpsLat, gpsLng)
      prevFixRef.current = { lat: gpsLat, lng: gpsLng }
      const t = setTimeout(() => setMotionBearing(nextBearing), 0)
      return () => clearTimeout(t)
    }
    if (!prev) {
      prevFixRef.current = { lat: gpsLat, lng: gpsLng }
    }
    return undefined
  }, [hasGps, gpsLat, gpsLng])

  const targetBearing = useMemo(() => {
    if (motionBearing != null && hasGps && gpsRunning) return motionBearing
    if (activePolyline.length >= 2) return routeSplit.tangentBearing
    if (hasOrigin && hasDest) {
      return computeBearingDeg(originLat, originLng, destLat, destLng)
    }
    return 0
  }, [
    motionBearing,
    hasGps,
    gpsRunning,
    activePolyline.length,
    routeSplit.tangentBearing,
    hasOrigin,
    hasDest,
    originLat,
    originLng,
    destLat,
    destLng,
  ])

  // Smooth RAF interpolation for gliding car marker + rotation
  const [animatedCar, setAnimatedCar] = useState(null)
  const animStateRef = useRef(null)

  useEffect(() => {
    if (!targetCar) return undefined

    const cur = animStateRef.current
    if (!cur || haversineMeters(cur.lat, cur.lng, targetCar.lat, targetCar.lng) > 15000) {
      const snap = { lat: targetCar.lat, lng: targetCar.lng, bearing: targetBearing }
      animStateRef.current = snap
      const id = requestAnimationFrame(() => setAnimatedCar(snap))
      return () => cancelAnimationFrame(id)
    }

    const fromLat = cur.lat
    const fromLng = cur.lng
    const fromBearing = cur.bearing
    const dLat = targetCar.lat - fromLat
    const dLng = targetCar.lng - fromLng
    const dBearing = shortestAngleDelta(fromBearing, targetBearing)
    const startTime = performance.now()
    const durationMs = 550
    let rafId = null

    function tick(now) {
      const rawT = Math.min(1, (now - startTime) / durationMs)
      const ease = 1 - (1 - rawT) ** 3
      const next = {
        lat: fromLat + dLat * ease,
        lng: fromLng + dLng * ease,
        bearing: fromBearing + dBearing * ease,
      }
      animStateRef.current = next
      setAnimatedCar(next)
      if (rawT < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [targetCar, targetBearing])

  const displayCar = useMemo(
    () => animatedCar || (targetCar ? { ...targetCar, bearing: targetBearing } : null),
    [animatedCar, targetCar, targetBearing]
  )

  // Effective follow mode: 'auto' tracks car when GPS/Sim is active, else fits the full leg route
  const effectiveMode =
    followMode === 'auto' ? (gpsRunning && hasGps ? 'car' : 'route') : followMode

  const fitView = useMemo(() => {
    const pts = [...activePolyline]
    if (hasOrigin) pts.push({ lat: originLat, lng: originLng })
    if (hasDest) pts.push({ lat: destLat, lng: destLng })
    if (hasGps) pts.push({ lat: gpsLat, lng: gpsLng })
    return computeFitView(pts, viewportSize.width, viewportSize.height)
  }, [
    activePolyline,
    hasOrigin,
    originLat,
    originLng,
    hasDest,
    destLat,
    destLng,
    hasGps,
    gpsLat,
    gpsLng,
    viewportSize.width,
    viewportSize.height,
  ])

  const activeView = useMemo(() => {
    if (effectiveMode === 'car' && displayCar) {
      return {
        centerLat: displayCar.lat,
        centerLng: displayCar.lng,
        zoom: carZoom,
        headingDeg: headingUp ? displayCar.bearing : 0,
      }
    }
    if (effectiveMode === 'manual') {
      return manualView
    }
    return { ...fitView, headingDeg: 0 }
  }, [effectiveMode, displayCar, carZoom, headingUp, manualView, fitView])

  // Drag-to-pan handling (rotates drag delta cleanly if map is Heading-Up)
  const dragRef = useRef(null)

  function handlePointerDown(e) {
    if (e.target.closest('button')) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startWorldX: lngToWorldX(activeView.centerLng, activeView.zoom),
      startWorldY: latToWorldY(activeView.centerLat, activeView.zoom),
      zoom: activeView.zoom,
      headingDeg: activeView.headingDeg || 0,
      moved: false,
    }
  }

  function handlePointerMove(e) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    drag.moved = true

    const hRad = (drag.headingDeg * Math.PI) / 180
    const cosH = Math.cos(hRad)
    const sinH = Math.sin(hRad)
    const shiftX = -dx
    const shiftY = -dy
    const dWorldX = shiftX * cosH - shiftY * sinH
    const dWorldY = shiftX * sinH + shiftY * cosH

    const worldSize = TILE_SIZE * 2 ** drag.zoom
    const nextWorldX = (((drag.startWorldX + dWorldX) % worldSize) + worldSize) % worldSize
    const nextWorldY = Math.max(0, Math.min(worldSize, drag.startWorldY + dWorldY))
    setFollowMode('manual')
    setManualView({
      centerLat: worldYToLat(nextWorldY, drag.zoom),
      centerLng: worldXToLng(nextWorldX, drag.zoom),
      zoom: drag.zoom,
      headingDeg: drag.headingDeg,
    })
  }

  function handlePointerEnd(e) {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null
    }
  }

  function adjustZoom(delta) {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, activeView.zoom + delta))
    if (effectiveMode === 'car') {
      setCarZoom(nextZoom)
    } else {
      setFollowMode('manual')
      setManualView({
        centerLat: activeView.centerLat,
        centerLng: activeView.centerLng,
        zoom: nextZoom,
        headingDeg: activeView.headingDeg || 0,
      })
    }
  }

  function handleFocusCar() {
    if (!displayCar) return
    setFollowMode('car')
  }

  function handleFitRoute() {
    setFollowMode('route')
  }

  // Tile & Screen projection
  const { width, height } = viewportSize
  const zoom = activeView.zoom
  const cameraHeadingDeg = activeView.headingDeg || 0
  const centerWorldX = lngToWorldX(activeView.centerLng, zoom)
  const centerWorldY = latToWorldY(activeView.centerLat, zoom)
  const topLeftX = centerWorldX - width / 2
  const topLeftY = centerWorldY - height / 2
  const numTiles = 2 ** zoom

  // Only fetch OpenStreetMap tiles when user explicitly toggles Tiles On (0 KB when off)
  const tiles = []
  if (showTiles) {
    const halfSpan = cameraHeadingDeg !== 0 ? Math.ceil(Math.hypot(width, height) / 2) : width / 2
    const halfSpanY = cameraHeadingDeg !== 0 ? Math.ceil(Math.hypot(width, height) / 2) : height / 2
    const minTx = Math.floor((centerWorldX - halfSpan) / TILE_SIZE)
    const maxTx = Math.floor((centerWorldX + halfSpan) / TILE_SIZE)
    const minTy = Math.max(0, Math.floor((centerWorldY - halfSpanY) / TILE_SIZE))
    const maxTy = Math.min(numTiles - 1, Math.floor((centerWorldY + halfSpanY) / TILE_SIZE))

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const wrappedTx = ((tx % numTiles) + numTiles) % numTiles
        tiles.push({
          key: `${zoom}-${tx}-${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedTx}/${ty}.png`,
          left: tx * TILE_SIZE - topLeftX,
          top: ty * TILE_SIZE - topLeftY,
        })
      }
    }
  }

  const theta = (-cameraHeadingDeg * Math.PI) / 180
  const cosTheta = Math.cos(theta)
  const sinTheta = Math.sin(theta)

  function projectPoint(lat, lng) {
    const wx = lngToWorldX(lng, zoom)
    const wy = latToWorldY(lat, zoom)
    if (cameraHeadingDeg === 0) {
      return {
        x: wx - topLeftX,
        y: wy - topLeftY,
      }
    }
    const dx = wx - centerWorldX
    const dy = wy - centerWorldY
    return {
      x: width / 2 + dx * cosTheta - dy * sinTheta,
      y: height / 2 + dx * sinTheta + dy * cosTheta,
    }
  }

  function toSvgPolylineStr(pts) {
    return pts
      .map((p) => {
        const pt = projectPoint(p.lat, p.lng)
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`
      })
      .join(' ')
  }

  const originScreen = hasOrigin ? projectPoint(originLat, originLng) : null
  const destScreen = hasDest ? projectPoint(destLat, destLng) : null
  const carScreen = displayCar ? projectPoint(displayCar.lat, displayCar.lng) : null
  const nextTurnScreen =
    nextTurn && nextTurn.type !== 'arrive' ? projectPoint(nextTurn.lat, nextTurn.lng) : null

  const geofenceRadiusPx = hasDest
    ? Math.max(8, Math.min(180, geofenceRadiusMeters / metersPerPixelAtLat(destLat, zoom)))
    : 0

  const gpsAccuracyPx =
    hasGps && gpsAccuracy != null && gpsAccuracy > 0
      ? Math.max(10, Math.min(140, gpsAccuracy / metersPerPixelAtLat(gpsLat, zoom)))
      : 0

  const passedStr = routeSplit.passed.length >= 2 ? toSvgPolylineStr(routeSplit.passed) : ''
  const remainingStr =
    routeSplit.remaining.length >= 2 ? toSvgPolylineStr(routeSplit.remaining) : ''
  const fullFallbackStr =
    activePolyline.length >= 2 && !remainingStr && !passedStr
      ? toSvgPolylineStr(activePolyline)
      : ''

  const carScreenRotation = displayCar ? displayCar.bearing - cameraHeadingDeg : 0
  const isCarNearOrigin =
    originScreen &&
    carScreen &&
    Math.hypot(originScreen.x - carScreen.x, originScreen.y - carScreen.y) < 26
  const controlOpacityClass = controlsAwake
    ? 'opacity-100'
    : 'opacity-55 hover:opacity-100 focus-within:opacity-100 active:opacity-100'
  const hasAnyMapData = hasOrigin || hasDest || hasGps

  return (
    <div
      role="region"
      aria-label="Live OSRM Route Map"
      className={`relative overflow-hidden transition-all duration-300 ${
        embedded
          ? 'rounded-2xl border border-slate-200/80 dark:border-teal-500/20 bg-slate-50/90 dark:bg-slate-950/80 shadow-inner'
          : 'rounded-3xl border border-slate-200/90 dark:border-teal-500/25 bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl shadow-lg dark:shadow-[0_16px_45px_-15px_rgba(0,0,0,0.75)]'
      } ${
        isExpanded
          ? 'h-[350px] sm:h-[420px]'
          : embedded
            ? 'h-[240px] sm:h-[270px] lg:h-[295px]'
            : 'h-[245px] sm:h-[290px] lg:h-[315px]'
      }`}
    >
      {!hasAnyMapData ? (
        <div className="h-full w-full flex flex-col items-center justify-center text-center px-6 gap-2.5 cockpit-grid">
          <div className="w-11 h-11 rounded-2xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-300">
            <RouteIcon className="w-5 h-5" />
          </div>
          <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
            Ultra-Light OSRM Route Ready
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
            Pin Origin / Destination coordinates in your itinerary or start Live GPS to view your
            lightweight route line and upcoming turns.
          </p>
        </div>
      ) : (
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onDoubleClick={() => adjustZoom(1)}
          style={{ touchAction: 'none' }}
          className={`relative w-full h-full select-none cursor-grab active:cursor-grabbing overflow-hidden ${
            showTiles
              ? 'bg-slate-200 dark:bg-[#0b1322]'
              : 'cockpit-grid bg-slate-50 dark:bg-[#07111f]'
          }`}
        >
          {/* Optional OpenStreetMap Slippy Tiles (only fetched when user enables Tiles) */}
          {showTiles && (
            <div
              className="pointer-events-none absolute inset-0 dark:brightness-[0.88] dark:invert dark:hue-rotate-[195deg] dark:contrast-[1.06] dark:saturate-[0.65]"
              style={
                cameraHeadingDeg !== 0
                  ? {
                      transform: `rotate(${-cameraHeadingDeg}deg)`,
                      transformOrigin: `${width / 2}px ${height / 2}px`,
                    }
                  : undefined
              }
            >
              {tiles.map((tile) => (
                <img
                  key={tile.key}
                  src={tile.url}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  loading="eager"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.style.opacity = '0'
                  }}
                  style={{
                    position: 'absolute',
                    left: `${tile.left}px`,
                    top: `${tile.top}px`,
                    width: `${TILE_SIZE}px`,
                    height: `${TILE_SIZE}px`,
                    maxWidth: 'none',
                  }}
                />
              ))}
            </div>
          )}

          {/* Crisp SVG Route HUD Layer (Works 0 KB in Route-Only Mode or Over OSM Tiles) */}
          <svg
            className="pointer-events-none absolute inset-0 w-full h-full"
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
          >
            {/* Subtle Radar Range Rings around Car in Ultra-Light Route-Only Mode */}
            {!showTiles && carScreen && (
              <g>
                <circle
                  cx={carScreen.x}
                  cy={carScreen.y}
                  r={58}
                  fill="none"
                  stroke="rgba(45, 212, 191, 0.14)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <circle
                  cx={carScreen.x}
                  cy={carScreen.y}
                  r={118}
                  fill="none"
                  stroke="rgba(99, 102, 241, 0.12)"
                  strokeWidth="1"
                  strokeDasharray="3 6"
                />
              </g>
            )}

            {/* Target Geofence Radius Ring */}
            {destScreen && geofenceRadiusPx > 0 && (
              <circle
                cx={destScreen.x}
                cy={destScreen.y}
                r={geofenceRadiusPx}
                fill="rgba(16, 185, 129, 0.14)"
                stroke="rgba(16, 185, 129, 0.75)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            {/* Traveled Route Segment */}
            {passedStr && (
              <polyline
                points={passedStr}
                fill="none"
                stroke="rgba(99, 102, 241, 0.65)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Active OSRM Remaining Route Halo + Core */}
            {(remainingStr || fullFallbackStr) && (
              <>
                <polyline
                  points={remainingStr || fullFallbackStr}
                  fill="none"
                  stroke={isRouteEstimated ? 'rgba(56, 189, 248, 0.25)' : 'rgba(20, 184, 166, 0.28)'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={remainingStr || fullFallbackStr}
                  fill="none"
                  stroke={isRouteEstimated ? '#38bdf8' : '#14b8a6'}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={isRouteEstimated ? '7 6' : undefined}
                />
              </>
            )}

            {/* Next Turn Junction Highlight Ring */}
            {nextTurnScreen && (
              <g>
                <circle
                  cx={nextTurnScreen.x}
                  cy={nextTurnScreen.y}
                  r={10}
                  fill="rgba(245, 158, 11, 0.22)"
                  stroke="rgba(245, 158, 11, 0.85)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={nextTurnScreen.x}
                  cy={nextTurnScreen.y}
                  r={4}
                  fill="#f59e0b"
                  stroke="#020617"
                  strokeWidth="1"
                />
              </g>
            )}

            {/* GPS Accuracy Ring around Car */}
            {carScreen && gpsAccuracyPx > 0 && (
              <circle
                cx={carScreen.x}
                cy={carScreen.y}
                r={gpsAccuracyPx}
                fill="rgba(45, 212, 191, 0.13)"
                stroke="rgba(45, 212, 191, 0.5)"
                strokeWidth="1"
              />
            )}
          </svg>

          {/* Origin Marker */}
          {originScreen && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center"
              style={{ left: `${originScreen.x}px`, top: `${originScreen.y}px` }}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-indigo-500 border-2 border-white dark:border-slate-950 shadow-[0_0_10px_rgba(99,102,241,0.9)]" />
              <span
                className={`${
                  isCarNearOrigin ? 'mt-5' : 'mt-1'
                } px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-bold whitespace-nowrap shadow-sm max-w-[120px] truncate transition-all`}
              >
                {originCoords.label || 'Origin'}
              </span>
            </div>
          )}

          {/* Destination Target Marker */}
          {destScreen && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center"
              style={{ left: `${destScreen.x}px`, top: `${destScreen.y}px` }}
            >
              <div
                className={`w-7 h-7 rounded-full border-2 border-white dark:border-slate-950 flex items-center justify-center shadow-lg ${
                  isAllDone || isActiveReached
                    ? 'bg-emerald-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.9)]'
                    : 'bg-emerald-600 text-white shadow-[0_0_12px_rgba(16,185,129,0.7)]'
                }`}
              >
                <FlagIcon className="w-3.5 h-3.5" />
              </div>
              <span className="mt-1 px-1.5 py-0.5 rounded bg-emerald-950/85 text-emerald-100 border border-emerald-400/35 text-[10px] font-bold whitespace-nowrap shadow-sm max-w-[130px] truncate">
                {destCoords.label || (isDriveLeg ? 'Target' : 'Stop')}
              </span>
            </div>
          )}

          {/* Animated Top-Down Car Marker */}
          {carScreen && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20"
              style={{ left: `${carScreen.x}px`, top: `${carScreen.y}px` }}
            >
              {gpsRunning && !isActiveReached && (
                <span className="absolute inset-0 -m-2 rounded-full bg-teal-400/35 gps-pulse" />
              )}
              <div
                className="relative transition-transform duration-150 ease-linear"
                style={{ transform: `rotate(${Math.round(carScreenRotation)}deg)` }}
              >
                <TopDownCarIcon
                  className={`w-9 h-9 ${
                    isAllDone || isActiveReached
                      ? 'text-emerald-400 drop-shadow-[0_3px_8px_rgba(2,6,23,0.9)]'
                      : 'text-teal-400 drop-shadow-[0_3px_8px_rgba(2,6,23,0.9)]'
                  }`}
                />
              </div>
            </div>
          )}

          {/* Top-Left Next Left/Right Turn HUD Banner */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-col gap-1 max-w-[74%]">
            {nextTurn ? (
              <div className="inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl bg-slate-950/88 text-white border border-teal-400/35 shadow-lg backdrop-blur-md">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    nextTurn.type === 'arrive'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  }`}
                >
                  <TurnArrowIcon
                    type={nextTurn.type}
                    modifier={nextTurn.modifier}
                    className="w-4 h-4"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-black tracking-tight text-white">
                      {nextTurn.label}
                    </span>
                    {nextTurn.distText && (
                      <span className="text-xs font-mono font-extrabold text-teal-300">
                        in {nextTurn.distText}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate max-w-[195px] sm:max-w-[280px]">
                    {nextTurn.name ? `onto ${nextTurn.name}` : etaDisplay && etaDisplay !== '--:--' ? `ETA ${etaDisplay}` : 'Follow OSRM route'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/85 dark:bg-slate-950/80 border border-slate-200 dark:border-teal-500/30 shadow-sm text-[11px] font-bold text-slate-800 dark:text-slate-100">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{isAllDone || isActiveReached ? 'Arrived at Target' : 'Route Ready'}</span>
              </div>
            )}

            {/* Compact Mode / Telemetry Status Tag */}
            <div className="inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-lg bg-white/75 dark:bg-slate-950/75 border border-slate-200/80 dark:border-white/10 text-[10px] font-bold text-slate-600 dark:text-slate-300 backdrop-blur-sm">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  gpsRunning
                    ? isSimulating
                      ? 'bg-indigo-500 gps-pulse'
                      : 'bg-emerald-500 gps-pulse'
                    : hasGps
                      ? 'bg-teal-500'
                      : 'bg-slate-400'
                }`}
              />
              <span>
                {isRouteLoading
                  ? 'Loading route...'
                  : showTiles
                    ? 'OSM Tiles'
                    : isRouteEstimated
                      ? 'Ultra-Light (Air Line)'
                      : 'Lite Route (0 KB)'}
              </span>
              {gpsRunning && (
                <span className="font-mono text-teal-600 dark:text-teal-300">
                  • {speedDisplay} km/h
                </span>
              )}
            </div>
          </div>

          {/* Left Map Mode Controls (Translucent until touched/hovered) */}
          <div
            onPointerDown={wakeControls}
            className={`absolute bottom-7 left-2.5 z-20 flex flex-col items-start gap-1.5 transition-opacity duration-300 ${controlOpacityClass}`}
          >
            <button
              type="button"
              onClick={() => {
                wakeControls()
                setHeadingUp((prev) => !prev)
              }}
              title="Toggle Heading-Up (matches left/right turns) vs North-Up"
              className={`px-2.5 py-1 rounded-xl text-[10px] font-bold backdrop-blur-md border shadow-sm transition ${
                headingUp && effectiveMode === 'car'
                  ? 'bg-amber-500/90 text-slate-950 border-amber-400'
                  : 'bg-white/90 dark:bg-slate-950/85 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              {headingUp ? 'Head ↑' : 'North ↑'}
            </button>

            <button
              type="button"
              onClick={() => {
                wakeControls()
                setShowTiles((prev) => !prev)
              }}
              title="Toggle OpenStreetMap background tiles (Off uses 0 KB tile data)"
              className={`px-2.5 py-1 rounded-xl text-[10px] font-bold backdrop-blur-md border shadow-sm transition ${
                showTiles
                  ? 'bg-sky-600 text-white border-sky-500'
                  : 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/35 hover:bg-emerald-100 dark:hover:bg-emerald-500/30'
              }`}
            >
              {showTiles ? 'Tiles: On' : 'Lite: 0 KB'}
            </button>

            <button
              type="button"
              onClick={() => {
                wakeControls()
                setIsExpanded((prev) => !prev)
              }}
              title={isExpanded ? 'Compact map height' : 'Expand map height'}
              className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-white/90 dark:bg-slate-950/85 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/15 shadow-sm hover:bg-slate-100 dark:hover:bg-slate-900 transition"
            >
              {isExpanded ? 'Compact' : 'Expand'}
            </button>
          </div>

          {/* Top-Right Zoom Controls (Translucent until touched/hovered) */}
          <div
            onPointerDown={wakeControls}
            className={`absolute top-2.5 right-2.5 z-20 inline-flex flex-col rounded-xl overflow-hidden bg-white/90 dark:bg-slate-950/85 backdrop-blur-md border border-slate-200 dark:border-white/15 shadow-sm transition-opacity duration-300 ${controlOpacityClass}`}
          >
            <button
              type="button"
              onClick={() => {
                wakeControls()
                adjustZoom(1)
              }}
              title="Zoom in"
              aria-label="Zoom in map"
              className="w-8 h-8 flex items-center justify-center text-sm font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition"
            >
              +
            </button>
            <div className="h-px bg-slate-200 dark:bg-white/10" />
            <button
              type="button"
              onClick={() => {
                wakeControls()
                adjustZoom(-1)
              }}
              title="Zoom out"
              aria-label="Zoom out map"
              className="w-8 h-8 flex items-center justify-center text-sm font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition"
            >
              −
            </button>
          </div>

          {/* Bottom-Right Tracking & Route Fit Controls (Translucent until touched/hovered) */}
          <div
            onPointerDown={wakeControls}
            className={`absolute bottom-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5 transition-opacity duration-300 ${controlOpacityClass}`}
          >
            <button
              type="button"
              onClick={() => {
                wakeControls()
                handleFocusCar()
              }}
              disabled={!displayCar}
              title="Follow car position"
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold backdrop-blur-md border shadow-sm transition flex items-center gap-1 ${
                effectiveMode === 'car'
                  ? 'bg-teal-600 text-white border-teal-500'
                  : 'bg-white/90 dark:bg-slate-950/85 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-slate-900'
              } disabled:opacity-40`}
            >
              <MapPinIcon className="w-3 h-3" />
              <span>{effectiveMode === 'car' ? 'Following' : 'Follow Car'}</span>
            </button>

            {(hasOrigin || hasDest) && (
              <button
                type="button"
                onClick={() => {
                  wakeControls()
                  handleFitRoute()
                }}
                title="Fit entire leg route in view"
                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold backdrop-blur-md border shadow-sm transition flex items-center gap-1 ${
                  effectiveMode === 'route'
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : 'bg-white/90 dark:bg-slate-950/85 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <RouteIcon className="w-3 h-3" />
                <span>Fit Route</span>
              </button>
            )}
          </div>

          {/* Bottom-Left Attribution */}
          <div className="pointer-events-none absolute bottom-1.5 left-2.5 z-20 px-2 py-0.5 rounded-md bg-white/70 dark:bg-slate-950/65 text-[9px] font-medium text-slate-600 dark:text-slate-400 border border-slate-200/60 dark:border-white/10">
            {showTiles ? '© OpenStreetMap • OSRM' : 'OSRM Vector Route'}
          </div>
        </div>
      )}
    </div>
  )
}
