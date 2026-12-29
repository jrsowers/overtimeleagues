/** Writes the standalone logo files from the same shapes the app draws: npx tsx scripts/brand.tsx */
import { readFileSync, writeFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from '@playwright/test'
import { BRAND, LOGO_WIDTH, LogoShapes, MarkShapes } from '../src/components/brand/logo'

const svg = (w: number, hgt: number, body: string, bg = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hgt}">${bg}${body}</svg>\n`
const mark = (ink: string) => renderToStaticMarkup(h(MarkShapes, { ink })),
  logo = (ink: string) => renderToStaticMarkup(h(LogoShapes, { ink }))
const tile = (r: number) =>
  svg(
    128,
    128,
    `<g transform="translate(10 9) scale(1.08)">${mark(BRAND.white)}</g>`,
    `<rect width="128" height="128" rx="${r}" fill="${BRAND.navy}"/>`,
  )
writeFileSync('public/brand/mark-navy.svg', svg(100, 99, mark(BRAND.navy)))
writeFileSync('public/brand/mark-white.svg', svg(100, 99, mark(BRAND.white)))
writeFileSync('public/brand/logo-navy.svg', svg(LOGO_WIDTH, 99, logo(BRAND.navy)))
writeFileSync('public/brand/logo-white.svg', svg(LOGO_WIDTH, 99, logo(BRAND.white)))
writeFileSync('src/app/icon.svg', tile(28))
async function main() {
  const b = await chromium.launch(),
    p = await b.newPage()
  const shot = async (w: number, hgt: number, html: string, path: string) => {
    await p.setViewportSize({ width: w, height: hgt })
    await p.setContent(`<body style="margin:0">${html}</body>`)
    await p.screenshot({ path })
  }
  await shot(180, 180, `<div style="width:180px;height:180px">${tile(0)}</div>`, 'src/app/apple-icon.png')
  const yards = Array.from(
    { length: 21 },
    (_, i) =>
      `<i style="position:absolute;top:0;bottom:0;left:${i * 5}%;width:2px;background:rgba(255,255,255,${i % 2 ? 0.03 : 0.07})"></i>`,
  ).join('')
  await shot(
    1200,
    630,
    `<div style="position:relative;width:1200px;height:630px;background:${BRAND.navy};display:grid;place-content:center;justify-items:center;gap:34px">${yards}<div style="width:860px;position:relative">${svg(LOGO_WIDTH, 99, logo(BRAND.white))}</div><div style="position:relative;font:600 34px system-ui;color:#b9c8e4">Pick 16 players. Ride them through the playoffs.</div></div>`,
    'public/brand/og-image.png',
  )
  // What a shared link to /intro shows: the video's opening card, with a play button so it reads as a video.
  const card = readFileSync('public/video/how-it-works-wide.jpg').toString('base64')
  await shot(
    1200,
    630,
    `<div style="position:relative;width:1200px;height:630px;background:url(data:image/jpeg;base64,${card}) bottom/cover"><svg viewBox="0 0 84 84" style="position:absolute;left:558px;top:522px;width:84px"><circle cx="42" cy="42" r="42" fill="${BRAND.orange}"/><path fill="#fff" d="M33 25v34l28-17z"/></svg></div>`,
    'public/video/share.jpg',
  )
  // Email apps drop SVGs and recolor backgrounds in dark mode, so the navy is part of the picture.
  await shot(
    960,
    240,
    `<div style="width:960px;height:240px;background:${BRAND.navy};display:grid;place-items:center"><div style="width:560px">${svg(LOGO_WIDTH, 99, logo(BRAND.white))}</div></div>`,
    'public/brand/email-header.png',
  )
  await shot(
    1500,
    820,
    `<div style="display:grid;grid-template-columns:1fr 1fr;height:820px"><div style="background:#fff;display:grid;place-items:center"><div style="width:560px">${svg(LOGO_WIDTH, 99, logo(BRAND.navy))}</div><div style="width:200px">${svg(100, 99, mark(BRAND.navy))}</div></div><div style="background:#0a1325;display:grid;place-items:center"><div style="width:560px">${svg(LOGO_WIDTH, 99, logo(BRAND.white))}</div><div style="display:flex;gap:30px;align-items:center"><div style="width:180px">${tile(28)}</div><div style="width:48px">${tile(28)}</div><div style="width:24px">${tile(28)}</div><div style="width:16px">${tile(28)}</div></div></div></div>`,
    process.argv[2] ?? '.data/logo-sheet.png',
  )
  await b.close()
}
main()
