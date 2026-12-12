import { onAuthStateChanged } from 'firebase/auth'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AddEventButtons from './components/AddEventButtons'
import {
  ConfirmModal,
  ExportModal,
  GmapsSettingsModal,
  GpsPermissionModal,
  TripLibraryModal,
} from './components/AppModals'
import DriveModeView from './components/DriveModeView'
import GpsModal from './components/GpsModal'
import GpsTelemetryBar from './components/GpsTelemetryBar'
import HeaderBar from './components/HeaderBar'
import MobileCardsView from './components/MobileCardsView'
import PwaInstallPrompt from './components/PwaInstallPrompt'
import SignedOutLanding from './components/SignedOutLanding'
import SpreadsheetView from './components/SpreadsheetView'
import SyncConflictModal from './components/SyncConflictModal'
import ToastContainer from './components/ToastContainer'
import TripMetaSection from './components/TripMetaSection'
import TripsLandingPage from './components/TripsLandingPage'
import { auth } from './firebase'
import { usePwaAutoUpdate } from './hooks/usePwaAutoUpdate'
import { usePwaInstall } from './hooks/usePwaInstall'
import {
  computeSyncDiffFromBaseline,
  haveSameIdLists,
  loadSyncBaseline,
  saveSyncBaseline,
} from './services/baselineStore'
import {
  checkCloudConflictsForDirty,
  commitCloudTripChanges,
  fetchCloudTrips,
  signInWithGoogle,
  signOutCloud,
} from './services/cloudSync'
import {
  buildGoogleMapsDayUrl,
  buildGoogleMapsLegUrl,
  fetchOsrmLegRoute,
  fetchOsrmLiveRemaining,
} from './services/geoRouting'
import {
  computeSchedule,
  formatDurationHMM,
  formatMinsTo12H,
  formatMinsTo24H,
  getCurrentTime24H,
  getEffectiveGeofenceRadius,
  haversineMeters,
  parseTimeToMins,
} from './utils/timeSchedule'
import {
  buildSummaryText,
  createBlankRow,
  createSampleTrip,
  exportCsvContent,
  GMAPS_KEY_STORAGE,
  mergeTrips,
  normalizeTrip,
  parseCsvRows,
  propagateDestinationToFollowingRows,
  reverseTripData,
} from './utils/tripModel'

function getUserTripsKey(uid) {
  return `routepulse_trips_v4_${uid}`
}

function toUrlTripSlug(tripId) {
  if (!tripId) return ''
  const str = String(tripId)
  return str.startsWith('trip-') ? str.slice(5) : str
}

function findTripByRouteSlug(trips, slug) {
  if (!slug || !Array.isArray(trips)) return null
  return (
    trips.find(
      (t) => t.id === slug || t.id === `trip-${slug}` || toUrlTripSlug(t.id) === slug
    ) || null
  )
}

function parseRouteFromPath(
  pathname = typeof window !== 'undefined' ? window.location.pathname : '/'
) {
  const match = pathname.match(/^\/(?:trip\/)?([^/.]+?)(?:\/(drive|sheet))?\/?$/)
  if (!match || match[1].startsWith('__') || match[1] === 'assets') {
    return { pageView: 'home', tripSlug: null, mode: null }
  }
  return {
    pageView: 'editor',
    tripSlug: decodeURIComponent(match[1]),
    mode: match[2] || 'cards',
  }
}

function buildRoutePath(nextPageView, tripId, viewMode = 'cards') {
  if (nextPageView !== 'editor' || !tripId) return '/'
  const slug = encodeURIComponent(toUrlTripSlug(tripId))
  if (viewMode === 'drive') return `/${slug}/drive`
  if (viewMode === 'sheet') return `/${slug}/sheet`
  return `/${slug}`
}

function syncBrowserUrl(nextPageView, tripId, viewMode = 'cards', { replace = false } = {}) {
  if (typeof window === 'undefined' || !window.history) return
  const targetPath = buildRoutePath(nextPageView, tripId, viewMode)
  if (window.location.pathname === targetPath) return
  const state = { pageView: nextPageView, tripSlug: toUrlTripSlug(tripId) || null, viewMode }
  if (replace) {
    window.history.replaceState(state, '', targetPath)
  } else {
    window.history.pushState(state, '', targetPath)
  }
}

function getUserSyncKey(uid) {
  return `routepulse_sync_meta_v1_${uid}`
}

function createEmptyAppState() {
  return {
    trips: [],
    activeTripId: null,
    viewMode: 'cards',
    autoGeofence: true,
    geofenceRadiusMeters: 250,
  }
}

function loadUserSyncMeta(uid) {
  if (!uid) return { dirtyTripIds: [], deletedTripIds: [], syncedVersions: {} }
  try {
    const raw = localStorage.getItem(getUserSyncKey(uid))
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        dirtyTripIds: Array.isArray(parsed.dirtyTripIds) ? parsed.dirtyTripIds : [],
        deletedTripIds: Array.isArray(parsed.deletedTripIds) ? parsed.deletedTripIds : [],
        syncedVersions:
          parsed.syncedVersions && typeof parsed.syncedVersions === 'object'
            ? parsed.syncedVersions
            : {},
      }
    }
  } catch {
    // Ignore parse errors.
  }
  return { dirtyTripIds: [], deletedTripIds: [], syncedVersions: {} }
}

function loadUserAppState(uid) {
  if (!uid) return createEmptyAppState()
  try {
    const raw = localStorage.getItem(getUserTripsKey(uid))
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed.trips)) {
        const trips = parsed.trips.map(normalizeTrip)
        return {
          trips,
          activeTripId:
            parsed.activeTripId && trips.some((t) => t.id === parsed.activeTripId)
              ? parsed.activeTripId
              : trips[0]?.id || null,
          viewMode: parsed.viewMode || 'cards',
          autoGeofence: parsed.autoGeofence !== undefined ? parsed.autoGeofence : true,
          geofenceRadiusMeters: parsed.geofenceRadiusMeters || 250,
        }
      }
    }
  } catch (e) {
    console.warn('Could not load saved state:', e)
  }
  return createEmptyAppState()
}

function detectInitialGpsPermission() {
  if (typeof window === 'undefined' || !navigator?.geolocation) return 'unsupported'
  if (!window.isSecureContext) return 'insecure'
  return 'checking'
}

export default function App() {
  const [appState, setAppState] = useState(createEmptyAppState)
  const [syncMeta, setSyncMeta] = useState({
    dirtyTripIds: [],
    deletedTripIds: [],
    syncedVersions: {},
  })
  const [syncConflicts, setSyncConflicts] = useState([])
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false)
  const [authUser, setAuthUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [pageView, setPageView] = useState(() => parseRouteFromPath().pageView)
  const [syncStatus, setSyncStatus] = useState('idle')
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('routepulse_theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const [gmapsApiKey, setGmapsApiKey] = useState(
    () => localStorage.getItem(GMAPS_KEY_STORAGE) || ''
  )
  const [toasts, setToasts] = useState([])
  const [gpsState, setGpsState] = useState({
    isTracking: false,
    isSimulating: false,
    lastLat: null,
    lastLng: null,
    lastSpeedKmh: null,
    lastAccuracy: null,
  })
  const [gpsPermission, setGpsPermission] = useState(() => detectInitialGpsPermission())
  const [isGpsHelpOpen, setIsGpsHelpOpen] = useState(false)
  const [liveRoadState, setLiveRoadState] = useState({
    wpKey: null,
    distText: '-- km',
    etaText: '',
    distanceMeters: null,
    etaMins: null,
    loading: false,
  })
  const [nowMins, setNowMins] = useState(() => {
    const d = new Date()
    return d.getHours() * 60 + d.getMinutes()
  })

  const [gpsModalState, setGpsModalState] = useState({
    isOpen: false,
    rowId: null,
    field: 'to',
  })
  const [isTripLibraryOpen, setIsTripLibraryOpen] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [isGmapsSettingsOpen, setIsGmapsSettingsOpen] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [baselineState, setBaselineState] = useState({
    uid: null,
    hasBaseline: false,
    tripsById: {},
  })

  const appStateRef = useRef(appState)
  const syncMetaRef = useRef(syncMeta)
  const baselineStateRef = useRef(baselineState)
  const gpsStateRef = useRef(gpsState)
  const watchIdRef = useRef(null)
  const simTimerRef = useRef(null)
  const simProgressRef = useRef(0)
  const lastGpsFixRef = useRef(null)
  const autoPromptedGpsRef = useRef(false)
  const enteredDriveByPushRef = useRef(false)
  const driveAutoGpsRef = useRef(false)
  const roadFetchRef = useRef({ wpKey: null, time: 0, lat: null, lng: null, seq: 0 })
  const loadedUidRef = useRef(null)

  useEffect(() => {
    appStateRef.current = appState
    if (!authUser?.uid) return
    try {
      localStorage.setItem(getUserTripsKey(authUser.uid), JSON.stringify(appState))
    } catch (e) {
      console.warn('Failed to save to localStorage:', e)
    }
  }, [appState, authUser])

  useEffect(() => {
    syncMetaRef.current = syncMeta
    if (!authUser?.uid) return
    try {
      localStorage.setItem(getUserSyncKey(authUser.uid), JSON.stringify(syncMeta))
    } catch {
      // Ignore storage errors.
    }
  }, [syncMeta, authUser])

  useEffect(() => {
    gpsStateRef.current = gpsState
  }, [gpsState])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem('routepulse_theme', theme)
    } catch {
      // Ignore storage errors.
    }
  }, [theme])

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3600)
  }, [])

  const { appVersion, checkingUpdate, checkForUpdate } = usePwaAutoUpdate(showToast)
  const pwaInstall = usePwaInstall({ onToast: showToast })

  const commitBaseline = useCallback((uid, nextTripsById, nextSyncedVersions = {}) => {
    if (!uid) return
    const nextState = { uid, hasBaseline: true, tripsById: nextTripsById }
    baselineStateRef.current = nextState
    setBaselineState(nextState)
    void saveSyncBaseline(uid, nextTripsById, nextSyncedVersions)
  }, [])

  useEffect(() => {
    if (!authUser?.uid || !baselineState.hasBaseline || baselineState.uid !== authUser.uid) {
      return
    }
    const { dirtyTripIds, deletedTripIds } = computeSyncDiffFromBaseline(
      appState.trips,
      baselineState.tripsById
    )
    const cur = syncMetaRef.current
    if (
      haveSameIdLists(cur.dirtyTripIds, dirtyTripIds) &&
      haveSameIdLists(cur.deletedTripIds, deletedTripIds)
    ) {
      return
    }
    const nextMeta = { ...cur, dirtyTripIds, deletedTripIds }
    syncMetaRef.current = nextMeta
    setSyncMeta(nextMeta)
  }, [authUser, appState.trips, baselineState])

  const markTripDirty = useCallback((tripId) => {
    if (!tripId) return
    setSyncMeta((prev) => ({
      ...prev,
      dirtyTripIds: prev.dirtyTripIds.includes(tripId)
        ? prev.dirtyTripIds
        : [...prev.dirtyTripIds, tripId],
      deletedTripIds: prev.deletedTripIds.filter((id) => id !== tripId),
    }))
  }, [])

  const markTripDeleted = useCallback((tripId) => {
    if (!tripId) return
    setSyncMeta((prev) => ({
      ...prev,
      dirtyTripIds: prev.dirtyTripIds.filter((id) => id !== tripId),
      deletedTripIds: prev.deletedTripIds.includes(tripId)
        ? prev.deletedTripIds
        : [...prev.deletedTripIds, tripId],
    }))
  }, [])

  const pullCloudTrips = useCallback(
    async (uid, { silent = false } = {}) => {
      if (!uid) return
      setSyncStatus('loading')
      try {
        const cloudItems = await fetchCloudTrips(uid)
        const current = appStateRef.current
        const meta = syncMetaRef.current
        const dirtySet = new Set(meta.dirtyTripIds)
        const deletedSet = new Set(meta.deletedTripIds)
        const syncedVersions = meta.syncedVersions || {}

        const localById = new Map(current.trips.map((t) => [t.id, t]))
        const cloudIds = new Set(cloudItems.map((item) => item.trip.id))
        const nextSyncedVersions = { ...syncedVersions }
        const detectedConflicts = []
        const mergedCloud = []
        let fastForwardedCount = 0

        const prevBaseline =
          baselineStateRef.current.uid === uid ? baselineStateRef.current.tripsById : {}
        const nextBaseline = { ...prevBaseline }

        for (const item of cloudItems) {
          const { trip: cloudTrip, syncRev, updatedAtMs } = item
          const id = cloudTrip.id
          const isDirty = dirtySet.has(id)
          const isDeleted = deletedSet.has(id)
          const baseRev = syncedVersions[id] || null

          if (!isDirty && !isDeleted) {
            if (baseRev !== syncRev) fastForwardedCount++
            nextSyncedVersions[id] = syncRev
            nextBaseline[id] = cloudTrip
            mergedCloud.push(cloudTrip)
          } else {
            // Backfill baseline if missing when remote hasn't changed since baseRev.
            if (!nextBaseline[id] && baseRev === syncRev) {
              nextBaseline[id] = cloudTrip
            }
            // Local has outgoing edits/delete: only conflict if remote also changed since baseRev.
            if (baseRev !== syncRev) {
              detectedConflicts.push({
                tripId: id,
                kind: isDeleted ? 'deleted-locally-modified-remotely' : 'modified-both',
                isLocalDeleted: isDeleted,
                localTrip: isDeleted ? null : localById.get(id) || null,
                remoteTrip: cloudTrip,
                remoteSyncRev: syncRev,
                remoteUpdatedAtMs: updatedAtMs,
              })
            }
            if (!isDeleted && localById.has(id)) {
              mergedCloud.push(localById.get(id))
            }
          }
        }

        // Check for trips edited locally whose remote doc was deleted by another device.
        const localOnly = current.trips.filter((lt) => !cloudIds.has(lt.id))
        for (const lt of localOnly) {
          if (syncedVersions[lt.id]) {
            detectedConflicts.push({
              tripId: lt.id,
              kind: 'deleted-remotely',
              isLocalDeleted: false,
              localTrip: lt,
              remoteTrip: null,
              remoteSyncRev: null,
              remoteUpdatedAtMs: 0,
            })
          }
        }

        const nextTrips = [...localOnly, ...mergedCloud]

        setSyncMeta((prev) => ({
          ...prev,
          dirtyTripIds: Array.from(
            new Set([...prev.dirtyTripIds, ...localOnly.map((t) => t.id)])
          ),
          syncedVersions: nextSyncedVersions,
        }))
        commitBaseline(uid, nextBaseline, nextSyncedVersions)

        setSyncConflicts(detectedConflicts)

        const currentRoute = parseRouteFromPath()
        const matchedRouteTrip = findTripByRouteSlug(nextTrips, currentRoute.tripSlug)

        setAppState((prev) => ({
          ...prev,
          trips: nextTrips,
          activeTripId: matchedRouteTrip
            ? matchedRouteTrip.id
            : nextTrips.some((t) => t.id === prev.activeTripId)
              ? prev.activeTripId
              : nextTrips[0]?.id || null,
          viewMode:
            matchedRouteTrip && currentRoute.mode ? currentRoute.mode : prev.viewMode,
        }))

        if (currentRoute.pageView === 'editor' && currentRoute.tripSlug && !matchedRouteTrip) {
          setPageView('home')
          syncBrowserUrl('home', null, 'cards', { replace: true })
        }

        if (detectedConflicts.length > 0) {
          showToast(
            `⇄ ${detectedConflicts.length} sync conflict${detectedConflicts.length === 1 ? '' : 's'} detected! Review incoming vs outgoing changes.`,
            'error'
          )
          if (!silent) {
            setIsSyncModalOpen(true)
          }
        } else if (!silent) {
          showToast(
            cloudItems.length > 0
              ? fastForwardedCount > 0
                ? `Pulled ${fastForwardedCount} updated trip(s) from Firebase`
                : `All ${cloudItems.length} trip(s) up to date`
              : 'No saved trips in Firebase yet.',
            cloudItems.length > 0 ? 'success' : 'info'
          )
        }
      } catch (err) {
        const msg = err?.message || 'Failed to load from Firebase'
        showToast(msg, 'error')
      } finally {
        setSyncStatus('idle')
      }
    },
    [commitBaseline, showToast]
  )

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user)
      setAuthLoading(false)
      if (user && loadedUidRef.current !== user.uid) {
        loadedUidRef.current = user.uid
        const route = parseRouteFromPath()
        const userState = loadUserAppState(user.uid)
        const matchedRouteTrip =
          route.pageView === 'editor'
            ? findTripByRouteSlug(userState.trips, route.tripSlug)
            : null
        const resolvedState = matchedRouteTrip
          ? {
            ...userState,
            activeTripId: matchedRouteTrip.id,
            viewMode: route.mode || 'cards',
          }
          : {
            ...userState,
            viewMode: userState.viewMode === 'drive' ? 'cards' : userState.viewMode,
          }
        const userSync = loadUserSyncMeta(user.uid)
        const emptyBaseline = { uid: user.uid, hasBaseline: false, tripsById: {} }
        baselineStateRef.current = emptyBaseline
        setBaselineState(emptyBaseline)
        appStateRef.current = resolvedState
        syncMetaRef.current = userSync
        setAppState(resolvedState)
        setSyncMeta(userSync)
        setSyncConflicts([])
        setIsSyncModalOpen(false)
        setPageView(matchedRouteTrip ? 'editor' : 'home')
        void (async () => {
          const loadedBaseline = await loadSyncBaseline(user.uid)
          if (loadedUidRef.current !== user.uid) return
          if (loadedBaseline) {
            const nextBaselineState = {
              uid: user.uid,
              hasBaseline: true,
              tripsById: loadedBaseline.tripsById,
            }
            baselineStateRef.current = nextBaselineState
            setBaselineState(nextBaselineState)
          }
          await pullCloudTrips(user.uid, { silent: true })
        })()
      } else if (!user) {
        loadedUidRef.current = null
        const empty = createEmptyAppState()
        const emptySync = { dirtyTripIds: [], deletedTripIds: [], syncedVersions: {} }
        const emptyBaseline = { uid: null, hasBaseline: false, tripsById: {} }
        baselineStateRef.current = emptyBaseline
        setBaselineState(emptyBaseline)
        appStateRef.current = empty
        syncMetaRef.current = emptySync
        setAppState(empty)
        setSyncMeta(emptySync)
        setSyncConflicts([])
        setIsSyncModalOpen(false)
        setPageView('home')
        syncBrowserUrl('home', null, 'cards', { replace: true })
      }
    })
    return () => unsub()
  }, [pullCloudTrips])

  const activeTrip = useMemo(
    () => appState.trips.find((t) => t.id === appState.activeTripId) || appState.trips[0] || null,
    [appState.trips, appState.activeTripId]
  )

  const activeDay = useMemo(
    () =>
      activeTrip
        ? activeTrip.days.find((d) => d.id === activeTrip.activeDayId) || activeTrip.days[0]
        : null,
    [activeTrip]
  )

  const isDriveMode = Boolean(
    authUser && pageView === 'editor' && activeTrip && activeDay && appState.viewMode === 'drive'
  )

  const schedule = useMemo(
    () => (activeDay ? computeSchedule(activeDay) : computeSchedule({ startTime: '06:00', rows: [] })),
    [activeDay]
  )

  const updateActiveTrip = useCallback(
    (updater) => {
      const targetId = appStateRef.current.activeTripId || appStateRef.current.trips[0]?.id
      setAppState((prev) => ({
        ...prev,
        trips: prev.trips.map((t) => {
          if (t.id !== (prev.activeTripId || prev.trips[0]?.id)) return t
          return updater(t)
        }),
      }))
      markTripDirty(targetId)
    },
    [markTripDirty]
  )

  const updateActiveDay = useCallback(
    (updater) => {
      updateActiveTrip((trip) => {
        const targetDayId = trip.activeDayId || trip.days[0]?.id
        return {
          ...trip,
          days: trip.days.map((d) => (d.id === targetDayId ? updater(d) : d)),
        }
      })
    },
    [updateActiveTrip]
  )

  const stopSimulatedDrive = useCallback(() => {
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current)
      simTimerRef.current = null
    }
    simProgressRef.current = 0
    setGpsState((prev) => (prev.isSimulating ? { ...prev, isSimulating: false } : prev))
  }, [])

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      if (simTimerRef.current) {
        clearInterval(simTimerRef.current)
      }
    }
  }, [])

  const stampNow = useCallback(
    (rowId, field) => {
      const nowStr = getCurrentTime24H()
      const { lastLat, lastLng } = gpsStateRef.current
      let toastName = 'Stop'

      updateActiveDay((day) => {
        const idx = day.rows.findIndex((r) => r.id === rowId)
        if (idx < 0) return day

        const nextRows = day.rows.map((r) => ({ ...r }))
        const row = nextRows[idx]
        row[field] = nowStr

        if (lastLat !== null && lastLng !== null) {
          const gpsStr = `${lastLat.toFixed(5)}, ${lastLng.toFixed(5)}`
          if (field === 'actualStart') row.startStampGps = gpsStr
          if (field === 'actualReach') row.reachStampGps = gpsStr
        }

        if (field === 'actualReach' && idx + 1 < nextRows.length && !nextRows[idx + 1].actualStart) {
          nextRows[idx + 1].actualStart = nowStr
        }

        toastName =
          row.type === 'drive'
            ? `${row.from || 'Origin'} → ${row.to || 'Destination'}`
            : row.label || 'Stop'

        return { ...day, rows: nextRows }
      })

      showToast(
        `${field === 'actualStart' ? 'Departed' : 'Arrived'}: ${toastName} at ${formatMinsTo12H(parseTimeToMins(nowStr))}`,
        'success'
      )
    },
    [updateActiveDay, showToast]
  )

  const getNextPendingWaypointFromState = useCallback((stateSnapshot) => {
    const trip =
      stateSnapshot.trips.find((t) => t.id === stateSnapshot.activeTripId) || stateSnapshot.trips[0]
    if (!trip) return null
    const day = trip.days.find((d) => d.id === trip.activeDayId) || trip.days[0]
    if (!day) return null
    return (
      day.rows.find(
        (r) => r.type === 'drive' && !r.actualReach && r.lat != null && r.lng != null
      ) || null
    )
  }, [])

  const refreshLiveRoadDistance = useCallback(
    async (lat, lng, wp, { force = false, markLoading = true } = {}) => {
      if (lat == null || lng == null || !wp) return
      const wpKey = `${wp.id}:${wp.lat},${wp.lng}`
      const now = Date.now()
      const prev = roadFetchRef.current

      if (
        !force &&
        prev.wpKey === wpKey &&
        now - prev.time < 30000 &&
        prev.lat != null &&
        haversineMeters(lat, lng, prev.lat, prev.lng) < 250
      ) {
        return
      }

      const seq = prev.seq + 1
      roadFetchRef.current = { wpKey, time: now, lat, lng, seq }
      if (markLoading && (force || prev.wpKey !== wpKey)) {
        setLiveRoadState((s) => ({ ...s, wpKey, loading: true }))
      }

      const res = await fetchOsrmLiveRemaining(lat, lng, wp.lat, wp.lng)
      if (roadFetchRef.current.seq !== seq) return

      const rawDist =
        res.distanceMeters < 1000
          ? `${Math.round(res.distanceMeters)} m`
          : `${(res.distanceMeters / 1000).toFixed(2)} km`

      setLiveRoadState({
        wpKey,
        distText: res.estimated ? `~${rawDist}` : rawDist,
        etaText: formatDurationHMM(res.etaMins),
        distanceMeters: res.distanceMeters,
        etaMins: res.etaMins,
        loading: false,
      })
    },
    []
  )

  const processGpsPosition = useCallback(
    (lat, lng, speedMps = null, accuracy = null, timestampMs = Date.now()) => {
      let speedKmh = null
      if (speedMps !== null && !Number.isNaN(speedMps)) {
        speedKmh = Math.max(0, speedMps * 3.6)
      } else if (lastGpsFixRef.current) {
        const dtSec = (timestampMs - lastGpsFixRef.current.time) / 1000
        if (dtSec >= 1.5 && dtSec <= 30) {
          const movedM = haversineMeters(
            lastGpsFixRef.current.lat,
            lastGpsFixRef.current.lng,
            lat,
            lng
          )
          if (movedM >= 8 && (accuracy == null || accuracy <= 50)) {
            speedKmh = Math.min(220, (movedM / dtSec) * 3.6)
          } else if (movedM < 5 && (accuracy == null || accuracy <= 30)) {
            speedKmh = 0
          }
        }
      }
      lastGpsFixRef.current = { lat, lng, time: timestampMs || Date.now() }

      setGpsState((prev) => ({
        ...prev,
        lastLat: lat,
        lastLng: lng,
        lastSpeedKmh: speedKmh !== null ? speedKmh : prev.lastSpeedKmh,
        lastAccuracy: accuracy,
      }))

      const curState = appStateRef.current
      const nextWp = getNextPendingWaypointFromState(curState)
      if (!nextWp) return

      refreshLiveRoadDistance(lat, lng, nextWp)

      const effectiveRadiusMeters = getEffectiveGeofenceRadius(
        curState.geofenceRadiusMeters,
        accuracy
      )
      const distMeters = haversineMeters(lat, lng, nextWp.lat, nextWp.lng)

      if (curState.autoGeofence && distMeters <= effectiveRadiusMeters) {
        const wpName =
          nextWp.type === 'drive' ? nextWp.to || 'Destination' : nextWp.label || 'Stop'
        stampNow(nextWp.id, 'actualReach')
        showToast(
          `🎯 Auto-Arrived at ${wpName} (within ${effectiveRadiusMeters}m)!`,
          'success'
        )
      }
    },
    [getNextPendingWaypointFromState, refreshLiveRoadDistance, stampNow, showToast]
  )

  const nextPendingWp = useMemo(
    () =>
      activeDay?.rows?.find(
        (r) => r.type === 'drive' && !r.actualReach && r.lat != null && r.lng != null
      ) || null,
    [activeDay]
  )

  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date()
      setNowMins(d.getHours() * 60 + d.getMinutes())
    }, 15000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (gpsState.lastLat === null || gpsState.lastLng === null || !nextPendingWp) return
    const wpKey = `${nextPendingWp.id}:${nextPendingWp.lat},${nextPendingWp.lng}`
    if (roadFetchRef.current.wpKey !== wpKey) {
      void refreshLiveRoadDistance(gpsState.lastLat, gpsState.lastLng, nextPendingWp, {
        force: true,
        markLoading: false,
      })
    }
  }, [gpsState.lastLat, gpsState.lastLng, nextPendingWp, refreshLiveRoadDistance])

  const nextWaypointInfo = useMemo(() => {
    if (gpsState.lastLat === null || gpsState.lastLng === null) {
      return {
        name: '--',
        airDistText: '-- km',
        roadDistText: '-- km',
        roadEtaText: '',
        roadLoading: false,
        canRefreshRoad: false,
      }
    }
    if (!nextPendingWp) {
      return {
        name: 'All pinned stops reached',
        airDistText: '0.0 km',
        roadDistText: '0.0 km',
        roadEtaText: '',
        roadLoading: false,
        canRefreshRoad: false,
      }
    }
    const name =
      nextPendingWp.type === 'drive' ? nextPendingWp.to || 'Destination' : nextPendingWp.label || 'Stop'
    const distMeters = haversineMeters(
      gpsState.lastLat,
      gpsState.lastLng,
      nextPendingWp.lat,
      nextPendingWp.lng
    )
    const airDistText =
      distMeters < 1000 ? `${Math.round(distMeters)} m` : `${(distMeters / 1000).toFixed(2)} km`
    const wpKey = `${nextPendingWp.id}:${nextPendingWp.lat},${nextPendingWp.lng}`
    const hasRoadMatch = liveRoadState.wpKey === wpKey

    return {
      name,
      airDistText,
      roadDistText: hasRoadMatch ? liveRoadState.distText : '...',
      roadEtaText: hasRoadMatch ? liveRoadState.etaText : '',
      roadLoading: hasRoadMatch && liveRoadState.loading,
      canRefreshRoad: true,
    }
  }, [gpsState.lastLat, gpsState.lastLng, nextPendingWp, liveRoadState])

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !navigator?.geolocation ||
      !window.isSecureContext
    ) {
      return undefined
    }

    let cancelled = false
    let permStatus = null

    function handlePermChange() {
      if (!cancelled && permStatus) {
        setGpsPermission(permStatus.state)
      }
    }

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (cancelled) return
          permStatus = status
          setGpsPermission(status.state)
          status.addEventListener?.('change', handlePermChange)
        })
        .catch(() => {
          if (!cancelled) setGpsPermission('prompt')
        })
    } else {
      const fallbackTimer = setTimeout(() => {
        if (!cancelled) setGpsPermission('prompt')
      }, 0)
      return () => {
        cancelled = true
        clearTimeout(fallbackTimer)
      }
    }

    return () => {
      cancelled = true
      permStatus?.removeEventListener?.('change', handlePermChange)
    }
  }, [])

  // Proactively ask for GPS permission once when a trip view opens so speed & geofencing are ready.
  useEffect(() => {
    if (!authUser || pageView !== 'editor' || !activeTrip) return undefined
    if (gpsPermission !== 'prompt' || autoPromptedGpsRef.current) return undefined
    if (typeof window === 'undefined' || !navigator?.geolocation || !window.isSecureContext) {
      return undefined
    }

    autoPromptedGpsRef.current = true
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsPermission('granted')
        processGpsPosition(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.speed,
          pos.coords.accuracy,
          pos.timestamp
        )
      },
      (err) => {
        if (err.code === 1) {
          setGpsPermission('denied')
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    )

    return undefined
  }, [authUser, pageView, activeTrip, gpsPermission, processGpsPosition])

  const startLiveGpsTracking = useCallback(() => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGpsPermission('insecure')
      setIsGpsHelpOpen(true)
      showToast('GPS requires HTTPS (open https://startmytrip.web.app or localhost).', 'error')
      return
    }

    if (!navigator.geolocation) {
      setGpsPermission('unsupported')
      setIsGpsHelpOpen(true)
      showToast('Geolocation API is not supported on this device/browser.', 'error')
      return
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }

    stopSimulatedDrive()
    setIsGpsHelpOpen(false)
    let announcedStart = false

    setGpsState((prev) => ({ ...prev, isTracking: true }))
    showToast('Requesting live GPS location & speed...', 'info')

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsPermission('granted')
        if (!announcedStart) {
          announcedStart = true
          showToast('Live GPS active — speed & geofencing enabled!', 'success')
        }
        processGpsPosition(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.speed,
          pos.coords.accuracy,
          pos.timestamp
        )
      },
      (err) => {
        if (err.code === 1) {
          if (watchIdRef.current !== null && navigator.geolocation) {
            navigator.geolocation.clearWatch(watchIdRef.current)
          }
          watchIdRef.current = null
          setGpsState((prev) => ({ ...prev, isTracking: false }))
          setGpsPermission('denied')
          setIsGpsHelpOpen(true)
          showToast('GPS permission denied — allow Location access for speed & geofencing.', 'error')
          return
        }
        showToast(`GPS signal warning: ${err.message}`, 'error')
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    )
  }, [processGpsPosition, showToast, stopSimulatedDrive])

  function handleToggleLiveGps() {
    driveAutoGpsRef.current = false
    if (gpsState.isTracking) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      watchIdRef.current = null
      setGpsState((prev) => ({ ...prev, isTracking: false }))
      showToast('Live GPS paused', 'info')
      return
    }

    startLiveGpsTracking()
  }

  // Auto-activate Live GPS upon entering Drive Mode (and stop if Drive Mode started it on exit)
  useEffect(() => {
    if (isDriveMode) {
      if (
        !gpsStateRef.current.isTracking &&
        !gpsStateRef.current.isSimulating &&
        gpsPermission !== 'denied' &&
        gpsPermission !== 'insecure' &&
        gpsPermission !== 'unsupported'
      ) {
        driveAutoGpsRef.current = true
        const timer = setTimeout(() => {
          startLiveGpsTracking()
        }, 0)
        return () => clearTimeout(timer)
      }
      return undefined
    }

    if (driveAutoGpsRef.current) {
      driveAutoGpsRef.current = false
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      watchIdRef.current = null
      const timer = setTimeout(() => {
        setGpsState((prev) => (prev.isTracking ? { ...prev, isTracking: false } : prev))
      }, 0)
      return () => clearTimeout(timer)
    }

    return undefined
  }, [isDriveMode, gpsPermission, startLiveGpsTracking])

  function handleToggleSimulatedDrive() {
    if (gpsState.isSimulating) {
      stopSimulatedDrive()
      return
    }

    const nextWp = getNextPendingWaypointFromState(appState)
    if (!nextWp) {
      showToast('Pin a destination on Google Maps first to simulate driving to it!', 'info')
      return
    }

    if (gpsState.isTracking && watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }

    simProgressRef.current = 0
    setGpsState((prev) => ({ ...prev, isTracking: false, isSimulating: true }))

    let startLat = nextWp.fromLat != null ? nextWp.fromLat : nextWp.lat - 0.04
    let startLng = nextWp.fromLng != null ? nextWp.fromLng : nextWp.lng - 0.04
    let currentTargetId = nextWp.id

    simTimerRef.current = setInterval(() => {
      const target = getNextPendingWaypointFromState(appStateRef.current)
      if (!target) {
        stopSimulatedDrive()
        return
      }
      if (target.id !== currentTargetId) {
        currentTargetId = target.id
        startLat = target.fromLat != null ? target.fromLat : target.lat - 0.04
        startLng = target.fromLng != null ? target.fromLng : target.lng - 0.04
        simProgressRef.current = 0
      }

      simProgressRef.current = Math.min(1, simProgressRef.current + 0.14)
      const curLat = startLat + (target.lat - startLat) * simProgressRef.current
      const curLng = startLng + (target.lng - startLng) * simProgressRef.current
      processGpsPosition(curLat, curLng, 14.5, 8)
      if (simProgressRef.current >= 1) {
        simProgressRef.current = 0
      }
    }, 900)
  }

  async function calculateOsrmLegDistance(rowId, lat1, lng1, lat2, lng2) {
    const result = await fetchOsrmLegRoute(lat1, lng1, lat2, lng2)
    updateActiveDay((day) => ({
      ...day,
      rows: day.rows.map((r) => {
        if (r.id !== rowId) return r
        return {
          ...r,
          distance: result.km,
          osrmDistanceKm: result.estimated ? null : result.km,
          mapEtaMins: result.etaMins,
          speed:
            r.speed !== '' && r.speed != null && Number(r.speed) > 0
              ? r.speed
              : result.impliedSpeed,
        }
      }),
    }))

    if (result.estimated) {
      showToast(
        `📏 Estimated road: ~${result.km} km | ETA: ${formatDurationHMM(result.etaMins)}`,
        'info'
      )
    } else {
      showToast(
        `🛣️ Route: ${result.km} km | Map ETA: ${formatDurationHMM(result.etaMins)} (~${result.impliedSpeed} km/h)`,
        'success'
      )
    }
  }

  async function handleRecalculateLegDistance(rowId) {
    const row = activeDay?.rows?.find((r) => r.id === rowId)
    if (
      !row ||
      row.fromLat == null ||
      row.fromLng == null ||
      row.lat == null ||
      row.lng == null
    ) {
      showToast('Pin both From and To locations first.', 'info')
      return
    }
    await calculateOsrmLegDistance(rowId, row.fromLat, row.fromLng, row.lat, row.lng)
  }

  function handleSwitchTrip(tripId) {
    stopSimulatedDrive()
    enteredDriveByPushRef.current = false
    const nextMode = appStateRef.current.viewMode === 'drive' ? 'cards' : appStateRef.current.viewMode
    setAppState((prev) => ({ ...prev, activeTripId: tripId, viewMode: nextMode }))
    if (pageView === 'editor') {
      syncBrowserUrl('editor', tripId, nextMode, { replace: false })
    }
  }

  function handleOpenTrip(tripId) {
    stopSimulatedDrive()
    enteredDriveByPushRef.current = false
    const nextMode = appStateRef.current.viewMode === 'sheet' ? 'sheet' : 'cards'
    setAppState((prev) => ({ ...prev, activeTripId: tripId, viewMode: nextMode }))
    setPageView('editor')
    syncBrowserUrl('editor', tripId, nextMode, { replace: false })
  }

  function handleGoHome() {
    stopSimulatedDrive()
    enteredDriveByPushRef.current = false
    setPageView('home')
    setAppState((prev) => (prev.viewMode === 'drive' ? { ...prev, viewMode: 'cards' } : prev))
    syncBrowserUrl('home', null, 'cards', { replace: false })
  }

  function handleSetViewMode(mode) {
    const targetTripId = activeTrip?.id || appStateRef.current.activeTripId
    setAppState((prev) => ({ ...prev, viewMode: mode }))
    if (!targetTripId) return
    if (mode === 'drive') {
      enteredDriveByPushRef.current = true
      syncBrowserUrl('editor', targetTripId, 'drive', { replace: false })
    } else {
      enteredDriveByPushRef.current = false
      syncBrowserUrl('editor', targetTripId, mode, { replace: true })
    }
  }

  function handleExitDriveMode() {
    if (enteredDriveByPushRef.current && typeof window !== 'undefined' && window.history) {
      enteredDriveByPushRef.current = false
      window.history.back()
      return
    }
    const targetTripId = activeTrip?.id || appStateRef.current.activeTripId
    setAppState((prev) => ({ ...prev, viewMode: 'cards' }))
    syncBrowserUrl('editor', targetTripId, 'cards', { replace: true })
  }

  useEffect(() => {
    function handlePopState() {
      const route = parseRouteFromPath()
      enteredDriveByPushRef.current = false
      stopSimulatedDrive()

      if (route.pageView === 'home' || !route.tripSlug) {
        setPageView('home')
        setAppState((prev) => (prev.viewMode === 'drive' ? { ...prev, viewMode: 'cards' } : prev))
        return
      }

      const matched = findTripByRouteSlug(appStateRef.current.trips, route.tripSlug)
      if (matched) {
        setAppState((prev) => ({
          ...prev,
          activeTripId: matched.id,
          viewMode: route.mode || 'cards',
        }))
        setPageView('editor')
      } else {
        syncBrowserUrl('home', null, 'cards', { replace: true })
        setPageView('home')
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [stopSimulatedDrive])

  function handleSwitchDay(dayId) {
    stopSimulatedDrive()
    setAppState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === (prev.activeTripId || prev.trips[0]?.id) ? { ...t, activeDayId: dayId } : t
      ),
    }))
  }

  function handleCreateNewTrip() {
    stopSimulatedDrive()
    const today = new Date().toISOString().split('T')[0]
    const newTrip = {
      id: `trip-${Date.now()}`,
      title: `Road Trip (${today})`,
      activeDayId: 'day-1',
      days: [
        {
          id: 'day-1',
          title: 'Day 1',
          date: today,
          startTime: '06:00',
          rows: [createBlankRow('new')],
        },
      ],
    }
    const nextMode = appStateRef.current.viewMode === 'sheet' ? 'sheet' : 'cards'
    setAppState((prev) => ({
      ...prev,
      trips: [newTrip, ...prev.trips],
      activeTripId: newTrip.id,
      viewMode: nextMode,
    }))
    markTripDirty(newTrip.id)
    setPageView('editor')
    syncBrowserUrl('editor', newTrip.id, nextMode, { replace: false })
    showToast('Started a blank road trip! Enter From & To to begin.', 'success')
  }

  function handleAddNewDay() {
    let newDayTitle = ''
    updateActiveTrip((trip) => {
      const nextNum = trip.days.length + 1
      let nextDate = new Date().toISOString().split('T')[0]
      if (activeDay?.date) {
        const d = new Date(`${activeDay.date}T00:00:00`)
        d.setDate(d.getDate() + 1)
        nextDate = d.toISOString().split('T')[0]
      }
      const newDay = {
        id: `day-${Date.now()}`,
        title: `Day ${nextNum}`,
        date: nextDate,
        startTime: '06:00',
        rows: [createBlankRow('day')],
      }
      newDayTitle = newDay.title
      return {
        ...trip,
        activeDayId: newDay.id,
        days: [...trip.days, newDay],
      }
    })
    showToast(`Added ${newDayTitle}`, 'success')
  }

  function handleDeleteActiveDay() {
    if (activeTrip.days.length <= 1) return
    const targetDayId = activeDay.id
    const targetDayTitle = activeDay.title
    setConfirmDialog({
      title: 'Remove Day?',
      description: `Remove "${targetDayTitle}" and all its legs/stops from this trip?`,
      confirmLabel: 'Remove Day',
      tone: 'danger',
      onConfirm: () => {
        updateActiveTrip((trip) => {
          const remaining = trip.days.filter((d) => d.id !== targetDayId)
          return {
            ...trip,
            days: remaining,
            activeDayId: remaining[0].id,
          }
        })
        setConfirmDialog(null)
        showToast('Day removed', 'info')
      },
    })
  }

  function handleDuplicateAndReverseTrip(sourceTrip = activeTrip) {
    if (!sourceTrip) return
    const clonedTrip = reverseTripData(sourceTrip)
    setAppState((prev) => ({
      ...prev,
      trips: [clonedTrip, ...prev.trips],
      activeTripId: clonedTrip.id,
    }))
    markTripDirty(clonedTrip.id)
    showToast('Created reversed return trip! Click Save to sync.', 'success')
  }

  function handleResetToSampleTrip() {
    const sample = createSampleTrip()
    setAppState((prev) => ({
      ...prev,
      trips: [sample, ...prev.trips.filter((t) => t.id !== sample.id)],
      activeTripId: sample.id,
    }))
    markTripDirty(sample.id)
    showToast('Added Jharsuguda–Netarhat sample trip', 'info')
  }

  function handleDeleteTrip(targetTrip = activeTrip) {
    if (!targetTrip) return
    const deletedId = targetTrip.id
    const deletedTitle = targetTrip.title || 'Untitled Trip'
    setConfirmDialog({
      title: 'Delete Trip?',
      description: `Delete "${deletedTitle}"? It will be removed from this view now and deleted from Firebase when you click Save.`,
      confirmLabel: 'Delete Trip',
      tone: 'danger',
      onConfirm: () => {
        const nextTrips = appStateRef.current.trips.filter((t) => t.id !== deletedId)
        setAppState((prev) => {
          const remaining = prev.trips.filter((t) => t.id !== deletedId)
          return {
            ...prev,
            trips: remaining,
            activeTripId: remaining[0]?.id || null,
          }
        })
        if (nextTrips.length === 0) {
          setPageView('home')
          syncBrowserUrl('home', null, 'cards', { replace: true })
        } else if (pageView === 'editor') {
          syncBrowserUrl('editor', nextTrips[0].id, appStateRef.current.viewMode, { replace: true })
        }
        markTripDeleted(deletedId)
        setIsExportOpen(false)
        setConfirmDialog(null)
        showToast('Trip deleted locally (click Save to sync deletion)', 'info')
      },
    })
  }

  function handleUpdateTripMeta(field, value) {
    updateActiveTrip((trip) => ({ ...trip, [field]: value }))
  }

  function handleUpdateDayMeta(field, value) {
    updateActiveDay((day) => {
      const nextRows =
        field === 'startTime' && day.rows.length > 0 && day.rows[0].customPlannedStart
          ? day.rows.map((r, i) => (i === 0 ? { ...r, customPlannedStart: value } : r))
          : day.rows
      return { ...day, [field]: value, rows: nextRows }
    })
  }

  function handleAddRow(type, insertIndex = null) {
    updateActiveDay((day) => {
      const insertAt =
        insertIndex !== null && insertIndex >= 0 && insertIndex <= day.rows.length
          ? insertIndex
          : day.rows.length
      const precedingRows = day.rows.slice(0, insertAt)
      const prevDrive = [...precedingRows].reverse().find((r) => r.type === 'drive')
      const prevRow = precedingRows[precedingRows.length - 1]

      let newRow
      if (type === 'drive') {
        newRow = createBlankRow('drv')
        if (prevDrive) {
          newRow.from = prevDrive.to || ''
          newRow.fromLat = prevDrive.lat ?? null
          newRow.fromLng = prevDrive.lng ?? null
        }
      } else {
        const refLat =
          prevRow && prevRow.lat != null ? prevRow.lat : prevDrive ? prevDrive.lat : null
        const refLng =
          prevRow && prevRow.lng != null ? prevRow.lng : prevDrive ? prevDrive.lng : null
        const destName =
          prevDrive && prevDrive.to ? `Sightseeing - ${prevDrive.to}` : 'Break / Sightseeing'

        newRow = {
          id: `stp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          type: 'stop',
          label: destName,
          plannedDurationMins: 30,
          customPlannedStart: '',
          actualStart: '',
          actualReach: '',
          lat: refLat,
          lng: refLng,
        }
      }

      return {
        ...day,
        rows: [
          ...day.rows.slice(0, insertAt),
          newRow,
          ...day.rows.slice(insertAt),
        ],
      }
    })
  }

  function handleDeleteRow(rowId) {
    const row = activeDay?.rows?.find((r) => r.id === rowId)
    const hasData =
      row &&
      (row.from ||
        row.to ||
        row.label ||
        row.distance ||
        row.actualStart ||
        row.actualReach ||
        row.lat != null)

    const performDelete = () => {
      updateActiveDay((day) => {
        if (day.rows.length <= 1) {
          return { ...day, rows: [createBlankRow('reset')] }
        }
        return { ...day, rows: day.rows.filter((r) => r.id !== rowId) }
      })
    }

    if (!hasData) {
      performDelete()
      return
    }

    const rowName =
      row.type === 'drive'
        ? `${row.from || 'Origin'} → ${row.to || 'Destination'}`
        : row.label || 'Break / Stop'

    setConfirmDialog({
      title: 'Remove Stop / Leg?',
      description: `Remove "${rowName}" from ${activeDay?.title || 'this day'}?`,
      confirmLabel: 'Remove',
      tone: 'danger',
      onConfirm: () => {
        performDelete()
        setConfirmDialog(null)
      },
    })
  }

  function handleMoveRow(rowId, direction) {
    updateActiveDay((day) => {
      const idx = day.rows.findIndex((r) => r.id === rowId)
      const targetIdx = idx + direction
      if (idx < 0 || targetIdx < 0 || targetIdx >= day.rows.length) return day
      const nextRows = [...day.rows]
      const temp = nextRows[idx]
      nextRows[idx] = nextRows[targetIdx]
      nextRows[targetIdx] = temp
      return { ...day, rows: nextRows }
    })
  }

  function handleUpdateRowField(rowId, field, value) {
    updateActiveDay((day) => {
      const rowIdx = day.rows.findIndex((r) => r.id === rowId)
      if (rowIdx < 0) return day

      let nextRows = day.rows.map((r) => ({ ...r }))
      const row = nextRows[rowIdx]
      let nextStartTime = day.startTime

      if (field === 'distance' || field === 'speed') {
        row[field] = value === '' ? '' : Math.max(0, parseFloat(value) || 0)
      } else if (field === 'plannedDurationHMM') {
        const clean = String(value || '').trim()
        if (clean.includes(':')) {
          const [h, m] = clean.split(':').map(Number)
          row.plannedDurationMins = Math.max(0, h || 0) * 60 + Math.max(0, m || 0)
        } else {
          const num = parseFloat(clean)
          row.plannedDurationMins = Number.isNaN(num) ? 0 : Math.max(0, Math.round(num))
        }
      } else if (field === 'customPlannedStart') {
        row.customPlannedStart = value || ''
        if (rowIdx === 0 && value) {
          nextStartTime = value
        }
      } else if (field === 'customPlannedReach') {
        const reachMins = parseTimeToMins(value)
        if (reachMins !== null) {
          const schedRows = computeSchedule(day).rows
          let cursorMins = reachMins
          for (let i = rowIdx; i >= 0; i--) {
            cursorMins -= schedRows[i]?.durMins || 0
            nextRows[i].customPlannedStart = ''
          }
          nextStartTime = formatMinsTo24H(cursorMins)
        }
      } else {
        row[field] = value
        if (field === 'to' && row.type === 'drive') {
          nextRows = propagateDestinationToFollowingRows(nextRows, rowIdx, value)
        }
      }

      return { ...day, startTime: nextStartTime, rows: nextRows }
    })
  }

  function handleApplyMapEtaSpeed(rowId) {
    let toastMsg = ''
    updateActiveDay((day) => ({
      ...day,
      rows: day.rows.map((r) => {
        if (r.id !== rowId || !r.mapEtaMins || !r.distance) return r
        const speed = Math.max(5, Math.round(r.distance / (r.mapEtaMins / 60)))
        toastMsg = `Reset speed to Map ETA (${formatDurationHMM(r.mapEtaMins)} @ ${speed} km/h)`
        return { ...r, speed }
      }),
    }))
    if (toastMsg) showToast(toastMsg, 'info')
  }

  function handleOpenLegInGoogleMaps(rowId) {
    const r = activeDay.rows.find((row) => row.id === rowId)
    const url = buildGoogleMapsLegUrl(r)
    if (!url) {
      showToast('Enter a destination first', 'info')
      return
    }
    window.open(url, '_blank', 'noopener')
  }

  function handleOpenFullDayInGoogleMaps() {
    const url = buildGoogleMapsDayUrl(activeDay)
    if (!url) {
      showToast('Add at least one From and To destination first', 'info')
      return
    }
    window.open(url, '_blank', 'noopener')
  }

  async function handleSaveGpsModal({ lat, lng, detectedName }) {
    const { rowId, field } = gpsModalState
    let routePair = null

    updateActiveDay((day) => {
      const rowIdx = day.rows.findIndex((r) => r.id === rowId)
      if (rowIdx < 0) return day

      let nextRows = day.rows.map((r) => ({ ...r }))
      const row = nextRows[rowIdx]

      if (field === 'from') {
        row.fromLat = lat
        row.fromLng = lng
        if (detectedName) row.from = detectedName
      } else {
        row.lat = lat
        row.lng = lng
        if (row.type === 'drive') {
          const resolvedName = detectedName || row.to
          if (detectedName) row.to = detectedName
          nextRows = propagateDestinationToFollowingRows(nextRows, rowIdx, resolvedName, lat, lng)
        } else if (detectedName) {
          row.label = detectedName
        }
      }

      if (
        row.type === 'drive' &&
        row.fromLat != null &&
        row.fromLng != null &&
        row.lat != null &&
        row.lng != null
      ) {
        routePair = { lat1: row.fromLat, lng1: row.fromLng, lat2: row.lat, lng2: row.lng }
      }

      return { ...day, rows: nextRows }
    })

    setGpsModalState({ isOpen: false, rowId: null, field: 'to' })

    if (routePair) {
      await calculateOsrmLegDistance(
        rowId,
        routePair.lat1,
        routePair.lng1,
        routePair.lat2,
        routePair.lng2
      )
    } else if (lat !== null && lng !== null) {
      showToast('Saved GPS pin coordinates!', 'success')
    }
  }

  function handleExportCsv(allDays = false) {
    const daysToExport = allDays ? activeTrip.days : [activeDay]
    const csv = exportCsvContent(daysToExport)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(activeTrip.title || 'roadtrip').replace(/[^a-z0-9]+/gi, '_')}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Downloaded CSV spreadsheet!', 'success')
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(activeTrip, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(activeTrip.title || 'roadtrip').replace(/[^a-z0-9]+/gi, '_')}_backup.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Downloaded JSON backup!', 'success')
  }

  function handleImportJson(event) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result)
        if (parsed && Array.isArray(parsed.days)) {
          const imported = normalizeTrip({ ...parsed, id: `trip-${Date.now()}` })
          setAppState((prev) => ({
            ...prev,
            trips: [imported, ...prev.trips],
            activeTripId: imported.id,
          }))
          markTripDirty(imported.id)
          setIsExportOpen(false)
          showToast(`Imported "${imported.title}"!`, 'success')
        }
      } catch {
        showToast('Invalid JSON backup file', 'error')
      }
    }
    reader.readAsText(file)
  }

  function handleImportCsv(event) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const rows = parseCsvRows(String(e.target.result || ''))
      if (rows.length > 0) {
        const newTrip = {
          id: `trip-${Date.now()}`,
          title: file.name.replace(/\.csv$/i, ''),
          activeDayId: 'day-1',
          days: [
            {
              id: 'day-1',
              title: 'Day 1',
              date: new Date().toISOString().split('T')[0],
              startTime: '06:00',
              rows,
            },
          ],
        }
        setAppState((prev) => ({
          ...prev,
          trips: [newTrip, ...prev.trips],
          activeTripId: newTrip.id,
        }))
        markTripDirty(newTrip.id)
        setIsExportOpen(false)
        showToast(`Imported ${rows.length} rows from CSV!`, 'success')
      }
    }
    reader.readAsText(file)
  }

  function handleCopySummary() {
    const text = buildSummaryText(activeTrip, activeDay)
    navigator.clipboard.writeText(text).then(() => {
      showToast('Copied itinerary summary to clipboard!', 'success')
    })
  }

  function handleSaveGmapsKey(key) {
    localStorage.setItem(GMAPS_KEY_STORAGE, key)
    setGmapsApiKey(key)
    setIsGmapsSettingsOpen(false)
    showToast('Saved Google Maps API key', 'success')
  }

  function handleClearGmapsKey() {
    localStorage.removeItem(GMAPS_KEY_STORAGE)
    setGmapsApiKey('')
    setIsGmapsSettingsOpen(false)
    showToast('Removed Google Maps API key', 'info')
  }

  async function handleSignIn() {
    try {
      await signInWithGoogle()
    } catch (err) {
      showToast(err?.message || 'Google Sign-In failed', 'error')
    }
  }

  async function handleSignOut() {
    try {
      await signOutCloud()
      showToast('Signed out from Firebase', 'info')
    } catch (err) {
      showToast(err?.message || 'Sign out failed', 'error')
    }
  }

  async function handleCloudSave() {
    if (!authUser) {
      await handleSignIn()
      return
    }
    if (syncConflicts.length > 0) {
      setIsSyncModalOpen(true)
      return
    }
    const unsavedTotal = syncMeta.dirtyTripIds.length + syncMeta.deletedTripIds.length
    if (unsavedTotal === 0) {
      showToast('All trips are already saved in Firebase', 'info')
      return
    }

    setSyncStatus('saving')
    try {
      const conflicts = await checkCloudConflictsForDirty(
        authUser.uid,
        appState.trips,
        syncMeta.dirtyTripIds,
        syncMeta.deletedTripIds,
        syncMeta.syncedVersions
      )

      if (conflicts.length > 0) {
        setSyncConflicts(conflicts)
        setIsSyncModalOpen(true)
        showToast(
          `⇄ ${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'} found! Choose whether to keep your edits or accept Firebase updates.`,
          'error'
        )
        return
      }

      const { opCount, newSyncRevs } = await commitCloudTripChanges(
        authUser.uid,
        appState.trips,
        syncMeta.dirtyTripIds,
        syncMeta.deletedTripIds
      )

      const nextVersions = { ...syncMeta.syncedVersions, ...newSyncRevs }
      const nextBaseline = { ...baselineStateRef.current.tripsById }
      const dirtySet = new Set(syncMeta.dirtyTripIds)
      const deletedSet = new Set(syncMeta.deletedTripIds)
      appState.trips.forEach((t) => {
        if (dirtySet.has(t.id) && !deletedSet.has(t.id)) {
          nextBaseline[t.id] = normalizeTrip(structuredClone(t))
        }
      })
      syncMeta.deletedTripIds.forEach((delId) => {
        delete nextVersions[delId]
        delete nextBaseline[delId]
      })

      commitBaseline(authUser.uid, nextBaseline, nextVersions)
      setSyncMeta({ dirtyTripIds: [], deletedTripIds: [], syncedVersions: nextVersions })

      showToast(
        `Saved ${opCount} change${opCount === 1 ? '' : 's'} to Firebase Firestore!`,
        'success'
      )
    } catch (err) {
      showToast(
        err?.message || 'Could not save to Firestore. Verify Firestore & rules are enabled.',
        'error'
      )
    } finally {
      setSyncStatus('idle')
    }
  }

  function handleResolveAcceptRemote(conflict) {
    const id = conflict.tripId
    const nextBaseline = { ...baselineStateRef.current.tripsById }
    if (conflict.remoteTrip) {
      setAppState((prev) => {
        const exists = prev.trips.some((t) => t.id === id)
        const nextTrips = exists
          ? prev.trips.map((t) => (t.id === id ? conflict.remoteTrip : t))
          : [conflict.remoteTrip, ...prev.trips]
        return {
          ...prev,
          trips: nextTrips,
          activeTripId: prev.activeTripId || conflict.remoteTrip.id,
        }
      })
      const nextVersions = { ...syncMetaRef.current.syncedVersions, [id]: conflict.remoteSyncRev }
      nextBaseline[id] = normalizeTrip(structuredClone(conflict.remoteTrip))
      commitBaseline(authUser?.uid, nextBaseline, nextVersions)
      setSyncMeta((prev) => ({
        dirtyTripIds: prev.dirtyTripIds.filter((dId) => dId !== id),
        deletedTripIds: prev.deletedTripIds.filter((dId) => dId !== id),
        syncedVersions: nextVersions,
      }))
    } else {
      // Remote deleted it -> discard local copy as well.
      setAppState((prev) => {
        const remaining = prev.trips.filter((t) => t.id !== id)
        return {
          ...prev,
          trips: remaining,
          activeTripId: prev.activeTripId === id ? remaining[0]?.id || null : prev.activeTripId,
        }
      })
      const nextVersions = { ...syncMetaRef.current.syncedVersions }
      delete nextVersions[id]
      delete nextBaseline[id]
      commitBaseline(authUser?.uid, nextBaseline, nextVersions)
      setSyncMeta((prev) => ({
        dirtyTripIds: prev.dirtyTripIds.filter((dId) => dId !== id),
        deletedTripIds: prev.deletedTripIds.filter((dId) => dId !== id),
        syncedVersions: nextVersions,
      }))
    }

    setSyncConflicts((prev) => prev.filter((c) => c.tripId !== id))
    showToast('Accepted remote version from Firebase', 'success')
  }

  async function handleResolveKeepLocal(conflict) {
    if (!authUser) return
    const id = conflict.tripId
    setSyncStatus('saving')
    try {
      const { newSyncRevs } = await commitCloudTripChanges(
        authUser.uid,
        appState.trips,
        conflict.isLocalDeleted ? [] : [id],
        conflict.isLocalDeleted ? [id] : []
      )
      const nextVersions = { ...syncMetaRef.current.syncedVersions, ...newSyncRevs }
      const nextBaseline = { ...baselineStateRef.current.tripsById }
      if (conflict.isLocalDeleted) {
        delete nextVersions[id]
        delete nextBaseline[id]
      } else {
        const localTrip = appStateRef.current.trips.find((t) => t.id === id)
        if (localTrip) {
          nextBaseline[id] = normalizeTrip(structuredClone(localTrip))
        }
      }
      commitBaseline(authUser.uid, nextBaseline, nextVersions)
      setSyncMeta((prev) => ({
        dirtyTripIds: prev.dirtyTripIds.filter((dId) => dId !== id),
        deletedTripIds: prev.deletedTripIds.filter((dId) => dId !== id),
        syncedVersions: nextVersions,
      }))
      setSyncConflicts((prev) => prev.filter((c) => c.tripId !== id))
      showToast('Pushed this device version to Firebase', 'success')
    } catch (err) {
      showToast(err?.message || 'Failed to push local version', 'error')
    } finally {
      setSyncStatus('idle')
    }
  }

  function handleResolveKeepBoth(conflict) {
    if (!conflict.localTrip || !conflict.remoteTrip) return
    const id = conflict.tripId
    const mergedTrip = mergeTrips(conflict.localTrip, conflict.remoteTrip)

    setAppState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) => (t.id === id ? mergedTrip : t)),
      activeTripId: prev.activeTripId || id,
    }))
    setSyncMeta((prev) => ({
      dirtyTripIds: prev.dirtyTripIds.includes(id)
        ? prev.dirtyTripIds
        : [...prev.dirtyTripIds, id],
      deletedTripIds: prev.deletedTripIds.filter((dId) => dId !== id),
      syncedVersions: { ...prev.syncedVersions, [id]: conflict.remoteSyncRev },
    }))
    setSyncConflicts((prev) => prev.filter((c) => c.tripId !== id))
    showToast(
      'Merged local & Firebase data into this trip! Click ↑ Save to sync.',
      'success'
    )
  }

  async function handlePushSafeOnly() {
    if (!authUser) return
    const conflictIds = new Set(syncConflicts.map((c) => c.tripId))
    const safeDirty = syncMeta.dirtyTripIds.filter((id) => !conflictIds.has(id))
    const safeDeleted = syncMeta.deletedTripIds.filter((id) => !conflictIds.has(id))
    if (safeDirty.length + safeDeleted.length === 0) return

    setSyncStatus('saving')
    try {
      const { opCount, newSyncRevs } = await commitCloudTripChanges(
        authUser.uid,
        appState.trips,
        safeDirty,
        safeDeleted
      )
      const nextVersions = { ...syncMeta.syncedVersions, ...newSyncRevs }
      const nextBaseline = { ...baselineStateRef.current.tripsById }
      const safeDirtySet = new Set(safeDirty)
      appState.trips.forEach((t) => {
        if (safeDirtySet.has(t.id)) {
          nextBaseline[t.id] = normalizeTrip(structuredClone(t))
        }
      })
      safeDeleted.forEach((delId) => {
        delete nextVersions[delId]
        delete nextBaseline[delId]
      })
      commitBaseline(authUser.uid, nextBaseline, nextVersions)
      setSyncMeta((prev) => ({
        dirtyTripIds: prev.dirtyTripIds.filter((id) => conflictIds.has(id)),
        deletedTripIds: prev.deletedTripIds.filter((id) => conflictIds.has(id)),
        syncedVersions: nextVersions,
      }))
      showToast(`Saved ${opCount} non-conflicting change(s) to Firebase!`, 'success')
    } catch (err) {
      showToast(err?.message || 'Failed to save changes', 'error')
    } finally {
      setSyncStatus('idle')
    }
  }

  async function handleCloudPull() {
    if (!authUser) return
    await pullCloudTrips(authUser.uid, { silent: false })
  }

  function handleDiscardLocalChanges() {
    if (!authUser) return
    const pendingTotal =
      syncMeta.dirtyTripIds.length + syncMeta.deletedTripIds.length + syncConflicts.length
    if (pendingTotal === 0) {
      showToast('No local unsaved changes to discard.', 'info')
      return
    }

    const canRestoreOffline =
      baselineStateRef.current.hasBaseline && baselineStateRef.current.uid === authUser.uid

    setConfirmDialog({
      title: 'Discard All Unsaved Changes?',
      description: canRestoreOffline
        ? `This will discard all unsaved local edits, new drafts, and deletions (${unsavedCount} unsaved change(s)) and restore your saved IndexedDB snapshot immediately (works offline).`
        : `This will discard all unsaved local edits, new drafts, and deletions (${unsavedCount} unsaved change(s)) and restore your exact last saved data from Firebase.`,
      confirmLabel: 'Discard & Restore',
      tone: 'danger',
      onConfirm: async () => {
        setConfirmDialog(null)

        if (canRestoreOffline) {
          const baseMap = baselineStateRef.current.tripsById
          const seen = new Set()
          const restoredTrips = []

          for (const t of appStateRef.current.trips) {
            if (baseMap[t.id]) {
              const baseCopy = normalizeTrip(structuredClone(baseMap[t.id]))
              if (t.activeDayId && baseCopy.days.some((d) => d.id === t.activeDayId)) {
                baseCopy.activeDayId = t.activeDayId
              }
              restoredTrips.push(baseCopy)
              seen.add(t.id)
            }
          }
          for (const [id, trip] of Object.entries(baseMap)) {
            if (!seen.has(id)) {
              restoredTrips.push(normalizeTrip(structuredClone(trip)))
            }
          }

          const nextSyncMeta = {
            dirtyTripIds: [],
            deletedTripIds: [],
            syncedVersions: { ...syncMetaRef.current.syncedVersions },
          }
          syncMetaRef.current = nextSyncMeta
          setSyncMeta(nextSyncMeta)
          setSyncConflicts([])
          setIsSyncModalOpen(false)

          const hadOpenTripInBaseline = restoredTrips.some(
            (t) => t.id === appStateRef.current.activeTripId
          )
          setAppState((prev) => ({
            ...prev,
            trips: restoredTrips,
            activeTripId: hadOpenTripInBaseline
              ? prev.activeTripId
              : restoredTrips[0]?.id || null,
          }))

          if (pageView === 'editor' && !hadOpenTripInBaseline) {
            setPageView('home')
            syncBrowserUrl('home', null, 'cards', { replace: true })
          }

          showToast(
            restoredTrips.length > 0
              ? `Discarded local changes and restored ${restoredTrips.length} trip(s) from IndexedDB snapshot.`
              : 'Discarded local changes. No trips in saved snapshot.',
            'success'
          )
          return
        }

        setSyncStatus('loading')
        try {
          const cloudItems = await fetchCloudTrips(authUser.uid)
          const nextTrips = cloudItems.map((item) => item.trip)
          const nextSyncedVersions = {}
          const nextBaseline = {}
          cloudItems.forEach(({ trip, syncRev }) => {
            nextSyncedVersions[trip.id] = syncRev
            nextBaseline[trip.id] = trip
          })

          const nextSyncMeta = {
            dirtyTripIds: [],
            deletedTripIds: [],
            syncedVersions: nextSyncedVersions,
          }

          commitBaseline(authUser.uid, nextBaseline, nextSyncedVersions)
          syncMetaRef.current = nextSyncMeta
          setSyncMeta(nextSyncMeta)
          setSyncConflicts([])
          setIsSyncModalOpen(false)

          const hadOpenTripInCloud = nextTrips.some((t) => t.id === appStateRef.current.activeTripId)
          setAppState((prev) => ({
            ...prev,
            trips: nextTrips,
            activeTripId: hadOpenTripInCloud ? prev.activeTripId : nextTrips[0]?.id || null,
          }))

          if (pageView === 'editor' && !hadOpenTripInCloud) {
            setPageView('home')
            syncBrowserUrl('home', null, 'cards', { replace: true })
          }

          showToast(
            cloudItems.length > 0
              ? `Discarded local changes and restored ${cloudItems.length} synced trip(s) from Firebase.`
              : 'Discarded local changes. No trips saved in Firebase yet.',
            'success'
          )
        } catch (err) {
          showToast(
            err?.message || 'Could not reach Firebase to restore synced data. Local edits kept.',
            'error'
          )
        } finally {
          setSyncStatus('idle')
        }
      },
    })
  }

  const unsavedCount = syncMeta.dirtyTripIds.length + syncMeta.deletedTripIds.length
  const conflictTripIds = useMemo(
    () => syncConflicts.map((c) => c.tripId),
    [syncConflicts]
  )
  const safeOutgoingCount = useMemo(() => {
    const cSet = new Set(conflictTripIds)
    return (
      syncMeta.dirtyTripIds.filter((id) => !cSet.has(id)).length +
      syncMeta.deletedTripIds.filter((id) => !cSet.has(id)).length
    )
  }, [syncMeta.dirtyTripIds, syncMeta.deletedTripIds, conflictTripIds])

  const editingGpsRow = useMemo(
    () => activeDay?.rows?.find((r) => r.id === gpsModalState.rowId) || null,
    [activeDay, gpsModalState.rowId]
  )

  return (
    <>
      <ToastContainer toasts={toasts} />

      {!isDriveMode && (
        <HeaderBar
          trips={appState.trips}
          activeTripId={appState.activeTripId}
          hasGmapsKey={Boolean(gmapsApiKey)}
          theme={theme}
          authUser={authUser}
          authLoading={authLoading}
          pageView={pageView}
          unsavedCount={unsavedCount}
          conflictCount={syncConflicts.length}
          syncStatus={syncStatus}
          appVersion={appVersion}
          checkingUpdate={checkingUpdate}
          isStandalone={pwaInstall.isStandalone}
          hasNativeInstallPrompt={pwaInstall.hasNativePrompt}
          onInstallApp={pwaInstall.promptInstall}
          onCheckUpdate={checkForUpdate}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onGoHome={handleGoHome}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onCloudSave={handleCloudSave}
          onOpenConflicts={() => setIsSyncModalOpen(true)}
          onCloudPull={handleCloudPull}
          onDiscardLocal={handleDiscardLocalChanges}
          onSwitchTrip={handleSwitchTrip}
          onOpenTripLibrary={() => setIsTripLibraryOpen(true)}
          onOpenGmapsSettings={() => setIsGmapsSettingsOpen(true)}
          onCreateNewTrip={handleCreateNewTrip}
          onOpenExportModal={() => setIsExportOpen(true)}
        />
      )}

      {!authUser ? (
        <SignedOutLanding onSignIn={handleSignIn} authLoading={authLoading} />
      ) : pageView === 'home' || !activeTrip || !activeDay ? (
        <TripsLandingPage
          authUser={authUser}
          trips={appState.trips}
          dirtyTripIds={syncMeta.dirtyTripIds}
          deletedTripIds={syncMeta.deletedTripIds}
          conflictTripIds={conflictTripIds}
          syncStatus={syncStatus}
          onOpenTrip={handleOpenTrip}
          onCreateNewTrip={handleCreateNewTrip}
          onDuplicateAndReverseTrip={(trip) => handleDuplicateAndReverseTrip(trip)}
          onDeleteTrip={(trip) => handleDeleteTrip(trip)}
          onLoadSampleTrip={handleResetToSampleTrip}
          onCloudSave={handleCloudSave}
          onOpenConflicts={() => setIsSyncModalOpen(true)}
          onCloudPull={handleCloudPull}
          onDiscardLocal={handleDiscardLocalChanges}
          onOpenImportModal={() => setIsExportOpen(true)}
        />
      ) : isDriveMode ? (
        <DriveModeView
          onToggleLiveGps={handleToggleLiveGps}
          trip={activeTrip}
          day={activeDay}
          schedule={schedule}
          gpsState={gpsState}
          gpsPermission={gpsPermission}
          liveRoadState={liveRoadState}
          nextWaypointInfo={nextWaypointInfo}
          autoGeofence={appState.autoGeofence}
          geofenceRadiusMeters={appState.geofenceRadiusMeters}
          nowMins={nowMins}
          theme={theme}
          unsavedCount={unsavedCount}
          syncStatus={syncStatus}
          onExitDriveMode={handleExitDriveMode}
          onSwitchDay={handleSwitchDay}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onCloudSave={handleCloudSave}
          onRequestGpsPermission={startLiveGpsTracking}
          onOpenGpsHelp={() => setIsGpsHelpOpen(true)}
          onToggleAutoGeofence={(checked) => {
            setAppState((prev) => ({ ...prev, autoGeofence: checked }))
            if (checked && !gpsState.isTracking && !gpsState.isSimulating) {
              startLiveGpsTracking()
            }
          }}
          onChangeGeofenceRadius={(val) =>
            setAppState((prev) => ({
              ...prev,
              geofenceRadiusMeters: parseInt(val, 10) || 250,
            }))
          }
          onRefreshRoadDistance={() =>
            refreshLiveRoadDistance(gpsState.lastLat, gpsState.lastLng, nextPendingWp, {
              force: true,
            })
          }
          onStampNow={stampNow}
          onOpenLegInGoogleMaps={handleOpenLegInGoogleMaps}
        />
      ) : (
        <>
          <GpsTelemetryBar
            gpsState={gpsState}
            gpsPermission={gpsPermission}
            nextWaypointInfo={nextWaypointInfo}
            autoGeofence={appState.autoGeofence}
            geofenceRadiusMeters={appState.geofenceRadiusMeters}
            onToggleLiveGps={handleToggleLiveGps}
            onRequestGpsPermission={startLiveGpsTracking}
            onOpenGpsHelp={() => setIsGpsHelpOpen(true)}
            onToggleAutoGeofence={(checked) => {
              setAppState((prev) => ({ ...prev, autoGeofence: checked }))
              if (checked && !gpsState.isTracking && !gpsState.isSimulating) {
                startLiveGpsTracking()
              }
            }}
            onChangeGeofenceRadius={(val) =>
              setAppState((prev) => ({
                ...prev,
                geofenceRadiusMeters: parseInt(val, 10) || 250,
              }))
            }
            onToggleSimulatedDrive={handleToggleSimulatedDrive}
            onRefreshRoadDistance={() =>
              refreshLiveRoadDistance(gpsState.lastLat, gpsState.lastLng, nextPendingWp, {
                force: true,
              })
            }
          />

          <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 space-y-4">
            <TripMetaSection
              trip={activeTrip}
              day={activeDay}
              schedule={schedule}
              gpsState={gpsState}
              liveRoadState={liveRoadState}
              nextPendingWp={nextPendingWp}
              nowMins={nowMins}
              viewMode={appState.viewMode}
              onSwitchDay={handleSwitchDay}
              onAddNewDay={handleAddNewDay}
              onDeleteActiveDay={handleDeleteActiveDay}
              onUpdateTripMeta={handleUpdateTripMeta}
              onUpdateDayMeta={handleUpdateDayMeta}
              onSetViewMode={handleSetViewMode}
              onOpenFullDayInGoogleMaps={handleOpenFullDayInGoogleMaps}
              onAddRow={handleAddRow}
              onDuplicateAndReverseTrip={() => handleDuplicateAndReverseTrip(activeTrip)}
            />

            {appState.viewMode === 'sheet' ? (
              <SpreadsheetView
                bannerTitle={`${activeTrip.title} — ${activeDay.title}`}
                rows={schedule.rows}
                onUpdateRowField={handleUpdateRowField}
                onStampNow={stampNow}
                onOpenGpsModal={(rowId, field) => setGpsModalState({ isOpen: true, rowId, field })}
                onDeleteRow={handleDeleteRow}
              />
            ) : (
              <MobileCardsView
                rows={schedule.rows}
                onUpdateRowField={handleUpdateRowField}
                onMoveRow={handleMoveRow}
                onDeleteRow={handleDeleteRow}
                onStampNow={stampNow}
                onOpenGpsModal={(rowId, field) => setGpsModalState({ isOpen: true, rowId, field })}
                onOpenLegInGoogleMaps={handleOpenLegInGoogleMaps}
                onApplyMapEtaSpeed={handleApplyMapEtaSpeed}
                onRecalculateLegDistance={handleRecalculateLegDistance}
                onInsertRow={handleAddRow}
              />
            )}

            <div className="bg-white/80 dark:bg-slate-800/70 backdrop-blur-md border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col items-center justify-center gap-3.5">
              <span className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded-full">
                Continue Itinerary • {activeDay.title}
              </span>
              <AddEventButtons onAddRow={handleAddRow} variant="prominent" />
            </div>
          </main>
        </>
      )}

      {gpsModalState.isOpen && editingGpsRow && (
        <GpsModal
          key={`${gpsModalState.rowId}-${gpsModalState.field}`}
          row={editingGpsRow}
          field={gpsModalState.field}
          onClose={() => setGpsModalState({ isOpen: false, rowId: null, field: 'to' })}
          onSave={handleSaveGpsModal}
          onToast={showToast}
        />
      )}

      <TripLibraryModal
        isOpen={isTripLibraryOpen}
        trips={appState.trips}
        activeTripId={appState.activeTripId}
        onClose={() => setIsTripLibraryOpen(false)}
        onSwitchTrip={handleOpenTrip}
        onCreateNewTrip={handleCreateNewTrip}
        onDuplicateAndReverseTrip={() => handleDuplicateAndReverseTrip(activeTrip)}
        onResetToSampleTrip={handleResetToSampleTrip}
      />

      <ExportModal
        isOpen={isExportOpen}
        hasActiveTrip={Boolean(activeTrip && activeDay)}
        onClose={() => setIsExportOpen(false)}
        onExportCsv={handleExportCsv}
        onCopySummary={handleCopySummary}
        onExportJson={handleExportJson}
        onImportCsv={handleImportCsv}
        onImportJson={handleImportJson}
        onDeleteCurrentTrip={() => handleDeleteTrip(activeTrip)}
      />

      {isGmapsSettingsOpen && (
        <GmapsSettingsModal
          initialKey={gmapsApiKey}
          onClose={() => setIsGmapsSettingsOpen(false)}
          onSaveKey={handleSaveGmapsKey}
          onClearKey={handleClearGmapsKey}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDialog)}
        title={confirmDialog?.title || ''}
        description={confirmDialog?.description || ''}
        confirmLabel={confirmDialog?.confirmLabel}
        tone={confirmDialog?.tone}
        onConfirm={() => confirmDialog?.onConfirm?.()}
        onCancel={() => setConfirmDialog(null)}
      />

      <SyncConflictModal
        isOpen={isSyncModalOpen}
        conflicts={syncConflicts}
        safeOutgoingCount={safeOutgoingCount}
        isBusy={syncStatus !== 'idle'}
        onClose={() => setIsSyncModalOpen(false)}
        onResolveAcceptRemote={handleResolveAcceptRemote}
        onResolveKeepLocal={handleResolveKeepLocal}
        onResolveKeepBoth={handleResolveKeepBoth}
        onPushSafeOnly={handlePushSafeOnly}
      />

      <PwaInstallPrompt
        showBanner={pwaInstall.showBanner}
        guideMode={pwaInstall.guideMode}
        platform={pwaInstall.platform}
        hasNativePrompt={pwaInstall.hasNativePrompt}
        onInstall={pwaInstall.promptInstall}
        onDismissBanner={pwaInstall.dismissBanner}
        onCloseGuide={pwaInstall.closeGuide}
      />

      <GpsPermissionModal
        isOpen={isGpsHelpOpen}
        permissionState={gpsPermission}
        onRetry={startLiveGpsTracking}
        onClose={() => setIsGpsHelpOpen(false)}
      />
    </>
  )
}
