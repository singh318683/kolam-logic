// Generates the app icon / splash source art from the game's own kolam look, then
// `npx capacitor-assets generate --android` turns them into every Android density.
// Run:  npm run android:assets
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'

const BG = '#2a0812', BG2 = '#4a0f22', RICE = '#fff3dc', GOLD = '#ffb703', PINK = '#ff4d8d'
mkdirSync('assets', { recursive: true })
mkdirSync('store', { recursive: true })

const petal = (len, w) => `M0,0 C${w},${-len * 0.35} ${w},${-len * 0.75} 0,${-len} C${-w},${-len * 0.75} ${-w},${-len * 0.35} 0,0 Z`

// The kolam flower: four pink petals, four gold petals between them, a rice-white centre, and a ring of pulli dots.
function flower(size, scale, ring = true) {
  const c = size / 2
  const big = petal(150, 56), small = petal(108, 40)
  let g = `<g transform="translate(${c} ${c}) scale(${scale})">`
  for (let i = 0; i < 4; i++) g += `<path d="${big}" fill="${PINK}" transform="rotate(${i * 90})"/>`
  for (let i = 0; i < 4; i++) g += `<path d="${small}" fill="${GOLD}" transform="rotate(${45 + i * 90})"/>`
  g += `<circle r="24" fill="${RICE}"/>`
  if (ring) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      g += `<circle cx="${(Math.cos(a) * 190).toFixed(1)}" cy="${(Math.sin(a) * 190).toFixed(1)}" r="${i % 3 === 0 ? 11 : 8}" fill="${RICE}" opacity="0.92"/>`
    }
  }
  return g + '</g>'
}

function background(size) {
  const dots = []
  const step = size / 12
  for (let y = 0; y <= 12; y++) for (let x = 0; x <= 12; x++) dots.push(`<circle cx="${x * step}" cy="${y * step}" r="${size * 0.0042}" fill="${RICE}" opacity="0.16"/>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#7a1830"/><stop offset="0.55" stop-color="${BG2}"/><stop offset="1" stop-color="${BG}"/></radialGradient></defs>
<rect width="${size}" height="${size}" fill="url(#g)"/>${dots.join('')}</svg>`
}
const fg = (size, scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${flower(size, scale)}</svg>`

const png = (svg) => sharp(Buffer.from(svg)).png()

// Adaptive icon layers (1024 canvas; the safe zone is the central ~61%, so the flower + ring stays inside it).
await png(background(1024)).toFile('assets/icon-background.png')
await png(fg(1024, 1.5)).toFile('assets/icon-foreground.png')
// Legacy / combined icon.
const bg1024 = await png(background(1024)).toBuffer()
const fg1024 = await png(fg(1024, 1.55)).toBuffer()
await sharp(bg1024).composite([{ input: fg1024 }]).png().toFile('assets/icon-only.png')
// Play Store icon, 512x512 (full bleed; Google Play rounds the corners itself).
const combined = await sharp(bg1024).composite([{ input: fg1024 }]).png().toBuffer()
await sharp(combined).resize(512, 512).png().toFile('store/play-icon-512.png')

// Splash: dark kolam background with the flower in the middle.
const S = 2732
const splashBg = await png(background(S)).toBuffer()
const splashFg = await png(fg(S, 1.55 * (S / 1024) * 0.62)).toBuffer()
await sharp(splashBg).composite([{ input: splashFg }]).png().toFile('assets/splash.png')
await sharp(splashBg).composite([{ input: splashFg }]).png().toFile('assets/splash-dark.png')
// Transparent flower for the Android 12+ system splash (drawn inside a circle, so it needs padding).
await png(fg(1152, 1.75)).toFile('assets/splash-icon.png')

// Preview sheet for humans (circle mask, rounded-square mask, Play icon, splash).
const base = await sharp(combined).resize(256, 256).png().toBuffer()
const mask = async (svg) => sharp(base).composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">' + svg + '</svg>'), blend: 'dest-in' }]).png().toBuffer()
const circle = await mask('<circle cx="128" cy="128" r="128"/>')
const squircle = await mask('<rect width="256" height="256" rx="72"/>')
const splashSm = await sharp('assets/splash.png').resize(240, 480, { fit: 'cover' }).png().toBuffer()
const sheet = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1130" height="540"><rect width="1130" height="540" fill="#e8e8ee"/></svg>')
await sharp(sheet).composite([
  { input: circle, left: 30, top: 40 }, { input: squircle, left: 310, top: 40 },
  { input: base, left: 590, top: 40 }, { input: splashSm, left: 860, top: 30 },
]).png().toFile('/workspace/kolam-shots/android-icon-preview.png')
console.log('icons generated')
