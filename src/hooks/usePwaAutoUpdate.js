import { useCallback, useEffect, useRef, useState } from 'react'

const INITIAL_VERSION = import.meta.env.VITE_APP_VERSION || '1.0.0'
const RELOADED_CACHE_KEY = 'routepulse_reloaded_sw_cache'

function extractVersionFromCacheName(cacheName) {
  if (!cacheName) return null
  const match = cacheName.match(/v?(\d+\.\d+\.\d+(?:[-+.\w]*)?)$/)
  return match?.[1] || cacheName
}

function parseSwCacheName(swText) {
  if (!swText) return null
  const match = swText.match(/CACHE_NAME\s*=\s*['"]([^'"]+)['"]/)
  return match?.[1] || null
}

/**
 * Registers /sw.js (copied from public/sw.js outside dist) and automatically
 * detects version/CACHE_NAME updates so the PWA reloads itself seamlessly.
 */
export function usePwaAutoUpdate(onToast) {
  const [appVersion, setAppVersion] = useState(INITIAL_VERSION)
  const [checkingUpdate, setCheckingUpdate] = useState(false)

  const swRegRef = useRef(null)
  const updatingRef = useRef(false)
  const currentCacheNameRef = useRef(null)
  const hadControllerAtMountRef = useRef(
    typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller)
  )

  const triggerReload = useCallback(
    (nextVersion, nextCacheName) => {
      if (updatingRef.current) return
      updatingRef.current = true

      try {
        if (nextCacheName) {
          sessionStorage.setItem(RELOADED_CACHE_KEY, nextCacheName)
        }
      } catch {
        // Ignore sessionStorage errors.
      }

      onToast?.(
        nextVersion
          ? `New version v${nextVersion} detected — updating app...`
          : 'App updated to latest version — reloading...',
        'success'
      )

      setTimeout(() => {
        window.location.reload()
      }, 700)
    },
    [onToast]
  )

  const checkForUpdate = useCallback(
    async (manual = false) => {
      if (updatingRef.current) return
      if (manual) setCheckingUpdate(true)

      try {
        const reg = swRegRef.current || (await navigator.serviceWorker?.getRegistration?.('/'))
        if (reg) {
          swRegRef.current = reg
          await reg.update()
        }

        const res = await fetch(`/sw.js?t=${Date.now()}`, { cache: 'no-store' })
        if (res.ok) {
          const swText = await res.text()
          const remoteCacheName = parseSwCacheName(swText)
          const remoteVersion = extractVersionFromCacheName(remoteCacheName)

          if (remoteVersion) {
            setAppVersion(remoteVersion)
          }

          if (remoteCacheName) {
            let alreadyReloaded = ''
            try {
              alreadyReloaded = sessionStorage.getItem(RELOADED_CACHE_KEY) || ''
            } catch {
              // Ignore storage errors.
            }

            const prevCacheName = currentCacheNameRef.current
            if (!prevCacheName) {
              currentCacheNameRef.current = remoteCacheName
              // Also catch if this running bundle was built with a different initial version
              // than /sw.js and hasn't reloaded into that cache name yet.
              if (
                remoteVersion &&
                remoteVersion !== INITIAL_VERSION &&
                alreadyReloaded !== remoteCacheName
              ) {
                await reg?.update().catch(() => {})
                triggerReload(remoteVersion, remoteCacheName)
                return
              }
            } else if (remoteCacheName !== prevCacheName && alreadyReloaded !== remoteCacheName) {
              await reg?.update().catch(() => {})
              triggerReload(remoteVersion, remoteCacheName)
              return
            }
          }
        }

        if (manual) {
          onToast?.(`RoutePulse GPS v${appVersion} is up to date`, 'info')
        }
      } catch {
        if (manual) {
          onToast?.(`Running v${appVersion} (offline — update check skipped)`, 'info')
        }
      } finally {
        if (manual) setCheckingUpdate(false)
      }
    },
    [appVersion, onToast, triggerReload]
  )

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return undefined

    let active = true

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (!active) return
        swRegRef.current = reg
      })
      .catch((err) => {
        console.warn('RoutePulse PWA ServiceWorker registration failed:', err)
      })

    const startupTimer = setTimeout(() => {
      void checkForUpdate(false)
    }, 2000)

    const periodicTimer = setInterval(() => {
      void checkForUpdate(false)
    }, 5 * 60 * 1000)

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false)
      }
    }

    function handleOnline() {
      void checkForUpdate(false)
    }

    function handleControllerChange() {
      if (!hadControllerAtMountRef.current || updatingRef.current) return
      triggerReload(null, currentCacheNameRef.current)
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('online', handleOnline)
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)

    return () => {
      active = false
      clearTimeout(startupTimer)
      clearInterval(periodicTimer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('online', handleOnline)
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
    }
  }, [checkForUpdate, triggerReload])

  return {
    appVersion,
    checkingUpdate,
    checkForUpdate: () => checkForUpdate(true),
  }
}
