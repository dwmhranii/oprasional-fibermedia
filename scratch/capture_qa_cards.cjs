const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function main() {
  const tokenData = JSON.parse(fs.readFileSync('scratch/qa_user_token.json', 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_qa_full_' + Date.now());
  const port = 9398;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,850',
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  const data = await new Promise(res => http.get('http://127.0.0.1:' + port + '/json', r => {
    let b = ''; r.on('data', c => b += c); r.on('end', () => res(JSON.parse(b)));
  }));
  const ws = new WebSocket(data[0].webSocketDebuggerUrl);
  let id = 1;
  const cbs = new Map();
  function send(m, p = {}) {
    return new Promise(r => {
      const i = id++; cbs.set(i, r);
      ws.send(JSON.stringify({ id: i, method: m, params: p }));
    });
  }
  ws.onmessage = e => {
    const d = JSON.parse(e.data);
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
    `
  });
  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });

  // Wait for ticket card
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', {
      expression: `document.body.innerText.includes('COMP-20261122-0001')`
    });
    if (chk.result && chk.result.value) break;
  }

  // Dismiss install banner if present
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const dismissBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Nanti Saja'));
        if (dismissBtn) dismissBtn.click();
      })()
    `
  });
  await new Promise(r => setTimeout(r, 500));

  // Click the ticket card
  const boxRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const cards = Array.from(document.querySelectorAll('div')).filter(d => d.textContent && d.textContent.includes('COMP-20261122-0001'));
        const clickable = cards.find(c => c.classList.contains('cursor-pointer'));
        if (!clickable) return null;
        clickable.scrollIntoView({ block: 'center' });
        const rect = clickable.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()
    `,
    returnByValue: true
  });

  if (boxRes.result && boxRes.result.value) {
    const { x, y } = boxRes.result.value;
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    console.log('Clicked ticket at', x, y);
  }

  await new Promise(r => setTimeout(r, 1500));

  const artifactDir = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';

  // Screenshot 1: QA validation view top
  const scr1 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_qa_expired_card_top.png'), Buffer.from(scr1.data, 'base64'));
  console.log('Saved verified_qa_expired_card_top.png');

  // Scroll modal body down to show bottom alert and footer area
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const scrollables = Array.from(document.querySelectorAll('div')).filter(d => {
          const style = window.getComputedStyle(d);
          return (style.overflowY === 'auto' || style.overflowY === 'scroll') && d.scrollHeight > d.clientHeight;
        });
        if (scrollables.length > 0) {
          scrollables[0].scrollTop = 1200;
          return 'scrolled modal body';
        }
        return 'no scrollable found';
      })()
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  // Screenshot 2: QA validation view bottom showing expired banner and no Tutup/Lihat buttons
  const scr2 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_qa_expired_card_bottom.png'), Buffer.from(scr2.data, 'base64'));
  console.log('Saved verified_qa_expired_card_bottom.png');

  // Switch to BAST tab
  const bastClick = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const btn = btns.find(b => b.textContent && b.textContent.trim().startsWith('BAST'));
        if (btn) {
          btn.click();
          return 'clicked BAST tab';
        }
        return 'BAST button not found';
      })()
    `,
    returnByValue: true
  });
  console.log('BAST tab result:', bastClick.result.value);
  await new Promise(r => setTimeout(r, 1500));

  // Scroll down in modal body to show signature image
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const scrollables = Array.from(document.querySelectorAll('div')).filter(d => {
          const style = window.getComputedStyle(d);
          return (style.overflowY === 'auto' || style.overflowY === 'scroll') && d.scrollHeight > d.clientHeight;
        });
        if (scrollables.length > 0) {
          scrollables[0].scrollTop = 400;
          return 'scrolled modal body';
        }
        return 'no scrollable found';
      })()
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  // Screenshot 3: BAST tab with signature rendered
  const scr3 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_qa_bast_tab.png'), Buffer.from(scr3.data, 'base64'));
  console.log('Saved verified_qa_bast_tab.png');

  ws.close();
  chrome.kill();
  console.log('All QA verification screenshots captured successfully!');
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
