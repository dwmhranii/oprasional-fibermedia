const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tokenData = JSON.parse(fs.readFileSync(path.join(__dirname, 'token.json'), 'utf8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_waive_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9362;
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
          const target = rows.find(r => r.innerText.includes('COMP-2026-00001') || r.innerText.includes('COMP-2026-00002'));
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
      console.log('Successfully found and clicked row after', i + 1, 'seconds');
      break;
    }
  }

  if (!found) {
    console.error('Could not find row');
    chrome.kill();
    process.exit(1);
  }

  // Wait for modal to render
  await new Promise(r => setTimeout(r, 2000));

  // Click tab "Bukti & Absensi"
  await send('Runtime.evaluate', {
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
        }
      })()
    `
  });

  await new Promise(r => setTimeout(r, 1500));

  // Screenshot 1: Tab Bukti & Absensi with full toolbar card
  const s1 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(__dirname, 'verified_toolbar_card.png'), Buffer.from(s1.data, 'base64'));
  console.log('Saved verified_toolbar_card.png');

  // Click "Bebaskan Anggota" button
  const clickedWaiveBtn = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const waiveBtn = btns.find(b => b.innerText.includes('Bebaskan Anggota'));
        if (waiveBtn) {
          waiveBtn.click();
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Clicked Bebaskan Anggota button:', clickedWaiveBtn.result.value);

  await new Promise(r => setTimeout(r, 1200));

  // Now click the Select trigger inside the waive dialog
  const clickedSelectTrigger = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const dialog = Array.from(document.querySelectorAll('[role="dialog"]')).pop();
        if (!dialog) return { error: 'No dialog' };
        const trigger = dialog.querySelector('[role="combobox"]');
        if (trigger) {
          trigger.focus();
          trigger.click();
          trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          trigger.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
          trigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          return { success: true, text: trigger.innerText };
        }
        return { error: 'No combobox trigger' };
      })()
    `,
    returnByValue: true
  });
  console.log('Clicked Select Trigger:', clickedSelectTrigger.result.value);

  await new Promise(r => setTimeout(r, 1000));

  // Inspect items in SelectContent
  const selectItems = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const items = Array.from(document.querySelectorAll('[role="option"]')).map(el => el.innerText.trim());
        return { count: items.length, items };
      })()
    `,
    returnByValue: true
  });
  console.log('Select Items:', JSON.stringify(selectItems.result.value, null, 2));

  // Screenshot 2: Waive dialog with dropdown open showing technicians
  const s2 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(__dirname, 'verified_waive_dropdown.png'), Buffer.from(s2.data, 'base64'));
  console.log('Saved verified_waive_dropdown.png');

  chrome.kill();
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
