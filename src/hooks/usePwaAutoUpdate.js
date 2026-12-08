import { useCallback, useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

const APP_VERSION = import.meta.env.VITE_APP_VERSION || '1.0.0'
const BUILD_ID = import.meta.env.VITE_BUILD_ID || ''
const RELOADED_BUILD_KEY = 'routepulse_reloaded_build_id'

/**
 * Detects new app versions via both Workbox SW updates and /version.json,
 * then self-updates the PWA automatically.
 */
export function usePwaAutoUpdate(onToast) {
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const swRegRef = useRef(null)
  const updatingRef = useRef(false)
  const hadControllerAtMountRef = useRef(
    typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller)
  )

  const { updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        swRegRef.current = registration
      }
    },
    onNeedRefresh() {
      if (updatingRef.current) return
      updatingRef.current = true
      onToast?.('Updating RoutePulse GPS to the latest version...', 'info')
      void updateServiceWorker(true)
    },
  })

  const triggerReloadToNewVersion = useCallback(
    async (remoteVersion, remoteBuildId) => {
      if (updatingRef.current) return
      updatingRef.current = true

      try {
        sessionStorage.setItem(RELOADED_BUILD_KEY, remoteBuildId || remoteVersion)
      } catch {
        // Ignore sessionStorage errors.
      }

      onToast?.(
        `New version v${remoteVersion} available — updating app...`,
        'success'
      )

      try {
        await swRegRef.current?.update()
        await updateServiceWorker(true)
      } catch {
        // Fallback reload below.
      }

      setTimeout(() => {
        window.location.reload()
      }, 900)
    },
    [onToast, updateServiceWorker]
  )

  const checkForUpdate = useCallback(
    async (manual = false) => {
      if (updatingRef.current) return
      if (manual) setCheckingUpdate(true)

      try {
        await swRegRef.current?.update()

        const res = await fetch(`/version.json?t=${Date.now()}`, {
          cache: 'no-store',
        })
        if (res.ok) {
          const remote = await res.json()
          const remoteBuildId = remote.buildId || ''
          const remoteVersion = remote.version || APP_VERSION
          let alreadyReloaded = ''
          try {
            alreadyReloaded = sessionStorage.getItem(RELOADED_BUILD_KEY) || ''
          } catch {
            // Ignore storage errors.
          }

          const hasNewerVersion =
            remoteVersion !== APP_VERSION ||
            (remoteBuildId && BUILD_ID && remoteBuildId !== BUILD_ID)

          if (hasNewerVersion && alreadyReloaded !== (remoteBuildId || remoteVersion)) {
            await triggerReloadToNewVersion(remoteVersion, remoteBuildId)
            return
          }
        }

        if (manual) {
          onToast?.(`RoutePulse GPS v${APP_VERSION} is up to date`, 'info')
        }
      } catch {
        if (manual) {
          onToast?.(`Running v${APP_VERSION} (offline — update check skipped)`, 'info')
        }
      } finally {
        if (manual) setCheckingUpdate(false)
      }
    },
    [onToast, triggerReloadToNewVersion]
  )

  useEffect(() => {
    const timer = setTimeout(() => {
      void checkForUpdate(false)
    }, 3000)

    const interval = setInterval(() => {
      void checkForUpdate(false)
    }, 5 * 60 * 1000)

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false)
      }
    }

    function handleControllerChange() {
      if (!hadControllerAtMountRef.current || updatingRef.current) return
      updatingRef.current = true
      onToast?.('App updated to latest version — reloading...', 'success')
      setTimeout(() => {
        window.location.reload()
      }, 600)
    }

    function handleOnline() {
      checkForUpdate(false)
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('online', handleOnline)
    navigator.serviceWorker?.addEventListener('controllerchange', handleControllerChange)

    return () => {
      clearTimeout(timer)
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('online', handleOnline)
      navigator.serviceWorker?.removeEventListener('controllerchange', handleControllerChange)
    }
  }, [checkForUpdate, onToast])

  return {
    appVersion: APP_VERSION,
    checkingUpdate,
    checkForUpdate: () => checkForUpdate(true),
  }
}
