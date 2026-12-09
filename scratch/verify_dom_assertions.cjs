const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function check() {
  const tokenData = JSON.parse(fs.readFileSync('scratch/qa_user_token.json', 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_chk_txt_' + Date.now());
  const port = 9399;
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

  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', { expression: `document.body.innerText.includes('COMP-20261122-0001')` });
    if (chk.result && chk.result.value) break;
  }

  // Click ticket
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
  }
  await new Promise(r => setTimeout(r, 2000));

  const textCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.fixed.z-50');
        if (!modal) return { modalFound: false };
        const t = modal.innerText;
        return {
          modalFound: true,
          hasTutupPanel: t.includes('Tutup Panel'),
          hasLihatDetailWo: t.includes('Lihat Detail WO'),
          hasWaktuHabis: t.includes('WAKTU HABIS') || t.includes('WAKTU QA HABIS'),
          hasExpiredBanner: t.includes('Batas Waktu Validasi QA Habis'),
          hasCentangValidasiSemua: t.includes('Centang Validasi Semua Item'),
          hasKirimValidasi: t.includes('Kirim & Validasi BAST'),
          hasMintaPerbaikan: t.includes('Minta Perbaikan Lapangan'),
          textSnippet: t.slice(0, 600)
        };
      })()
    `,
    returnByValue: true
  });
  console.log('DOM TEXT CHECK RESULT:');
  console.log(JSON.stringify(textCheck.result.value, null, 2));

  ws.close();
  chrome.kill();
}
check().catch(console.error);
