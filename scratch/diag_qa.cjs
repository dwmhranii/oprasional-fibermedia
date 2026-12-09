const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tokenData = JSON.parse(fs.readFileSync(path.join(__dirname, 'qa_user_token.json'), 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_diag_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9393;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,800',
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 2000));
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
  ws.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.id && cbs.has(d.id)) {
      const cb = cbs.get(d.id);
      cbs.delete(d.id);
      cb(d.result);
    }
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
    `
  });

  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  // Wait up to 5 seconds for work orders to fetch
  await new Promise(r => setTimeout(r, 4000));

  const list = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const matches = [];
        document.querySelectorAll('*').forEach(el => {
          if (el.textContent && el.textContent.includes('20261122') && el.children.length === 0) {
            matches.push({ tag: el.tagName, text: el.textContent, parentTag: el.parentElement ? el.parentElement.tagName : null });
          }
        });
        return matches;
      })()
    `,
    returnByValue: true
  });
  console.log('Matches for 20261122:', JSON.stringify(list.result.value, null, 2));

  // If match found, click parent
  const clickRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const el = Array.from(document.querySelectorAll('*')).find(e => e.children.length === 0 && e.textContent && e.textContent.includes('20261122'));
        if (el) {
          let p = el;
          while (p && p !== document.body) {
            if (p.onclick || p.classList.contains('cursor-pointer')) {
              p.click();
              return 'clicked clickable parent: ' + p.className;
            }
            p = p.parentElement;
          }
          el.parentElement.click();
          return 'clicked parent';
        }
        return 'no match found';
      })()
    `
  });
  console.log('Click result:', clickRes);
  await new Promise(r => setTimeout(r, 2000));

  const artifactDir = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';
  const scr1 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_qa_modal_open.png'), Buffer.from(scr1.data, 'base64'));
  console.log('Saved verified_qa_modal_open.png');

  // Check modal text
  const modalText = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.fixed.inset-0');
        return modal ? modal.innerText.substring(0, 1500) : 'MODAL NOT OPEN';
      })()
    `
  });
  console.log('Modal text preview:\n', modalText.result.value);

  // Click "Centang Validasi Semua Item"
  const checkAllRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        for (const b of btns) {
          if (b.textContent && b.textContent.includes('Centang Validasi Semua Item')) {
            b.click();
            return 'clicked check all';
          }
        }
        return 'check all button not found';
      })()
    `
  });
  console.log('Check all result:', checkAllRes);
  await new Promise(r => setTimeout(r, 1000));

  const scr2 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_qa_validation_all_checked.png'), Buffer.from(scr2.data, 'base64'));
  console.log('Saved verified_qa_validation_all_checked.png');

  // Click tab "BAST"
  const bastTabRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        for (const b of btns) {
          if (b.textContent && b.textContent.trim().startsWith('BAST')) {
            b.click();
            return 'clicked BAST tab';
          }
        }
        return 'BAST tab button not found';
      })()
    `
  });
  console.log('BAST tab click result:', bastTabRes);
  await new Promise(r => setTimeout(r, 1500));

  const scr3 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_qa_bast_tab.png'), Buffer.from(scr3.data, 'base64'));
  console.log('Saved verified_qa_bast_tab.png');

  ws.close();
  chrome.kill();
  console.log('Done!');
}

run().catch(console.error);
