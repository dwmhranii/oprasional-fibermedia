const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tokenData = JSON.parse(fs.readFileSync(path.join(__dirname, 'token.json'), 'utf8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_cust_map_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9365;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
    '--window-size=1400,900',
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}/json`, res => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve(JSON.parse(b)));
    }).on('error', reject);
  });

  const ws = new WebSocket(data[0].webSocketDebuggerUrl);
  let id = 1;
  const cbs = new Map();
  function send(m, p = {}) {
    return new Promise(r => {
      const i = id++;
      cbs.set(i, r);
      ws.send(JSON.stringify({ id: i, method: m, params: p }));
    });
  }

  await new Promise(r => ws.onopen = r);
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && cbs.has(m.id)) {
      cbs.get(m.id)(m.result);
      cbs.delete(m.id);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.navigate', { url: 'http://127.0.0.1:8000/login' });
  await new Promise(r => setTimeout(r, 2000));

  // Click quick login button Super Admin then click Masuk Administrator
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const saBtn = btns.find(b => b.innerText.includes('Super Admin'));
        if (saBtn) saBtn.click();
      })()
    `
  });

  await new Promise(r => setTimeout(r, 1000));

  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const submitBtn = btns.find(b => b.innerText.includes('Masuk Administrator'));
        if (submitBtn) submitBtn.click();
      })()
    `
  });

  await new Promise(r => setTimeout(r, 2000));

  // Navigate to customers
  await send('Page.navigate', { url: 'http://127.0.0.1:8000/customers' });

  // Poll until tab appears
  let tabClicked = false;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const res = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const btns = Array.from(document.querySelectorAll('button'));
          const tab = btns.find(b => b.innerText && b.innerText.includes('Peta Sebaran Pelanggan'));
          if (tab) {
            tab.click();
            return { success: true, text: tab.innerText };
          }
          return null;
        })()
      `,
      returnByValue: true
    });
    if (res && res.result && res.result.value) {
      tabClicked = true;
      console.log('Clicked Map Tab after', i + 1, 'seconds:', res.result.value);
      break;
    }
  }

  if (!tabClicked) {
    console.error('Could not click map tab');
  }

  // Wait for map and markers to load
  await new Promise(r => setTimeout(r, 6000));

  // Scroll down to show map
  await send('Runtime.evaluate', {
    expression: `window.scrollTo(0, 500);`
  });
  await new Promise(r => setTimeout(r, 1000));

  const stats = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const pins = document.querySelectorAll('.leaflet-customer-pin');
        const infoBar = document.querySelector('.space-y-3 .flex.items-center.justify-between');
        return {
          pinCount: pins.length,
          infoBarText: infoBar ? infoBar.innerText : 'none'
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Map Stats:', stats.result.value);

  // Take screenshot
  const s = await send('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(__dirname, 'verified_customers_map_real.png');
  fs.writeFileSync(outPath, Buffer.from(s.data, 'base64'));
  console.log('Saved screenshot to:', outPath);

  chrome.kill();
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
