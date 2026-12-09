const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const SCRATCH_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/scratch';
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_refine_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9482;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,850',
    'about:blank'
  ]);

  let ws;
  const errors = [];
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

    function send(m, p = {}) {
      return new Promise((resolve, reject) => {
        const i = cmdId++; cbs.set(i, { resolve, reject });
        ws.send(JSON.stringify({ id: i, method: m, params: p }));
      });
    }

    ws.onmessage = e => {
      const d = JSON.parse(e.data);
      if (d.method === 'Network.requestWillBeSent' && d.params.request.url.includes('evidence')) {
        console.log('NET REQ:', d.params.request.method, d.params.request.url);
      }
      if (d.method === 'Network.responseReceived' && d.params.response.url.includes('evidence')) {
        console.log('NET RES:', d.params.response.status, d.params.response.url);
      }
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

    // Fast & fresh login via POST /api/login
    const loginRes = await new Promise((resolve, reject) => {
      const body = JSON.stringify({ email: 'superadmin@example.com', password: 'password' });
      const req = http.request('http://localhost:8000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      }, res => {
        let b = ''; res.on('data', c => b += c); res.on('end', () => resolve(JSON.parse(b)));
      });
      req.on('error', reject);
      req.write(body);
      req.end();
    });
    const authPayload = loginRes?.data || loginRes;
    if (!authPayload?.token) throw new Error('API login failed: ' + JSON.stringify(loginRes));

    await send('Page.navigate', { url: 'http://localhost:8000/login' });
    await sleep(600);
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem('fm-admin:auth_token', ${JSON.stringify(authPayload.token)});
        localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
        localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
        localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authPayload.user)}));
        localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
      `
    });

    // 1. Test /work-orders Detail WO: no QA button + Setujui becomes Approved (buttons gone)
    await send('Page.navigate', { url: 'http://localhost:8000/work-orders' });
    for (let i = 0; i < 40; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `Array.from(document.querySelectorAll('tbody tr')).some(r => r.innerText.includes('COMP-20261122-0001'))`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }
    await sleep(400);
    const openClickRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const row = Array.from(document.querySelectorAll('tbody tr')).find(r => r.innerText.includes('COMP-20261122-0001'));
        if (!row) return { row: false, btn: false };
        const btn = Array.from(row.querySelectorAll('button')).find(b => b.innerText.includes('Detail'));
        (btn || row).click();
        return { row: true, btn: Boolean(btn) };
      })()`,
      returnByValue: true
    });
    console.log('OPEN CLICK:', JSON.stringify(openClickRes?.result?.value));
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('[role="dialog"]') && document.querySelectorAll('[role="tab"]').length >= 5 && !document.querySelector('[role="dialog"]').innerText.includes('Memuat detail'))`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }
    await sleep(300);
    const tabClickRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const evTab = Array.from(document.querySelectorAll('[role="tab"]')).find(t => t.innerText.includes('Bukti & Absensi'));
        if (!evTab) return { found: false, hasDialog: Boolean(document.querySelector('[role="dialog"]')), tabs: document.querySelectorAll('[role="tab"]').length };
        evTab.focus();
        evTab.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 }));
        evTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
        evTab.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 }));
        evTab.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
        evTab.click();
        return { found: true };
      })()`,
      returnByValue: true
    });
    console.log('TAB CLICKED:', JSON.stringify(tabClickRes?.result?.value));
    for (let i = 0; i < 20; i++) {
      await sleep(300);
      const readyCard = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('[role="dialog"]')?.innerText.includes('Card Tinjauan Admin'))`,
        returnByValue: true
      });
      if (readyCard?.result?.value) break;
    }

    const woCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const txt = dlg?.innerText || '';
        return {
          hasQaButton: txt.includes('Validasi & Setujui (QA/PIC)') || txt.includes('Telah Divalidasi QA/PIC'),
          hasCard: txt.includes('Card Tinjauan Admin'),
          setujuiCount: Array.from(dlg?.querySelectorAll('button') || []).filter(b => b.innerText.trim() === 'Setujui').length,
        };
      })()`,
      returnByValue: true
    });
    console.log('WO DETAIL CHECK:', JSON.stringify(woCheck.result.value));
    if (woCheck.result.value.hasQaButton) throw new Error('Validasi & Setujui (QA/PIC) must NOT exist on Admin panel');

    // Click first Setujui and verify buttons disappear and turn into "Approved"
    const clickSetujuiRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const btn = Array.from(dlg.querySelectorAll('button')).find(b => b.innerText.trim() === 'Setujui');
        if (!btn) return { clicked: false };
        btn.scrollIntoView({ block: 'center' });
        btn.click();
        return { clicked: true, disabled: btn.disabled, text: btn.innerText };
      })()`,
      returnByValue: true
    });
    console.log('CLICK SETUJUI RES:', JSON.stringify(clickSetujuiRes?.result?.value));
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const ok = await send('Runtime.evaluate', {
        expression: `(() => {
          const dlg = document.querySelector('[role="dialog"]');
          return (dlg?.innerText || '').includes('1/6 Bukti Disetujui');
        })()`,
        returnByValue: true
      });
      if (ok?.result?.value) break;
    }

    const afterItemApprove = await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const txt = dlg?.innerText || '';
        return {
          progressText: (txt.match(/Progres Tinjauan Admin:[^\\n]+/) || [''])[0],
          hasBatalkanButton: Array.from(dlg?.querySelectorAll('button') || []).some(b => b.innerText.trim() === 'Batalkan'),
          approvedPillCount: Array.from(dlg?.querySelectorAll('*') || []).filter(el => el.textContent?.trim() === 'Approved' && el.children.length <= 1).length,
          setujuiRemaining: Array.from(dlg?.querySelectorAll('button') || []).filter(b => b.innerText.trim() === 'Setujui').length,
        };
      })()`,
      returnByValue: true
    });
    console.log('AFTER ITEM APPROVE:', JSON.stringify(afterItemApprove.result.value));
    if (afterItemApprove.result.value.hasBatalkanButton || afterItemApprove.result.value.approvedPillCount < 1) {
      throw new Error('Approved item should hide buttons and show Approved badge');
    }

    await send('Runtime.evaluate', { expression: `document.documentElement.classList.remove('dark');` });
    await sleep(300);
    const shotWo = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'wo_detail_no_qa_approved.png'), Buffer.from(shotWo.data, 'base64'));

    // 2. Test /complaints/3 -> click "Tinjau Bukti & Approval" -> focused modal without duplicate tabs
    await send('Page.navigate', { url: 'http://localhost:8000/complaints/3' });
    for (let i = 0; i < 35; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Tinjau Bukti & Approval'))`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }
    const clickedCompBtn = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Tinjau Bukti & Approval'));
        if (!btn) return false;
        btn.click();
        return true;
      })()`,
      returnByValue: true
    });
    console.log('CLICKED COMPLAINT BTN:', clickedCompBtn?.result?.value);
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('[role="dialog"]')?.innerText.includes('Card Tinjauan Admin'))`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }
    await sleep(300);

    const complaintModalState = await send('Runtime.evaluate', {
      expression: `(() => {
        const dlg = document.querySelector('[role="dialog"]');
        return {
          hasDialog: Boolean(dlg),
          titleOk: dlg?.innerText.includes('Tinjauan Bukti & Approval Admin') || false,
          hasCard: dlg?.innerText.includes('Card Tinjauan Admin') || false,
          duplicateTabsCount: dlg?.querySelectorAll('[role="tab"]').length || 0,
          dlgText: (dlg?.innerText || '').slice(0, 300),
          errors: [],
        };
      })()`,
      returnByValue: true
    });
    console.log('COMPLAINT FOCUSED MODAL:', JSON.stringify(complaintModalState.result.value));
    if (!complaintModalState.result.value.hasCard || complaintModalState.result.value.duplicateTabsCount > 0) {
      throw new Error('Complaint modal must be focused (0 duplicate WO tabs), got: ' + JSON.stringify(complaintModalState.result.value));
    }

    const shotCompLight = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'complaint_focused_modal_light.png'), Buffer.from(shotCompLight.data, 'base64'));

    await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark');` });
    await sleep(300);
    const shotCompDark = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'complaint_focused_modal_dark.png'), Buffer.from(shotCompDark.data, 'base64'));

    console.log('ERRORS:', JSON.stringify(errors));
    if (errors.length > 0) throw new Error('Browser errors: ' + JSON.stringify(errors));
    console.log('ALL BROWSER CHECKS PASSED!');
  } finally {
    console.log('CAPTURED ERRORS:', JSON.stringify(errors));
    try { ws?.close(); } catch {}
    try { chrome.kill('SIGKILL'); } catch {}
  }
}

run().catch(e => { console.error(e); process.exit(1); });
