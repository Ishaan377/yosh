// Draws the picture that shows up when somebody shares the link.   node scripts/og.mjs     (needs `npm run dev`)
import { chromium } from '@playwright/test'
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.goto((process.env.YOSH_URL ?? 'http://localhost:4310') + '/#/how') // for the fonts and the colours
await p.evaluate(() => {
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:url(/ride/first-wide.webp) 50% 46%/cover">
    <span class="plate" style="position:absolute;left:58px;top:46px;font-size:34px">Yosh</span>
    <h1 style="position:absolute;left:58px;top:136px;font-size:83px;line-height:.95">For everyone<br>who goes back<br>to check<br>the stove</h1></div>`
})
await p.waitForTimeout(700); await p.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 }); // and the same for the video, a little larger
if (process.argv[2]) { await p.setViewportSize({ width: 1280, height: 720 }); await p.evaluate(() => { document.querySelector('h1').style.cssText += 'top:150px;font-size:98px' }); await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 92 }) } // thumbnail
await b.close()
