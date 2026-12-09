const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const files = {
    full_face: 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578770389_fef33723.jpg',
    tilted_up: 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578772821_108e03fa.jpg',
  };

  for (const [name, p] of Object.entries(files)) {
    const b64 = 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');
    const res = await page.evaluate(async ({ src }) => {
      const img = new Image();
      img.src = src;
      await new Promise((r) => (img.onload = r));
      const iw = img.width;
      const ih = img.height;
      const vx1 = Math.round(iw * 0.308);
      const vx2 = Math.round(iw * 0.692);
      const vy1 = Math.round(ih * 0.293);
      const vy2 = Math.round(ih * 0.789);
      const W = 160;
      const H = 120;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, vx1, vy1, vx2 - vx1, vy2 - vy1, 0, 0, W, H);
      const data = ctx.getImageData(0, 0, W, H).data;

      // Test FaceDetector if present
      let nativeFaces = null;
      if ('FaceDetector' in window) {
        try {
          const d = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
          nativeFaces = await d.detect(canvas);
        } catch (e) {
          nativeFaces = String(e);
        }
      }

      const isSkin = (r, g, b) => {
        if (r < 45 || g < 30 || b < 18) return [false, 'dark'];
        if (r <= g || r <= b) return [false, 'r<=gb'];
        if (r - g < 6) return [false, 'r-g<6'];
        const total = r + g + b;
        const nr = r / total, ng = g / total, nb = b / total;
        if (nr < 0.33 || nr > 0.58) return [false, `nr=${nr.toFixed(2)}`];
        if (ng < 0.24 || ng > 0.40) return [false, `ng=${ng.toFixed(2)}`];
        if (nb < 0.10 || nb > 0.34) return [false, `nb=${nb.toFixed(2)}`];
        const cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
        const cr = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;
        if (cr < 130 || cr > 178) return [false, `cr=${cr.toFixed(1)}`];
        if (cb < 74 || cb > 133) return [false, `cb=${cb.toFixed(1)}`];
        if (cb > cr - 6) return [false, `cb>cr-6`];
        return [true, 'ok'];
      };

      let centerSampled = 0, centerSkin = 0, sumL = 0, sumL2 = 0;
      let leftSkin = 0, leftCount = 0, rightSkin = 0, rightCount = 0;
      for (let y = Math.round(H * 0.16); y < Math.round(H * 0.84); y += 2) {
        for (let x = Math.round(W * 0.22); x < Math.round(W * 0.78); x += 2) {
          const i = (y * W + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          sumL += lum; sumL2 += lum * lum; centerSampled++;
          const [ok] = isSkin(r, g, b);
          if (ok) centerSkin++;
          if (y >= Math.round(H * 0.48) && y <= Math.round(H * 0.70)) {
            if (x >= Math.round(W * 0.25) && x <= Math.round(W * 0.45)) { leftCount++; if (ok) leftSkin++; }
            if (x >= Math.round(W * 0.55) && x <= Math.round(W * 0.75)) { rightCount++; if (ok) rightSkin++; }
          }
        }
      }

      const samples = [];
      for (const [sx, sy] of [[75, 55], [75, 65], [75, 75], [70, 62], [82, 62], [75, 95], [75, 105]]) {
        const i = (sy * W + sx) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        samples.push({ sx, sy, rgb: [r, g, b], res: isSkin(r, g, b) });
      }

      return {
        hasFaceDetector: 'FaceDetector' in window,
        nativeFaces,
        meanL: (sumL / centerSampled).toFixed(1),
        centerSkinRatio: (centerSkin / centerSampled).toFixed(3),
        leftSkin: (leftSkin / leftCount).toFixed(3),
        rightSkin: (rightSkin / rightCount).toFixed(3),
        samples,
      };
    }, { src: b64 });
    console.log(name, JSON.stringify(res, null, 2));
  }

  await browser.close();
})();
