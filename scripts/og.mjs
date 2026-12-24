// Draws the picture that shows up when somebody shares the link.   node scripts/og.mjs     (needs `npm run dev`)
import { chromium } from '@playwright/test'
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.goto((process.env.YOSH_URL ?? 'http://localhost:4310') + '/#/how') // for the fonts and the colours
await p.evaluate(() => {
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:url(/ride/first-wide.webp) 50% 46%/cover">
    <span class="plate" style="position:absolute;left:58px;top:46px;font-size:34px">Yosh</span>
    <h1 style="position:absolute;left:58px;top:134px;font-size:91px;line-height:.96">Did you turn<br>off the stove?</h1>
    <p style="position:absolute;left:60px;top:346px;width:420px;font-size:27px;line-height:1.36;font-weight:500">Point at it, say it out loud, and an AI checks the spot.</p></div>`
})
await p.waitForTimeout(700); await p.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 }); await b.close()
