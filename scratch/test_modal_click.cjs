const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function test() {
  const tokenData = JSON.parse(fs.readFileSync('scratch/qa_user_token.json', 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_check_' + Date.now());
  const port = 9396;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,800',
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
  await send('Log.enable');
  
  ws.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.method === 'Runtime.exceptionThrown') {
      console.error('RUNTIME EXCEPTION:', JSON.stringify(d.params.exceptionDetails, null, 2));
    }
    if (d.method === 'Log.entryAdded') {
      console.log('LOG ENTRY:', d.params.entry.text);
    }
    if (d.id && cbs.has(d.id)) { const cb = cbs.get(d.id); cbs.delete(d.id); cb(d.result); }
  };
  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  await new Promise(r => setTimeout(r, 1500));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fmp_field_token', ${JSON.stringify(tokenData.token)});
      localStorage.setItem('fmp_field_user', ${JSON.stringify(JSON.stringify(tokenData.user))});
    `
  });
  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  
  // Wait up to 10s for ticket card to appear
  let found = false;
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', {
      expression: `document.body.innerText.includes('COMP-20261122-0001')`
    });
    if (chk.result && chk.result.value) {
      found = true;
      console.log('Ticket found after attempt', attempt);
      break;
    }
  }

  // Inspect page content
  const pageState = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const bodyText = document.body.innerText;
        const cards = Array.from(document.querySelectorAll('div')).filter(d => d.textContent && d.textContent.includes('COMP-20261122-0001'));
        const clickable = cards.find(c => c.classList.contains('cursor-pointer'));
        return {
          hasTicket: bodyText.includes('COMP-20261122-0001'),
          cardsFound: cards.length,
          clickableFound: !!clickable,
          clickableClasses: clickable ? clickable.className : null
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Page state:', pageState.result.value);

  // Click using Input.dispatchMouseEvent
  const boxRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        // Dismiss PWA install prompt if present to avoid intercepting clicks
        const dismissBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Nanti Saja'));
        if (dismissBtn) dismissBtn.click();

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
  console.log('Box res:', boxRes.result.value);

  if (boxRes.result.value) {
    const { x, y } = boxRes.result.value;
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    console.log('Dispatched native mouse click at', x, y);
  }

  await new Promise(r => setTimeout(r, 2000));

  const modalCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.fixed.z-50') || document.querySelector('.fixed.inset-0');
        if (modal) return { open: true, text: modal.innerText.slice(0, 300) };
        return { open: false, bodySnippet: document.body.innerText.slice(0, 300) };
      })()
    `,
    returnByValue: true
  });
  console.log('Modal check:', modalCheck.result.value);

  const scr = await send('Page.captureScreenshot');
  fs.writeFileSync('scratch/test_click_result.png', Buffer.from(scr.data, 'base64'));

  ws.close();
  chrome.kill();
}
test().catch(console.error);
