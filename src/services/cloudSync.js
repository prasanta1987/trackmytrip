import { signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth'
import { collection, doc, getDoc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore'
import { auth, db, googleProvider } from '../firebase'
import { normalizeTrip } from '../utils/tripModel'

export function createSyncRev() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `rev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function getDocSyncRev(data) {
  if (!data) return ''
  if (data.syncRev) return String(data.syncRev)
  if (data.updatedAt?.toMillis) return `ts-${data.updatedAt.toMillis()}`
  return 'legacy'
}

function sanitizeForFirestore(value) {
  if (value === undefined) return null
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(sanitizeForFirestore)
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined) {
      out[k] = sanitizeForFirestore(v)
    }
  }
  return out
}

export async function signInWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider)
  } catch (err) {
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider)
      return null
    }
    throw err
  }
}

export async function signOutCloud() {
  await signOut(auth)
}

export async function fetchCloudTrips(uid) {
  const snap = await getDocs(collection(db, 'users', uid, 'trips'))
  const list = []
  snap.forEach((docSnap) => {
    const data = docSnap.data()
    const updatedAtMs = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0
    list.push({
      trip: normalizeTrip({ ...data, id: docSnap.id }),
      syncRev: getDocSyncRev(data),
      updatedAtMs,
    })
  })
  list.sort((a, b) => b.updatedAtMs - a.updatedAtMs)
  return list
}

/**
 * Check remote documents for dirty/deleted trips before committing writes
 * so newer edits from another device are never silently overwritten.
 */
export async function checkCloudConflictsForDirty(
  uid,
  trips,
  dirtyTripIds,
  deletedTripIds,
  syncedVersions = {}
) {
  const dirtySet = new Set(dirtyTripIds)
  const deletedSet = new Set(deletedTripIds)
  const targetIds = Array.from(new Set([...dirtySet, ...deletedSet]))
  const tripById = new Map(trips.map((t) => [t.id, t]))

  const checks = await Promise.all(
    targetIds.map(async (tripId) => {
      const ref = doc(db, 'users', uid, 'trips', tripId)
      const snap = await getDoc(ref)
      const localTrip = tripById.get(tripId) || null
      const isLocalDeleted = deletedSet.has(tripId)
      const baseRev = syncedVersions[tripId] || null

      if (!snap.exists()) {
        // Remote doc was deleted on another device after this device last synced it.
        if (baseRev && !isLocalDeleted && localTrip) {
          return {
            tripId,
            conflict: {
              tripId,
              kind: 'deleted-remotely',
              isLocalDeleted: false,
              localTrip,
              remoteTrip: null,
              remoteSyncRev: null,
              remoteUpdatedAtMs: 0,
            },
          }
        }
        return { tripId, conflict: null }
      }

      const data = snap.data()
      const remoteSyncRev = getDocSyncRev(data)
      const remoteUpdatedAtMs = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0

      if (baseRev === remoteSyncRev) {
        return { tripId, conflict: null }
      }

      return {
        tripId,
        conflict: {
          tripId,
          kind: isLocalDeleted ? 'deleted-locally-modified-remotely' : 'modified-both',
          isLocalDeleted,
          localTrip,
          remoteTrip: normalizeTrip({ ...data, id: snap.id }),
          remoteSyncRev,
          remoteUpdatedAtMs,
        },
      }
    })
  )

  return checks.filter((c) => c.conflict !== null).map((c) => c.conflict)
}

/**
 * Commit specified trip writes and deletes to Firestore, returning new syncRevs per written trip.
 */
export async function commitCloudTripChanges(uid, trips, writeTripIds, deleteTripIds) {
  const writeSet = new Set(writeTripIds)
  const deleteSet = new Set(deleteTripIds)
  const batch = writeBatch(db)
  const newSyncRevs = {}
  let opCount = 0

  for (const trip of trips) {
    if (writeSet.has(trip.id) && !deleteSet.has(trip.id)) {
      const ref = doc(db, 'users', uid, 'trips', trip.id)
      const nextRev = createSyncRev()
      const payload = sanitizeForFirestore({
        id: trip.id,
        title: trip.title || 'My Road Trip',
        activeDayId: trip.activeDayId || trip.days?.[0]?.id || 'day-1',
        days: trip.days || [],
        syncRev: nextRev,
      })
      batch.set(ref, { ...payload, updatedAt: serverTimestamp() })
      newSyncRevs[trip.id] = nextRev
      opCount++
    }
  }

  for (const delId of deleteSet) {
    const ref = doc(db, 'users', uid, 'trips', delId)
    batch.delete(ref)
    opCount++
  }

  if (opCount === 0) return { opCount: 0, newSyncRevs }
  await batch.commit()
  return { opCount, newSyncRevs }
}
