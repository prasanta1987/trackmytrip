import {
  computeSchedule,
  formatDurationHMM,
  formatMinsTo12H,
  parseHMMToMins,
  parseTimeToMins,
} from './timeSchedule'

export const STORAGE_KEY = 'routepulse_trips_v3'
export const GMAPS_KEY_STORAGE = 'routepulse_gmaps_api_key'

export function createBlankRow(idPrefix = 'r') {
  return {
    id: `${idPrefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type: 'drive',
    from: '',
    to: '',
    fromLat: null,
    fromLng: null,
    distance: '',
    speed: '',
    mapEtaMins: null,
    plannedDurationMins: 0,
    customPlannedStart: '',
    actualStart: '',
    actualReach: '',
    lat: null,
    lng: null,
    startStampGps: '',
    reachStampGps: '',
  }
}

export function createEmptyDefaultTrip() {
  const today = new Date().toISOString().split('T')[0]
  return {
    id: `trip-${Date.now()}`,
    title: 'My Road Trip',
    activeDayId: 'day-1',
    days: [
      {
        id: 'day-1',
        title: 'Day 1',
        date: today,
        startTime: '06:00',
        rows: [createBlankRow('init')],
      },
    ],
  }
}

export function createSampleTrip() {
  return {
    id: 'jharsuguda-netarhat-2026',
    title: 'Jharsuguda to Netarhat',
    activeDayId: 'day-1',
    days: [
      {
        id: 'day-1',
        title: 'Day 1: Onward to Netarhat',
        date: '2026-06-28',
        startTime: '05:00',
        rows: [
          {
            id: 'r1',
            type: 'drive',
            from: 'Home (Jharsuguda)',
            to: 'Jashpur Nagar',
            fromLat: 21.8554,
            fromLng: 84.0062,
            distance: 160,
            speed: 50,
            mapEtaMins: 192,
            plannedDurationMins: 192,
            customPlannedStart: '',
            actualStart: '05:11',
            actualReach: '',
            lat: 22.8835,
            lng: 84.1398,
          },
          {
            id: 'r2',
            type: 'stop',
            label: 'Break Fast & Rest',
            plannedDurationMins: 30,
            customPlannedStart: '',
            actualStart: '',
            actualReach: '08:40',
            lat: 22.8835,
            lng: 84.1398,
          },
          {
            id: 'r3',
            type: 'drive',
            from: 'Jashpur Nagar',
            to: 'Lodh Waterfall',
            fromLat: 22.8835,
            fromLng: 84.1398,
            distance: 88,
            speed: 40,
            mapEtaMins: 132,
            plannedDurationMins: 132,
            customPlannedStart: '',
            actualStart: '08:40',
            actualReach: '11:20',
            lat: 23.4819,
            lng: 84.0175,
          },
          {
            id: 'r4',
            type: 'stop',
            label: 'Sightseeing - Lodh Waterfall',
            plannedDurationMins: 120,
            customPlannedStart: '',
            actualStart: '11:20',
            actualReach: '12:38',
            lat: 23.4819,
            lng: 84.0175,
          },
          {
            id: 'r5',
            type: 'drive',
            from: 'Lodh Waterfall',
            to: 'Sugga Bandh',
            fromLat: 23.4819,
            fromLng: 84.0175,
            distance: 41,
            speed: 40,
            mapEtaMins: 61,
            plannedDurationMins: 61,
            customPlannedStart: '',
            actualStart: '12:38',
            actualReach: '15:04',
            lat: 23.5105,
            lng: 84.112,
          },
          {
            id: 'r6',
            type: 'stop',
            label: 'Sightseeing - Sugga Bandh',
            plannedDurationMins: 60,
            customPlannedStart: '',
            actualStart: '15:04',
            actualReach: '15:58',
            lat: 23.5105,
            lng: 84.112,
          },
          {
            id: 'r7',
            type: 'drive',
            from: 'Sugga Bandh',
            to: 'Mirchiya Waterfall',
            fromLat: 23.5105,
            fromLng: 84.112,
            distance: 23,
            speed: 40,
            mapEtaMins: 34,
            plannedDurationMins: 34,
            customPlannedStart: '',
            actualStart: '',
            actualReach: '',
            lat: 23.495,
            lng: 84.221,
          },
          {
            id: 'r8',
            type: 'stop',
            label: 'Sightseeing - Mirchiya Waterfall',
            plannedDurationMins: 60,
            customPlannedStart: '',
            actualStart: '',
            actualReach: '',
            lat: 23.495,
            lng: 84.221,
          },
          {
            id: 'r9',
            type: 'drive',
            from: 'Mirchiya Waterfall',
            to: 'North Koel River',
            fromLat: 23.495,
            fromLng: 84.221,
            distance: 40,
            speed: 40,
            mapEtaMins: 60,
            plannedDurationMins: 60,
            customPlannedStart: '',
            actualStart: '',
            actualReach: '',
            lat: 23.479,
            lng: 84.261,
          },
          {
            id: 'r10',
            type: 'stop',
            label: 'Sightseeing - North Koel River',
            plannedDurationMins: 15,
            customPlannedStart: '',
            actualStart: '',
            actualReach: '',
            lat: 23.479,
            lng: 84.261,
          },
          {
            id: 'r11',
            type: 'drive',
            from: 'North Koel River',
            to: 'Hotel (Netarhat)',
            fromLat: 23.479,
            fromLng: 84.261,
            distance: 23,
            speed: 30,
            mapEtaMins: 46,
            plannedDurationMins: 46,
            customPlannedStart: '',
            actualStart: '',
            actualReach: '17:55',
            lat: 23.4832,
            lng: 84.2678,
          },
        ],
      },
    ],
  }
}

export function normalizeTrip(trip) {
  const normalizedDays =
    Array.isArray(trip.days) && trip.days.length > 0
      ? trip.days.map((d) => ({
          ...d,
          rows: (d.rows || []).map((r) => ({
            ...r,
            fromLat: r.fromLat === undefined ? null : r.fromLat,
            fromLng: r.fromLng === undefined ? null : r.fromLng,
            mapEtaMins: r.mapEtaMins === undefined ? null : r.mapEtaMins,
            customPlannedStart: r.customPlannedStart === undefined ? '' : r.customPlannedStart,
          })),
        }))
      : [
          {
            id: 'day-1',
            title: 'Day 1',
            date: new Date().toISOString().split('T')[0],
            startTime: '06:00',
            rows: [createBlankRow('norm')],
          },
        ]

  const activeDayId =
    trip.activeDayId && normalizedDays.some((d) => d.id === trip.activeDayId)
      ? trip.activeDayId
      : normalizedDays[0].id

  return {
    ...trip,
    activeDayId,
    days: normalizedDays,
  }
}

function normalizeOptionalNumber(val, emptyVal) {
  if (val === '' || val === null || val === undefined) return emptyVal
  const num = Number(val)
  return Number.isNaN(num) ? String(val) : num
}

function canonicalizeRowForDiff(row) {
  const base = {
    id: String(row?.id || ''),
    type: row?.type || 'drive',
    customPlannedStart: row?.customPlannedStart || '',
    actualStart: row?.actualStart || '',
    actualReach: row?.actualReach || '',
    startStampGps: row?.startStampGps || '',
    reachStampGps: row?.reachStampGps || '',
    lat: normalizeOptionalNumber(row?.lat, null),
    lng: normalizeOptionalNumber(row?.lng, null),
  }

  if (base.type === 'drive') {
    return {
      ...base,
      from: row?.from || '',
      to: row?.to || '',
      fromLat: normalizeOptionalNumber(row?.fromLat, null),
      fromLng: normalizeOptionalNumber(row?.fromLng, null),
      distance: normalizeOptionalNumber(row?.distance, ''),
      speed: normalizeOptionalNumber(row?.speed, ''),
      mapEtaMins: normalizeOptionalNumber(row?.mapEtaMins, null),
    }
  }

  return {
    ...base,
    label: row?.label || '',
    plannedDurationMins: normalizeOptionalNumber(row?.plannedDurationMins, 0),
  }
}

/**
 * Canonical content fingerprint for comparing a working trip against its synced baseline.
 * Excludes volatile UI/sync fields (activeDayId, syncRev, updatedAt) so viewing days or
 * committing sync metadata never causes false dirty diffs.
 */
export function getTripContentFingerprint(trip) {
  if (!trip) return ''
  const norm = normalizeTrip(trip)
  return JSON.stringify({
    id: String(norm.id || ''),
    title: norm.title || 'My Road Trip',
    days: (norm.days || []).map((d) => ({
      id: String(d?.id || ''),
      title: d?.title || '',
      date: d?.date || '',
      startTime: d?.startTime || '06:00',
      rows: (d?.rows || []).map(canonicalizeRowForDiff),
    })),
  })
}

export function propagateDestinationToFollowingRows(rows, sourceRowIdx, placeName, lat, lng) {
  const nextRows = rows.map((r) => ({ ...r }))
  for (let i = sourceRowIdx + 1; i < nextRows.length; i++) {
    const nextRow = nextRows[i]
    if (nextRow.type === 'stop') {
      if (placeName) {
        const curLabel = (nextRow.label || '').trim()
        if (!curLabel || curLabel === 'Break / Sightseeing' || curLabel.startsWith('Sightseeing - ')) {
          nextRow.label = `Sightseeing - ${placeName}`
        } else if (curLabel.includes(' - ')) {
          const prefix = curLabel.split(' - ')[0]
          nextRow.label = `${prefix} - ${placeName}`
        }
      }
      if (lat !== undefined) nextRow.lat = lat
      if (lng !== undefined) nextRow.lng = lng
    } else if (nextRow.type === 'drive') {
      if (placeName !== undefined) nextRow.from = placeName
      if (lat !== undefined) nextRow.fromLat = lat
      if (lng !== undefined) nextRow.fromLng = lng
      break
    }
  }
  return nextRows
}

export function reverseTripData(srcTrip) {
  const now = Date.now()
  const reversedDays = [...srcTrip.days].reverse().map((day, dIdx) => {
    const reversedRows = [...day.rows].reverse().map((r, rIdx) => {
      if (r.type === 'drive') {
        return {
          ...r,
          id: `rev-${now}-${dIdx}-${rIdx}`,
          from: r.to,
          to: r.from,
          fromLat: r.lat,
          fromLng: r.lng,
          lat: r.fromLat,
          lng: r.fromLng,
          customPlannedStart: '',
          actualStart: '',
          actualReach: '',
          startStampGps: '',
          reachStampGps: '',
        }
      }
      return {
        ...r,
        id: `rev-${now}-${dIdx}-${rIdx}`,
        customPlannedStart: '',
        actualStart: '',
        actualReach: '',
        startStampGps: '',
        reachStampGps: '',
      }
    })

    return {
      ...day,
      id: `day-rev-${now}-${dIdx}`,
      title: `Return Day ${dIdx + 1}`,
      rows: reversedRows,
    }
  })

  return {
    id: `trip-${now}`,
    title: `${srcTrip.title} (Return)`,
    activeDayId: reversedDays[0].id,
    days: reversedDays,
  }
}

export function exportCsvContent(daysToExport) {
  const headers = [
    'Day',
    'Date',
    'Type',
    'From / Activity',
    'To',
    'Distance (km)',
    'Expected Avg Speed',
    'Planned Duration',
    'Planned Start',
    'Planned Reach',
    'Actual Start',
    'Actual Reach',
    'Actual Duration',
    'Lat',
    'Lng',
  ]
  const lines = [headers.join(',')]

  daysToExport.forEach((day) => {
    const sched = computeSchedule(day)
    sched.rows.forEach((r) => {
      const vals = [
        `"${(day.title || '').replace(/"/g, '""')}"`,
        day.date || '',
        r.type,
        `"${(r.type === 'drive' ? r.from : r.label || '').replace(/"/g, '""')}"`,
        `"${(r.type === 'drive' ? r.to : '').replace(/"/g, '""')}"`,
        r.type === 'drive' ? r.distance || 0 : '-',
        r.type === 'drive' ? r.speed || 0 : '-',
        formatDurationHMM(r.durMins),
        formatMinsTo12H(r.plannedStartMins),
        formatMinsTo12H(r.plannedReachMins),
        r.actualStart ? formatMinsTo12H(parseTimeToMins(r.actualStart)) : '-',
        r.actualReach ? formatMinsTo12H(parseTimeToMins(r.actualReach)) : '-',
        formatDurationHMM(r.actualDurationMins),
        r.lat != null ? r.lat : '',
        r.lng != null ? r.lng : '',
      ]
      lines.push(vals.join(','))
    })
  })

  return lines.join('\n')
}

export function parseCsvRows(csvText) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []
  const rows = []
  const now = Date.now()
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim())
    const type = (cols[2] || '').toLowerCase() === 'stop' ? 'stop' : 'drive'
    if (type === 'drive') {
      rows.push({
        id: `csv-${now}-${i}`,
        type: 'drive',
        from: cols[3] || '',
        to: cols[4] || '',
        fromLat: null,
        fromLng: null,
        distance: parseFloat(cols[5]) || '',
        speed: parseFloat(cols[6]) || '',
        mapEtaMins: null,
        plannedDurationMins: 0,
        customPlannedStart: '',
        actualStart: '',
        actualReach: '',
        lat: parseFloat(cols[13]) || null,
        lng: parseFloat(cols[14]) || null,
      })
    } else {
      rows.push({
        id: `csv-${now}-${i}`,
        type: 'stop',
        label: cols[3] || 'Stop',
        plannedDurationMins: parseHMMToMins(cols[7]) || 30,
        customPlannedStart: '',
        actualStart: '',
        actualReach: '',
        lat: parseFloat(cols[13]) || null,
        lng: parseFloat(cols[14]) || null,
      })
    }
  }
  return rows
}

export function buildSummaryText(trip, day) {
  const sched = computeSchedule(day)
  const datePart = day.date ? ` (${day.date})` : ''
  const lines = [`🚗 *${trip.title} — ${day.title}*${datePart}`]

  sched.rows.forEach((r, idx) => {
    const planStart = formatMinsTo12H(r.plannedStartMins)
    const planReach = formatMinsTo12H(r.plannedReachMins)
    const actStartMins = parseTimeToMins(r.actualStart)
    const actReachMins = parseTimeToMins(r.actualReach)

    if (r.type === 'drive') {
      let line = `${idx + 1}. ${r.from || '?'} → ${r.to || '?'} (${r.distance || 0} km) | Plan: \`${planStart} – ${planReach}\``
      if (actStartMins !== null || actReachMins !== null) {
        const actStart = actStartMins !== null ? formatMinsTo12H(actStartMins) : '--:--'
        const actReach = actReachMins !== null ? formatMinsTo12H(actReachMins) : '--:--'
        line += ` | Act: \`${actStart} – ${actReach}\``
      }
      lines.push(line)
    } else {
      let line = `${idx + 1}. ☕ ${r.label || 'Stop'} (${formatDurationHMM(r.durMins)}) | Entry: \`${planStart}\` • Exit: \`${planReach}\``
      if (actStartMins !== null || actReachMins !== null) {
        const actEntry = actStartMins !== null ? formatMinsTo12H(actStartMins) : '--:--'
        const actExit = actReachMins !== null ? formatMinsTo12H(actReachMins) : '--:--'
        line += ` | Act Entry: \`${actEntry}\` • Exit: \`${actExit}\``
      }
      lines.push(line)
    }
  })

  return lines.join('\n')
}

function isGenericDayLabel(title) {
  return !title || /^Day\s+\d+$/i.test(String(title).trim())
}

function isRowBlank(r) {
  if (!r) return true
  if (r.type === 'drive') {
    return (
      !r.from &&
      !r.to &&
      !r.distance &&
      !r.actualStart &&
      !r.actualReach &&
      r.lat == null &&
      r.fromLat == null
    )
  }
  return !r.label && !r.actualStart && !r.actualReach && r.lat == null
}

function mergeRowData(localRow, remoteRow) {
  if (!localRow) return { ...remoteRow }
  if (!remoteRow) return { ...localRow }
  if (localRow.type !== remoteRow.type) {
    return isRowBlank(localRow) ? { ...remoteRow } : { ...localRow }
  }

  const merged = {
    ...remoteRow,
    ...localRow,
  }

  // Prefer non-empty strings/numbers from either side (local wins if both set).
  const stringFields = ['from', 'to', 'label', 'customPlannedStart', 'actualStart', 'actualReach', 'startStampGps', 'reachStampGps']
  for (const field of stringFields) {
    merged[field] = localRow[field] || remoteRow[field] || ''
  }

  const numOrNullFields = ['fromLat', 'fromLng', 'lat', 'lng', 'mapEtaMins']
  for (const field of numOrNullFields) {
    merged[field] = localRow[field] ?? remoteRow[field] ?? null
  }

  if (localRow.type === 'drive') {
    merged.distance =
      localRow.distance !== '' && localRow.distance != null
        ? localRow.distance
        : remoteRow.distance ?? ''
    merged.speed =
      localRow.speed !== '' && localRow.speed != null
        ? localRow.speed
        : remoteRow.speed ?? ''
  } else {
    merged.plannedDurationMins = localRow.plannedDurationMins || remoteRow.plannedDurationMins || 0
  }

  return merged
}

function mergeDayData(localDay, remoteDay) {
  const remoteRows = remoteDay.rows || []
  const localRows = localDay.rows || []
  const localById = new Map(localRows.map((r) => [r.id, r]))
  const remoteIds = new Set(remoteRows.map((r) => r.id))

  const mergedRemote = remoteRows.map((rr) =>
    localById.has(rr.id) ? mergeRowData(localById.get(rr.id), rr) : { ...rr }
  )
  const localOnly = localRows.filter((lr) => !remoteIds.has(lr.id) && !isRowBlank(lr))
  const combinedRows = [...mergedRemote, ...localOnly]

  return {
    ...remoteDay,
    ...localDay,
    title:
      isGenericDayLabel(localDay.title) && !isGenericDayLabel(remoteDay.title)
        ? remoteDay.title
        : localDay.title || remoteDay.title,
    date: localDay.date || remoteDay.date || '',
    startTime:
      localDay.startTime && localDay.startTime !== '06:00'
        ? localDay.startTime
        : remoteDay.startTime || localDay.startTime || '06:00',
    rows: combinedRows.length > 0 ? combinedRows : remoteRows,
  }
}

/**
 * Merge local and remote versions of the same trip into one unified trip,
 * preserving days, stops, coordinates, and actual timestamps from both devices.
 */
export function mergeTrips(localTrip, remoteTrip) {
  if (!localTrip) return normalizeTrip(remoteTrip)
  if (!remoteTrip) return normalizeTrip(localTrip)

  const localDays = localTrip.days || []
  const remoteDays = remoteTrip.days || []
  const localById = new Map(localDays.map((d) => [d.id, d]))
  const remoteIds = new Set(remoteDays.map((d) => d.id))

  const mergedRemoteDays = remoteDays.map((rd) =>
    localById.has(rd.id) ? mergeDayData(localById.get(rd.id), rd) : { ...rd }
  )
  const localOnlyDays = localDays.filter((ld) => !remoteIds.has(ld.id))
  const days = [...mergedRemoteDays, ...localOnlyDays]

  const mergedTitle =
    localTrip.title && localTrip.title !== 'My Road Trip'
      ? localTrip.title
      : remoteTrip.title || localTrip.title || 'My Road Trip'

  return normalizeTrip({
    id: remoteTrip.id || localTrip.id,
    title: mergedTitle,
    activeDayId: localTrip.activeDayId || remoteTrip.activeDayId || days[0]?.id,
    days,
  })
}
