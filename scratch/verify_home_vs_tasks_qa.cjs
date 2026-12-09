const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const artifactDir = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';

async function runCase(name, width, height, theme, clickToExpired) {
  const tokenData = JSON.parse(fs.readFileSync('scratch/qa_user_token.json', 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_home_qa_' + name + '_' + Date.now());
  const port = 9420 + Math.floor(Math.random() * 50);
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    `--window-size=${width},${height}`,
    'about:blank'
  ]);

  let data = null;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 400));
    try {
      data = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:' + port + '/json', r => {
          let b = ''; r.on('data', c => b += c); r.on('end', () => resolve(JSON.parse(b)));
        }).on('error', reject);
      });
      if (Array.isArray(data) && data.length > 0 && data[0].webSocketDebuggerUrl) break;
    } catch {
      // Retry until DevTools port is ready
    }
  }
  if (!data || !data[0]?.webSocketDebuggerUrl) {
    throw new Error('Failed to connect to Chrome DevTools port ' + port);
  }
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

  for (let attempt = 0; attempt < 40; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', {
      expression: `document.body.innerText.includes('COMP-20261122-0001')`
    });
    if (chk.result && chk.result.value) break;
  }

  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const dismissBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Nanti Saja'));
        if (dismissBtn) dismissBtn.click();
        window.scrollTo(0, document.body.scrollHeight);
      })()
    `
  });
  await new Promise(r => setTimeout(r, 800));

  const homeInspect = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const t = document.body.innerText;
        return {
          hasPerluTinjauan0: t.includes('ANTREAN PERLU TINJAUAN QA (0)'),
          hasCheckingTerlewat1: t.includes('CHECKING QA TERLEWAT (1)'),
          hasTidakAdaPerluTinjauan: t.includes('Tidak Ada Tiket Perlu Tinjauan'),
          hasOldAntreanValidasi1: t.includes('ANTREAN PERLU VALIDASI MUTU (1)'),
          hasFalse1Tervalidasi: /1[\\s\\n]+Tervalidasi/.test(t),
          has0Tervalidasi: /0[\\s\\n]+Tervalidasi/.test(t),
          hasLihatDetailWo: t.includes('Lihat Detail WO'),
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        };
      })()
    `,
    returnByValue: true
  });

  const scrHome = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, `verified_${name}.png`), Buffer.from(scrHome.data, 'base64'));
  console.log(`[${name}]`, JSON.stringify(homeInspect.result.value), 'errors:', consoleErrors.length);

  if (clickToExpired) {
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Lihat Terlewat'));
          if (btn) btn.click();
        })()
      `
    });
    await new Promise(r => setTimeout(r, 1200));

    const tasksInspect = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const t = document.body.innerText;
          return {
            hasCheckingTerlewatCard: t.includes('CHECKING TERLEWAT'),
            hasPerluTinjauan0: /Perlu Tinjauan\\s*\\(0\\)/.test(t),
            hasTerlewat1: /Terlewat\\s*\\(1\\)/.test(t),
            hasTicketOnExpiredTab: t.includes('COMP-20261122-0001'),
            hasLihatDetailWo: t.includes('Lihat Detail WO')
          };
        })()
      `,
      returnByValue: true
    });
    const scrTasks = await send('Page.captureScreenshot');
    fs.writeFileSync(path.join(artifactDir, 'verified_qa_nav_to_expired_tab.png'), Buffer.from(scrTasks.data, 'base64'));
    console.log('[nav_to_expired_tab]', JSON.stringify(tasksInspect.result.value), 'errors:', consoleErrors.length);
  }

  ws.close();
  chrome.kill();
}

(async () => {
  const mode = process.argv[2];
  if (!mode || mode === 'dark') await runCase('qa_home_dark', 1366, 850, 'dark', true);
  if (!mode || mode === 'light') await runCase('qa_home_light', 1366, 850, 'day', false);
  if (!mode || mode === 'mobile') await runCase('qa_home_mobile', 390, 844, 'dark', false);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
