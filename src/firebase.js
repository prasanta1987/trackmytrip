import { initializeApp } from 'firebase/app'
import { GoogleAuthProvider, getAuth } from 'firebase/auth'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyD95G3DZOCnVY0B0hlhEBFBJM_t9sGI8C4',
  authDomain: 'startmytrip.firebaseapp.com',
  projectId: 'startmytrip',
  storageBucket: 'startmytrip.firebasestorage.app',
  messagingSenderId: '447873019725',
  appId: '1:447873019725:web:bbb4057087d88d5bd8d104',
}

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const googleProvider = new GoogleAuthProvider()

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
})
