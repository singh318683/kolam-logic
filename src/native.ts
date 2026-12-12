import { handleBack } from './backStack'

/**
 * Extra setup that only runs inside the Capacitor Android app. On the web this returns immediately,
 * so the website behaves exactly as before.
 */
export function initNative(): void {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  if (!cap?.isNativePlatform?.()) return

  const root = document.documentElement
  root.classList.add('native')

  // No pinch / double-tap zoom inside the app.
  const vp = document.querySelector('meta[name="viewport"]')
  if (vp) vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover')

  // Android back button: close the top-most overlay first, otherwise leave the app.
  void import('@capacitor/app').then(({ App }) => {
    void App.addListener('backButton', () => {
      if (!handleBack()) void App.exitApp()
    })
  })
}
