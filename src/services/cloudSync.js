import { signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth'
import { collection, doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore'
import { auth, db, googleProvider } from '../firebase'
import { normalizeTrip } from '../utils/tripModel'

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
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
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
    list.push({
      trip: normalizeTrip({ ...data, id: docSnap.id }),
      updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0,
    })
  })
  list.sort((a, b) => b.updatedAtMs - a.updatedAtMs)
  return list.map((item) => item.trip)
}

/**
 * Commit only dirty (modified) trips and deleted trip IDs to Firestore.
 */
export async function saveCloudTripChanges(uid, trips, dirtyTripIds, deletedTripIds) {
  const dirtySet = new Set(dirtyTripIds)
  const deletedSet = new Set(deletedTripIds)
  const batch = writeBatch(db)
  let opCount = 0

  for (const trip of trips) {
    if (dirtySet.has(trip.id) && !deletedSet.has(trip.id)) {
      const ref = doc(db, 'users', uid, 'trips', trip.id)
      const payload = sanitizeForFirestore({
        id: trip.id,
        title: trip.title || 'My Road Trip',
        activeDayId: trip.activeDayId || trip.days?.[0]?.id || 'day-1',
        days: trip.days || [],
      })
      batch.set(ref, { ...payload, updatedAt: serverTimestamp() })
      opCount++
    }
  }

  for (const delId of deletedSet) {
    const ref = doc(db, 'users', uid, 'trips', delId)
    batch.delete(ref)
    opCount++
  }

  if (opCount === 0) return 0
  await batch.commit()
  return opCount
}
