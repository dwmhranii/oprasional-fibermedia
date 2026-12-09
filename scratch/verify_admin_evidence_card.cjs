const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const SCRATCH_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/scratch';
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_admin_ev_card_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9478;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,850',
    'about:blank'
  ]);

  let ws;
  try {
    let targets = null;
    for (let i = 0; i < 25; i++) {
      await sleep(350);
      try {
        targets = await new Promise((resolve, reject) => {
          http.get(`http://127.0.0.1:${port}/json`, res => {
            let b = ''; res.on('data', c => b += c); res.on('end', () => resolve(JSON.parse(b)));
          }).on('error', reject);
        });
        if (Array.isArray(targets) && targets[0]?.webSocketDebuggerUrl) break;
      } catch {}
    }
    if (!targets?.[0]?.webSocketDebuggerUrl) throw new Error('Chrome DevTools failed to start');

    ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    let cmdId = 1;
    const cbs = new Map();
    const errors = [];

    function send(m, p = {}) {
      return new Promise((resolve, reject) => {
        const i = cmdId++; cbs.set(i, { resolve, reject });
        ws.send(JSON.stringify({ id: i, method: m, params: p }));
      });
    }

    ws.onmessage = e => {
      const d = JSON.parse(e.data);
      if (d.method === 'Network.responseReceived' && d.params.response.status >= 400) {
        errors.push(`HTTP ${d.params.response.status} ${d.params.response.url}`);
      }
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
        errors.push(`ConsoleError: ${d.params.args?.map(a => a.value || a.description).join(' ')}`);
      }
      if (d.method === 'Runtime.exceptionThrown') {
        errors.push(`Exception: ${d.params.exceptionDetails?.exception?.description?.slice(0, 200)}`);
      }
      if (d.id && cbs.has(d.id)) {
        const { resolve } = cbs.get(d.id); cbs.delete(d.id); resolve(d.result);
      }
    };

    await new Promise(r => ws.onopen = r);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');

    // Login
    await send('Page.navigate', { url: 'http://localhost:8000/login' });
    for (let i = 0; i < 25; i++) {
      await sleep(300);
      const hasInput = await send('Runtime.evaluate', { expression: `!!document.querySelector('form input')`, returnByValue: true });
      if (hasInput?.result?.value) break;
    }

    await send('Runtime.evaluate', {
      expression: `(() => {
        const inputs = Array.from(document.querySelectorAll('form input'));
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(inputs[0], 'superadmin@example.com');
        inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
        setter.call(inputs[1], 'password');
        inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
      })()`
    });
    await sleep(100);
    await send('Runtime.evaluate', { expression: `document.querySelector('form button[type="submit"]')?.click()` });
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const loggedIn = await send('Runtime.evaluate', { expression: `window.location.pathname !== '/login'`, returnByValue: true });
      if (loggedIn?.result?.value) break;
    }

    // Open Work Orders
    await send('Page.navigate', { url: 'http://localhost:8000/work-orders' });
    for (let i = 0; i < 40; i++) {
      await sleep(400);
      const ready = await send('Runtime.evaluate', {
        expression: `document.body.innerText.includes('COMP-20261122-0001')`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }

    // Open Detail Modal for COMP-20261122-0001
    await send('Runtime.evaluate', {
      expression: `(() => {
        const rows = Array.from(document.querySelectorAll('tbody tr'));
        const row = rows.find(r => r.innerText.includes('COMP-20261122-0001'));
        const detailBtn = Array.from(row.querySelectorAll('button')).find(b => b.innerText.includes('Detail'));
        (detailBtn || row).click();
      })()`
    });

    for (let i = 0; i < 35; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `(() => {
          const dlg = document.querySelector('[role="dialog"]');
          return Boolean(dlg && !dlg.innerText.includes('Memuat detail lengkap tiket') && dlg.innerText.includes('Bukti & Absensi'));
        })()`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }

    await sleep(600);
    // Click Tab "Bukti & Absensi" (Radix UI TabsTrigger listens to focus/pointerdown/mousedown)
    await send('Runtime.evaluate', {
      expression: `(() => {
        const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
        const evTab = tabs.find(t => t.innerText && t.innerText.includes('Bukti & Absensi'));
        if (!evTab) return false;
        evTab.focus();
        evTab.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 }));
        evTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
        evTab.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 }));
        evTab.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
        evTab.click();
        return true;
      })()`,
      returnByValue: true
    });
    for (let i = 0; i < 20; i++) {
      await sleep(250);
      const hasEv = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('[role="dialog"]')?.innerText.includes('Card Tinjauan Admin'))`,
        returnByValue: true
      });
      if (hasEv?.result?.value) break;
    }

    // Reset any prior approvals first so test starts clean at 0/6
    for (let k = 0; k < 10; k++) {
      const cancelState = await send('Runtime.evaluate', {
        expression: `(() => {
          const dlg = document.querySelector('[role="dialog"]');
          const cancelBtns = Array.from(dlg?.querySelectorAll('button') || []).filter(b => b.innerText.trim() === 'Batalkan');
          if (cancelBtns.length === 0) return { remaining: 0 };
          const activeBtn = cancelBtns.find(b => !b.disabled);
          if (activeBtn) activeBtn.click();
          return { remaining: cancelBtns.length };
        })()`,
        returnByValue: true
      });
      if ((cancelState?.result?.value?.remaining || 0) === 0) break;
      await sleep(500);
    }
    for (let i = 0; i < 15; i++) {
      const zero = await send('Runtime.evaluate', {
        expression: `document.querySelector('[role="dialog"]')?.innerText.includes('Progres Tinjauan Admin: 0/6') || false`,
        returnByValue: true
      });
      if (zero?.result?.value) break;
      await sleep(250);
    }

    // Light Desktop check + click "Setujui" on first evidence item ("Foto Sebelum Pengerjaan")
    const beforeState = await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        return {
          hasCard: dlg?.innerText.includes('Card Tinjauan Admin') || false,
          progressText: (dlg?.innerText.match(/Progres Tinjauan Admin:[^\\n]+/) || [''])[0],
          approveItemCount: Array.from(dlg?.querySelectorAll('button') || []).filter(b => b.innerText.trim() === 'Setujui').length,
          hasApproveAll: dlg?.innerText.includes('Setujui Semua Bukti') || false,
          sample: (dlg?.innerText || '').slice(0, 500),
        };
      })()`,
      returnByValue: true
    });
    console.log('BEFORE APPROVE STATE:', JSON.stringify(beforeState.result.value));
    if (!beforeState.result.value.hasCard || beforeState.result.value.approveItemCount < 5) {
      throw new Error('Expected Card Tinjauan Admin with per-item Setujui buttons, got: ' + JSON.stringify(beforeState.result.value));
    }

    // Click first "Setujui" button
    const clickedSetujui = await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const approveBtn = Array.from(dlg.querySelectorAll('button')).find(b => b.innerText.trim() === 'Setujui');
        if (!approveBtn) return false;
        approveBtn.click();
        return true;
      })()`,
      returnByValue: true
    });
    console.log('CLICKED SETUJUI:', clickedSetujui?.result?.value);

    for (let i = 0; i < 25; i++) {
      await sleep(300);
      const st = await send('Runtime.evaluate', {
        expression: `(() => {
          const t = document.querySelector('[role="dialog"]')?.innerText || '';
          const m = t.match(/Progres Tinjauan Admin:\\s*(\\d+)\\/(\\d+)/);
          return m ? Number(m[1]) >= 1 : false;
        })()`,
        returnByValue: true
      });
      if (st?.result?.value) break;
    }

    // Scroll slightly inside dialog to show Card Tinjauan Admin nicely in screenshots
    await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const scroller = dlg?.querySelector('.overflow-y-auto');
        if (scroller) scroller.scrollTop = 260;
      })()`
    });
    await sleep(300);

    const afterApproveState = await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const txt = dlg?.innerText || '';
        return {
          progressText: (txt.match(/Progres Tinjauan Admin:[^\\n]+/) || [''])[0],
          approvedBadges: (txt.match(/Disetujui Admin/g) || []).length,
        };
      })()`,
      returnByValue: true
    });
    console.log('AFTER APPROVE STATE:', JSON.stringify(afterApproveState.result.value));
    if (afterApproveState.result.value.approvedBadges < 1) {
      throw new Error('Expected at least 1 Disetujui Admin badge after clicking Setujui');
    }

    // Force Light mode explicitly (since admin portal stores theme in localStorage)
    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('theme', 'light');
        localStorage.setItem('vite-ui-theme', 'light');
        document.documentElement.classList.remove('dark');
        document.documentElement.style.colorScheme = 'light';
      })()`
    });
    await sleep(300);

    const shotLight = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'card_tinjauan_admin_light_desktop.png'), Buffer.from(shotLight.data, 'base64'));

    // Dark Desktop check
    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('theme', 'dark');
        document.documentElement.classList.add('dark');
        document.documentElement.style.colorScheme = 'dark';
      })()`
    });
    await sleep(400);
    const shotDark = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'card_tinjauan_admin_dark_desktop.png'), Buffer.from(shotDark.data, 'base64'));

    // Mobile viewport check (390x844): open fresh page at 390x844 so fixed Dialog centers properly
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: 'http://localhost:8000/work-orders' });
    for (let i = 0; i < 35; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `document.body.innerText.includes('COMP-20261122-0001')`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }
    await send('Runtime.evaluate', {
      expression: `(() => {
        const rows = Array.from(document.querySelectorAll('tbody tr'));
        const row = rows.find(r => r.innerText.includes('COMP-20261122-0001'));
        const detailBtn = Array.from(row?.querySelectorAll('button') || []).find(b => b.innerText.includes('Detail'));
        (detailBtn || row)?.click();
      })()`
    });
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('[role="dialog"]') && !document.querySelector('[role="dialog"]').innerText.includes('Memuat detail'))`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }
    await sleep(400);
    await send('Runtime.evaluate', {
      expression: `(() => {
        const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
        const evTab = tabs.find(t => t.innerText && t.innerText.includes('Bukti & Absensi'));
        if (evTab) {
          evTab.focus();
          evTab.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 }));
          evTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
          evTab.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 }));
          evTab.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
          evTab.click();
        }
        setTimeout(() => {
          const scroller = document.querySelector('[role="dialog"] .overflow-y-auto');
          if (scroller) scroller.scrollTop = 320;
        }, 300);
      })()`
    });
    await sleep(700);
    const shotMobileDark = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'card_tinjauan_admin_dark_mobile.png'), Buffer.from(shotMobileDark.data, 'base64'));

    await send('Runtime.evaluate', {
      expression: `(() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.style.colorScheme = 'light';
      })()`
    });
    await sleep(400);
    const shotMobileLight = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'card_tinjauan_admin_light_mobile.png'), Buffer.from(shotMobileLight.data, 'base64'));

    // Reset any approved items back to pending ("Batalkan") so live DB COMP-20261122-0001 stays clean for the user
    for (let k = 0; k < 10; k++) {
      const cancelState = await send('Runtime.evaluate', {
        expression: `(() => {
          const dlg = document.querySelector('[role="dialog"]');
          const cancelBtns = Array.from(dlg?.querySelectorAll('button') || []).filter(b => b.innerText.trim() === 'Batalkan');
          if (cancelBtns.length === 0) return { remaining: 0 };
          const activeBtn = cancelBtns.find(b => !b.disabled);
          if (activeBtn) activeBtn.click();
          return { remaining: cancelBtns.length };
        })()`,
        returnByValue: true
      });
      if ((cancelState?.result?.value?.remaining || 0) === 0) break;
      await sleep(500);
    }

    console.log('ERRORS:', JSON.stringify(errors));
    if (errors.length > 0) throw new Error('Browser console/HTTP errors: ' + JSON.stringify(errors));
    console.log('CARD TINJAUAN ADMIN BROWSER CHECKS PASSED!');
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill('SIGKILL'); } catch {}
  }
}

run().catch(e => { console.error(e); process.exit(1); });
