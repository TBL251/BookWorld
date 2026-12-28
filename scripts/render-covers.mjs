// Turns design/covers/*.svg into public/covers/*.webp. Usage: node scripts/render-covers.mjs [version]
// Pictures have no words: title and author are set by the site. A changed picture needs a new version in its
// name, because browsers may keep the old file.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const version = process.argv[2] ?? '1'
const folder = new URL('../design/covers/', import.meta.url)
const defs = readFileSync(new URL('shared.svgfrag', folder), 'utf8')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
for (const file of readdirSync(folder).filter((name) => name.endsWith('.svg'))) {
  const svg = readFileSync(new URL(file, folder), 'utf8').replace('<!--shared-->', defs)
  const data = await page.evaluate(async (source) => {
    const image = new Image()
    image.src = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }))
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 900 })
    canvas.getContext('2d').drawImage(image, 0, 0, 600, 900)
    return canvas.toDataURL('image/webp', 0.8).split(',')[1]
  }, svg)
  const name = `${file.replace('.svg', '')}-v${version}.webp`
  writeFileSync(new URL(`../public/covers/${name}`, import.meta.url), Buffer.from(data, 'base64'))
  console.log(name, Math.round((data.length * 3) / 4 / 1024), 'KB')
}
await browser.close()
