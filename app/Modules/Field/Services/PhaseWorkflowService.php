<?php

namespace App\Modules\Field\Services;

use App\Enums\ComplaintStatus;
use App\Enums\ProvisioningStatus;
use App\Enums\SubmissionStatus;
use App\Enums\TaskAssignmentStatus;
use App\Enums\TaskStatus;
use App\Events\ComplaintResolved;
use App\Events\ComplaintStatusUpdated;
use App\Events\Phase1Submitted;
use App\Events\TaskCompleted;
use App\Models\Complaint;
use App\Models\ComplaintEvidence;
use App\Models\ComplaintLog;
use App\Models\Customer;
use App\Models\DailyAttendance;
use App\Models\DispatchSetting;
use App\Models\Media;
use App\Models\Odp;
use App\Models\Phase2Requirement;
use App\Models\Task;
use App\Models\Team;
use App\Models\TicketAttendance;
use App\Models\User;
use App\Notifications\FieldActivityNotification;
use App\Notifications\TaskReworkNotification;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class PhaseWorkflowService
{
    public function __construct(
        protected GeofenceService $geofenceService,
        protected MediaService $mediaService
    ) {}

    /**
     * Ambil durasi batas waktu pengecekan QA/PIC dalam menit dari konfigurasi dispatch.
     */
    public function getQaTimeoutMinutes(): int
    {
        return (int) (DispatchSetting::getEffective()['qa_timeout_menit'] ?? 15);
    }

    /**
     * Cek apakah pemeriksaan QA/PIC diaktifkan dalam konfigurasi dispatch.
     */
    public function isQaCheckingEnabled(): bool
    {
        return app(\App\Services\TicketLifecycleService::class)->isQaCheckingEnabled();
    }

    /**
     * Cek apakah pengguna adalah Admin atau Superadmin (berwenang pasca-timeout QA dan Rework di Tinjauan 2).
     */
    public function isAdminOrSuperadmin(User $user): bool
    {
        $isQaOnly = $user->hasRole(['QA', 'QA/PIC', 'qa', 'pic'])
            && ! $user->hasRole(['Admin', 'Admin/CS', 'Superadmin', 'Super Admin', 'superadmin']);

        if ($isQaOnly) {
            return false;
        }

        return $user->hasRole(['Admin', 'Admin/CS', 'Superadmin', 'Super Admin', 'superadmin'])
            || $user->can('complaints.review');
    }

    /**
     * Masukkan tiket ke antrean Validasi QA/PIC (atau Approval Admin jika QA dinonaktifkan)
     * saat Tahap 1 dan seluruh kewajiban absensi Tahap 2 lengkap, sambil menjeda SLA.
     */
    public function enterValidationQueueIfReady($ticket): void
    {
        $hasPhase1 = ! empty($ticket->phase_1_submitted_at) || ! empty($ticket->phase_1_completed_at);
        if (! $hasPhase1 || ! $this->isPhase2FullyCompleted($ticket)) {
            return;
        }

        $qaEnabled = $this->isQaCheckingEnabled();
        $timeoutMinutes = $this->getQaTimeoutMinutes();

        $ticket->phase_2_completed_at = $ticket->phase_2_completed_at ?? now();
        $ticket->qa_submitted_at = $ticket->qa_submitted_at ?? now();

        $wasNewlySubmittedForQa = ! $ticket->qa_submitted_at;

        if (! $ticket->qa_deadline_at && ! in_array($ticket->review_status, ['approved', 'flagged', 'expired_to_admin'], true)) {
            $ticket->qa_deadline_at = $qaEnabled ? now()->addMinutes($timeoutMinutes) : null;
            $ticket->qa_bypassed_timeout = false;
            if (! in_array($ticket->review_status, ['needs_review', 'approved', 'flagged', 'expired_to_admin'], true)) {
                $ticket->review_status = $qaEnabled ? 'pending_qa' : 'approved';
            }
        }

        $ticket->save();
        $this->evaluateReviewFlags($ticket);

        if ($ticket instanceof Complaint) {
            app(\App\Services\ComplaintSlaService::class)->pauseForValidation($ticket);
        }

        if ($wasNewlySubmittedForQa) {
            try {
                $reviewers = User::whereHas('roles', fn ($q) => $q->whereIn('name', ['QA', 'QA/PIC', 'Admin', 'Superadmin']))->get();
                $ticketNumber = $this->resolveTicketNumber($ticket);
                $this->notifyTicketUsers(
                    $ticket,
                    $reviewers,
                    'ticket_needs_review',
                    $qaEnabled ? 'Antrean Validasi QA/PIC Baru' : 'Antrean Approval Admin Baru',
                    "Tiket {$ticketNumber} telah menyelesaikan Tahap 1 & Tahap 2 dan siap ditinjau.",
                    '/pwa?tab=tugas',
                );
            } catch (\Throwable $e) {
                Log::warning('Gagal mengirim notifikasi antrean validasi QA: '.$e->getMessage());
            }
        }
    }

    /**
     * Kunci daftar teknisi wajib Fase 2 saat Fase 1 dikirim (Aturan 5 & 6).
     * Fase 1 dikerjakan bersama: siapa pun anggota yang hadir boleh submit.
     * Saat Fase 1 disubmit, seluruh anggota tim yang HADIR hari itu dikunci ke phase2_requirements.
     *
     * @param  mixed  $ticket  Task atau Complaint
     * @return Phase2Requirement[]
     */
    public function lockPhase2Requirements($ticket, ?User $submitterUser = null): array
    {
        $submitterUser = $submitterUser ?? auth()->user();
        $today = Carbon::today()->toDateString();
        $team = null;
        if (! empty($ticket->assigned_team_id)) {
            $team = Team::find($ticket->assigned_team_id);
        } elseif (! empty($ticket->assigned_team)) {
            $team = is_string($ticket->assigned_team)
                ? Team::where('name', $ticket->assigned_team)->first()
                : ($ticket->assigned_team instanceof Team ? $ticket->assigned_team : null);
        } elseif (method_exists($ticket, 'assignedTeam')) {
            $team = $ticket->assignedTeam()->first();
        }

        // Ambil ID semua anggota tim yang ditugaskan
        $teamUserIds = [];
        if ($team) {
            $teamUserIds = $team->activeUsers()->pluck('users.id')->toArray();
        }

        if (empty($teamUserIds) && $submitterUser) {
            $teamUserIds = [$submitterUser->id];
        }

        // Cari siapa saja anggota tim yang HADIR hari ini (DailyAttendance hadir, check_in_at NOT NULL, check_out_at NULL)
        $presentUserIds = DailyAttendance::whereIn('user_id', $teamUserIds)
            ->whereDate('work_date', $today)
            ->where('status', 'hadir')
            ->whereNotNull('check_in_at')
            ->whereNull('check_out_at')
            ->pluck('user_id')
            ->toArray();

        // Jika belum ada record absensi tercatat (misal testing/darurat), gunakan submitter atau teamUserIds
        if (empty($presentUserIds)) {
            $presentUserIds = ($submitterUser && in_array($submitterUser->id, $teamUserIds))
                ? [$submitterUser->id]
                : $teamUserIds;
        }

        $locked = [];
        foreach ($presentUserIds as $userId) {
            $locked[] = Phase2Requirement::firstOrCreate([
                'assignable_type' => get_class($ticket),
                'assignable_id' => $ticket->id,
                'user_id' => $userId,
            ], [
                'required_at' => now(),
            ]);
        }

        if ($submitterUser) {
            DB::table('ticket_events')->insert([
                'eventable_type' => get_class($ticket),
                'eventable_id' => $ticket->id,
                'actor_id' => $submitterUser->id,
                'event' => 'phase2_locked',
                'from_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'to_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'payload' => json_encode([
                    'locked_user_ids' => $presentUserIds,
                    'submitter_id' => $submitterUser->id,
                ]),
                'occurred_at' => now(),
            ]);
        }

        return $locked;
    }

    /**
     * Ambil titik koordinat lokasi pelanggan dari Task (PSB) atau Complaint (Pengaduan).
     *
     * @param  mixed  $ticket
     * @return array{lat: ?float, lng: ?float}
     */
    public function resolveTicketTargetCoordinates($ticket): array
    {
        $targetLat = null;
        $targetLng = null;

        if ($ticket instanceof Task) {
            $sub = $ticket->provisioning?->submission;
            $cust = $sub?->customer;
            $targetLat = $sub?->lat ?? $sub?->latitude ?? $cust?->latitude ?? $cust?->lat ?? ($ticket->latitude ?? null);
            $targetLng = $sub?->lng ?? $sub?->longitude ?? $cust?->longitude ?? $cust?->lng ?? ($ticket->longitude ?? null);
        } elseif ($ticket instanceof Complaint) {
            $cust = $ticket->customer;
            $targetLat = $ticket->customer_lat ?? $cust?->latitude ?? $cust?->lat ?? ($ticket->latitude ?? null);
            $targetLng = $ticket->customer_lng ?? $cust?->longitude ?? $cust?->lng ?? ($ticket->longitude ?? null);
        }

        return [
            'lat' => $targetLat !== null && (float) $targetLat !== 0.0 ? (float) $targetLat : null,
            'lng' => $targetLng !== null && (float) $targetLng !== 0.0 ? (float) $targetLng : null,
        ];
    }

    /**
     * Validasi ketat geofence <= 15m (jarak <= 15m DAN akurasi <= 15m) terhadap titik koordinat pelanggan.
     *
     * @param  mixed  $ticket
     * @return array{status: string, distance_meters: float|null, radius_meters: float, accuracy: float|null}
     */
    public function assertStrictTicketGeofence($ticket, array $data, float $maxMeters = GeofenceService::TICKET_TOLERANCE_METERS): array
    {
        $resolved = $this->resolveTicketTargetCoordinates($ticket);
        $targetLat = isset($data['target_lat']) && $data['target_lat'] !== null ? (float) $data['target_lat'] : $resolved['lat'];
        $targetLng = isset($data['target_lng']) && $data['target_lng'] !== null ? (float) $data['target_lng'] : $resolved['lng'];
        $capturedLat = isset($data['latitude']) && $data['latitude'] !== null && $data['latitude'] !== '' ? (float) $data['latitude'] : null;
        $capturedLng = isset($data['longitude']) && $data['longitude'] !== null && $data['longitude'] !== '' ? (float) $data['longitude'] : null;
        $accuracy = isset($data['accuracy']) && $data['accuracy'] !== null && $data['accuracy'] !== '' ? (float) $data['accuracy'] : null;

        return $this->geofenceService->assertWithinStrictTicketGeofence(
            $targetLat,
            $targetLng,
            $capturedLat,
            $capturedLng,
            $accuracy,
            $maxMeters
        );
    }

    /**
     * Submit Fase 1 bukti pengerjaan teknis di lapangan (dikerjakan bersama).
     * Foto sebelum/sesudah, tanda tangan, data teknis (ODP, port, ONU index, redaman).
     * Siapa pun anggota yang hadir boleh submit.
     *
     * @param  mixed  $ticket  Task atau Complaint
     */
    public function submitPhase1($ticket, User $submitter, array $data): array
    {
        if (! empty($data['enforce_strict_geofence'])) {
            $this->assertStrictTicketGeofence($ticket, $data, GeofenceService::TICKET_TOLERANCE_METERS);
        }

        return DB::transaction(function () use ($ticket, $submitter, $data) {
            $metadata = [
                'latitude' => $data['latitude'] ?? null,
                'longitude' => $data['longitude'] ?? null,
                'accuracy' => $data['accuracy'] ?? null,
                'captured_at' => $data['captured_at'] ?? now(),
                'device_id' => $data['device_id'] ?? null,
            ];

            // 1. Simpan Foto Sebelum
            $beforeMedia = null;
            if (! empty($data['photo_before'])) {
                if (is_string($data['photo_before']) && (str_starts_with($data['photo_before'], 'http') || str_starts_with($data['photo_before'], '/api/media/'))) {
                    $beforeMedia = $ticket->media()->where('kind', 'before')->latest('id')->first();
                } else {
                    $beforeMedia = $this->mediaService->storeMedia(
                        $data['photo_before'],
                        $ticket,
                        'before',
                        $metadata,
                        $submitter
                    );
                }
            }

            // 2. Simpan Foto Sesudah
            $afterMedia = null;
            if (! empty($data['photo_after'])) {
                if (is_string($data['photo_after']) && (str_starts_with($data['photo_after'], 'http') || str_starts_with($data['photo_after'], '/api/media/'))) {
                    $afterMedia = $ticket->media()->where('kind', 'after')->latest('id')->first();
                } else {
                    $afterMedia = $this->mediaService->storeMedia(
                        $data['photo_after'],
                        $ticket,
                        'after',
                        $metadata,
                        $submitter
                    );
                }
            }

            // 3. Simpan Tanda Tangan
            $signatureMedia = null;
            if (! empty($data['signature'])) {
                if (is_string($data['signature']) && (str_starts_with($data['signature'], 'http') || str_starts_with($data['signature'], '/api/media/'))) {
                    $signatureMedia = $ticket->media()->where('kind', 'signature')->latest('id')->first();
                } else {
                    $signatureMedia = $this->mediaService->storeMedia(
                        $data['signature'],
                        $ticket,
                        'signature',
                        $metadata,
                        $submitter
                    );
                }
            }

            // 4. Update data teknis pada model
            if ($ticket instanceof Task) {
                $photos = $ticket->photos ?? [];
                if ($beforeMedia) {
                    $photos['before'] = $beforeMedia->path;
                }
                if ($afterMedia) {
                    $photos['after'] = $afterMedia->path;
                }

                $ticket->photos = $photos;
                if ($signatureMedia) {
                    $ticket->customer_signature_path = $signatureMedia->path;
                    $ticket->signature_uploaded_at = now();
                    $ticket->signature_uploaded_by = $submitter->id;
                }
                $ticket->phase_1_submitted_at = now();
                $ticket->phase_2_completed_at = null;
                $ticket->qa_submitted_at = null;
                $ticket->qa_deadline_at = null;
                $ticket->qa_bypassed_timeout = false;
                $ticket->review_status = 'none';
                $ticket->status = TaskStatus::PHASE_1_SUBMITTED;
                $ticket->save();

                // Simpan data teknis ke task dan provisioning
                $techNotes = [];
                $opticalInput = $data['redaman'] ?? $data['optical_power_dbm'] ?? $data['redaman_dbm'] ?? $data['opm_redaman'] ?? null;
                if (! empty($data['odp'])) {
                    $techNotes[] = 'ODP: '.$data['odp'];
                }
                if (! empty($data['port']) || ! empty($data['odp_port'])) {
                    $techNotes[] = 'Port: '.($data['port'] ?? $data['odp_port']);
                }
                if (! empty($data['onu_index'])) {
                    $techNotes[] = 'ONU: '.$data['onu_index'];
                }
                if (! empty($opticalInput)) {
                    $techNotes[] = 'Redaman: '.$opticalInput;
                }
                if (! empty($data['notes'])) {
                    $techNotes[] = 'Catatan: '.$data['notes'];
                }
                if (! empty($techNotes)) {
                    $ticket->completion_notes = implode(' | ', $techNotes);
                    $ticket->save();
                }

                if ($ticket->provisioning) {
                    $prov = $ticket->provisioning;
                    if (! empty($techNotes)) {
                        $prov->notes = trim(($prov->notes ?? '')."\n[Data Teknis] ".implode(' | ', $techNotes));
                    }
                    if (Schema::hasColumn('provisionings', 'onu_index') && ! empty($data['onu_index'])) {
                        $prov->onu_index = $data['onu_index'];
                    }
                    if (Schema::hasColumn('provisionings', 'onu_serial_number') && ! empty($data['onu_index'])) {
                        $prov->onu_serial_number = $data['onu_index'];
                    }
                    $opticalVal = $data['redaman'] ?? $data['optical_power_dbm'] ?? $data['redaman_dbm'] ?? $data['opm_redaman'] ?? null;
                    if (Schema::hasColumn('provisionings', 'optical_power') && ! empty($opticalVal)) {
                        $prov->optical_power = $opticalVal;
                    }
                    $prov->save();

                    // Update pelanggan & ODP port jika ada
                    $cust = $prov->submission?->customer;
                    $odpId = $data['odp_id'] ?? null;
                    if (! $odpId && ! empty($data['odp'])) {
                        $foundOdp = is_numeric($data['odp'])
                            ? (Odp::find($data['odp']) ?? Odp::where('code', $data['odp'])->first())
                            : Odp::where('code', $data['odp'])->first();
                        $odpId = $foundOdp?->id;
                    }
                    $odpPort = ! empty($data['port']) ? (int) $data['port'] : null;

                    $portConflict = false;
                    if ($odpId && $odpPort) {
                        $customerId = $cust?->id;
                        $existingUserOnPort = Customer::where('odp_id', $odpId)
                            ->where('odp_port', $odpPort)
                            ->when($customerId, fn ($q) => $q->where('id', '!=', $customerId))
                            ->where('status', '!=', 'terminated')
                            ->exists();

                        if ($existingUserOnPort) {
                            $portConflict = true;
                        }
                    }

                    $ticket->selected_odp_id = $odpId;
                    $ticket->selected_odp_port = $odpPort;
                    $ticket->has_port_conflict = $portConflict;
                    if ($portConflict) {
                        $flags = $ticket->review_flags ?? [];
                        if (! in_array('port_conflict', $flags)) {
                            $flags[] = 'port_conflict';
                        }
                        $ticket->review_flags = $flags;
                        $ticket->review_status = 'needs_review';
                    }
                    $ticket->save();

                    if ($cust) {
                        if (! empty($data['onu_index']) && Schema::hasColumn('customers', 'onu_index')) {
                            $cust->onu_index = $data['onu_index'];
                        }
                        if ($odpPort && Schema::hasColumn('customers', 'odp_port')) {
                            $cust->odp_port = $odpPort;
                        }
                        if ($odpId && Schema::hasColumn('customers', 'odp_id')) {
                            $cust->odp_id = $odpId;
                        }
                        $cust->save();
                    }
                }

                event(new Phase1Submitted($ticket));

                DB::table('ticket_events')->insert([
                    'eventable_type' => Task::class,
                    'eventable_id' => $ticket->id,
                    'actor_id' => $submitter->id,
                    'event' => 'phase1_submitted',
                    'from_status' => TaskStatus::IN_PROGRESS->value,
                    'to_status' => TaskStatus::PHASE_1_SUBMITTED->value,
                    'payload' => json_encode([
                        'odp' => $data['odp'] ?? null,
                        'odp_id' => $ticket->selected_odp_id,
                        'odp_port' => $ticket->selected_odp_port,
                        'onu_index' => $data['onu_index'] ?? null,
                        'optical_power' => $opticalInput ?? null,
                        'notes' => $data['notes'] ?? null,
                    ]),
                    'occurred_at' => now(),
                ]);
            } elseif ($ticket instanceof Complaint) {
                $opticalInput = $data['redaman'] ?? $data['opm_redaman'] ?? $data['optical_power_dbm'] ?? $data['optical_power'] ?? null;
                $odpPortInput = ! empty($data['port']) ? (int) $data['port'] : (! empty($data['odp_port']) ? (int) $data['odp_port'] : null);
                $onuIndexInput = $data['onu_index'] ?? null;
                $odpIdInput = $data['odp_id'] ?? null;
                if (! $odpIdInput && ! empty($data['odp'])) {
                    $foundOdp = is_numeric($data['odp'])
                        ? (Odp::find($data['odp']) ?? Odp::where('code', $data['odp'])->first())
                        : Odp::where('code', $data['odp'])->orWhere('name', $data['odp'])->first();
                    $odpIdInput = $foundOdp?->id;
                }

                // Simpan bukti ke complaint_evidences jika ada currentAssignment legacy
                if ($ticket->currentAssignment) {
                    ComplaintEvidence::updateOrCreate([
                        'complaint_id' => $ticket->id,
                    ], [
                        'assignment_id' => $ticket->currentAssignment->id,
                        'resolution_category' => $data['resolution_category'] ?? 'cable_broken',
                        'description' => $data['notes'] ?? $data['description'] ?? 'Pengerjaan lapangan selesai.',
                        'opm_redaman' => $opticalInput !== null ? (string) $opticalInput : null,
                        'photos' => array_values(array_filter([$beforeMedia?->path, $afterMedia?->path])),
                        'submitted_at' => now(),
                    ]);
                }

                if ($ticket->customer && ($odpIdInput || $odpPortInput || $onuIndexInput)) {
                    $cust = $ticket->customer;
                    if ($odpIdInput && empty($cust->odp_id)) {
                        $cust->odp_id = $odpIdInput;
                    }
                    if ($odpPortInput && empty($cust->odp_port)) {
                        $cust->odp_port = $odpPortInput;
                    }
                    if ($onuIndexInput && empty($cust->onu_index)) {
                        $cust->onu_index = $onuIndexInput;
                    }
                    $cust->save();
                }

                if (! empty($data['resolution_category'])) {
                    $ticket->resolution_category = $data['resolution_category'];
                }
                if (! empty($data['notes']) && empty($ticket->verified_notes)) {
                    $ticket->verified_notes = $data['notes'];
                }
                $ticket->phase_1_completed_at = now();
                $ticket->phase_2_completed_at = null;
                $ticket->qa_submitted_at = null;
                $ticket->qa_deadline_at = null;
                $ticket->qa_bypassed_timeout = false;
                $ticket->review_status = 'none';
                $ticket->status = ComplaintStatus::PHASE_1_COMPLETED;
                $ticket->save();

                ComplaintLog::create([
                    'complaint_id' => $ticket->id,
                    'from_status' => ComplaintStatus::IN_PROGRESS->value,
                    'to_status' => ComplaintStatus::PHASE_1_COMPLETED->value,
                    'action' => 'phase1_submitted',
                    'actor_id' => $submitter->id,
                    'actor_role' => 'Teknisi',
                    'notes' => 'Fase 1 bukti pengerjaan teknis disubmit oleh '.$submitter->name,
                ]);

                DB::table('ticket_events')->insert([
                    'eventable_type' => Complaint::class,
                    'eventable_id' => $ticket->id,
                    'actor_id' => $submitter->id,
                    'event' => 'phase1_submitted',
                    'from_status' => ComplaintStatus::IN_PROGRESS->value,
                    'to_status' => ComplaintStatus::PHASE_1_COMPLETED->value,
                    'payload' => json_encode([
                        'odp' => $data['odp'] ?? null,
                        'odp_id' => $odpIdInput,
                        'odp_port' => $odpPortInput,
                        'onu_index' => $onuIndexInput,
                        'optical_power' => $opticalInput !== null ? (string) $opticalInput : null,
                        'notes' => $data['notes'] ?? null,
                        'resolution_category' => $data['resolution_category'] ?? null,
                    ]),
                    'occurred_at' => now(),
                ]);

                event(new ComplaintStatusUpdated($ticket, ComplaintStatus::IN_PROGRESS->value, ComplaintStatus::PHASE_1_COMPLETED->value));
            }

            // 5. Kunci daftar wajib Tahap 2 = anggota tim yang HADIR hari itu
            $lockedRequirements = $this->lockPhase2Requirements($ticket, $submitter);

            // Jika seluruh syarat absensi Tahap 2 sudah lengkap, aktifkan antrean QA + jeda SLA
            $this->enterValidationQueueIfReady($ticket);

            // Reset persetujuan bukti Tahap 1 sebelumnya agar Admin meninjau unggahan terbaru
            if (is_array($ticket->admin_evidence_approvals)) {
                $approvals = $ticket->admin_evidence_approvals;
                unset($approvals['phase1_before'], $approvals['phase1_after'], $approvals['phase1_signature'], $approvals['phase1_technical']);
                $ticket->admin_evidence_approvals = empty($approvals) ? null : $approvals;
                $ticket->save();
            }

            return [
                'success' => true,
                'message' => 'Fase 1 berhasil disubmit dan daftar teknisi wajib Fase 2 telah dikunci.',
                'locked_requirements' => $lockedRequirements,
                'before_media' => $beforeMedia,
                'after_media' => $afterMedia,
                'signature_media' => $signatureMedia,
            ];
        });
    }

    /**
     * Catat absensi tiket individu Fase 2 (selfie + GPS di lokasi pelanggan).
     * Geofence HANYA MENANDAI (inside/outside/low_accuracy/unverified), JANGAN MENOLAK.
     * Tiket selesai penuh bila seluruh anggota wajib sudah absen atau dibebaskan admin.
     *
     * @param  mixed  $ticket
     * @param  array  $data  ['latitude', 'longitude', 'accuracy', 'selfie_content', 'device_id', 'target_lat', 'target_lng', 'captured_at']
     */
    public function submitTicketAttendance($ticket, User $user, array $data): TicketAttendance
    {
        if (! empty($data['enforce_strict_geofence'])) {
            $this->assertStrictTicketGeofence($ticket, $data, GeofenceService::TICKET_TOLERANCE_METERS);
        }

        return DB::transaction(function () use ($ticket, $user, $data) {
            // 1. Evaluasi Geofence (default 15m untuk validasi lokasi tiket pelanggan)
            $resolvedCoords = $this->resolveTicketTargetCoordinates($ticket);
            $targetLat = $data['target_lat'] ?? $resolvedCoords['lat'];
            $targetLng = $data['target_lng'] ?? $resolvedCoords['lng'];
            $radius = (float) ($data['radius_meters'] ?? GeofenceService::TICKET_TOLERANCE_METERS);

            $geoResult = $this->geofenceService->evaluate(
                $targetLat !== null ? (float) $targetLat : null,
                $targetLng !== null ? (float) $targetLng : null,
                (float) $data['latitude'],
                (float) $data['longitude'],
                isset($data['accuracy']) ? (float) $data['accuracy'] : null,
                $radius
            );

            // 2. Simpan foto selfie via MediaService (validasi <= 1MB, SHA-256, deteksi anomali)
            $media = null;
            if (! empty($data['selfie_content'])) {
                $media = $this->mediaService->storeMedia(
                    $data['selfie_content'],
                    $ticket,
                    'selfie',
                    [
                        'latitude' => $data['latitude'],
                        'longitude' => $data['longitude'],
                        'accuracy' => $data['accuracy'] ?? null,
                        'captured_at' => $data['captured_at'] ?? now(),
                        'device_id' => $data['device_id'] ?? null,
                        'geofence_status' => $geoResult['status'],
                    ],
                    $user
                );
            }

            // 3. Simpan atau perbarui TicketAttendance
            $attendance = TicketAttendance::updateOrCreate([
                'attendable_type' => get_class($ticket),
                'attendable_id' => $ticket->id,
                'user_id' => $user->id,
            ], [
                'selfie_media_id' => $media?->id,
                'lat' => $data['latitude'],
                'lng' => $data['longitude'],
                'accuracy' => $data['accuracy'] ?? null,
                'distance_meters' => $geoResult['distance_meters'],
                'geofence_status' => $geoResult['status'],
                'captured_at' => $data['captured_at'] ?? now(),
                'received_at' => now(),
                'device_id' => $data['device_id'] ?? null,
            ]);

            // 4. Tandai pemenuhan di phase2_requirements
            Phase2Requirement::updateOrCreate([
                'assignable_type' => get_class($ticket),
                'assignable_id' => $ticket->id,
                'user_id' => $user->id,
            ], [
                'completed_at' => now(),
                'required_at' => now(),
            ]);

            DB::table('ticket_events')->insert([
                'eventable_type' => get_class($ticket),
                'eventable_id' => $ticket->id,
                'actor_id' => $user->id,
                'event' => 'phase2_attendance_submitted',
                'from_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'to_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'payload' => json_encode([
                    'geofence_status' => $geoResult['status'],
                    'distance_meters' => $geoResult['distance_meters'],
                    'is_anomaly' => $media?->is_anomaly ?? false,
                ]),
                'occurred_at' => now(),
            ]);

            // 5. Cek apakah seluruh persyaratan kehadiran Tahap 2 tiket terpenuhi (memulai antrean QA 15 mnt & jeda SLA)
            if ($this->isPhase2FullyCompleted($ticket)) {
                $this->enterValidationQueueIfReady($ticket);
            }

            // Hapus persetujuan/penolakan admin lama jika item absensi diperbarui
            if (is_array($ticket->admin_evidence_approvals)) {
                $approvals = $ticket->admin_evidence_approvals;
                unset($approvals['attendance:'.$attendance->id]);
                $ticket->admin_evidence_approvals = empty($approvals) ? null : $approvals;
                $ticket->save();
            }

            return $attendance;
        });
    }

    /**
     * Admin membebaskan teknisi dari Fase 2 dengan alasan (Aturan 6).
     */
    public function waivePhase2Requirement($ticket, int $userId, User $admin, string $reason): Phase2Requirement
    {
        return DB::transaction(function () use ($ticket, $userId, $admin, $reason) {
            $requirement = Phase2Requirement::firstOrCreate([
                'assignable_type' => get_class($ticket),
                'assignable_id' => $ticket->id,
                'user_id' => $userId,
            ], [
                'required_at' => now(),
            ]);

            $requirement->update([
                'waived_by_id' => $admin->id,
                'waive_reason' => $reason,
                'completed_at' => now(),
            ]);

            DB::table('ticket_events')->insert([
                'eventable_type' => get_class($ticket),
                'eventable_id' => $ticket->id,
                'actor_id' => $admin->id,
                'event' => 'phase2_waived',
                'from_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'to_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'payload' => json_encode([
                    'waived_user_id' => $userId,
                    'admin_id' => $admin->id,
                    'reason' => $reason,
                ]),
                'occurred_at' => now(),
            ]);

            // Jika pembebasan ini melengkapi seluruh syarat kehadiran Tahap 2
            if ($this->isPhase2FullyCompleted($ticket)) {
                $this->enterValidationQueueIfReady($ticket);
            }

            return $requirement;
        });
    }

    /**
     * Cek apakah seluruh persyaratan Fase 2 tiket sudah terpenuhi.
     */
    public function isPhase2FullyCompleted($ticket): bool
    {
        $requirements = Phase2Requirement::where('assignable_type', get_class($ticket))
            ->where('assignable_id', $ticket->id)
            ->get();

        if ($requirements->isEmpty()) {
            // Jika belum ada requirement yang dikunci, cek apakah sudah ada minimal 1 absensi
            return TicketAttendance::where('attendable_type', get_class($ticket))
                ->where('attendable_id', $ticket->id)
                ->exists();
        }

        // Tiket selesai bila SEMUA anggota wajib sudah completed_at atau waived_by_id
        return $requirements->every(fn ($req) => $req->completed_at !== null || $req->waived_by_id !== null);
    }

    /**
     * Cek apakah batas waktu 15 menit pengecekan QA/PIC sudah kedaluwarsa.
     */
    public function isQaTimeoutExpired($ticket): bool
    {
        return method_exists($ticket, 'isQaExpired') ? $ticket->isQaExpired() : false;
    }

    /**
     * Cek apakah pekerjaan tiket sudah disetujui/divalidasi oleh QA/PIC.
     */
    public function isApprovedByQa($ticket): bool
    {
        return $ticket->review_status === 'approved' || ! empty($ticket->reviewed_by);
    }

    /**
     * Selesaikan tiket secara resmi (RESOLVED untuk pengaduan, COMPLETED untuk PSB).
     * Wajib divalidasi oleh QA/PIC terlebih dahulu, ATAU batas waktu pengecekan QA 15 menit telah habis (bypassed ke Admin).
     */
    public function completeTicket($ticket, ?User $actor = null, bool $force = false): void
    {
        $qaEnabled = $this->isQaCheckingEnabled();
        $isQaApproved = ! $qaEnabled || $this->isApprovedByQa($ticket);
        $isSuperadmin = $actor && ($actor->hasRole('Superadmin') || $actor->hasRole('superadmin'));
        $isExpired = $this->isQaTimeoutExpired($ticket);

        $hasSubmittedPhase1 = ! empty($ticket->phase_1_submitted_at) || ! empty($ticket->phase_1_completed_at);
        $statusStr = (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status);
        $isInReviewOrCompleted = in_array($statusStr, [
            TaskStatus::PHASE_1_SUBMITTED->value,
            ComplaintStatus::PHASE_1_COMPLETED->value,
            TaskStatus::COMPLETED->value,
            ComplaintStatus::RESOLVED->value,
            ComplaintStatus::CLOSED->value,
        ]);

        if (! $hasSubmittedPhase1 && ! $isInReviewOrCompleted && ! $force) {
            throw new \DomainException('Tiket belum dapat diselesaikan karena tim teknisi lapangan belum menyelesaikan pekerjaan dan mengirimkan bukti Fase 1.');
        }

        if (! $isQaApproved && ! $force && ! $isSuperadmin && ! $isExpired) {
            throw new \DomainException(
                'Pekerjaan tiket ini belum divalidasi oleh QA/PIC. Wajib divalidasi oleh QA terlebih dahulu sebelum diselesaikan oleh Admin.'
            );
        }

        $bypassedQa = $qaEnabled && (! $isQaApproved && ($isExpired || $force || $isSuperadmin));
        if ($bypassedQa) {
            $ticket->qa_bypassed_timeout = true;
            $ticket->review_status = 'expired_to_admin';
        }

        $adminNote = $bypassedQa
            ? 'Diselesaikan oleh Admin tanpa approval PIC karena batas waktu pengecekan QA ('.$this->getQaTimeoutMinutes().' menit) telah terlampaui.'
            : 'Seluruh persyaratan dan validasi QA/PIC terpenuhi.';

        if ($ticket instanceof Task) {
            $fromStatus = $ticket->status instanceof \BackedEnum ? $ticket->status->value : (string) $ticket->status;
            $ticket->status = TaskStatus::COMPLETED;
            $ticket->completed_at = now();
            if (! $bypassedQa && $ticket->review_status !== 'approved') {
                $ticket->review_status = 'approved';
            }
            if ($bypassedQa) {
                $ticket->completion_notes = $ticket->completion_notes
                    ? $ticket->completion_notes . "\n[Tanpa Approval PIC: Batas waktu pengecekan QA 15 menit terlampaui]"
                    : '[Tanpa Approval PIC: Batas waktu pengecekan QA 15 menit terlampaui]';
            }
            $ticket->save();

            // Tandai task_assignments selesai
            $ticket->assignments()->update([
                'status' => TaskAssignmentStatus::PHASE_2_COMPLETE,
                'phase_2_submitted_at' => now(),
            ]);

            if ($ticket->provisioning) {
                $ticket->provisioning->update([
                    'status' => ProvisioningStatus::ACTIVE,
                    'completed_at' => $ticket->provisioning->completed_at ?? now(),
                ]);
                if ($ticket->provisioning->submission) {
                    $ticket->provisioning->submission->update([
                        'status' => SubmissionStatus::COMPLETED,
                    ]);
                }
            }

            // PRD v1.2: Aktivasi pelanggan setelah BAST disetujui Admin
            $customer = $ticket->provisioning?->submission?->customer;
            if ($customer) {
                $customer->status = 'active';
                $customer->save();
            }

            event(new TaskCompleted($ticket));
        } elseif ($ticket instanceof Complaint) {
            $slaService = app(\App\Services\ComplaintSlaService::class);
            $slaService->resumeFromPause($ticket);

            $fromStatus = $ticket->status instanceof \BackedEnum ? $ticket->status->value : (string) $ticket->status;
            $ticket->phase_2_completed_at = $ticket->phase_2_completed_at ?? now();
            $ticket->status = ComplaintStatus::CLOSED;
            $ticket->resolved_at = $ticket->resolved_at ?? now();
            $ticket->verified_by_id = $actor?->id ?? $ticket->verified_by_id;
            $ticket->verified_at = now();
            $ticket->closed_at = now();
            $ticket->verified_notes = $adminNote;
            if (! $bypassedQa && $ticket->review_status !== 'approved') {
                $ticket->review_status = 'approved';
            }
            $ticket->save();

            $slaService->resolveBreach($ticket);

            $assignment = $ticket->currentAssignment;
            if ($assignment) {
                $assignment->update([
                    'status' => 'resolved',
                    'resolved_at' => now(),
                ]);
            }

            ComplaintLog::create([
                'complaint_id' => $ticket->id,
                'from_status' => $fromStatus,
                'to_status' => ComplaintStatus::CLOSED->value,
                'action' => 'verified_close',
                'actor_id' => $actor?->id ?? auth()->id(),
                'actor_role' => $actor?->getRoleNames()->first() ?? 'Admin',
                'notes' => $adminNote . ' Tiket resmi diselesaikan Admin.',
            ]);

            if ($ticket->evidence) {
                event(new ComplaintResolved($ticket, $ticket->evidence));
            }
            event(new ComplaintStatusUpdated($ticket, $fromStatus, ComplaintStatus::CLOSED->value, $adminNote));
        }

        DB::table('ticket_events')->insert([
            'eventable_type' => get_class($ticket),
            'eventable_id' => $ticket->id,
            'actor_id' => $actor?->id ?? auth()->id(),
            'event' => 'ticket_solved_by_admin',
            'from_status' => $fromStatus ?? 'phase_1_submitted',
            'to_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
            'payload' => json_encode([
                'solved_by_id' => $actor?->id ?? auth()->id(),
                'solved_by_name' => $actor?->name ?? 'Admin',
                'role' => $actor?->getRoleNames()->first() ?? 'Admin',
                'reviewed_by_id' => $ticket->reviewed_by,
                'qa_bypassed_timeout' => (bool) $ticket->qa_bypassed_timeout,
                'message' => $adminNote,
            ]),
            'occurred_at' => now(),
        ]);

        $ticketNumber = $this->resolveTicketNumber($ticket);
        $this->notifyTicketUsers(
            $ticket,
            $this->getTeamUsersForTicket($ticket),
            'ticket_admin_approved',
            'Tiket Disetujui & Selesai',
            "Tiket {$ticketNumber} telah disetujui dan diselesaikan resmi oleh Admin.",
            '/pwa?tab=tugas',
        );

        if ($ticket instanceof Task && ($salesUser = $ticket->provisioning?->submission?->user)) {
            $this->notifyTicketUsers(
                $ticket,
                [$salesUser],
                'psb_completed',
                'Pemasangan PSB Selesai',
                "Pemasangan PSB {$ticketNumber} telah disetujui Admin dan layanan pelanggan aktif.",
                '/pwa?tab=sales',
            );
        }
    }

    /**
     * Evaluasi seluruh penanda anomali bukti lapangan secara otomatis.
     */
    public function evaluateReviewFlags($ticket): array
    {
        $flags = [];

        // 1. Cek semua Media yang terkait
        $medias = Media::where('mediable_type', get_class($ticket))
            ->where('mediable_id', $ticket->id)
            ->get();

        foreach ($medias as $media) {
            if ($media->is_anomaly) {
                foreach ($media->anomaly_reasons ?? [] as $reason) {
                    if (str_contains($reason, 'duplikat')) {
                        $flags[] = 'duplicate_photo_hash';
                    } elseif (str_contains($reason, 'Selisih jam')) {
                        $flags[] = 'time_skew';
                    } elseif (str_contains($reason, 'Akurasi')) {
                        $flags[] = 'low_gps_accuracy';
                    } elseif (str_contains($reason, 'geofence') || str_contains($reason, 'luar')) {
                        $flags[] = 'outside_geofence';
                    } else {
                        $flags[] = 'media_anomaly';
                    }
                }
            }
        }

        // 2. Cek semua TicketAttendance
        $attendances = TicketAttendance::where('attendable_type', get_class($ticket))
            ->where('attendable_id', $ticket->id)
            ->get();

        foreach ($attendances as $att) {
            if ($att->geofence_status === 'outside') {
                $flags[] = 'outside_geofence';
            }
            if ($att->accuracy !== null && (float) $att->accuracy > 100) {
                $flags[] = 'low_gps_accuracy';
            }
        }

        // 3. Cek Phase2Requirement
        $requirements = Phase2Requirement::where('assignable_type', get_class($ticket))
            ->where('assignable_id', $ticket->id)
            ->get();

        foreach ($requirements as $req) {
            if ($req->completed_at === null && $req->waived_by_id === null) {
                $flags[] = 'missing_phase2_member';
            }
        }

        // 4. Port conflict pada Task
        if ($ticket instanceof Task && $ticket->has_port_conflict) {
            $flags[] = 'port_conflict';
        }

        $uniqueFlags = array_values(array_unique($flags));

        $ticket->review_flags = $uniqueFlags;
        if (! empty($uniqueFlags)) {
            $ticket->review_status = 'needs_review';
        } else {
            $hasPhase1 = ! empty($ticket->phase_1_submitted_at) || ! empty($ticket->phase_1_completed_at);
            $isPhase2Done = $this->isPhase2FullyCompleted($ticket);
            if ($hasPhase1 && $isPhase2Done) {
                if (! in_array($ticket->review_status, ['approved', 'flagged', 'expired_to_admin', 'rework'], true)) {
                    $ticket->review_status = $this->isQaCheckingEnabled() ? 'pending_qa' : 'approved';
                }
            } elseif (! in_array($ticket->review_status, ['approved', 'flagged', 'expired_to_admin', 'rework'], true)) {
                $ticket->review_status = 'none';
            }
        }
        $ticket->save();

        if (! empty($uniqueFlags)) {
            DB::table('ticket_events')->insert([
                'eventable_type' => get_class($ticket),
                'eventable_id' => $ticket->id,
                'actor_id' => auth()->id(),
                'event' => 'flagged_for_review',
                'from_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'to_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'payload' => json_encode(['review_flags' => $uniqueFlags]),
                'occurred_at' => now(),
            ]);
        }

        return $uniqueFlags;
    }

    /**
     * Memastikan tiket berada dalam status siap tinjau QA/PIC maupun Tinjauan Admin (termasuk jalur 2x atau lewat 15 menit).
     */
    protected function ensureTicketReadyForReview($ticket): void
    {
        if (app(\App\Services\TicketLifecycleService::class)->isAdminFinalized($ticket)) {
            throw new \DomainException('Tiket ini sudah diselesaikan secara resmi oleh Admin dan tidak dapat diubah lagi melalui antrean peninjauan.');
        }

        $hasSubmittedPhase1 = ! empty($ticket->phase_1_submitted_at) || ! empty($ticket->phase_1_completed_at);
        $statusStr = (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status);
        $isInReviewStatus = in_array($statusStr, [
            TaskStatus::PHASE_1_SUBMITTED->value,
            TaskStatus::COMPLETED->value,
            ComplaintStatus::PHASE_1_COMPLETED->value,
            ComplaintStatus::RESOLVED->value,
        ], true);
        $isReviewableState = in_array($ticket->review_status, [
            'pending_qa',
            'needs_review',
            'approved',
            'flagged',
            'expired_to_admin',
            'rework',
        ], true);

        if (! $hasSubmittedPhase1 && ! $isInReviewStatus && ! $isReviewableState) {
            throw new \DomainException('Tiket belum dapat ditinjau karena tim teknisi lapangan belum menyelesaikan pekerjaan dan mengirimkan bukti Tahap 1.');
        }
    }

    /**
     * Setujui hasil pekerjaan tiket oleh QA/PIC (Tinjauan 1 dalam batas 15 menit).
     */
    public function approveReview($ticket, User $reviewer, ?string $note = null): void
    {
        $this->ensureTicketReadyForReview($ticket);

        if ($this->isQaTimeoutExpired($ticket)) {
            throw new \DomainException("Batas waktu pengecekan QA ({$this->getQaTimeoutMinutes()} menit) telah habis. Akses validasi QA ditutup dan tiket dialihkan langsung ke Tinjauan Admin.");
        }

        $oldStatus = (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status);
        $ticket->review_status = 'approved';
        $ticket->reviewed_by = $reviewer->id;
        $ticket->reviewed_at = now();
        $ticket->review_note = $note;
        $ticket->save();

        DB::table('ticket_events')->insert([
            'eventable_type' => get_class($ticket),
            'eventable_id' => $ticket->id,
            'actor_id' => $reviewer->id,
            'event' => 'review_approved',
            'from_status' => $oldStatus,
            'to_status' => $oldStatus,
            'payload' => json_encode([
                'note' => $note,
                'reviewed_by_id' => $reviewer->id,
                'reviewed_by_name' => $reviewer->name,
                'message' => 'Pekerjaan dan bukti teknisi lolos Tinjauan 1 QA/PIC. Lanjut ke Tinjauan 2: Approval Admin.',
            ]),
            'occurred_at' => now(),
        ]);

        $ticketNumber = $this->resolveTicketNumber($ticket);
        $this->notifyTicketUsers(
            $ticket,
            $this->getTeamUsersForTicket($ticket),
            'ticket_qa_approved',
            'Lolos Tinjauan QA/PIC',
            "Tiket {$ticketNumber} lolos tinjauan QA/PIC oleh {$reviewer->name} dan diteruskan ke Approval Admin.",
            '/pwa?tab=tugas',
        );
    }

    /**
     * Minta ulang pekerjaan tiket (rework). Tiket kembali ke tim dengan status Dikerjakan dan SLA dilanjutkan.
     * QA terkunci setelah batas waktu 15 menit; Admin/Superadmin tetap berwenang memilih Rework jika tidak approve.
     */
    public function reworkReview($ticket, User $reviewer, string $reason): void
    {
        $this->ensureTicketReadyForReview($ticket);

        $isAdminActor = $this->isAdminOrSuperadmin($reviewer);
        $qaExpired = $this->isQaTimeoutExpired($ticket);

        if ($qaExpired && ! $isAdminActor) {
            throw new \DomainException("Batas waktu pengecekan QA ({$this->getQaTimeoutMinutes()} menit) telah habis. Akses validasi QA ditutup dan tiket dialihkan langsung ke Tinjauan Admin.");
        }

        $oldStatus = (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status);

        if ($qaExpired) {
            $hasExpiredLog = DB::table('ticket_events')
                ->where('eventable_type', get_class($ticket))
                ->where('eventable_id', $ticket->id)
                ->where('event', 'qa_timeout_expired')
                ->when($ticket->qa_submitted_at, fn ($q) => $q->where('occurred_at', '>=', $ticket->qa_submitted_at))
                ->exists();

            if (! $hasExpiredLog) {
                DB::table('ticket_events')->insert([
                    'eventable_type' => get_class($ticket),
                    'eventable_id' => $ticket->id,
                    'actor_id' => $reviewer->id,
                    'event' => 'qa_timeout_expired',
                    'from_status' => $oldStatus,
                    'to_status' => $oldStatus,
                    'payload' => json_encode([
                        'message' => "Batas waktu tinjauan {$this->getQaTimeoutMinutes()} menit QA terlampaui; diteruskan ke Tinjauan Langsung Admin.",
                    ]),
                    'occurred_at' => now(),
                ]);
            }
        }

        $ticket->review_status = 'rework';
        $ticket->reviewed_by = $reviewer->id;
        $ticket->reviewed_at = now();
        $ticket->review_note = $reason;
        $ticket->admin_evidence_approvals = null;
        $ticket->qa_submitted_at = null;
        $ticket->qa_deadline_at = null;
        $ticket->qa_bypassed_timeout = false;
        $ticket->phase_2_completed_at = null;

        // Kembalikan status ke in_progress agar tim mengerjakan perbaikan ulang (dan buka kembali antrean Tahap 2)
        if ($ticket instanceof Task) {
            $ticket->status = TaskStatus::IN_PROGRESS;
            $ticket->completed_at = null;
            $ticket->save();
        } elseif ($ticket instanceof Complaint) {
            $ticket->status = ComplaintStatus::IN_PROGRESS;
            $ticket->resolved_at = null;
            $ticket->verified_at = null;
            $ticket->verified_by_id = null;
            $ticket->closed_at = null;
            $ticket->save();

            app(\App\Services\ComplaintSlaService::class)->resumeFromPause($ticket);

            ComplaintLog::create([
                'complaint_id' => $ticket->id,
                'from_status' => $oldStatus,
                'to_status' => ComplaintStatus::IN_PROGRESS->value,
                'action' => 'returned',
                'actor_id' => $reviewer->id,
                'actor_role' => $reviewer->getRoleNames()->first() ?? ($isAdminActor ? 'Admin' : 'QA'),
                'notes' => "Diminta perbaikan ulang (Rework): {$reason}",
            ]);
        }

        Phase2Requirement::where('assignable_type', get_class($ticket))
            ->where('assignable_id', $ticket->id)
            ->update([
                'completed_at' => null,
                'waived_by_id' => null,
                'waive_reason' => null,
            ]);

        DB::table('ticket_events')->insert([
            'eventable_type' => get_class($ticket),
            'eventable_id' => $ticket->id,
            'actor_id' => $reviewer->id,
            'event' => 'review_rework_requested',
            'from_status' => $oldStatus,
            'to_status' => 'in_progress',
            'payload' => json_encode([
                'reason' => $reason,
                'reviewer_role' => $isAdminActor ? 'Admin' : 'QA/PIC',
                'message' => ($isAdminActor ? 'Admin/Superadmin' : 'QA/PIC')." meminta perbaikan ulang (Rework) ke teknisi: {$reason}",
            ]),
            'occurred_at' => now(),
        ]);

        // Push notifikasi ke anggota tim aktif
        $teamMembers = $this->getTeamUsersForTicket($ticket);
        if ($teamMembers->isNotEmpty()) {
            $ticketNumber = $this->resolveTicketNumber($ticket);
            $ticketType = $ticket instanceof Task ? 'psb' : 'complaint';
            $webPush = app(WebPushService::class);
            foreach ($teamMembers as $member) {
                try {
                    $member->notify(new TaskReworkNotification($ticketNumber, $reason, $ticket->id, $ticketType));
                    $webPush->sendToUser(
                        $member,
                        'Perbaikan Ulang (Rework) Diperlukan',
                        "Tiket {$ticketNumber} diminta perbaikan ulang: {$reason}",
                        [
                            'url' => '/pwa?tab=tugas',
                            'ticket_id' => $ticket->id,
                            'ticket_type' => $ticketType,
                            'ticket_number' => $ticketNumber,
                        ]
                    );
                } catch (\Throwable $e) {
                    Log::warning('Gagal mengirim notifikasi rework: '.$e->getMessage());
                }
            }
        }
    }

    /**
     * Tandai tiket bermasalah (flagged).
     * QA terkunci setelah batas waktu 15 menit; Admin/Superadmin tetap berwenang menandai bermasalah.
     */
    public function flagReview($ticket, User $reviewer, string $reason): void
    {
        $this->ensureTicketReadyForReview($ticket);

        if ($this->isQaTimeoutExpired($ticket) && ! $this->isAdminOrSuperadmin($reviewer)) {
            throw new \DomainException("Batas waktu pengecekan QA ({$this->getQaTimeoutMinutes()} menit) telah habis. Akses validasi QA ditutup dan tiket dialihkan langsung ke Tinjauan Admin.");
        }

        $ticket->review_status = 'flagged';
        $ticket->reviewed_by = $reviewer->id;
        $ticket->reviewed_at = now();
        $ticket->review_note = $reason;
        $ticket->save();

        DB::table('ticket_events')->insert([
            'eventable_type' => get_class($ticket),
            'eventable_id' => $ticket->id,
            'actor_id' => $reviewer->id,
            'event' => 'review_flagged',
            'from_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
            'to_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
            'payload' => json_encode(['reason' => $reason]),
            'occurred_at' => now(),
        ]);

        $ticketNumber = $this->resolveTicketNumber($ticket);
        $this->notifyTicketUsers(
            $ticket,
            $this->getTeamUsersForTicket($ticket),
            'ticket_flagged',
            'Tiket Ditandai Bermasalah',
            "Tiket {$ticketNumber} ditandai bermasalah: {$reason}",
            '/pwa?tab=tugas',
        );
    }

    private function resolveTicketNumber($ticket): string
    {
        return $ticket instanceof Task
            ? ($ticket->task_number ?? 'PSB-'.$ticket->id)
            : ($ticket->ticket_number ?? 'CMP-'.$ticket->id);
    }

    private function getTeamUsersForTicket($ticket): Collection
    {
        $team = $ticket->assignedTeam ?? ($ticket->assigned_team_id ? Team::find($ticket->assigned_team_id) : null);
        if (! $team) {
            return collect();
        }

        return $team->activeUsers()->get();
    }

    private function notifyTicketUsers(
        $ticket,
        iterable $users,
        string $type,
        string $title,
        string $message,
        string $url = '/pwa?tab=tugas',
        array $extraMeta = [],
    ): void {
        $ticketType = $ticket instanceof Task ? 'psb' : 'complaint';
        $meta = array_merge([
            'ticket_id' => $ticket->id,
            'ticket_type' => $ticketType,
            'ticket_number' => $this->resolveTicketNumber($ticket),
            'task_id' => $ticket instanceof Task ? $ticket->id : null,
            'complaint_id' => $ticket instanceof Complaint ? $ticket->id : null,
            'url' => $url,
        ], $extraMeta);

        $webPush = app(WebPushService::class);
        foreach ($users as $user) {
            if (! $user instanceof User) {
                continue;
            }
            try {
                $user->notify(new FieldActivityNotification($type, $title, $message, $url, $meta));
                $webPush->sendToUser($user, $title, $message, $meta);
            } catch (\Throwable $e) {
                Log::warning("Gagal mengirim notifikasi [{$type}] ke user #{$user->id}: {$e->getMessage()}");
            }
        }
    }

    /**
     * Simpan keputusan tinjauan Admin per item bukti pekerjaan atau absensi lapangan.
     *
     * @param  mixed  $ticket
     * @param  array<int, string>  $itemKeys
     * @return array<string, mixed>
     */
    public function reviewEvidenceItems($ticket, User $reviewer, array $itemKeys, string $decision, ?string $note = null): array
    {
        $approvals = is_array($ticket->admin_evidence_approvals) ? $ticket->admin_evidence_approvals : [];
        $cleanKeys = array_values(array_unique(array_filter(array_map('strval', $itemKeys))));
        $nowIso = now()->toIso8601String();
        $trimmedNote = $note !== null && trim($note) !== '' ? trim($note) : null;

        foreach ($cleanKeys as $key) {
            if ($decision === 'pending') {
                unset($approvals[$key]);

                continue;
            }

            $approvals[$key] = [
                'status' => $decision,
                'reviewed_by_id' => $reviewer->id,
                'reviewed_by_name' => $reviewer->name,
                'reviewed_at' => $nowIso,
                'note' => $trimmedNote,
            ];
        }

        $ticket->admin_evidence_approvals = empty($approvals) ? null : $approvals;
        $ticket->save();

        $statusStr = (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status);
        $count = count($cleanKeys);
        $actionSummary = match ($decision) {
            'approved' => "{$count} item bukti disetujui oleh Admin {$reviewer->name}",
            'rejected' => "{$count} item bukti ditolak oleh Admin {$reviewer->name}",
            default => "Status tinjauan {$count} item bukti direset oleh Admin {$reviewer->name}",
        };
        if ($trimmedNote) {
            $actionSummary .= ": {$trimmedNote}";
        }

        DB::table('ticket_events')->insert([
            'eventable_type' => get_class($ticket),
            'eventable_id' => $ticket->id,
            'actor_id' => $reviewer->id,
            'event' => 'admin_evidence_reviewed',
            'from_status' => $statusStr,
            'to_status' => $statusStr,
            'payload' => json_encode([
                'decision' => $decision,
                'item_keys' => $cleanKeys,
                'note' => $trimmedNote,
                'message' => $actionSummary,
            ]),
            'occurred_at' => now(),
        ]);

        return $approvals;
    }
}
