const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    permissions: ['geolocation'],
    geolocation: { latitude: -8.1145, longitude: 112.6420 }
  });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:8000/pwa...');
  await page.goto('http://localhost:8000/pwa', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  console.log('Taking PWA dashboard screenshot...');
  await page.screenshot({ path: path.join(__dirname, 'pwa_dashboard_verified.png') });

  // If there's a login screen or WO item:
  const woCard = page.locator('text=COMP-20261122-0001').first();
  if (await woCard.count() > 0) {
    console.log('Found ticket card, clicking...');
    await woCard.click();
    await page.waitForTimeout(1500);

    // Click Tab 3 (Validasi GPS) if available
    const tab3 = page.locator('text=Validasi GPS').first();
    if (await tab3.count() > 0) {
      console.log('Clicking Validasi GPS tab...');
      await tab3.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(__dirname, 'pwa_phase2_modal_verified.png') });
      console.log('Saved pwa_phase2_modal_verified.png');
    }
  } else {
    console.log('Ticket card not directly visible, checking text on page...');
    const bodyText = await page.innerText('body');
    console.log('Body text preview:', bodyText.substring(0, 300));
  }

  await browser.close();
  console.log('Done verify.');
})();
