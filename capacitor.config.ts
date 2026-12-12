import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.ikshana.kolamlogic',
  appName: 'Kolam Logic',
  webDir: 'dist',
  backgroundColor: '#2a0812',
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // Edge-to-edge: the web view draws under the system bars and the page's env(safe-area-inset-*) padding
    // keeps content clear of them. DARK = light icons, to match the dark maroon theme.
    SystemBars: {
      style: 'DARK',
    },
  },
}

export default config
