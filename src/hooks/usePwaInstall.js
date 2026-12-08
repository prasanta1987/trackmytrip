import { useCallback, useEffect, useMemo, useState } from 'react'

const DISMISSED_KEY = 'routepulse_install_dismissed'

function detectStandalone() {
  if (typeof window === 'undefined') return false
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://'),
  )
}

function detectPlatform() {
  if (typeof navigator === 'undefined') {
    return { isIos: false, isAndroid: false, isMobile: false }
  }
  const ua = navigator.userAgent || ''
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isAndroid = /android/i.test(ua)
  return {
    isIos,
    isAndroid,
    isMobile: isIos || isAndroid,
  }
}

export function usePwaInstall({ onToast } = {}) {
  const [isStandalone, setIsStandalone] = useState(() => detectStandalone())
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showBanner, setShowBanner] = useState(false)
  const [guideMode, setGuideMode] = useState(null) // null | 'ios' | 'browser'

  const platform = useMemo(() => detectPlatform(), [])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')

    function handleDisplayModeChange(e) {
      if (e.matches) {
        setIsStandalone(true)
        setShowBanner(false)
        setDeferredPrompt(null)
        setGuideMode(null)
      }
    }

    function handleBeforeInstallPrompt(e) {
      e.preventDefault()
      setDeferredPrompt(e)

      try {
        if (!detectStandalone() && sessionStorage.getItem(DISMISSED_KEY) !== 'true') {
          setShowBanner(true)
        }
      } catch {
        setShowBanner(true)
      }
    }

    function handleAppInstalled() {
      setIsStandalone(true)
      setDeferredPrompt(null)
      setShowBanner(false)
      setGuideMode(null)
      onToast?.('RoutePulse GPS installed! Launch it anytime from your home screen or desktop.', 'success')
    }

    mediaQuery?.addEventListener?.('change', handleDisplayModeChange)
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [onToast])

  const dismissBanner = useCallback(() => {
    setShowBanner(false)
    try {
      sessionStorage.setItem(DISMISSED_KEY, 'true')
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }, [])

  const closeGuide = useCallback(() => {
    setGuideMode(null)
  }, [])

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt
      setDeferredPrompt(null)
      try {
        await promptEvent.prompt()
        const choice = await promptEvent.userChoice
        if (choice?.outcome === 'accepted') {
          setShowBanner(false)
          setGuideMode(null)
        }
      } catch {
        setGuideMode(platform.isIos ? 'ios' : 'browser')
      }
      return
    }

    setShowBanner(false)
    setGuideMode(platform.isIos ? 'ios' : 'browser')
  }, [deferredPrompt, platform.isIos])

  return {
    isStandalone,
    hasNativePrompt: Boolean(deferredPrompt),
    showBanner: showBanner && !isStandalone,
    guideMode,
    platform,
    promptInstall,
    dismissBanner,
    closeGuide,
  }
}
