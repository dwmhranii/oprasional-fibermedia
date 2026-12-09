# Addendum PRD Fibermedia v1.2 (Fitur Tambahan & Penyempurnaan PSB)

**13 November 2026 · @Rani**

## 1. Ringkasan Revisi 13 November 2026 (Keputusan Terkunci)

Revisi ini menambahkan spesifikasi operasional dan teknis untuk menyatukan pintu masuk pendaftaran PSB (Sales dan Walk-in), mewajibkan pengisian NIK pada pendaftaran baru, menutup celah pendaftaran ulang oleh pelanggan bermasalah lewat *auto-search*, serta menyelaraskan penggunaan aplikasi GIS eksternal di MVP.

| Topik | Keputusan | Dampak Utama |
| --- | --- | --- |
| **Penyatuan Menu PSB** | Seluruh input PSB baru (Sales & Walk-in) dipusatkan di menu **Operasional > Pemasangan (PSB)** | Tombol "Tambah Pelanggan Baru" di menu **Pelanggan** dihapus/diarahkan ke menu PSB; menu Pelanggan hanya untuk kelola data & impor CSV |
| **Alur Validasi PSB (Sales vs Walk-in)** | Jalur Sales masuk status `menunggu_acc` (di-ACC Admin/CS); Jalur Walk-in oleh Admin/CS langsung *auto-ACC* | Jam SLA 24 jam untuk jalur Sales baru dihitung setelah di-ACC Admin/CS; jalur Walk-in langsung menerbitkan tiket `baru` saat disimpan |
| **Kewajiban Input NIK** | Kolom **NIK (16 Digit) \*** wajib diisi (`required`, 16 digit angka) pada form PSB baru (PWA Sales & Web Admin Walk-in) | Celah melewati pengecekan *blacklist* dengan mengosongkan NIK ditutup; NIK kosong hanya diizinkan pada impor CSV pelanggan lama (`customers:import`) |
| **Auto-Search Duplikat & Blacklist** | Pengecekan *real-time* otomatis via `nik_hash` dan `phone_normalized` dengan 3 tingkat status (Aman, Peringatan Duplikat, Blokir Blacklist) | Pelanggan `terminated` dengan `debt_amount > 0` otomatis terkunci tombol simpannya kecuali dilunasi atau di-*override* Superadmin |
| **Pengecekan ODP & Koordinat (MVP)** | Admin/CS mengecek jaringan via aplikasi GIS eksternal dan memilih kuota port dari *dropdown* Master ODP di Web Admin | Peta GIS internal & routing OSRM dipindahkan penuh ke **Modul Tambahan**; teknisi wajib konfirmasi ulang titik GPS akurat di lokasi untuk tiket Walk-in |

---

## 2. Penyatuan Pintu Masuk Pendaftaran di Menu Pemasangan (PSB)

Untuk mencegah kebingungan operasional di Web Admin, pembuatan data pelanggan baru tidak lagi dilakukan dari menu master **Pelanggan** (`/customers`), melainkan disatukan sepenuhnya di bawah menu **Operasional > Pemasangan (PSB)**:

1. Perubahan UI Menu Pelanggan (`/customers`):
   * Menghapus modal input pelanggan mandiri dari halaman daftar pelanggan (menyisakan fitur **Impor Excel** dan **Ekspor Excel (35 Kolom)** untuk kebutuhan migrasi).
   * Pelanggan hanya dapat masuk ke tabel **Pelanggan** melalui dua cara: proses pendaftaran di menu **Pemasangan (PSB)** atau perintah impor `customers:import`.

2. Struktur Halaman Pemasangan (PSB) di Web Admin:
   * Menyediakan tombol utama **"+ Tambah PSB (Walk-in Kantor)"** di halaman **Pemasangan (PSB)** yang membuka modal form pendaftaran PSB.
   * Menampilkan tab filter antrean:
     * **Menunggu ACC** (khusus pengajuan dari PWA Sales yang belum diverifikasi Admin/CS, ditandai dengan *badge* penghitung merah di *sidebar*).
     * **Proses Instalasi** (tiket PSB berstatus `baru`, `ditugaskan`, `diterima`, `dalam_perjalanan`, `dikerjakan`).
     * **Validasi QA/PIC** (menunggu pemeriksaan bukti foto ONT+OPM dan BAST oleh QA/PIC).
     * **Selesai / Dibatalkan**.

---

## 3. Perbedaan State & Pemicu SLA: Jalur Sales vs. Jalur Walk-in

| Tahap | Jalur Sales (PWA Lapangan) | Jalur Walk-in (Web Admin oleh Admin/CS) |
| --- | --- | --- |
| **1. Input Data Awal** | Sales mengisi form PSB di PWA (Nama \*, NIK 16 Digit \*, No HP \*, Alamat \*, Koordinat GPS perangkat, Paket, Consent). | Admin/CS mengisi form di modal **Tambah PSB (Walk-in)** pada menu Pemasangan (PSB). |
| **2. Pengecekan Jaringan & ODP** | Sales melihat tiang ODP di lokasi dan mengambil titik koordinat GPS langsung dari lapangan. | Admin/CS mengecek ketersediaan jaringan di aplikasi GIS eksternal, menyalin koordinat (`lat, lng`) atau memilih pin peta, serta memilih ODP dari *dropdown* yang menampilkan sisa port kosong. |
| **3. Status Awal Pendaftaran** | Masuk sebagai pengajuan berstatus **`menunggu_acc`**. Tiket PSB **belum** dibuat dan jam SLA **belum** berjalan. | Karena diinput langsung oleh Admin/CS pemegang wewenang verifikasi (`registration_channel = walk_in`, `sales_id = null`), sistem menerapkan **Auto-ACC**. |
| **4. Validasi & Penerbitan Tiket** | Admin/CS membuka detail pengajuan, memeriksa hasil *auto-search* NIK/HP dan ketersediaan port ODP, lalu menekan tombol **Setujui (ACC)**. Sistem mengubah status pelanggan menjadi `pending` dan menerbitkan tiket PSB `baru`. | Saat Admin/CS menekan **Simpan & Buat Tiket**, sistem langsung membuat pelanggan berstatus `pending` dan menerbitkan tiket PSB berstatus `baru`. |
| **5. Eksekusi Lapangan & GPS** | Masuk *round-robin* tim yang sudah absen $\rightarrow$ instalasi $\rightarrow$ BAST $\rightarrow$ QA/PIC $\rightarrow$ Admin tutup tiket (`active`). | Masuk *round-robin* tim yang sudah absen $\rightarrow$ **Teknisi wajib memperbarui/mengunci koordinat GPS riil saat tiba di lokasi** $\rightarrow$ instalasi $\rightarrow$ BAST $\rightarrow$ QA/PIC $\rightarrow$ Admin tutup tiket (`active`). |

*Catatan Pembatalan Jaringan:* Jika saat kunjungan lapangan lokasi pelanggan terbukti tidak memungkinkan dipasang (di luar jangkauan tarikan kabel dari ODP dan tidak terdeteksi saat pengecekan GIS awal), Admin berhak mengubah status tiket menjadi `dibatalkan` dengan alasan baku jaringan tanpa dihitung sebagai pelanggaran SLA tim teknisi.

---

## 4. Spesifikasi Teknis: Wajib NIK & Auto-Search (Duplikat & Blacklist)

### A. Aturan Validasi Input Form PSB
* Pada form pendaftaran PSB (baik di PWA Sales maupun modal Web Admin Walk-in), kolom **NIK (16 Digit) \*** wajib diberi tanda bintang merah (`required`) sejajar dengan **Nama Lengkap \***, **Nomor Telepon/WhatsApp \***, dan **Alamat Pemasangan Lengkap \***.
* Validasi sisi klien dan server: wajib berupa angka numerik tepat 16 karakter (`regex: /^[0-9]{16}$/`).
* Pengecualian NIK kosong (`nullable`) hanya berlaku pada proses migrasi data lama melalui fitur **Impor Excel/CSV** (`customers:import`).

### B. Cara Kerja Endpoint Auto-Search (`POST /api/customers/check-duplicate` & `POST /api/admin/customers/check-duplicate`)
Karena kolom `nik` disimpan dalam bentuk terenkripsi (`AES-256`) dan ditampilkan *masked*, pencarian duplikat dan *blacklist* dilakukan sistem di belakang layar menggunakan pencocokan indeks `nik_hash` (SHA-256) dan `phone_normalized` (format baku `628xxxxxxxxxx`).

* **Pemicu pada Form Walk-in (Web Admin):**
  * Saat Admin/CS mengetik pada kolom **NIK (16 Digit) \*** (otomatis terpicu begitu panjang input mencapai 16 digit) atau saat berpindah kolom (*on-blur* / *debounce* 400 ms) pada kolom **Nomor Telepon/WhatsApp \***, UI langsung memanggil *endpoint* pengecekan tanpa menunggu tombol simpan ditekan.
* **Pemicu pada Verifikasi Pengajuan Sales (Web Admin):**
  * Saat Admin/CS membuka detail pendaftaran berstatus `menunggu_acc` dari Sales, sistem otomatis menjalankan kueri pengecekan dan menampilkan hasilnya di bagian atas halaman verifikasi.

### C. Tiga Kategori Respons & Perilaku UI
Sistem mengembalikan respons yang divisualisasikan langsung di bawah kolom input NIK/Telepon atau di atas kartu verifikasi Sales:

1. **Status 1: AMAN (Indikator Hijau)**
   * **Kondisi:** `nik_hash` dan `phone_normalized` belum pernah terdaftar di tabel `customers`.
   * **Perilaku UI:** Menampilkan teks hijau *"✓ NIK dan Nomor Telepon belum pernah terdaftar."* Tombol **Simpan / ACC** aktif sepenuhnya.

2. **Status 2: DUPLIKAT TERDAFTAR - TANPA MASALAH (Indikator Kuning / Peringatan)**
   * **Kondisi:** Ditemukan kecocokan `nik_hash` atau `phone_normalized` pada pelanggan berstatus `pending`, `active`, atau `terminated` dengan nilai `debt_amount == 0` dan tidak ditandai sebagai *blacklist*.
   * **Perilaku UI:** Menampilkan kotak peringatan kuning berisi rincian data yang cocok:
     * Nama Pelanggan & Kode Pelanggan (`customer_code`)
     * Status Pelanggan Saat Ini (`active` / `pending` / `terminated`)
     * Alamat Pemasangan Sebelumnya & Paket
   * **Perilaku Sistem:** Mengakomodasi pelanggan yang ingin memasang langganan kedua di lokasi berbeda. Tombol **Simpan / ACC** terkunci sementara dan baru terbuka setelah Admin/CS mencentang kotak konfirmasi: *"Saya telah memeriksa data duplikat ini dan menyetujui pendaftaran pemasangan baru."* (Tercatat di *audit log*).

3. **Status 3: TERDETEKSI BLACKLIST / TUNGGAKAN LAMA (Indikator Merah / Blokir)**
   * **Kondisi:** Ditemukan kecocokan `nik_hash` atau `phone_normalized` pada pelanggan yang memiliki `debt_amount > 0` (terutama yang berstatus `suspended` atau `terminated` karena menunggak), atau memiliki penanda *blacklist*.
   * **Perilaku UI:** Menampilkan *banner* blokir berwarna merah **"PERINGATAN: PELANGGAN MEMILIKI TUNGGAKAN / BLACKLIST"** yang memuat:
     * Nama Pelanggan & Kode Pelanggan (`customer_code`)
     * Status Terakhir & Tanggal Berhenti (`terminated`)
     * **Total Hutang / Tunggakan (`debt_amount` dalam Rupiah)**
     * Catatan Pelanggan (`notes`) dan Tautan Cepat (*Lihat Profil Pelanggan Lama*)
   * **Perilaku Sistem:**
     * Tombol **Simpan / ACC** dikunci (*disabled*) secara otomatis oleh sistem sehingga Admin/CS maupun Sales tidak dapat melanjutkan pendaftaran.
     * Pendaftaran hanya dapat dilanjutkan apabila:
       1. Pelanggan melunasi tunggakan lamanya terlebih dahulu dan Admin/CS memperbarui nilai `debt_amount` menjadi `0` pada profil pelanggan lama (tercatat di *audit log*), **ATAU**
       2. Dilakukan *override* persetujuan khusus oleh akun dengan role **Superadmin** beserta alasan tertulis yang wajib disimpan ke dalam *audit log*.

---

## 5. Pembaruan Tabel Lingkup MVP (Revisi Bagian 2 & 8 PRD v1.2)

Menyelaraskan status peta GIS dan routing jalan di dokumen dengan realisasi tahap MVP:

| Area | MVP | Modul Tambahan (Fase Berikutnya) | Catatan Implementasi MVP |
| --- | :---: | :---: | --- |
| **Peta GIS ODP internal & routing jalan (OSRM)** | Tidak | **Ya** | Di MVP, pengecekan cakupan jaringan dilakukan Admin/CS menggunakan aplikasi GIS eksternal; pemilihan ODP di sistem memakai *dropdown* Master ODP (menampilkan sisa kuota port dari perhitungan kapasitas dikurangi port `active` dan `held`). Pin peta pada form pelanggan hanya digunakan untuk mengambil titik koordinat (`latitude`, `longitude`). |

