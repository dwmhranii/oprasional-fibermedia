# Audit Kesesuaian PRD Fibermedia

> **Tanggal audit:** 2 Desember 2026  
> **Acuan:** `docs/PRD.md` (v1.4, 21 November 2026) dan `docs/PRD_ADDENDUM_20261113.md`  
> **Metode:** inspeksi read-only terhadap migrasi, model, controller/service, route, resource, frontend, scheduler, dan dokumentasi.  
> **Status:** audit awal; belum menggantikan pengujian integrasi, visual, dan performa.

> **Pembaruan eksekusi 2 Desember 2026:** alias kontrak API `/api/admin/customers/*` dan `/api/superadmin/customers/*` ditambahkan agar kompatibel dengan kontrak test/klien lama. Test Customer Management dan QA timeout kini lulus.

## 1. Ringkasan eksekutif

Fondasi MVP telah tersedia untuk pelanggan, PSB, pengaduan, dispatch, absensi, port ODP, billing manual, dan pemeriksaan duplikat. Namun sistem **belum dapat dinyatakan lulus penuh terhadap PRD terbaru** karena beberapa requirement penting belum terbukti end-to-end, terutama alur Sales versus Walk-in, state QA/SLA, audit perubahan billing, dan pengaturan penomoran.

**Penilaian sementara: KUNING — sebagian besar fondasi tersedia, verifikasi dan penyelesaian gap masih diperlukan.**

Hasil validasi yang sudah dijalankan:

- `npm run lint:copy` — **lulus**.
- `npm run types:check` — **lulus**, `TIDAK ADA DRIFT (SINKRON)`.
- `php artisan test --filter=EnumIndonesianLabelTest` — **2 test lulus / 471 assertion**.
- `php artisan test --filter='CustomerManagementTest|QaTimeoutAndAdminBypassTest'` — **11 test lulus / 59 assertion**.
- `npm run build` — **terblokir lingkungan** pada `esbuild spawn EPERM`, bukan error TypeScript/Vite yang terdeteksi.

## 2. Matriks requirement

| Requirement PRD | Status | Bukti yang ditemukan | Gap/verifikasi lanjutan |
|---|---|---|---|
| Auto-search duplikat NIK/telepon | Terimplementasi | Route `customers/check-duplicate` dan `admin/customers/check-duplicate`; UI Walk-in dan Validation Review | Uji tiga respons: aman, duplikat, blacklist/tunggakan |
| NIK wajib 16 digit pada PSB | Belum tervalidasi penuh | Aturan ditetapkan di addendum; terdapat beberapa jalur input | Audit semua FormRequest PSB, PWA Sales, Walk-in, dan pengecualian impor lama |
| Sales berstatus `menunggu_acc` | Sebagian | Status dipakai di `ProvisioningController` dan `MenuService` | Pastikan tiket belum dibuat dan SLA belum berjalan sebelum ACC |
| Walk-in Auto-ACC dan tiket `baru` | Belum terbukti penuh | Addendum menetapkan `registration_channel=walk_in`, `sales_id=null` | Uji state transition, pembentukan tiket, dan SLA |
| State QA `tervalidasi_qa` | Gap berisiko tinggi | Status dijelaskan di PRD | Belum ditemukan bukti implementasi state machine/controller lengkap |
| SLA operasional | Sebagian | Alur SLA terdapat di domain tiket | Verifikasi pause/start SLA pada ACC, penolakan QA, dan jam operasional |
| Dispatch round-robin berbasis absensi | Terimplementasi | `ComplaintAssignmentService`, `ProvisioningController`, `round_robin_pointers` | Uji race condition dan pengecualian izin/sakit/cuti |
| Assignment manual berbasis RBAC | Terimplementasi sebagian | Route/controller dispatch dan policy tersedia | Cocokkan seluruh role dengan matriks akses PRD |
| Billing manual | Sebagian besar tersedia | `debt_amount`, `billing_cycle_day` pada migrasi, model, resource, tipe frontend | Buktikan audit log setiap perubahan dan pembatasan akses |
| Port ODP `held` 30 hari | Terimplementasi | `odp_port_history`, command `odp:release-held-ports`, scheduler hourly | Uji idempotensi, timezone, dan pelepasan tepat waktu |
| Izin/sakit/cuti | Terimplementasi | Endpoint attendance, validasi kategori, rekap, dan filter assignment | Uji lampiran ≤200 KB dan dampak pada rekap/round-robin |
| Sequence nomor PSB/complaint/customer | Struktur tersedia | Migrasi `numbering_settings` dan `sequence_counters` | Verifikasi model, UI, live preview, generator, reset period, dan locking transaksi |
| GIS/OSRM | Sesuai cakupan MVP | Addendum menempatkannya di fase berikutnya | Tidak perlu dianggap gap MVP |
| NFR auto-search/round-robin <200 ms | Belum tervalidasi | PRD menetapkan target performa | Tambahkan benchmark dan laporan hasil |

## 3. Gap prioritas

### P0 — wajib sebelum menyatakan PRD lulus

1. Lengkapi dan uji state machine QA, termasuk `tervalidasi_qa`, penolakan QA, pengembalian ke `dikerjakan`, dan pencatatan catatan revisi.
2. Buktikan alur PSB Sales versus Walk-in secara end-to-end: status awal, pembuatan tiket, mulai SLA, dan hak akses ACC.
3. Pastikan validasi NIK 16 digit diterapkan konsisten pada semua form PSB, dengan pengecualian hanya untuk impor pelanggan lama.

### P1 — penting untuk kontrak operasional

1. Verifikasi audit log perubahan `debt_amount` dan `billing_cycle_day`.
2. Audit implementasi pengaturan penomoran sampai ke UI dan generator nomor produksi.
3. Tambahkan test kontrak API untuk duplicate-check, state transition, port held, dan dispatch.

### P2 — penguatan kualitas

1. Jalankan benchmark NFR `<200 ms`.
2. Jalankan uji visual Playwright terang/gelap, desktop/mobile pada alur PSB dan tiket.
3. Sinkronkan kembali `sync-audit.md` setelah gap P0/P1 ditutup.

## 4. Pemeriksaan wajib sebelum status final

- `npm run lint:copy`
- `npm run types:check` dan hasil **TIDAK ADA DRIFT (SINKRON)**
- `php artisan test --filter=EnumIndonesianLabelTest`
- `npm run build`
- Test feature/contract untuk state machine PSB, QA, SLA, billing, dispatch, dan port ODP
- Uji visual Playwright mode terang, gelap, desktop, dan mobile

## 5. Kesimpulan

**Selisih skema vs tampilan: belum dapat ditetapkan 0 dari audit ini**, karena audit ini berfokus pada kesesuaian requirement PRD dan belum menjalankan seluruh pagar pengaman CI. Fondasi implementasi cukup luas, tetapi audit final harus menutup gap P0 dan menyertakan bukti test.
