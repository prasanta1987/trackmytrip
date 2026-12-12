import { getTripContentFingerprint, normalizeTrip } from '../utils/tripModel'

const DB_NAME = 'routepulse_sync_db'
const DB_VERSION = 1
const STORE_NAME = 'baselines'

function openSyncDb() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null)
  }

  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'uid' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'))
  })
}

function cloneTripMap(tripsById) {
  const out = {}
  if (!tripsById || typeof tripsById !== 'object') return out
  Object.entries(tripsById).forEach(([id, trip]) => {
    if (trip && typeof trip === 'object') {
      out[id] = normalizeTrip(structuredClone(trip))
    }
  })
  return out
}

export async function loadSyncBaseline(uid) {
  if (!uid) return null
  try {
    const db = await openSyncDb()
    if (!db) return null
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(uid)
      req.onsuccess = () => {
        const rec = req.result
        if (!rec || typeof rec.tripsById !== 'object') {
          resolve(null)
          return
        }
        resolve({
          tripsById: cloneTripMap(rec.tripsById),
          syncedVersions:
            rec.syncedVersions && typeof rec.syncedVersions === 'object'
              ? { ...rec.syncedVersions }
              : {},
          updatedAt: rec.updatedAt || 0,
        })
      }
      req.onerror = () => resolve(null)
      tx.oncomplete = () => db.close()
    })
  } catch {
    return null
  }
}

export async function saveSyncBaseline(uid, tripsById, syncedVersions = {}) {
  if (!uid) return
  try {
    const db = await openSyncDb()
    if (!db) return
    const payload = {
      uid,
      tripsById: cloneTripMap(tripsById),
      syncedVersions: { ...syncedVersions },
      updatedAt: Date.now(),
    }
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(payload)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    })
  } catch {
    // Ignore IndexedDB quota/private-mode errors; localStorage syncMeta remains active.
  }
}

/**
 * Compare current working trips against the IndexedDB synced baseline snapshot.
 */
export function computeSyncDiffFromBaseline(trips, baselineTripsById) {
  const dirtyTripIds = []
  const deletedTripIds = []
  const workingIds = new Set()

  for (const trip of trips || []) {
    if (!trip?.id) continue
    workingIds.add(trip.id)
    const baseTrip = baselineTripsById?.[trip.id]
    if (!baseTrip) {
      dirtyTripIds.push(trip.id)
      continue
    }
    if (getTripContentFingerprint(trip) !== getTripContentFingerprint(baseTrip)) {
      dirtyTripIds.push(trip.id)
    }
  }

  for (const baseId of Object.keys(baselineTripsById || {})) {
    if (!workingIds.has(baseId)) {
      deletedTripIds.push(baseId)
    }
  }

  return { dirtyTripIds, deletedTripIds }
}

export function haveSameIdLists(a = [], b = []) {
  if (a.length !== b.length) return false
  const setA = new Set(a)
  for (const id of b) {
    if (!setA.has(id)) return false
  }
  return true
}
