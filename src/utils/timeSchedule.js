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
