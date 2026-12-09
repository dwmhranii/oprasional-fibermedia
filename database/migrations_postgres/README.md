# PANDUAN BERKAS MIGRASI PER TABEL POSTGRESQL (FIBERMEDIA-OPS)

Direktori ini (`database/migrations_postgres/`) berisi **71 berkas migrasi mandiri (1 berkas per tabel)** yang telah disinkronkan secara menyeluruh dari skema final database operasional Fibermedia-Ops.

---

## 1. TUJUAN & KEUNTUNGAN

1. **1 Tabel = 1 Berkas Migrasi**: Setiap tabel memiliki berkas migrasinya sendiri yang memuat seluruh kolom (termasuk kolom 35 parameter pelanggan), tipe data yang kompatibel dengan PostgreSQL, indeks, dan relasi *foreign key*.
2. **Kompatibilitas Penuh PostgreSQL**:
   - Mendukung ekstensi PostgreSQL (`uuid-ossp`, `pg_trgm`).
   - Penanganan kolom terkomputasi (*generated columns* seperti `active_port_key` pada tabel `customers`) menggunakan ekspresi `CASE WHEN ... THEN ... ELSE NULL END` dan `::text`.
   - Menggunakan tipe native PostgreSQL seperti `json`, `decimal`, `boolean`, `timestamp`.
3. **Bebas Galat Siklus (*Circular Dependency Free*)**:
   - Relasi siklik antara `customers` dan `tasks` (`customers.installed_task_id -> tasks.id`) ditangani secara aman di berkas akhir `2026_01_01_999999_add_circular_foreign_keys.php`.

---

## 2. CARA MENJALANKAN MIGRASI KE POSTGRESQL

### A. Migrasi ke Database PostgreSQL Baru
Pastikan kredensial PostgreSQL telah diatur di `.env` (misalnya `DB_CONNECTION=pgsql`), lalu jalankan:

```bash
php artisan migrate --database=pgsql --path=database/migrations_postgres
```

Atau jika koneksi default di `.env` sudah `pgsql`:

```bash
php artisan migrate --path=database/migrations_postgres
```

### B. Migrasi Bersih & Seeder (Fresh)
Untuk mengosongkan dan menjalankan ulang seluruh skema tabel dari awal beserta data awal:

```bash
php artisan migrate:fresh --database=pgsql --path=database/migrations_postgres --seed
```

---

## 3. DAFTAR URUTAN BERKAS MIGRASI (TOPOLOGICAL ORDER)

| No | Berkas Migrasi | Nama Tabel | Keterangan |
|---|---|---|---|
| 00 | `2026_01_01_000000_create_extensions.php` | *(Extensions)* | `uuid-ossp` & `pg_trgm` |
| 01 | `2026_01_01_000001_create_users_table.php` | `users` | Pengguna & Autentikasi |
| 02 | `2026_01_01_000002_create_password_reset_tokens_table.php` | `password_reset_tokens` | Token Reset Password |
| 03 | `2026_01_01_000003_create_sessions_table.php` | `sessions` | Sesi Pengguna |
| 04 | `2026_01_01_000004_create_cache_table.php` | `cache` | Cache Sistem |
| 05 | `2026_01_01_000005_create_cache_locks_table.php` | `cache_locks` | Kunci Mutex Cache |
| 06 | `2026_01_01_000006_create_jobs_table.php` | `jobs` | Antrean Job |
| 07 | `2026_01_01_000007_create_job_batches_table.php` | `job_batches` | Batch Antrean |
| 08 | `2026_01_01_000008_create_failed_jobs_table.php` | `failed_jobs` | Antrean Gagal |
| 09 | `2026_01_01_000009_create_personal_access_tokens_table.php` | `personal_access_tokens` | Token Sanctum PWA |
| 10 | `2026_01_01_000010_create_permissions_table.php` | `permissions` | Hak Akses Spatie |
| 11 | `2026_01_01_000011_create_roles_table.php` | `roles` | Peran Spatie |
| 12 | `2026_01_01_000012_create_model_has_permissions_table.php` | `model_has_permissions` | Pivot Izin Model |
| 13 | `2026_01_01_000013_create_model_has_roles_table.php` | `model_has_roles` | Pivot Peran Model |
| 14 | `2026_01_01_000014_create_role_has_permissions_table.php` | `role_has_permissions` | Pivot Peran & Izin |
| 15 | `2026_01_01_000015_create_activity_log_table.php` | `activity_log` | Audit Log Keamanan |
| 16 | `2026_01_01_000016_create_telescope_entries_table.php` | `telescope_entries` | Monitoring Telescope |
| 17 | `2026_01_01_000017_create_telescope_entries_tags_table.php` | `telescope_entries_tags` | Tag Telescope |
| 18 | `2026_01_01_000018_create_telescope_monitoring_table.php` | `telescope_monitoring` | Monitor Telescope |
| 19 | `2026_01_01_000019_create_notifications_table.php` | `notifications` | Notifikasi Sistem |
| 20 | `2026_01_01_000020_create_push_subscriptions_table.php` | `push_subscriptions` | Web Push PWA |
| 21 | `2026_01_01_000021_create_devices_table.php` | `devices` | Perangkat Terdaftar PWA |
| 22 | `2026_01_01_000022_create_office_locations_table.php` | `office_locations` | Titik Kantor & Radius |
| 23 | `2026_01_01_000023_create_teams_table.php` | `teams` | Tim Teknisi Lapangan |
| 24 | `2026_01_01_000024_create_team_members_table.php` | `team_members` | Anggota Tim Teknisi |
| 25 | `2026_01_01_000025_create_round_robin_pointers_table.php` | `round_robin_pointers` | Pointer Giliran Round-Robin |
| 26 | `2026_01_01_000026_create_dispatch_settings_table.php` | `dispatch_settings` | Pengaturan Penugasan |
| 27 | `2026_01_01_000027_create_team_assignment_settings_table.php` | `team_assignment_settings` | Konfigurasi Penugasan |
| 28 | `2026_01_01_000028_create_assignment_logs_table.php` | `assignment_logs` | Log Penugasan & Oper |
| 29 | `2026_01_01_000029_create_holidays_table.php` | `holidays` | Kalender Hari Libur SLA |
| 30 | `2026_01_01_000030_create_sla_settings_table.php` | `sla_settings` | Target Durasi SLA |
| 31 | `2026_01_01_000031_create_sla_breaches_table.php` | `sla_breaches` | Catatan Pelanggaran SLA |
| 32 | `2026_01_01_000032_create_pause_reasons_table.php` | `pause_reasons` | Alasan Baku Jeda SLA |
| 33 | `2026_01_01_000033_create_kpi_settings_table.php` | `kpi_settings` | Target & Bobot KPI |
| 34 | `2026_01_01_000034_create_kpi_snapshots_table.php` | `kpi_snapshots` | Snapshot Skor KPI Harian |
| 35 | `2026_01_01_000035_create_packages_table.php` | `packages` | Paket Berlangganan |
| 36 | `2026_01_01_000036_create_promo_codes_table.php` | `promo_codes` | Kode Promo & Diskon |
| 37 | `2026_01_01_000037_create_bras_devices_table.php` | `bras_devices` | Router / BRAS Gateway |
| 38 | `2026_01_01_000038_create_olts_table.php` | `olts` | Master OLT |
| 39 | `2026_01_01_000039_create_odcs_table.php` | `odcs` | Kotak Distribusi ODC |
| 40 | `2026_01_01_000040_create_odps_table.php` | `odps` | Kotak Distribusi ODP |
| 41 | `2026_01_01_000041_create_odp_port_history_table.php` | `odp_port_history` | Riwayat Port ODP |
| 42 | `2026_01_01_000042_create_network_cables_table.php` | `network_cables` | Jalur Kabel Optik |
| 43 | `2026_01_01_000043_create_network_status_logs_table.php` | `network_status_logs` | Log Status Perangkat Jaringan |
| 44 | `2026_01_01_000044_create_cable_tracks_table.php` | `cable_tracks` | Penarikan Kabel Lapangan |
| 45 | `2026_01_01_000045_create_customers_table.php` | `customers` | Data Pelanggan 35 Parameter |
| 46 | `2026_01_01_000046_create_bras_session_logs_table.php` | `bras_session_logs` | Log Sesi PPPoE BRAS |
| 47 | `2026_01_01_000047_create_submissions_table.php` | `submissions` | Registrasi / Pengajuan PSB |
| 48 | `2026_01_01_000048_create_submission_documents_table.php` | `submission_documents` | Dokumen Unggahan PSB |
| 49 | `2026_01_01_000049_create_submission_document_reviews_table.php` | `submission_document_reviews` | Verifikasi Dokumen PSB |
| 50 | `2026_01_01_000050_create_provisionings_table.php` | `provisionings` | Data Teknis & Konfigurasi ONT |
| 51 | `2026_01_01_000051_create_tasks_table.php` | `tasks` | Perintah Kerja Pemasangan PSB |
| 52 | `2026_01_01_000052_create_task_checklist_items_table.php` | `task_checklist_items` | Checklist Pemasangan |
| 53 | `2026_01_01_000053_create_task_assignments_table.php` | `task_assignments` | Penugasan Teknisi PSB |
| 54 | `2026_01_01_000054_create_task_completion_evidences_table.php` | `task_completion_evidences` | Bukti & Tanda Tangan BAST |
| 55 | `2026_01_01_000055_create_media_table.php` | `media` | Berkas & Foto Bukti Lapangan |
| 56 | `2026_01_01_000056_create_daily_attendances_table.php` | `daily_attendances` | Absensi Harian (Dua Jalur) |
| 57 | `2026_01_01_000057_create_ticket_attendances_table.php` | `ticket_attendances` | Absensi Kehadiran di Lokasi |
| 58 | `2026_01_01_000058_create_ticket_events_table.php` | `ticket_events` | Rekam Jejak Siklus Tiket |
| 59 | `2026_01_01_000059_create_phase2_requirements_table.php` | `phase2_requirements` | Syarat Absensi Tahap 2 |
| 60 | `2026_01_01_000060_create_complaint_types_table.php` | `complaint_types` | Jenis Gangguan / Masalah |
| 61 | `2026_01_01_000061_create_complaint_ticket_counters_table.php` | `complaint_ticket_counters` | Penomoran Tiket Gangguan |
| 62 | `2026_01_01_000062_create_incidents_table.php` | `incidents` | Insiden Gangguan Massal |
| 63 | `2026_01_01_000063_create_complaints_table.php` | `complaints` | Tiket Pengaduan Gangguan |
| 64 | `2026_01_01_000064_create_complaint_affected_customers_table.php` | `complaint_affected_customers` | Dampak Pelanggan Gangguan |
| 65 | `2026_01_01_000065_create_complaint_assignments_table.php` | `complaint_assignments` | Penugasan Tim Gangguan |
| 66 | `2026_01_01_000066_create_complaint_attendances_table.php` | `complaint_attendances` | Absensi Tiket Gangguan |
| 67 | `2026_01_01_000067_create_complaint_evidences_table.php` | `complaint_evidences` | Bukti Redaman & Selesai |
| 68 | `2026_01_01_000068_create_complaint_logs_table.php` | `complaint_logs` | Log Aktivitas Pengaduan |
| 69 | `2026_01_01_000069_create_incident_customers_table.php` | `incident_customers` | Relasi Insiden & Pelanggan |
| 70 | `2026_01_01_999999_add_circular_foreign_keys.php` | *(Constraint)* | Kunci Relasi `customers.installed_task_id -> tasks.id` |

