const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tokenData = JSON.parse(fs.readFileSync(path.join(__dirname, 'qa_user_token.json'), 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_diag2_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9394;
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
  await new Promise(r => setTimeout(r, 4000));

  // Find clickable parent and dispatch proper MouseEvent
  const clickRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const el = Array.from(document.querySelectorAll('*')).find(e => e.children.length === 0 && e.textContent && e.textContent.includes('COMP-20261122-0001'));
        if (!el) return 'element not found';
        
        let p = el;
        while (p && p !== document.body) {
          if (p.classList.contains('cursor-pointer')) {
            // Dispatch full mouse click sequence
            ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(evtType => {
              p.dispatchEvent(new MouseEvent(evtType, { bubbles: true, cancelable: true, view: window }));
            });
            return 'dispatched click events on ' + p.className;
          }
          p = p.parentElement;
        }
        return 'clickable parent not found';
      })()
    `
  });
  console.log('Click result:', clickRes);
  await new Promise(r => setTimeout(r, 2000));

  // Check if modal opened
  const checkModal = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.fixed.z-50') || document.querySelector('.fixed.inset-0');
        if (modal) {
          return {
            found: true,
            textPreview: modal.innerText.substring(0, 800)
          };
        }
        return { found: false, bodyClasses: document.body.className };
      })()
    `,
    returnByValue: true
  });
  console.log('Modal check:', JSON.stringify(checkModal.result.value, null, 2));

  const artifactDir = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';
  const scr1 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_qa_validation_card.png'), Buffer.from(scr1.data, 'base64'));
  console.log('Saved verified_qa_validation_card.png');

  ws.close();
  chrome.kill();
}

run().catch(console.error);
