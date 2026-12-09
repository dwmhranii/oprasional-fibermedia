const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tokenData = JSON.parse(fs.readFileSync(path.join(__dirname, 'token.json'), 'utf8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_qa_modal_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9360;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
    '--window-size=1920,1080',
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
  await new Promise(r => setTimeout(r, 1500));

  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${tokenData.token}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(tokenData.user)}));
      localStorage.setItem('auth_token', '${tokenData.token}');
      localStorage.setItem('user', JSON.stringify(${JSON.stringify(tokenData.user)}));
    `
  });

  await send('Page.navigate', { url: 'http://127.0.0.1:8000/work-orders' });

  // Poll until rows appear
  let found = false;
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const check = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const rows = Array.from(document.querySelectorAll('tr'));
          const target = rows.find(r => r.innerText.includes('COMP-2026-00002'));
          if (target) {
            const btn = Array.from(target.querySelectorAll('button')).find(b => b.innerText.includes('Detail'));
            if (btn) {
              btn.click();
              return true;
            }
          }
          return false;
        })()
      `,
      returnByValue: true
    });
    if (check && check.result && check.result.value) {
      found = true;
      console.log('Successfully found and clicked COMP-2026-00002 after', i + 1, 'seconds');
      break;
    }
  }

  if (!found) {
    console.error('Could not find row COMP-2026-00002');
    chrome.kill();
    process.exit(1);
  }

  // Wait for modal to render
  await new Promise(r => setTimeout(r, 2000));

  // Click tab "Bukti & Absensi"
  const tabClicked = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
        const tab = tabs.find(t => t.innerText.includes('Bukti & Absensi') || t.getAttribute('value') === 'evidence');
        if (tab) {
          tab.focus();
          tab.click();
          tab.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          tab.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
          tab.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          tab.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          return { success: true, text: tab.innerText };
        }
        return { success: false, tabsCount: tabs.length };
      })()
    `,
    returnByValue: true
  });
  console.log('Tab Bukti & Absensi clicked:', tabClicked.result.value);

  await new Promise(r => setTimeout(r, 2000));

  // Inspect modal content
  const modalInfo = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) return { error: 'No modal dialog' };

        const btns = Array.from(modal.querySelectorAll('button')).map(b => ({
          text: b.innerText.trim(),
          disabled: b.disabled,
          title: b.title
        })).filter(b => b.text.length > 0 && b.text.length < 50);

        const bannerText = modal.innerText;
        return {
          btns,
          hasWaitingBanner: bannerText.includes('Menunggu Penyelesaian Pekerjaan Lapangan (Tahap 1: Pengerjaan)'),
          hasReadyBanner: bannerText.includes('Pekerjaan Siap Diselesaikan Admin'),
          modalTextSample: bannerText.substring(0, 500)
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Modal Info:', JSON.stringify(modalInfo.result.value, null, 2));

  // Capture screenshot
  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(__dirname, 'verified_qa_guard_modal.png');
  fs.writeFileSync(outPath, Buffer.from(screenshot.data, 'base64'));
  console.log('Screenshot saved to:', outPath);

  chrome.kill();
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
