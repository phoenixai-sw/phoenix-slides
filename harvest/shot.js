const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--no-sandbox'] });
  const files = fs.readdirSync('.').filter(f => f.startsWith('slide_') && f.endsWith('.html'));
  for (const f of files) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto('file://' + __dirname + '/' + f, { waitUntil: 'networkidle', timeout: 15000 }).catch(()=>{});
    await page.waitForTimeout(1500);
    const tag = f.replace('slide_','').replace('.html','');
    await page.screenshot({ path: `shot_${tag}.jpg`, clip: { x:0, y:0, width:1280, height:720 } });
    console.log('shot', tag);
    await page.close();
  }
  await browser.close();
})();
