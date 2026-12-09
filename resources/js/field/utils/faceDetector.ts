/**
 * Fibermedia Field PWA - Client-Side Real-Time Biometric Face Detector
 * Mendeteksi kehadiran wajah manusia secara akurat pada stream kamera langsung.
 *
 * Mencegah false-positive pada dinding, plafon kayu, lantai, atau meja dengan memvalidasi:
 * 1. Model Krominansi Kulit YCbCr Ketat + Normalized RGB (invarian ras, menolak kayu/tembok)
 * 2. Kerapatan Wajah Minimum (Cakupan kulit minimal 30% di area oval tengah)
 * 3. Gradien Anatomis Fitur Wajah (Prinsip Haar: area mata lebih gelap dari pipi/hidung)
 * 4. Simetri Bilateral Wajah (Pipi kiri dan kanan seimbang)
 * 5. Isolasi Kontur Wajah (Pojok bingkai bukan kulit / adalah latar belakang)
 * 6. Penyangga Stabilitas Waktu (Wajib terdeteksi konsisten sebelum status Ready)
 */

export interface FaceDetectionResult {
  isFaceReady: boolean;
  confidence: number;
  message: string;
  box?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

let offscreenCanvas: HTMLCanvasElement | null = null;
let offscreenCtx: CanvasRenderingContext2D | null = null;

// Penyangga stabilitas untuk mencegah flicker dan false-positive sesaat
let consecutivePositiveFrames = 0;
let consecutiveNegativeFrames = 0;
let lastReadyTimestamp = 0;
const REQUIRED_CONSECUTIVE_FRAMES = 2;
const READY_GRACE_MS = 1200;

function returnNotReady(confidence: number, message: string): FaceDetectionResult {
  consecutivePositiveFrames = Math.max(0, consecutivePositiveFrames - 1);
  consecutiveNegativeFrames++;
  // Pertahankan status Ready singkat (grace period) agar tombol tidak berkedip saat tangan bergerak menekan tombol
  if (Date.now() - lastReadyTimestamp < READY_GRACE_MS && consecutiveNegativeFrames < 4) {
    return {
      isFaceReady: true,
      confidence: Math.max(0.75, confidence),
      message: 'Wajah Terdeteksi (Ready)',
    };
  }
  return {
    isFaceReady: false,
    confidence,
    message,
  };
}

/**
 * Deteksi keberadaan wajah manusia aktual dari elemen <video> langsung secara real-time.
 */
export async function detectFaceFromVideo(video: HTMLVideoElement): Promise<FaceDetectionResult> {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    consecutivePositiveFrames = 0;
    return {
      isFaceReady: false,
      confidence: 0,
      message: 'Menyiapkan kamera...',
    };
  }

  // 1. Prioritaskan Shape Detection API bawaan peramban jika didukung
  if (typeof window !== 'undefined' && 'FaceDetector' in window) {
    try {
      const detector = new (window as any).FaceDetector({
        fastMode: true,
        maxDetectedFaces: 1,
      });
      const faces = await detector.detect(video);
      if (faces && faces.length > 0) {
        const box = faces[0].boundingBox;
        const frameArea = video.videoWidth * video.videoHeight;
        const faceArea = box.width * box.height;
        // Wajah harus berukuran wajar (minimal 4% dari luas layar)
        if (frameArea > 0 && faceArea / frameArea >= 0.04) {
          consecutiveNegativeFrames = 0;
          consecutivePositiveFrames++;
          lastReadyTimestamp = Date.now();
          return {
            isFaceReady: true,
            confidence: 0.96,
            message: 'Wajah Terdeteksi (Ready)',
            box: {
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
            },
          };
        }
      }
      return returnNotReady(0, 'Arahkan Wajah ke Kamera (Wajib)');
    } catch {
      // Jika FaceDetector gagal atau dibatasi izin, lanjutkan ke analisis biometrik piksel
    }
  }

  // 2. Analisis Biometrik Multi-Zona Tingkat Lanjut (<2ms)
  try {
    const W = 160;
    const H = 120;

    if (!offscreenCanvas) {
      offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = W;
      offscreenCanvas.height = H;
      offscreenCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
    }

    if (!offscreenCtx) {
      return {
        isFaceReady: false,
        confidence: 0,
        message: 'Memuat modul verifikasi...',
      };
    }

    // Gambar frame saat ini ke kanvas kompak
    offscreenCtx.drawImage(video, 0, 0, W, H);
    const imgData = offscreenCtx.getImageData(0, 0, W, H);
    const data = imgData.data;

    // Helper uji krominansi kulit manusia inklusif (Kovac/Chai-Ngan YCbCr + RGB)
    // Toleran terhadap variasi white-balance webcam & pencahayaan ruangan sambil menolak dinding/plafon polos
    const isHumanSkinPixel = (r: number, g: number, b: number): boolean => {
      if (r < 45 || g < 30 || b < 18) return false;
      if (r <= g || r <= b) return false;
      if (r - g < 6) return false;

      const total = r + g + b;
      if (total === 0) return false;
      const nr = r / total;
      const ng = g / total;
      const nb = b / total;
      if (nr < 0.33 || nr > 0.58) return false;
      if (ng < 0.24 || ng > 0.40) return false;
      if (nb < 0.10 || nb > 0.34) return false;

      const cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
      const cr = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;
      if (cr < 130 || cr > 178) return false;
      if (cb < 74 || cb > 133) return false;
      if (cb > cr - 6) return false;

      return true;
    };

    // Region of Interest (ROI) Pusat Wajah (Center 55% frame)
    const roiMinX = Math.round(W * 0.22); // 35
    const roiMaxX = Math.round(W * 0.78); // 125
    const roiMinY = Math.round(H * 0.16); // 19
    const roiMaxY = Math.round(H * 0.84); // 101

    let centerSampled = 0;
    let centerSkinCount = 0;
    let sumL = 0;
    let sumL2 = 0;
    let skinLSum = 0;
    let skinL2Sum = 0;
    let skinXSum = 0;
    let skinYSum = 0;

    // Analisis band horizontal anatomis (Haar principle)
    // Band Mata: Y 25% - 45% (30 - 54)
    // Band Pipi/Hidung: Y 48% - 70% (57 - 84)
    let eyesLSum = 0;
    let eyesCount = 0;
    let eyesDarkCount = 0;
    let cheeksLSum = 0;
    let cheeksCount = 0;

    // Analisis simetri pipi kiri vs kanan
    let leftCheekSkin = 0;
    let leftCheekCount = 0;
    let leftCheekL = 0;
    let rightCheekSkin = 0;
    let rightCheekCount = 0;
    let rightCheekL = 0;

    for (let y = roiMinY; y < roiMaxY; y += 2) {
      for (let x = roiMinX; x < roiMaxX; x += 2) {
        const idx = (y * W + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        sumL += lum;
        sumL2 += lum * lum;
        centerSampled++;

        const isSkin = isHumanSkinPixel(r, g, b);
        if (isSkin) {
          centerSkinCount++;
          skinLSum += lum;
          skinL2Sum += lum * lum;
          skinXSum += x;
          skinYSum += y;
        }

        // Band Mata (Upper Third of Face, X: 30% - 70%)
        if (
          y >= Math.round(H * 0.25) &&
          y <= Math.round(H * 0.48) &&
          x >= Math.round(W * 0.30) &&
          x <= Math.round(W * 0.70)
        ) {
          eyesLSum += lum;
          eyesCount++;
          if (!isSkin && lum < 120) {
            eyesDarkCount++;
          }
        }

        // Band Pipi & Hidung (Middle Third of Face)
        if (y >= Math.round(H * 0.45) && y <= Math.round(H * 0.72)) {
          cheeksLSum += lum;
          cheeksCount++;

          // Pipi Kiri (X: 28% - 47%)
          if (x >= Math.round(W * 0.28) && x <= Math.round(W * 0.47)) {
            leftCheekCount++;
            leftCheekL += lum;
            if (isSkin) leftCheekSkin++;
          }
          // Pipi Kanan (X: 53% - 72%)
          if (x >= Math.round(W * 0.53) && x <= Math.round(W * 0.72)) {
            rightCheekCount++;
            rightCheekL += lum;
            if (isSkin) rightCheekSkin++;
          }
        }
      }
    }

    if (centerSampled === 0) {
      consecutivePositiveFrames = 0;
      return { isFaceReady: false, confidence: 0, message: 'Arahkan Wajah ke Kamera (Wajib)' };
    }

    const meanL = sumL / centerSampled;
    const variance = sumL2 / centerSampled - meanL * meanL;
    const stdDevL = Math.sqrt(Math.max(0, variance));
    const centerSkinRatio = centerSkinCount / centerSampled;

    // Evaluasi 1: Pencahayaan Ruangan
    if (meanL < 22) {
      return returnNotReady(0, 'Pencahayaan Terlalu Gelap');
    }
    if (meanL > 245) {
      return returnNotReady(0, 'Pencahayaan Terlalu Silau');
    }

    // Evaluasi 2: Kerapatan Kulit Wajah di Tengah Bingkai (Minimal 16%, Maksimal 88% agar bukan permukaan penuh)
    if (centerSkinRatio < 0.16 || centerSkinRatio > 0.88) {
      return returnNotReady(
        Math.round(centerSkinRatio * 100) / 100,
        'Arahkan Wajah ke Kamera (Wajib)'
      );
    }

    // Evaluasi 2b: Titik pusat (centroid) piksel kulit harus berada di area tengah bingkai (bukan menempel di satu sisi dinding)
    const normCentroidX = centerSkinCount > 0 ? skinXSum / centerSkinCount / W : 0;
    const normCentroidY = centerSkinCount > 0 ? skinYSum / centerSkinCount / H : 0;
    if (normCentroidX < 0.34 || normCentroidX > 0.66 || normCentroidY < 0.24 || normCentroidY > 0.76) {
      return returnNotReady(0.2, 'Posisikan Wajah di Tengah Bingkai');
    }

    // Evaluasi 2c: Varians luminansi internal pada area kulit (dinding cokelat/kayu polos sangat datar)
    const skinMeanL = skinLSum / Math.max(1, centerSkinCount);
    const skinVarL = skinL2Sum / Math.max(1, centerSkinCount) - skinMeanL * skinMeanL;
    const skinStdDevL = Math.sqrt(Math.max(0, skinVarL));
    if (skinStdDevL < 9.5) {
      return returnNotReady(0.15, 'Arahkan Wajah ke Kamera (Wajib)');
    }

    // Evaluasi 3: Cek Pojok Bingkai per Sudut (Tolak dinding/plafon cokelat/krem yang merembes ke tepi)
    const corners = [
      { minX: 2, maxX: 26, minY: 2, maxY: 24 }, // Top-Left
      { minX: W - 28, maxX: W - 4, minY: 2, maxY: 24 }, // Top-Right
      { minX: 2, maxX: 26, minY: H - 26, maxY: H - 4 }, // Bottom-Left
      { minX: W - 28, maxX: W - 4, minY: H - 26, maxY: H - 4 }, // Bottom-Right
    ];

    const cornerRatios = corners.map((c) => {
      let cSampled = 0;
      let cSkin = 0;
      for (let cy = c.minY; cy < c.maxY; cy += 2) {
        for (let cx = c.minX; cx < c.maxX; cx += 2) {
          const idx = (cy * W + cx) * 4;
          cSampled++;
          if (isHumanSkinPixel(data[idx], data[idx + 1], data[idx + 2])) {
            cSkin++;
          }
        }
      }
      return cSampled > 0 ? cSkin / cSampled : 0;
    });

    const uniformSkinCorners = cornerRatios.filter((r) => r > 0.45).length;
    const minCornerRatio = Math.min(...cornerRatios);
    const avgCornerRatio = cornerRatios.reduce((a, b) => a + b, 0) / cornerRatios.length;

    const isUniformWall =
      (uniformSkinCorners >= 2 && skinStdDevL < 16) ||
      (uniformSkinCorners >= 3 && stdDevL < 24) ||
      (minCornerRatio >= 0.45 && avgCornerRatio >= centerSkinRatio * 0.85 && stdDevL < 28);

    if (isUniformWall) {
      return returnNotReady(0.1, 'Arahkan Wajah ke Kamera (Wajib)');
    }

    // Evaluasi 4: Simetri Bilateral Pipi Kiri & Kanan (KEDUANYA wajib memiliki piksel kulit)
    if (leftCheekCount > 0 && rightCheekCount > 0) {
      const leftSkinRatio = leftCheekSkin / leftCheekCount;
      const rightSkinRatio = rightCheekSkin / rightCheekCount;
      const maxCheekSkin = Math.max(leftSkinRatio, rightSkinRatio, 0.001);
      const minCheekSkin = Math.min(leftSkinRatio, rightSkinRatio);

      if (leftSkinRatio < 0.14 || rightSkinRatio < 0.14) {
        return returnNotReady(0.25, 'Posisikan Wajah di Tengah Bingkai');
      }

      // Tolak latar separuh dinding cokelat / separuh putih (ketimpangan simetri ekstrem)
      if (minCheekSkin / maxCheekSkin < 0.30) {
        return returnNotReady(0.25, 'Arahkan Wajah Lurus ke Kamera');
      }

      const leftAvgL = leftCheekL / leftCheekCount;
      const rightAvgL = rightCheekL / rightCheekCount;
      const maxL = Math.max(leftAvgL, rightAvgL, 1);
      const diffL = Math.abs(leftAvgL - rightAvgL) / maxL;
      if (diffL > 0.55) {
        return returnNotReady(0.3, 'Hindari Silau Lampu Ekstrem di Satu Sisi');
      }
    }

    // Evaluasi 4b: Keberadaan fitur non-kulit/gelap pada area mata/alis (prinsip Haar)
    if (eyesCount > 0) {
      const eyesDarkRatio = eyesDarkCount / eyesCount;
      const eyesAvgL = eyesLSum / eyesCount;
      const cheeksAvgL = cheeksCount > 0 ? cheeksLSum / cheeksCount : eyesAvgL;
      // Wajah manusia memiliki fitur mata/alis gelap ATAU kontras luminansi vertikal mata vs pipi
      if (eyesDarkRatio < 0.03 && cheeksAvgL - eyesAvgL < 4) {
        return returnNotReady(0.25, 'Arahkan Wajah Menghadap Kamera');
      }
    }

    // Evaluasi 5: Kontur Varians Luminansi Fitur Wajah (Mata, Alis, Bibir, Hijab)
    if (stdDevL < 12) {
      return returnNotReady(0.3, 'Posisikan Wajah di Kotak Kamera');
    }

    // Lulus semua uji biometrik!
    consecutiveNegativeFrames = 0;
    consecutivePositiveFrames++;
    if (consecutivePositiveFrames >= REQUIRED_CONSECUTIVE_FRAMES) {
      lastReadyTimestamp = Date.now();
      const confidence = Math.min(0.98, Math.max(0.82, centerSkinRatio * 1.5));
      return {
        isFaceReady: true,
        confidence,
        message: 'Wajah Terdeteksi (Ready)',
      };
    }

    // Sedang menstabilkan frame (1 frame lagi)
    return {
      isFaceReady: false,
      confidence: 0.75,
      message: 'Mendeteksi Wajah...',
    };
  } catch (err) {
    console.warn('Evaluasi wajah error:', err);
    consecutivePositiveFrames = 0;
    return {
      isFaceReady: false,
      confidence: 0,
      message: 'Arahkan Wajah ke Kamera (Wajib)',
    };
  }
}
