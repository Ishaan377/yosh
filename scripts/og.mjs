// Makes public/og.png, the picture shown when someone shares the link. Needs `npm run dev`.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.goto(process.env.YOSH_URL ?? 'http://localhost:4310/'); await p.evaluate(() => document.fonts.ready)
await p.addStyleTag({ content: `*{animation:none!important} .mute,.hero-buttons,.hero .lead{display:none!important} .home>*:not(.hero):not(.paving){display:none!important}
 .hero{min-height:559px!important;height:559px;padding:0 70px!important;grid-template-columns:1.35fr 1fr!important;align-items:end!important} .hero-text{align-self:center!important;padding:0!important}
 .hero h1{font-size:92px!important;line-height:1.08} .hero-shingo{width:430px!important;margin-bottom:-22px!important}` })
await p.waitForTimeout(300); await p.screenshot({ path: 'public/og.png' }); await b.close()
