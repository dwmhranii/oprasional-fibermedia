# PRD Fibermedia v1.4 (Master Dokumen Lengkap & Final)

**21 November 2026 · @Rani**

---

## 1. Ringkasan Revisi dan Keputusan Terkunci

PRD v1.4 adalah dokumen induk final yang mengintegrasikan seluruh keputusan operasional dan teknis sejak v1.0 hingga pembaruan terakhir: migrasi **PostgreSQL**, **Dynamic RBAC**, **Google Maps**, **Pengaturan Format Penomoran**, penyatuan menu PSB, **Wajib NIK 16 Digit & Auto-Search Blacklist**, tahap **Provisioning BRAS manual**, **2-Step Finishing dengan LibreSpeed**, **Auto-Bypass QA 15 Menit**, **Pemetaan QA–Tim Teknisi**, **Superadmin Override**, manajemen **Absensi & Rekap Bulanan**, serta **kompresi foto 100% *client-side* tanpa *thumbnail***.

| Topik | Keputusan | Dampak Utama |
| --- | --- | --- |
| **Database** | **PostgreSQL** (migrasi dari MySQL, tetap menggunakan Laravel Eloquent ORM) | Mendukung *native Partial Unique Index* untuk port ODP (`active` & `held`) dan *row-level locking* (`SELECT ... FOR UPDATE`) |
| **Hak Akses (Dynamic RBAC)** | Seluruh hak akses fitur diatur penuh oleh **Superadmin** lewat menu **Hak Akses** | Terintegrasi langsung ke *middleware* API & UI; tombol otomatis tampil/hilang sesuai matriks (termasuk hak *assign* teknisi manual oleh Admin) |
| **Peta & Lokasi (Maps)** | Dibakukan menggunakan **Google Maps** | Digunakan untuk penanda lokasi (*pin*), koordinat pelanggan, dan tampilan lokasi di Web Admin & PWA |
| **Format Penomoran** | Diatur Superadmin lewat menu **Pengaturan Penomoran** (`numbering_settings`) | Mendukung format `PSB-YYYYMMDD-0001`, `COMP-YYYYMMDD-0001`, dan nomor sambungan (`customer_code`) dengan opsi reset harian/bulanan/tidak reset |
| **Penyatuan Menu PSB** | Seluruh pendaftaran baru (Sales & Walk-in) terpusat di **Operasional > Pemasangan (PSB)**

 | Menu **Pelanggan** hanya untuk kelola data eksisting & Impor/Ekspor Excel 35 kolom

 |
| **Wajib NIK & Auto-Search** | Kolom **NIK (16 Digit) *** wajib diisi (`required`) pada PSB baru; *auto-search* `nik_hash` & `phone_normalized` di layar Admin/CS

 | Pelanggan `terminated` dengan `debt_amount > 0` otomatis terkunci tombol Simpan/ACC-nya kecuali dilunasi atau di-*override* Superadmin |
| **Alur PSB (Provisioning & Reject)** | Sales Input $\rightarrow$ Admin Validasi Jaringan (jika *reject* balik ke Sales) $\rightarrow$ **Provisioning (BRAS Manual)** $\rightarrow$ Dispatch Teknisi $\rightarrow$ 2-Step Finishing $\rightarrow$ QA $\rightarrow$ Admin Tutup | Memastikan data BRAS/PPPoE siap sebelum teknisi turun ke lapangan; *reject* jaringan/data dikembalikan ke Sales untuk revisi atau ditutup |
| **2-Step Finishing Teknisi** | **Step 1:** Redaman (OPM) + **Speedtest LibreSpeed (self-hosted di PWA)** + TTD BAST Customer.<br>

<br>**Step 2:** Absensi masing-masing anggota teknisi pada tiket tersebut | Hasil Speedtest otomatis masuk sistem (anti-manipulasi); absensi per tiket memastikan seluruh anggota tim bekerja pada tiket yang sama |
| **Validasi QA (Auto-Bypass 15 Menit)** | QA (Ketua Teknisi) memiliki batas waktu **15 menit** untuk memvalidasi pekerjaan teknisi | Jika ditolak, tiket balik ke teknisi. Jika **> 15 menit tanpa tindakan**, tiket otomatis lanjut ke Admin dengan catatan *"tanpa validasi QA"* (dicatat di KPI QA) |
| **Ruang Lingkup QA** | Default memantau semua tim teknisi; tersedia pengaturan **Pemetaan QA $\leftrightarrow$ Tim Teknisi** di Superadmin | Memudahkan skalabilitas saat jumlah tim dan QA bertambah di masa depan |
| **Sequential Approval Gate & Override** | Tombol tahap berikutnya nonaktif (*disabled*) & ditolak server jika tahap sebelumnya belum selesai | Berlaku untuk **PSB dan Pengaduan**. Pengecualian: **Superadmin** memiliki hak *Force-Close / Override* (wajib alasan & tercatat di *audit log*) |
| **Jam SLA & Reopen** | Operasional 08.00–20.00 WIB (Senin–Sabtu, non-libur); PSB 24 jam, Pengaduan 3/6/24 jam; *Reopen* maks 3 hari | Lewat 3 hari wajib buat tiket pengaduan baru agar metrik SLA dan KPI tetap bersih |
| **Absensi, Izin/Cuti, & Rekap** | Kantor (radius 50 m + Wi-Fi) untuk staf/teknisi; Lapangan (*selfie* + *geotag*) untuk Sales/Collector; status `izin`/`sakit`/`cuti` | Admin/CS hanya lihat **Absensi Hari Ini**; Superadmin lihat **Hari Ini, Riwayat 1 Tahun, & Rekap Bulanan + Ekspor** |
| **Autentikasi & Foto** | Laravel Sanctum; **kompresi foto 100% *client-side* (≤ 200 KB, format WebP/JPEG, tanpa *thumbnail*)** + cadangan Google Drive | Beban CPU/RAM server ringan; unggahan lapangan cepat; satu file langsung dipakai untuk dasbor dan arsip |
| **RPO, RTO, Uptime, & Skala** | RPO 1 jam, RTO 2 jam, Uptime 99,5%; uji beban 5.000 pelanggan (tekanan s/d 15.000), 20 tim | Backup PostgreSQL tiap jam ke penyimpanan luar server |

---

## 2. Lingkup MVP dan Fase Berikutnya

MVP mencakup operasional lapangan *end-to-end*, mulai dari pendaftaran pelanggan baru, validasi NIK/Blacklist, Provisioning BRAS manual, pembagian tiket berbasis absensi, instalasi & 2-Step Finishing (LibreSpeed + BAST + Absensi Tiket), validasi QA (15 menit), hingga penutupan tiket oleh Admin.

| Area | MVP | Fase Berikutnya (Modul Tambahan) |
| --- | --- | --- |
| Master data pelanggan, paket, ODP, OLT, BRAS | **Ya** | - |
| Dynamic RBAC (Menu Hak Akses Superadmin) & Pengaturan Penomoran | **Ya** | - |
| Impor pelanggan existing (CSV/Excel 35 kolom)

 | **Ya** | - |
| Penyatuan menu PSB (Sales & Walk-in) + Auto-Search NIK/Blacklist | **Ya** | - |
| Tahap Provisioning (input BRAS manual) | **Ya** | - |
| Absensi dua jalur + Izin/Sakit/Cuti + Rekap Bulanan Superadmin | **Ya** | - |
| Dispatch *round-robin* (tim aktif/absen) + *assign* manual (berbasis RBAC) | **Ya** | - |
| Tiket PSB & Pengaduan + SLA 08.00–20.00 WIB + Sequential Gate | **Ya** | - |
| PWA Teknisi: 2-Step Finishing (OPM, **LibreSpeed**, BAST TTD layar, Absensi Tim di Tiket) | **Ya** | - |
| Validasi QA (Auto-Bypass 15 Menit) + Pemetaan QA $\leftrightarrow$ Tim Teknisi | **Ya** | - |
| Integrasi **Google Maps** (pin lokasi & koordinat pelanggan) | **Ya** | - |
| Kompresi foto *client-side* (≤ 200 KB, tanpa *thumbnail*) + cadangan Google Drive | **Ya** | - |
| Peta GIS ODP internal & routing jalan | Tidak (MVP pakai GIS eksternal + *dropdown* Master ODP) | **Ya** |
| Notifikasi | Dalam aplikasi + telepon manual Admin | Push PWA, lalu WhatsApp (Mekari Qontak) |
| OTP SMS pada BAST | Tidak | **Ya** |
| Billing, invoice, payment gateway, auto-isolir | Tidak (`debt_amount` & `billing_cycle_day` manual) | **Ya** |
| Perubahan profil kecepatan & NOC otomatis (Mikrotik/BRAS, SNMP OLT) | Tidak | **Ya** |

* **Pengelolaan Billing Manual di MVP:** Kolom `debt_amount` dan `billing_cycle_day` dipakai di MVP dan diisi manual oleh Admin/CS; setiap perubahan tercatat di *audit log*. Kolom `auto_isolate` dan `billing_token` baru ditambahkan lewat modul billing. Status `suspended` diubah manual oleh Admin/CS.
* **Timeline:** Fase 1 (MVP) berdurasi 8 minggu dan menjadi satu-satunya komitmen. Modul tambahan dimulai berdasarkan pemicu stabilitas produksi dan kebutuhan nyata. Antarmuka `PaymentGateway` dan `NotificationChannel` serta *feature flag* disiapkan sejak MVP.

---

## 3. Aturan SLA

Jam SLA hanya berjalan **Senin–Sabtu pukul 08.00–20.00 WIB**, kecuali hari libur nasional (`holidays`); di luar jendela itu jam berhenti dan lanjut otomatis pada jam operasional berikutnya.

| Jenis Tiket | Mulai Dihitung | Target |
| --- | --- | --- |
| **PSB** | Saat tiket berstatus `ditugaskan` (setelah Validasi Jaringan, Provisioning BRAS, dan penugasan tim teknisi) | Sampai teknisi menyelesaikan **2-Step Finishing** dalam **24 jam operasional**; waktu validasi QA (maks 15 menit) dan penutupan Admin tidak dihitung |
| **Pengaduan (Respons)** | Tiket berstatus `ditugaskan` | Status `diterima` dalam **2 jam operasional** |
| **Pengaduan Kritis (Penyelesaian)** | Tiket berstatus `ditugaskan` | **3 jam operasional** (bawaan, diatur Superadmin di `sla_settings`) |
| **Pengaduan Tinggi (Penyelesaian)** | Tiket berstatus `ditugaskan` | **6 jam operasional** (bawaan, diatur Superadmin di `sla_settings`) |
| **Pengaduan Sedang (Penyelesaian)** | Tiket berstatus `ditugaskan` | **24 jam operasional** (bawaan, diatur Superadmin di `sla_settings`) |

* **Aturan Perhitungan & Reopen:**
* Waktu disimpan dalam UTC; perhitungan SLA memakai zona `Asia/Jakarta` (UTC+7).
* Target dalam menit disalin ke tiket saat dibuat (`sla_target_minutes`). Perubahan `sla_settings` tidak memengaruhi tiket berjalan.
* Jika QA menolak hasil pekerjaan teknisi, tiket kembali ke `dikerjakan` dan jam SLA kembali berjalan.
* Saat *reopen* (maksimal 3 × 24 jam kalender setelah selesai), Admin menetapkan jenis gangguan terbaru dan SLA dihitung ulang dari awal.


* **Pause SLA:** Hanya Admin/NOC yang bisa mem-*pause* dengan salah satu dari **5 alasan baku** + foto bukti ber-GPS: (1) pelanggan tidak di tempat/rumah terkunci; (2) izin lokasi/pemilik ditolak sementara; (3) kendala jaringan atas/kabel distribusi pusat putus; (4) cuaca ekstrem/*force majeure*; (5) menunggu material tambahan di gudang.
* **Eskalasi:** 75% target terpakai $\rightarrow$ kuning; 100% target terpakai $\rightarrow$ merah (Admin/NOC wajib *reassign*, *pause*, atau tetap dengan catatan).

---

## 4. Alur Kerja PSB, Pengaduan, & Sequential Approval Gate

### A. Penyatuan Menu PSB & Standarisasi Field Input

Seluruh pendaftaran pelanggan baru (Sales PWA maupun Walk-in kantor) terpusat di menu **Operasional > Pemasangan (PSB)**. Menu **Pelanggan** (`/customers`) hanya untuk mengelola data eksisting, filter cepat (`Hutang > 0`, `Non-Aktif (Putus)`), serta Impor/Ekspor Excel 35 kolom.

| Field Input Form PSB | Field Database | Status Wajib | Aturan & Validasi |
| --- | --- | --- | --- |
| **Nama Lengkap ***

 | `name` | **Wajib (`*`)**

 | Nama lengkap sesuai KTP.

 |
| **NIK (16 Digit) ***

 | `nik`, `nik_hash` | **Wajib (`*`)** | Tepat 16 digit angka (`^[0-9]{16}$`, penghitung `0/16`). Dienkripsi AES-256 + `nik_hash`. *(Kosong hanya diizinkan pada Impor CSV)*.

 |
| **Nomor Telepon/WhatsApp ***

 | `phone`, `phone_normalized` | **Wajib (`*`)**

 | Dinormalisasi ke `628xxx`. |
| **Alamat Email (Opsional)**

 | `email` | Opsional

 | Format email standar.

 |
| **Alamat Pemasangan Lengkap ***

 | `address` | **Wajib (`*`)**

 | Jalan, RT/RW, Dusun, Desa/Kelurahan, Kecamatan.

 |
| **Latitude & Longitude ***

 | `latitude`, `longitude` | **Wajib** | Menggunakan **Google Maps** (klik/geser pin atau tombol **GPS Pin**).

 |
| **Paket Layanan *** | `package_id` | **Wajib (`*`)** | Pilihan dari master paket aktif. |
| **ODP & Port ODP** | `odp_id`, `odp_port` | Wajib saat Validasi | Dipilih Admin/CS dari *dropdown* Master ODP (menampilkan sisa port) setelah cek GIS eksternal. |
| **Persetujuan (Consent) *** | `consent_at` | **Wajib (`*`)** | Persetujuan pengumpulan data sesuai UU PDP. |

### B. Auto-Search NIK & Blacklist (Sisi Admin/CS)

Dijalankan otomatis melalui `POST /api/admin/customers/check-duplicate` (pencocokan `nik_hash` & `phone_normalized`) pada layar **Validasi Pengajuan Sales** dan secara *real-time* (*debounce* 400 ms) pada **Form Input Walk-in**:

1. **Hijau (Aman):** Belum pernah terdaftar. Tombol **ACC / Simpan** aktif.
2. **Kuning (Duplikat Tanpa Hutang):** Cocok dengan pelanggan yang memiliki `debt_amount == 0`. Admin/CS dapat melanjutkan setelah mencentang konfirmasi verifikasi.


3. **Merah (Blokir Blacklist / Tunggakan > Rp 0):** Cocok dengan pelanggan `terminated`/`suspended` yang memiliki `debt_amount > 0` atau penanda *blacklist*. Tombol **ACC / Simpan** otomatis **dikunci (*disabled*)** hingga hutang dilunasi (`debt_amount = 0`) atau di-*override* oleh `Superadmin` (tercatat di *audit log*).



### C. Alur Lengkap Tiket PSB (End-to-End)

1. **Input PSB:**
* *Jalur Sales:* Sales input lewat PWA $\rightarrow$ status `menunggu_validasi_jaringan`.
* *Jalur Walk-in:* Admin/CS input di menu PSB $\rightarrow$ langsung tervalidasi jika NIK & jaringan aman.


2. **Validasi Jaringan & Data (Admin/CS):**
* Admin memeriksa *auto-search* NIK/Blacklist, mengecek cakupan jaringan (GIS eksternal), dan memilih ODP/Port.
* **Jika Reject** (data salah atau tidak ada jaringan): Pengajuan **dikembalikan ke Sales** (`ditolak_revisi` atau `ditolak_tanpa_jaringan`) beserta catatan alasan.
* **Jika OK:** Lanjut ke tahap **Provisioning** (`menunggu_provisioning`).


3. **Provisioning (Input BRAS Manual):**
* Admin/NOC menginput konfigurasi **BRAS manual** (`bras_id`, `pppoe_username`, `pppoe_password`, profil/IP/rate limit).
* Setelah data Provisioning tersimpan, tiket PSB resmi terbit dengan nomor tiket sesuai format (misal `PSB-20261121-0001`).


4. **Dispatch Teknisi (Round-Robin / Manual):**
* **Round-Robin Otomatis:** Hanya membagi tiket ke tim teknisi yang **aktif (sudah absen hari ini)**.
* **Pilih Teknisi Manual:** Bawaan hanya untuk `Superadmin`, namun dapat diaktifkan/dinonaktifkan untuk `Admin` melalui menu **Hak Akses**.


5. **Eksekusi & 2-Step Finishing Teknisi (PWA):**
* Urutan status wajib: `ditugaskan` $\rightarrow$ `diterima` $\rightarrow$ `dalam_perjalanan` $\rightarrow$ `dikerjakan`.
* **Finishing Step 1 (Teknis & BAST):**
1. Input angka & foto pengecekan **Redaman (OPM)** ber-GPS.
2. Menjalankan **Speedtest langsung di dalam PWA menggunakan LibreSpeed (self-hosted)** $\rightarrow$ hasil Download (Mbps), Upload (Mbps), Ping (ms), dan Jitter tersimpan otomatis dan terkunci (*read-only*).
3. **Tanda Tangan BAST Customer** langsung di layar PWA.


* **Finishing Step 2 (Absensi Tim di Tiket):**
* Setelah Step 1 selesai, Step 2 terbuka. **Masing-masing anggota teknisi** dalam tim tersebut wajib melakukan **absensi pada tiket tersebut** (foto/verifikasi kehadiran individu ber-GPS di lokasi) untuk memastikan seluruh anggota tim benar-benar bekerja pada satu tiket yang sama.


* Setelah Step 2 selesai & tersinkron ke server, status tiket menjadi `menunggu_validasi_qa` dan SLA berhenti.


6. **Validasi QA (Batas Waktu 15 Menit & Auto-Bypass):**
* QA (Ketua Teknisi yang dipetakan ke tim tersebut) memeriksa kualitas pekerjaan (OPM, hasil LibreSpeed, BAST, dan absensi tim di tiket).
* **Jika Disetujui QA:** Status menjadi `tervalidasi_qa` $\rightarrow$ masuk ke antrean Admin.
* **Jika Ditolak QA:** Status kembali ke `dikerjakan` (dengan catatan revisi) dan jam SLA berjalan lagi.
* **Auto-Bypass 15 Menit:** Jika dalam **15 menit** tidak ada tindakan dari QA, *delayed job* sistem otomatis meneruskan tiket ke antrean Admin (`siap_tutup_admin`) dengan penanda `qa_bypassed = true` dan catatan *"Diteruskan otomatis ke Admin tanpa validasi QA (melewati batas 15 menit)"*. Kejadian ini dicatat pada KPI QA.


7. **Penyelesaian Tiket (Admin) & Reopen:**
* Admin menekan tombol **Selesaikan Tiket** $\rightarrow$ tiket menjadi `selesai`, pelanggan otomatis menjadi `active`.
* **Reopen:** Tiket hanya bisa dibuka kembali dalam waktu maksimal **3 hari (3 × 24 jam kalender)**. Lewat 3 hari, wajib membuat tiket pengaduan baru.



### D. Alur Tiket Pengaduan Gangguan (Complaint)

1. **Pembuatan Tiket:** Dibuat oleh **Admin** (menetapkan jenis gangguan & prioritas) $\rightarrow$ nomor tiket terbit (misal `COMP-20261121-0001`).
2. **Pemilihan Teknisi:** Masuk *round-robin* (tim aktif/absen) atau pilih teknisi manual (sesuai hak akses RBAC).
3. **Eksekusi & 2-Step Finishing Teknisi:** Sama persis dengan PSB (Step 1: Redaman OPM + Speedtest LibreSpeed + TTD BAST Customer; Step 2: Absensi masing-masing teknisi pada tiket).
4. **Validasi QA (Batas 15 Menit & Auto-Bypass):** Sama persis dengan PSB.
5. **Penyelesaian Tiket (Admin) & Reopen:** Sama persis dengan PSB (batas *reopen* 3 hari).

### E. Sequential Approval Gate & Superadmin Override

* **Kunci Ketat (UI & Backend):** Selama satu tahapan belum selesai 100%, seluruh tombol aksi untuk tahapan berikutnya berstatus **nonaktif (*disabled*)**, dan *backend* menolak *request* lompat tahap dengan `HTTP 422 / 409`. Admin tidak bisa menyelesaikan tiket (PSB maupun Pengaduan) jika teknisi belum menyelesaikan 2-Step Finishing atau QA belum memvalidasi (kecuali sudah melewati *auto-bypass* 15 menit).
* **Pengecualian Superadmin (*Force-Close / Override*):** Berlaku untuk **PSB maupun Pengaduan**. Hanya `Superadmin` yang memiliki tombol *Override / Force-Close* untuk memaksa penyelesaian tiket dalam kondisi darurat, dengan syarat **wajib mengisi alasan tertulis** yang direkam permanen di *audit log*.

---

## 5. State Machine Pelanggan dan Siklus Port ODP

* Pelanggan menjadi `active` hanya setelah tiket PSB berstatus `selesai` (atau dari impor CSV).
* **Siklus Port ODP (PostgreSQL Partial Unique Index):**
* Menggunakan *native Partial Unique Index* PostgreSQL pada `(odp_id, odp_port) WHERE status IN ('active', 'held') AND deleted_at IS NULL`.
* Status `terminated` hanya ditetapkan Admin/CS atau Superadmin. Masa tahan port (`held`) **30 hari** dimulai otomatis; setelah 30 hari port dilepas otomatis (riwayat tersimpan di `odp_port_history`).
* Pelanggan yang aktif kembali dalam 30 hari memakai port yang sama. Pemutusan PPPoE di MVP dilakukan lewat tugas manual ke NOC.



---

## 6. Absensi, Izin/Sakit/Cuti, & Pembagian Hak Akses Menu Absensi

### A. Jalur Absensi & Status Ketidakhadiran

* **Jalur Kantor** (`Superadmin`, `Admin/CS`, `NOC`, `QA`, `Teknisi`): Wajib radius 50 m dari kantor + IP Wi-Fi sah kantor. (Gagal GPS *indoor* boleh ajukan manual dengan persetujuan Admin; gangguan Wi-Fi kantor bisa dilonggarkan sementara oleh Admin).
* **Jalur Lapangan** (`Sales`, `Collector`): *Selfie* + *geotag* + akurasi GPS (`field_checkin`). Tanda mencurigakan (*impossible travel* > 80 km/jam, *micro-jitter*) masuk antrean tinjauan Admin.
* **Status Izin, Sakit, & Cuti (`izin`, `sakit`, `cuti`):** Dapat diinput langsung oleh Admin/CS atau Superadmin di Web Admin (atau diajukan staf via PWA dan disetujui Admin) lengkap dengan alasan wajib & lampiran bukti/surat dokter opsional (kompresi *client-side* ≤ 200 KB). Staf yang sedang izin/sakit/cuti tidak dihitung Alpa di rekap bulanan dan otomatis dilewati oleh *round-robin*.

### B. Pembagian Tampilan Menu Absensi (`Absensi & Tim > Absensi`)



* **Role `Admin/CS` & `NOC` (*Today Only*):** Hanya dapat melihat **Absensi Hari Ini**, memvalidasi absen manual/lapangan hari ini, dan mencatat Izin/Sakit/Cuti untuk hari berjalan/mendatang. Akses ke riwayat tanggal lalu dan rekap bulanan diblokir (`HTTP 403 Forbidden`).
* **Role `Superadmin` (Akses Penuh — 3 Tab):**
1. **Absensi Hari Ini:** Pantauan *live* + wewenang koreksi data.
2. **Riwayat Absensi (s/d 1 Tahun):** Filter rentang tanggal, role, tim, kantor, dan status beserta bukti *selfie*/GPS/surat dokter.
3. **Rekap Bulanan + Ekspor Excel/CSV:** Matriks per staf berisi `Hari Kerja Efektif` (Senin–Sabtu dikurangi `holidays`), `Hadir Tepat Waktu (≤ 08.00)`, `Terlambat (Hari & Menit)`, `Absen Manual`, `Sakit (S)`, `Izin (I)`, `Cuti (C)`, `Alpa (A)`, dan `Persentase Kehadiran (%)`.



---

## 7. Spesifikasi Teknis & Arsitektur

| Area | Spesifikasi Teknis |
| --- | --- |
| **Database** | **PostgreSQL** dengan Laravel Eloquent ORM. *Composite index* pada `(attendance_date, user_id, status)`, indeks pada `nik_hash`, `phone_normalized`, `odp_id`, `status`, dan *native Partial Unique Index* untuk port ODP. |
| **Speedtest (LibreSpeed)** | Server **LibreSpeed (open-source)** di-*deploy* secara *self-hosted* (Docker container) di jaringan lokal ISP dan diintegrasikan langsung ke halaman Step 1 Finishing PWA agar hasil Download, Upload, Ping, dan Jitter terekam otomatis tanpa bisa diedit teknisi. |
| **Maps** | **Google Maps JavaScript API & Places/Geocoding** untuk penentuan titik koordinat pin lokasi pelanggan dan tampilan peta di Web Admin & PWA. |
| **Upload Foto & Cadangan (Client-Side Only)** | Seluruh proses *resize* dan kompresi gambar dilakukan **100% di sisi klien (PWA & Web Admin)** menggunakan *browser canvas* / library kompresi (misal `browser-image-compression`) sebelum diunggah.<br>

<br>• **Target Ukuran:** Format **WebP** (*fallback* JPEG), resolusi maks **1280 px**, ukuran file **≤ 200 KB**.<br>

<br>• **Tanpa Thumbnail:** Server **tidak** melakukan *render* atau pembuatan *thumbnail* ulang; satu file hasil kompresi klien langsung digunakan untuk pratinjau dasbor (dengan `loading="lazy"`) maupun arsip.<br>

<br>• **Metadata GPS:** Karena kompresi *canvas* menghapus EXIF, PWA wajib membaca dan menyisipkan koordinat GPS (`latitude`, `longitude`) serta *timestamp* perangkat ke *payload* JSON sebelum gambar dikompres.<br>

<br>• **Tugas Server:** Validasi MIME & batas ukuran, simpan di *private storage*, hitung *hash* SHA-256, lalu *job queue* menyalin ke Shared Drive Google Drive lewat *service account*. Akses via *signed URL*. |
| **Autentikasi & Device Binding** | **Laravel Sanctum** (Web Admin: cookie `HttpOnly` + CSRF 4 jam; PWA: token per perangkat 12 jam). Maksimal 2 perangkat terdaftar per akun di tabel `devices` (disetujui Superadmin), hanya **1 sesi aktif**. 2FA TOTP untuk Superadmin & Admin. |
| **Idempotency & Offline** | `Idempotency-Key` di Redis (24 jam per `user + endpoint`; payload beda ditolak `HTTP 409`). PWA memakai *outbox* Dexie untuk sinkronisasi data & foto *resumable*. |
| **Enkripsi & Retensi** | `nik` dan `pppoe_password` dienkripsi **AES-256**. Retensi: Activity Log 6 bulan; foto & BAST selama kontrak + 6 bulan setelah `terminated`; absensi 1 tahun. |

---

## 8. Pengaturan Superadmin (Konfigurasi Terpusat)

Seluruh aturan operasional dapat diubah oleh Superadmin melalui UI tanpa perubahan kode:

| Modul Pengaturan | Isi & Fungsi |
| --- | --- |
| **Menu Hak Akses (Dynamic RBAC)** | Matriks *permission* granular per modul dan aksi (Lihat, Buat, Ubah, Hapus, Validasi/ACC, Assign Teknisi Manual, Provisioning, Override/Force-Close, Ekspor) untuk setiap role. Terintegrasi langsung ke *middleware* backend dan visibilitas tombol di UI. Superadmin tidak bisa mencabut hak dirinya sendiri sampai nol. |
| **Pengaturan Format Penomoran** | Mengatur format nomor **Tiket PSB**, **Tiket Pengaduan**, dan **Nomor Sambungan Pelanggan (`customer_code`)**: Prefix (misal `PSB`, `COMP`, `FM`), Format Tanggal (`YYYYMMDD` / `YYYYMM` / Tanpa Tanggal), Pemisah (`-`), Panjang Digit Sequence (`4`/`5`), dan Siklus Reset (**Harian**, **Bulanan**, atau **Tidak Reset**), dilengkapi *live preview*. Menggunakan tabel `sequence_counters` dengan `SELECT ... FOR UPDATE`. |
| **Pemetaan QA $\leftrightarrow$ Tim Teknisi** | Mengatur tim teknisi mana saja yang berada di bawah tanggung jawab masing-masing akun **QA (Ketua Teknisi)**. Secara *default* QA memantau semua tim, namun dapat dipecah per kelompok tim kapan saja. |
| **Jenis Gangguan & SLA** | CRUD jenis gangguan beserta prioritas bawaan (`Kritis`, `Tinggi`, `Sedang`) dan durasi SLA (`sla_settings`). |
| **Lokasi Kantor, Jam Kerja, & Hari Libur** | Multi-kantor (koordinat, radius 50 m, IP Wi-Fi sah, penanda gangguan Wi-Fi); jam operasional 08.00–20.00 WIB; daftar hari libur nasional (`holidays`). |
| **Alasan Pause SLA, Perangkat, & Master Data** | Kelola 5 alasan baku Pause SLA; persetujuan/pencabutan `devices` & 2FA; Master Paket, OLT, ODP, BRAS; Impor/Ekspor Pelanggan 35 kolom; Riwayat & Rekap Absensi Bulanan. |

---

## 9. NFR, Uji Beban, & Impor CSV (35 Kolom)

* **Target NFR (Skala 5.000 pelanggan, 20 tim; uji tekan 15.000 pelanggan):**
* **NFR-01:** Halaman daftar admin & rekap absensi (p95) `< 500 ms`.
* **NFR-02:** Pembagian tiket *round-robin* & *auto-search* NIK `< 200 ms`.
* **NFR-03:** Bundle awal PWA `< 250 KB` (*lazy load* peta & *code-splitting*).
* **NFR-04 (Foto Bukti):** Kompresi wajib selesai di perangkat klien dengan ukuran akhir **≤ 200 KB** (format WebP/JPEG, tanpa generasi *thumbnail* di server); server menolak unggahan mentah yang melebihi batas toleransi ukuran (> 500 KB).
* **NFR-05 & NFR-07:** Backup PostgreSQL otomatis tiap jam (**RPO 1 jam**), pemulihan maksimal **2 jam (RTO)**, *uptime* **99,5%/bulan**, dengan uji *restore* berkala.
* **NFR-06:** Monitoring & *alert* untuk antrean Horizon macet, *error rate* API, ruang penyimpanan foto, dan kegagalan salinan Google Drive.


* **Impor CSV Pelanggan Lama (`customers:import`):**
* Menggunakan template 35 kolom (UTF-8, dipetakan berdasarkan nama *header*) dengan mode `--dry-run` untuk mendeteksi duplikat (`nik_hash`, `phone_normalized`, `customer_code`, `pppoe_username`, `legacy_user_id`), bentrok port ODP, dan format salah.
* Pelanggan hasil impor mengikuti status di CSV tanpa alur PSB/BAST. Khusus impor CSV, kolom NIK dan ODP diperbolehkan kosong (pelanggan tanpa ODP masuk daftar *"perlu dilengkapi"*).



---

## 10. Riwayat Revisi Dokumen

| Versi | Tanggal | Ringkasan Perubahan |
| --- | --- | --- |
| **v1.4** | **2026-11-21** | Migrasi database ke **PostgreSQL**; **Dynamic RBAC** terpusat (termasuk hak *assign* manual teknisi); penambahan tahap **Provisioning BRAS manual** dan alur *reject* balik ke Sales pada PSB; **2-Step Finishing Teknisi** (Step 1: OPM + **LibreSpeed self-hosted di PWA** + TTD BAST; Step 2: Absensi masing-masing teknisi pada tiket); **Auto-Bypass QA 15 menit** ke Admin; hak **Superadmin Override/Force-Close** untuk PSB & Pengaduan; pembakuan **Google Maps**; **Pengaturan Format Penomoran** (PSB, COMP, Nomor Sambungan); **Pemetaan QA $\leftrightarrow$ Tim Teknisi**; **kompresi foto 100% *client-side* (≤ 200 KB) tanpa *thumbnail***. |
| **v1.3** | 2026-11-14 | Penyatuan menu PSB (Sales & Walk-in); NIK 16 digit wajib (`*`) pada PSB baru; *Auto-Search* NIK/Blacklist; pembagian hak akses menu Absensi (Admin: *Today Only*; Superadmin: *Riwayat 1 Tahun & Rekap Bulanan*); pencatatan Izin/Sakit/Cuti; *Sequential Approval Gate*.

 |
| **v1.2** | 2026-10-31 – 11-09 | Penambahan role QA/PIC; *round-robin* berbasis absensi; Sanctum; SLA jam operasional; BAST tanda tangan layar; pengaturan Superadmin; template CSV 35 kolom. |
| **v1.0 – v1.1** | Oktober 2026 | Draf awal dan penguncian keputusan inti SLA, absensi, port ODP, billing, BAST, dan *state machine*. |
