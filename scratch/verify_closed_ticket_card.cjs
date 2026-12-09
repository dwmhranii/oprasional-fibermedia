const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function main() {
  const tokenData = JSON.parse(fs.readFileSync('scratch/qa_user_token.json', 'utf-8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_qa_closed_' + Date.now());
  const port = 9401;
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

  // Wait for dashboard data to load
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', {
      expression: `document.body.innerText.includes('COMP-20261122-0001') || document.body.innerText.includes('Antrean Perlu Validasi Mutu')`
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

  // Click bottom nav "Validasi QA" tab to go to WorkOrdersScreen
  const navRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('nav button, footer button'));
        const btn = btns.find(b => b.textContent && b.textContent.includes('Validasi QA'));
        if (btn) {
          btn.click();
          return 'clicked Validasi QA nav';
        }
        return 'Validasi QA nav not found';
      })()
    `,
    returnByValue: true
  });
  console.log('Nav result:', navRes.result.value);

  // Wait up to 10s for COMP-20261122-0001 on WorkOrdersScreen
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', {
      expression: `document.body.innerText.includes('COMP-20261122-0001')`
    });
    if (chk.result && chk.result.value) break;
  }
  await new Promise(r => setTimeout(r, 500));

  // Inspect TicketCard on WorkOrdersScreen
  const cardInspect = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const text = document.body.innerText;
        return {
          hasDialihkanKeAdmin: text.includes('DIALIHKAN KE ADMIN (WAKTU HABIS)'),
          hasLihatDetailWo: text.includes('Lihat Detail WO'),
          hasMenungguValidasiBtn: text.includes('Menunggu Validasi QA / Admin'),
          bodySnippet: text.slice(0, 800)
        };
      })()
    `,
    returnByValue: true
  });
  console.log('TicketCard inspection:', JSON.stringify(cardInspect.result.value, null, 2));

  const artifactDir = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';

  // Screenshot 1: WorkOrdersScreen card
  const scr1 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_workorder_list_closed_qa.png'), Buffer.from(scr1.data, 'base64'));
  console.log('Saved verified_workorder_list_closed_qa.png');

  // Click "Lihat Detail WO" button on the card
  const btnRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const btn = btns.find(b => b.textContent && b.textContent.includes('Lihat Detail WO'));
        if (!btn) return null;
        btn.scrollIntoView({ block: 'center' });
        const rect = btn.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()
    `,
    returnByValue: true
  });

  if (btnRes.result && btnRes.result.value) {
    const { x, y } = btnRes.result.value;
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    console.log('Clicked Lihat Detail WO at', x, y);
  }

  await new Promise(r => setTimeout(r, 1500));

  const modalInspect = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.fixed.z-50');
        if (!modal) return { open: false };
        const t = modal.innerText;
        return {
          open: true,
          showsDetailWoContent: t.includes('SLA JAM OPERASIONAL') || t.includes('INFORMASI PELANGGAN'),
          hasLembarValidasiBtn: t.includes('Lembar Validasi QA'),
          hasLihatBerkasBastBtn: t.includes('Lihat Berkas BAST'),
          hasKirimValidasi: t.includes('Kirim & Validasi BAST'),
          textSnippet: t.slice(0, 600)
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Modal inspection:', JSON.stringify(modalInspect.result.value, null, 2));

  // Screenshot 2: Modal opened to Detail WO
  const scr2 = await send('Page.captureScreenshot');
  fs.writeFileSync(path.join(artifactDir, 'verified_modal_detail_wo_read_only.png'), Buffer.from(scr2.data, 'base64'));
  console.log('Saved verified_modal_detail_wo_read_only.png');

  ws.close();
  chrome.kill();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
