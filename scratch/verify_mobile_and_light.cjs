const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testViewportAndTheme(name, width, height, theme) {
  const tokenData = JSON.parse(fs.readFileSync('scratch/qa_user_token.json', 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_qa_' + name + '_' + Date.now());
  const port = 9405 + Math.floor(Math.random() * 50);
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    `--window-size=${width},${height}`,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  const data = await new Promise(res => http.get('http://127.0.0.1:' + port + '/json', r => {
    let b = ''; r.on('data', c => b += c); r.on('end', () => res(JSON.parse(b)));
  }));
  const ws = new WebSocket(data[0].webSocketDebuggerUrl);
  let id = 1;
  const cbs = new Map();
  const consoleErrors = [];
  function send(m, p = {}) {
    return new Promise(r => {
      const i = id++; cbs.set(i, r);
      ws.send(JSON.stringify({ id: i, method: m, params: p }));
    });
  }
  ws.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(d.params.exceptionDetails?.exception?.description || 'Exception');
    }
    if (d.id && cbs.has(d.id)) { const cb = cbs.get(d.id); cbs.delete(d.id); cb(d.result); }
  };
  await new Promise(r => ws.onopen = r);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  await new Promise(r => setTimeout(r, 1500));

  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fmp_field_token', ${JSON.stringify(tokenData.token)});
      localStorage.setItem('fmp_field_user', ${JSON.stringify(JSON.stringify(tokenData.user))});
      localStorage.setItem('fm_isp_theme_mode', ${JSON.stringify(theme)});
    `
  });
  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });

  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', {
      expression: `document.body.innerText.includes('COMP-20261122-0001') || document.body.innerText.includes('Antrean Perlu Validasi Mutu')`
    });
    if (chk.result && chk.result.value) break;
  }

  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const dismissBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Nanti Saja'));
        if (dismissBtn) dismissBtn.click();
        const btns = Array.from(document.querySelectorAll('nav button, footer button'));
        const btn = btns.find(b => b.textContent && b.textContent.includes('Validasi QA'));
        if (btn) btn.click();
      })()
    `
  });

  // Wait up to 10s for COMP-20261122-0001 on WorkOrdersScreen
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', {
      expression: `document.body.innerText.includes('COMP-20261122-0001')`
    });
    if (chk.result && chk.result.value) break;
  }
  await new Promise(r => setTimeout(r, 500));

  const res = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const t = document.body.innerText;
        return {
          hasLihatDetailWo: t.includes('Lihat Detail WO'),
          hasMenungguValidasi: t.includes('Menunggu Validasi QA / Admin'),
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        };
      })()
    `,
    returnByValue: true
  });

  const artifactDir = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';
  const scr = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, `verified_${name}.png`), Buffer.from(scr.data, 'base64'));

  console.log(`[${name}]`, JSON.stringify(res.result.value), 'errors:', consoleErrors.length);
  ws.close();
  chrome.kill();
}

(async () => {
  await testViewportAndTheme('mobile_light', 390, 844, 'day');
  await testViewportAndTheme('mobile_dark', 390, 844, 'dark');
  await testViewportAndTheme('desktop_light', 1366, 850, 'day');
})();
