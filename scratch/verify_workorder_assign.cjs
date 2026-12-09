const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_wo_verify3_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9342;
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
    if (m.id && cbs.has(m.id)) { cbs.get(m.id)(m.result); cbs.delete(m.id); }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 1500));

  const authData = JSON.parse(fs.readFileSync(__dirname + '/token.json', 'utf8'));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${authData.token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authData.user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `,
    returnByValue: true
  });

  await send('Page.navigate', { url: 'http://localhost:8000/work-orders' });
  await new Promise(r => setTimeout(r, 5000));

  console.log('=== Step 3: Open Quick Assign ===');
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const rows = Array.from(document.querySelectorAll('tbody tr'));
        const targetRow = rows.find(r => r.innerText.includes('TSK-20261112-1FXN'));
        const gantiBtn = Array.from(targetRow.querySelectorAll('button')).find(b => b.innerText.includes('Ganti Tim') || b.innerText.includes('Tugaskan'));
        gantiBtn.click();
      })()
    `,
    returnByValue: true
  });
  await new Promise(r => setTimeout(r, 1500));

  console.log('=== Step 4: Click Pilih Manual ===');
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const dialog = document.querySelector('[role="dialog"]');
        const manualBtn = Array.from(dialog.querySelectorAll('button')).find(b => b.innerText.includes('Pilih Manual'));
        manualBtn.click();
      })()
    `,
    returnByValue: true
  });
  await new Promise(r => setTimeout(r, 1000));

  console.log('=== Step 5: Select Team ===');
  const selectResult = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const dialog = document.querySelector('[role="dialog"]');
        const select = dialog.querySelector('select');
        if (!select) return { error: 'Select not found' };
        const option = Array.from(select.options).find(o => o.value && o.value !== '');
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return { value: select.value, text: option.text };
      })()
    `,
    returnByValue: true
  });
  console.log('Selected:', selectResult.result?.value);
  await new Promise(r => setTimeout(r, 500));

  console.log('=== Step 6: Submit Assign ===');
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const dialog = document.querySelector('[role="dialog"]');
        const submitBtn = Array.from(dialog.querySelectorAll('button')).find(b => b.innerText.includes('Tugaskan Sekarang'));
        submitBtn.click();
      })()
    `,
    returnByValue: true
  });
  await new Promise(r => setTimeout(r, 3000));

  const toastCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const toasts = Array.from(document.querySelectorAll('[data-sonner-toast]')).map(t => t.innerText);
        const hasErrorToast = toasts.some(t => t.includes('Gagal memproses penugasan'));
        const hasSuccessToast = toasts.some(t => t.includes('berhasil ditugaskan') || t.includes('berhasil'));
        return {
          allToasts: toasts,
          hasErrorToast,
          hasSuccessToast
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Toast Result:', JSON.stringify(toastCheck.result?.value, null, 2));

  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(__dirname + '/verified_assign3.png', Buffer.from(screenshot.data, 'base64'));

  chrome.kill();

  if (toastCheck.result?.value?.hasErrorToast) {
    console.error('FAIL: Error toast appeared!');
    process.exit(1);
  }
  if (!toastCheck.result?.value?.hasSuccessToast) {
    console.error('FAIL: Success toast did not appear!');
    process.exit(1);
  }
  console.log('SUCCESS: Verified assignment success toast!');
  process.exit(0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
