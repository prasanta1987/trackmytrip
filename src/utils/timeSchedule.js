/**
 * Time, duration, distance, and schedule calculation helpers.
 */

export function parseTimeToMins(timeStr) {
  if (!timeStr || typeof timeStr !== 'string' || !timeStr.includes(':')) return null
  const [h, m] = timeStr.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

export function formatMinsTo12H(totalMins) {
  if (totalMins === null || totalMins === undefined || Number.isNaN(totalMins)) return '-'
  const mins = ((Math.round(totalMins) % 1440) + 1440) % 1440
  let h = Math.floor(mins / 60)
  const m = mins % 60
  const ampm = h >= 12 ? 'PM' : 'AM'
  h = h % 12
  if (h === 0) h = 12
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`
}

export function formatMinsTo24H(totalMins) {
  if (totalMins === null || totalMins === undefined || Number.isNaN(totalMins)) return '06:00'
  const mins = ((Math.round(totalMins) % 1440) + 1440) % 1440
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatDurationHMM(totalMins) {
  if (totalMins === null || totalMins === undefined || Number.isNaN(totalMins)) return '0:00'
  const mins = Math.max(0, Math.round(totalMins))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${h}:${String(m).padStart(2, '0')}`
}

export function parseHMMToMins(hmmStr) {
  if (!hmmStr) return 0
  const clean = String(hmmStr).trim()
  if (clean.includes(':')) {
    const [h, m] = clean.split(':').map(Number)
    return Math.max(0, h || 0) * 60 + Math.max(0, m || 0)
  }
  const num = parseFloat(clean)
  return Number.isNaN(num) ? 0 : Math.max(0, Math.round(num))
}

export function getCurrentTime24H() {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Compute effective geofence radius: min(round(accuracy * 1.2), 50) when live GPS
 * accuracy is known and positive; otherwise falls back to the configured base radius.
 */
export function getEffectiveGeofenceRadius(baseRadiusMeters, accuracyMeters) {
  if (accuracyMeters != null && accuracyMeters > 0) {
    return Math.min(50, Math.round(accuracyMeters * 1.2))
  }
  return baseRadiusMeters
}

/**
 * Compute leg progress percentage from straight-line air distance, then apply that
 * percentage to the user/OSM-configured leg distance (or coordLegKm if unconfigured).
 */
export function computeAirScaledLegProgress(row, lastLat, lastLng) {
  const isDriveLeg = row?.type === 'drive'
  const plannedLegKm = row && isDriveLeg ? Math.max(0, parseFloat(row.distance) || 0) : 0
  const hasStartCoords = row?.fromLat != null && row?.fromLng != null
  const hasEndCoords = row?.lat != null && row?.lng != null
  const coordLegKm =
    hasStartCoords && hasEndCoords
      ? haversineMeters(row.fromLat, row.fromLng, row.lat, row.lng) / 1000
      : 0

  let totalLegKm = plannedLegKm > 0 ? plannedLegKm : coordLegKm
  let remainingKm = totalLegKm
  let coveredKm = 0
  let progressPct = 0

  if (row?.actualReach) {
    return {
      totalLegKm,
      coveredKm: totalLegKm,
      remainingKm: 0,
      progressPct: 100,
    }
  }

  if (row && lastLat != null && lastLng != null && hasEndCoords) {
    const airRemainingKm = haversineMeters(lastLat, lastLng, row.lat, row.lng) / 1000
    if (coordLegKm > 0) {
      const airRatio = Math.max(0, Math.min(1, (coordLegKm - airRemainingKm) / coordLegKm))
      progressPct = Math.max(0, Math.min(98, Math.round(airRatio * 100)))
      const pctFactor = progressPct / 100
      coveredKm = totalLegKm * pctFactor
      remainingKm = totalLegKm * (1 - pctFactor)
    } else {
      remainingKm = airRemainingKm
      totalLegKm = plannedLegKm > 0 ? Math.max(plannedLegKm, airRemainingKm) : airRemainingKm
      coveredKm = Math.max(0, totalLegKm - remainingKm)
      progressPct =
        totalLegKm > 0 ? Math.max(0, Math.min(98, Math.round((coveredKm / totalLegKm) * 100))) : 0
    }
  }

  return {
    totalLegKm,
    coveredKm,
    remainingKm,
    progressPct,
  }
}

/**
 * Returns true when a drive leg's current distance still matches the OSRM-calculated value
 * (i.e. the user accepted OSRM and did not manually override Dist).
 */
export function isOsrmDistanceActive(row) {
  if (!row || row.type !== 'drive') return false
  if (
    row.osrmDistanceKm === null ||
    row.osrmDistanceKm === undefined ||
    row.osrmDistanceKm === ''
  ) {
    return false
  }
  const distNum = Number(row.distance)
  const osrmNum = Number(row.osrmDistanceKm)
  return (
    row.distance !== '' &&
    row.distance != null &&
    !Number.isNaN(distNum) &&
    !Number.isNaN(osrmNum) &&
    distNum > 0 &&
    distNum === osrmNum
  )
}

/**
 * Hybrid leg progress:
 * - If Dist matches OSRM's distance, use live OSRM road distance (with spike guard & offline air fallback).
 * - If Dist was manually changed (or OSRM wasn't used), scale progress proportionally from air distance.
 */
export function computeHybridLegProgress(row, lastLat, lastLng, liveRoadState) {
  const useOsrm = isOsrmDistanceActive(row)
  const airResult = computeAirScaledLegProgress(row, lastLat, lastLng)

  if (row?.actualReach) {
    return { ...airResult, mode: useOsrm ? 'osrm' : 'air' }
  }

  if (useOsrm && lastLat != null && lastLng != null && row?.lat != null && row?.lng != null) {
    const wpKey = `${row.id}:${row.lat},${row.lng}`
    if (liveRoadState?.wpKey === wpKey && liveRoadState?.distanceMeters != null) {
      const liveRoadKm = liveRoadState.distanceMeters / 1000
      const plannedLegKm = Math.max(0, parseFloat(row.distance) || 0)

      // Guard against mid-drive OSRM U-turn spikes (>25% above planned leg distance)
      if (plannedLegKm <= 0 || liveRoadKm <= plannedLegKm * 1.25) {
        const totalLegKm = plannedLegKm > 0 ? Math.max(plannedLegKm, liveRoadKm) : liveRoadKm
        const remainingKm = liveRoadKm
        const coveredKm = Math.max(0, totalLegKm - remainingKm)
        const progressPct =
          totalLegKm > 0
            ? Math.max(0, Math.min(98, Math.round((coveredKm / totalLegKm) * 100)))
            : 0
        return {
          totalLegKm,
          coveredKm,
          remainingKm,
          progressPct,
          mode: 'osrm',
        }
      }
      return { ...airResult, mode: 'air-fallback' }
    }
    return { ...airResult, mode: 'air-fallback' }
  }

  return { ...airResult, mode: 'air' }
}

export function computeSchedule(day) {
  const startMins = parseTimeToMins(day?.startTime) ?? 360
  let cursorMins = startMins
  let totalDist = 0
  let totalDriveMins = 0
  let totalStopMins = 0
  let driveCount = 0

  const computedRows = (day?.rows || []).map((r) => {
    let durMins = 0
    if (r.type === 'drive') {
      driveCount++
      const dist = Math.max(0, parseFloat(r.distance) || 0)
      const spd = parseFloat(r.speed)
      totalDist += dist
      if (dist > 0 && spd > 0) {
        durMins = Math.round((dist / spd) * 60)
      } else if (dist > 0 && r.mapEtaMins > 0) {
        durMins = Math.round(r.mapEtaMins)
      }
      totalDriveMins += durMins
    } else {
      durMins = Math.max(0, parseInt(r.plannedDurationMins, 10) || 0)
      totalStopMins += durMins
    }

    const customMins = parseTimeToMins(r.customPlannedStart)
    if (customMins !== null) {
      cursorMins = customMins
    }

    const plannedStartMins = cursorMins
    const plannedReachMins = cursorMins + durMins
    cursorMins = plannedReachMins

    const actStartMins = parseTimeToMins(r.actualStart)
    const actReachMins = parseTimeToMins(r.actualReach)
    let actualDurationMins = 0
    if (actStartMins !== null && actReachMins !== null) {
      actualDurationMins =
        actReachMins >= actStartMins ? actReachMins - actStartMins : 1440 - actStartMins + actReachMins
    }

    let actualAvgSpeed = null
    if (r.type === 'drive' && actualDurationMins > 0 && (parseFloat(r.distance) || 0) > 0) {
      actualAvgSpeed = ((parseFloat(r.distance) || 0) / (actualDurationMins / 60)).toFixed(1)
    }

    return {
      ...r,
      durMins,
      plannedStartMins,
      plannedReachMins,
      actualDurationMins,
      actualAvgSpeed,
    }
  })

  return {
    rows: computedRows,
    startMins,
    endMins: cursorMins,
    totalDist,
    totalDriveMins,
    totalStopMins,
    totalPlannedMins: totalDriveMins + totalStopMins,
    driveCount,
  }
}
