<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BfassStatus;
use App\Enums\ProvisioningStatus;
use App\Enums\SubmissionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Provisioning\StoreProvisioningRequest;
use App\Enums\TaskStatus;
use App\Http\Resources\ProvisioningResource;
use App\Http\Resources\TaskResource;
use App\Jobs\CreateBFASSAccount;
use App\Models\Provisioning;
use App\Models\Submission;
use App\Models\Task;
use App\Models\Team;
use App\Services\ManualBfassProvisioningService;
use App\Services\TeamDispatchService;
use App\Utils\IdentifierGenerator;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProvisioningController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Provisioning::class);

        $lifecycleService = app(\App\Services\TicketLifecycleService::class);
        $qaEnabled = $lifecycleService->isQaCheckingEnabled();

        $query = Provisioning::query()->with([
            'submission',
            'admin',
            'tasks.assignedTeam.activeUsers',
            'tasks.assignments.user',
            'tasks.assignments.evidence',
            'tasks.phase2Requirements',
            'tasks.ticketAttendances',
        ]);

        // Saring berdasarkan tab antrean alur PSB terpadu
        if ($request->filled('queue_tab') && $request->input('queue_tab') !== 'all') {
            $queueTab = $request->input('queue_tab');

            if ($queueTab === 'unassigned') {
                $query->whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
                    ->where(function ($q) use ($lifecycleService, $qaEnabled) {
                        $q->whereDoesntHave('tasks')
                            ->orWhereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_UNASSIGNED, $qaEnabled))
                            ->orWhere(function ($q2) use ($lifecycleService, $qaEnabled) {
                                $q2->where('bfass_status', '!=', BfassStatus::SUCCESS->value)
                                    ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_IN_PROGRESS, $qaEnabled));
                            });
                    });
            } elseif ($queueTab === 'installation' || $queueTab === 'in_progress') {
                $query->whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
                    ->where('bfass_status', BfassStatus::SUCCESS->value)
                    ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_IN_PROGRESS, $qaEnabled));
            } elseif ($queueTab === 'qa_validation' || $queueTab === 'qa_review') {
                $query->whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
                    ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_QA_REVIEW, $qaEnabled));
            } elseif ($queueTab === 'admin_approval') {
                $query->whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
                    ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_ADMIN_APPROVAL, $qaEnabled));
            } elseif ($queueTab === 'completed') {
                $query->where(function ($q) use ($lifecycleService, $qaEnabled) {
                    $q->where('status', ProvisioningStatus::COMPLETED)
                        ->orWhereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_COMPLETED, $qaEnabled));
                });
            } elseif ($queueTab === 'cancelled') {
                $query->where(function ($q) use ($lifecycleService, $qaEnabled) {
                    $q->where('status', ProvisioningStatus::FAILED)
                        ->orWhereHas('submission', fn ($sq) => $sq->where('status', SubmissionStatus::REJECTED->value))
                        ->orWhereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_CANCELLED, $qaEnabled));
                });
            }
        }

        if ($request->has('status') && $request->input('status') !== 'all') {
            $query->where('status', $request->input('status'));
        }

        $query->filterAndSort($request, ['provisioning_number', 'nas_server', 'nas_ip', 'submission.customer_name']);

        return ProvisioningResource::collection($query->paginate(15));
    }

    /**
     * Pendaftaran PSB Walk-in Kantor oleh Admin/CS dengan Auto-ACC (PRD Addendum 13 Nov 2026).
     */
    public function storeWalkIn(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user && ! $user->can('psb.view') && ! $user->can('psb.manage') && ! $user->can('submissions.create')) {
            return $this->errorResponse('Hak akses ditolak.', 403);
        }

        if (! $request->has('address') && $request->has('installation_address')) {
            $request->merge(['address' => $request->input('installation_address')]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'nik' => 'required|string|regex:/^\d{16}$/',
            'phone' => 'required|string|max:20',
            'email' => 'nullable|email|max:150',
            'address' => 'required|string|max:1000',
            'district' => 'nullable|string|max:100',
            'city' => 'nullable|string|max:100',
            'province' => 'nullable|string|max:100',
            'village' => 'nullable|string|max:255',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
            'package_id' => 'nullable|integer|exists:packages,id',
            'package_name' => 'nullable|string|max:100',
            'package_speed' => 'nullable|integer|min:1',
            'package_price' => 'nullable|numeric|min:0',
            'odp_id' => 'nullable|integer|exists:odps,id',
            'notes' => 'nullable|string|max:1000',
            'duplicate_confirmed' => 'nullable|boolean',
            'override_blacklist' => 'nullable|boolean',
            'superadmin_override' => 'nullable|boolean',
            'override_reason' => 'nullable|string|max:500',
            'superadmin_override_reason' => 'nullable|string|max:500',
        ], [
            'nik.required' => 'NIK (16 Digit) wajib diisi.',
            'nik.regex' => 'NIK harus tepat 16 digit angka.',
        ]);

        // 0. Blokir tiket PSB ganda jika pelanggan (NIK / No. HP) masih memiliki pengajuan / tugas pemasangan aktif
        $activeSubmission = Submission::where(function ($q) use ($validated) {
            $q->where('nik', $validated['nik'])
                ->orWhere('phone', $validated['phone']);
        })
            ->whereNotIn('status', [
                SubmissionStatus::REJECTED->value,
                SubmissionStatus::REJECTED_REVISION->value,
                SubmissionStatus::REJECTED_NO_NETWORK->value,
                'cancelled',
            ])
            ->where(function ($q) {
                $q->whereIn('status', [
                    SubmissionStatus::PENDING->value,
                    SubmissionStatus::PENDING_VALIDATION->value,
                    SubmissionStatus::NEED_INFO->value,
                ])
                    ->orWhereHas('provisioning.tasks', function ($tq) {
                        $tq->whereNotIn('status', [TaskStatus::COMPLETED->value, TaskStatus::CANCELLED->value]);
                    });
            })
            ->with('provisioning.tasks')
            ->latest('id')
            ->first();

        if ($activeSubmission) {
            $activeTask = $activeSubmission->provisioning?->tasks
                ?->first(fn ($t) => ! in_array($t->status instanceof TaskStatus ? $t->status->value : (string) $t->status, [TaskStatus::COMPLETED->value, TaskStatus::CANCELLED->value]));
            $refNumber = $activeTask?->task_number ?? $activeSubmission->submission_number;

            return response()->json([
                'success' => false,
                'message' => "Tidak dapat membuat tiket pemasangan baru: pelanggan masih memiliki tiket PSB aktif ({$refNumber}). Selesaikan atau batalkan tiket aktif terlebih dahulu.",
                'has_duplicate' => true,
                'active_ticket_number' => $refNumber,
            ], 422);
        }

        // 1. Auto-Search Duplikat & Blacklist
        $duplicateService = app(\App\Modules\Customer\Services\DuplicateCheckService::class);
        $dupResult = $duplicateService->check([
            'nik' => $validated['nik'],
            'phone' => $validated['phone'],
        ]);

        if ($dupResult['is_blacklisted']) {
            $isSuperadmin = $user && ($user->hasRole('Super Admin') || $user->hasRole('Superadmin'));
            $hasOverride = (! empty($validated['override_blacklist']) || ! empty($validated['superadmin_override']))
                && filled($validated['override_reason'] ?? $validated['superadmin_override_reason'] ?? null);

            if (! $isSuperadmin || ! $hasOverride) {
                return response()->json([
                    'success' => false,
                    'message' => 'Pendaftaran diblokir: Calon pelanggan terdeteksi memiliki tunggakan/blacklist lama. Hanya Superadmin dengan alasan tertulis yang dapat menyetujui.',
                    'category' => 'blacklisted',
                    'matched_customer' => $dupResult['matched_customer'] ?? null,
                ], 422);
            }

            $reason = $validated['override_reason'] ?? $validated['superadmin_override_reason'];
            activity('blacklist_override')
                ->causedBy($user)
                ->withProperties(['reason' => $reason])
                ->log("Superadmin {$user->name} meng-override pendaftaran Walk-in pelanggan blacklist: {$reason}");
        } elseif ($dupResult['has_duplicate'] && empty($validated['duplicate_confirmed'])) {
            return response()->json([
                'success' => false,
                'message' => 'Konfirmasi diperlukan: Data duplikat terdaftar pada sistem (tanpa tunggakan). Silakan centang kotak persetujuan duplikat.',
                'category' => 'duplicate_warning',
                'duplicate_requires_confirmation' => true,
                'matched_customer' => $dupResult['matched_customer'] ?? null,
            ], 422);
        }

        // Resolusi Paket Layanan
        $packageName = $validated['package_name'] ?? 'Broadband Standard';
        $packagePrice = (float) ($validated['package_price'] ?? 0);
        $packageSpeed = (int) ($validated['package_speed'] ?? 20);

        if (! empty($validated['package_id'])) {
            $pkg = \App\Models\Package::find($validated['package_id']);
            if ($pkg) {
                $packageName = $pkg->name;
                $packagePrice = (float) $pkg->price;
                $packageSpeed = (int) ($pkg->speed ?? $packageSpeed);
            }
        }

        $odp = ! empty($validated['odp_id']) ? \App\Models\Odp::find($validated['odp_id']) : null;

        $result = DB::transaction(function () use ($validated, $user, $packageName, $packagePrice, $packageSpeed, $odp) {
            // 2. Buat Pelanggan (Customer) dengan status: pending
            $customerCode = IdentifierGenerator::generateCustomerCode(null, now());
            $customer = \App\Models\Customer::create([
                'customer_code' => $customerCode,
                'name' => $validated['name'],
                'nik' => $validated['nik'],
                'phone' => $validated['phone'],
                'email' => $validated['email'] ?? null,
                'address' => $validated['address'],
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
                'location_source' => 'walk_in',
                'package' => $packageName,
                'package_id' => $validated['package_id'] ?? null,
                'monthly_price' => $packagePrice,
                'odp_id' => $odp?->id,
                'odp_code' => $odp?->code,
                'service_type' => 'pppoe',
                'status' => 'pending', // Pending sebelum instalasi selesai
                'sales_id' => null, // Walk-in tidak memiliki sales
                'subscribed_at' => now(),
                'notes' => $validated['notes'] ?? null,
            ]);

            // 3. Buat Pengajuan (Submission) dengan status: APPROVED (Auto-ACC)
            $submission = Submission::create([
                'submission_number' => IdentifierGenerator::generate('SUB'),
                'user_id' => $user->id,
                'sales_id' => null,
                'customer_id' => $customer->id,
                'customer_name' => $customer->name,
                'customer_code' => $customer->customer_code,
                'nik' => $customer->nik,
                'phone' => $customer->phone,
                'email' => $customer->email,
                'address' => $customer->address,
                'district' => $validated['district'] ?? 'Kepanjen',
                'city' => $validated['city'] ?? 'Kab. Malang',
                'province' => $validated['province'] ?? 'Jawa Timur',
                'village' => $validated['village'] ?? null,
                'lat' => $customer->latitude,
                'lng' => $customer->longitude,
                'package_name' => $packageName,
                'package_speed' => $packageSpeed,
                'package_price' => $packagePrice,
                'installation_fee' => 0,
                'status' => SubmissionStatus::APPROVED, // Auto-ACC
                'validated_by' => $user->id,
                'validated_at' => now(),
                'validation_notes' => 'Pendaftaran Walk-in Kantor oleh Admin/CS (Auto-ACC)',
                'source' => 'walk_in',
            ]);

            // 4. Buat Provisioning
            $provisioning = Provisioning::create([
                'submission_id' => $submission->id,
                'provisioning_number' => IdentifierGenerator::generate('PRV'),
                'admin_id' => $user->id,
                'status' => ProvisioningStatus::PENDING,
                'bfass_status' => BfassStatus::PENDING,
                'odp' => $odp?->code,
                'service_type' => 'PPPOE',
            ]);

            // 5. Buat Tiket PSB (Task) & Jalankan Penugasan Tim (Round Robin)
            $task = Task::create([
                'provisioning_id' => $provisioning->id,
                'task_number' => IdentifierGenerator::generate('TSK'),
                'assigned_by' => $user->id,
                'scheduled_date' => now()->toDateString(),
                'status' => TaskStatus::PENDING,
                'notes' => $validated['notes'] ?? null,
            ]);

            $dispatchService = app(\App\Modules\Dispatch\Services\DispatchService::class);
            $dispatchResult = $dispatchService->assign($task, 'psb', [
                'reason' => 'Tiket PSB dari Pendaftaran Walk-in Kantor (Auto-ACC)',
                'actor_id' => $user->id,
            ]);

            activity('psb_walk_in')
                ->performedOn($customer)
                ->causedBy($user)
                ->log("Pendaftaran Walk-in Kantor berhasil disimpan untuk {$customer->name} ({$customer->customer_code}). Tiket {$task->task_number} otomatis diterbitkan.");

            return [
                'customer' => $customer,
                'submission' => $submission,
                'provisioning' => $provisioning,
                'task' => $task,
                'dispatch' => $dispatchResult,
            ];
        });

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran PSB Walk-in Berhasil! Tiket PSB & Provisi Otomatis Diterbitkan.',
            'data' => $result,
        ], 201);
    }

    public function store(StoreProvisioningRequest $request): JsonResponse
    {
        Gate::authorize('create', Provisioning::class);

        $validated = $request->validated();
        $submission = Submission::findOrFail($validated['submission_id']);

        // Explicit Enum comparison
        if ($submission->status !== SubmissionStatus::APPROVED) {
            return $this->errorResponse('Submission must be approved to start provisioning.', 400);
        }

        $idempotencyKey = $request->header('Idempotency-Key', 'sub_'.$submission->id);

        if (Provisioning::where('submission_id', $submission->id)
            ->orWhere('idempotency_key', $idempotencyKey)
            ->exists()) {

            activity()
                ->causedBy(Auth::user())
                ->performedOn($submission)
                ->log('Attempted duplicate provisioning creation rejected');

            return $this->errorResponse('Provisioning already exists for this submission.', 409);
        }

        try {
            $provisioning = DB::transaction(function () use ($validated, $idempotencyKey) {
                $validated['provisioning_number'] = IdentifierGenerator::generate('PRV');
                $validated['admin_id'] = Auth::id();
                $validated['status'] = ProvisioningStatus::PENDING;
                $validated['bfass_status'] = BfassStatus::PENDING;
                $validated['retry_count'] = 0;
                $validated['idempotency_key'] = $idempotencyKey;

                $provisioning = Provisioning::create($validated);

                return $provisioning;
            });
        } catch (UniqueConstraintViolationException $e) {
            activity()->causedBy(Auth::user())->performedOn($submission)->log('Attempted duplicate provisioning creation rejected at DB level');

            return $this->errorResponse('Provisioning already exists for this submission.', 409);
        } catch (QueryException $e) {
            // PostgreSQL code for unique violation
            if ($e->getCode() === '23505') {
                activity()->causedBy(Auth::user())->performedOn($submission)->log('Attempted duplicate provisioning creation rejected at DB level');

                return $this->errorResponse('Provisioning already exists for this submission.', 409);
            }
            throw $e;
        }

        $provisioning->load(['submission', 'admin', 'tasks.assignments.user', 'tasks.assignments.evidence', 'tasks.assignedTeam.activeUsers']);

        return $this->successResponse(new ProvisioningResource($provisioning), 'Provisioning created successfully.', 201);
    }

    public function updateBfassCredentials(Request $request, Provisioning $provisioning, ManualBfassProvisioningService $service): JsonResponse
    {
        Gate::authorize('update', $provisioning);

        if ($provisioning->status === ProvisioningStatus::SUCCESS) {
            return $this->errorResponse('Provisioning is already completed.', 400);
        }

        $user = $request->user();

        // RBAC Enforcement: Wajib memiliki izin psb.manage untuk pemilihan manual teknisi
        if ($user && ! $user->can('psb.manage') && ($request->filled('team') || $request->filled('technician_id') || $request->input('assignment_mode') === 'manual')) {
            return $this->errorResponse('Hak akses ditolak: Pemilihan manual teknisi memerlukan izin psb.manage.', 403);
        }

        $validated = $request->validate([
            'bfass_username' => 'required|string|max:255',
            'bfass_password' => 'required|string|max:255',
            'vlan' => 'required|string|max:255',
            'odp' => 'required|string|max:255',
            'onu_serial_number' => 'required|string|max:255',
            'notes' => 'nullable|string',
            'assignment_mode' => 'nullable|string|in:round_robin,manual',
            'team' => 'nullable|string|max:50',
            'technician_id' => 'nullable|integer|exists:users,id',
        ]);

        try {
            $provisioning = $service->saveCredentialsAndAssignTask($provisioning, $validated, Auth::id(), $user);
        } catch (ValidationException $e) {
            $errors = $e->errors();
            if (isset($errors['bfass_username'])) {
                return $this->errorResponse('Username BFASS sudah digunakan.', 422, $errors);
            }

            return $this->errorResponse('Failed to process assignment', 422, $errors);
        } catch (UniqueConstraintViolationException $e) {
            return $this->errorResponse('Username BFASS sudah digunakan.', 422, [
                'bfass_username' => ['Username BFASS sudah digunakan. Silakan gunakan username lain.'],
            ]);
        } catch (QueryException $e) {
            if ($e->getCode() == '23505' || str_contains($e->getMessage(), 'unique constraint') || str_contains($e->getMessage(), 'bfass_username_unique')) {
                return $this->errorResponse('Username BFASS sudah digunakan.', 422, [
                    'bfass_username' => ['Username BFASS sudah digunakan. Silakan gunakan username lain.'],
                ]);
            }
            throw $e;
        }

        return $this->successResponse(
            new ProvisioningResource($provisioning),
            'BFASS credentials saved and Task assigned successfully.'
        );
    }

    /**
     * Dispatch / Tugaskan Tim Teknisi ke Provisioning Task secara Round Robin.
     */
    public function assignTask(Request $request, Provisioning $provisioning): JsonResponse
    {
        $user = $request->user();
        if ($user && ! $user->can('psb.view') && ! $user->can('psb.manage') && ! $user->can('complaints.assign')) {
            return $this->errorResponse('Hak akses ditolak.', 403);
        }

        // 1. Pastikan Task ada untuk provisi ini
        $task = Task::where('provisioning_id', $provisioning->id)->first();
        if (! $task) {
            $task = Task::create([
                'provisioning_id' => $provisioning->id,
                'task_number' => 'TSK-'.date('Ymd').'-'.strtoupper(Str::random(4)),
                'assigned_by' => $user->id,
                'scheduled_date' => now()->toDateString(),
                'status' => TaskStatus::PENDING,
            ]);
        }

        // 2. Jalankan dispatch round-robin atau manual
        $dispatchService = app(TeamDispatchService::class);
        if ($request->input('mode') === 'manual' || $request->filled('team_id')) {
            $team = Team::findOrFail($request->input('team_id'));
            $reason = $request->input('reason') ?: ('Penugasan manual ke tim '.$team->name);
            $result = $dispatchService->assignManual(
                $task,
                'psb',
                $team,
                $reason,
                $user->id
            );
        } else {
            $result = $dispatchService->assign($task, 'psb', [
                'reason' => $request->input('reason') ?: 'Penugasan tim oleh admin via PSB',
                'actor_id' => $user->id,
            ]);
        }

        $task->refresh();
        $selectedTeam = $task->assignedTeam ?? ($task->assigned_team_id ? Team::find($task->assigned_team_id) : null);
        if (! $selectedTeam && $task->assigned_team) {
            $selectedTeam = Team::where('name', $task->assigned_team)->first();
        }

        if ($selectedTeam) {
            $selectedTeam->loadMissing('activeUsers');
        }

        $technicians = $selectedTeam ? $selectedTeam->activeUsers->map(fn ($u) => [
            'id' => $u->id,
            'name' => $u->name,
            'phone' => $u->phone,
        ])->values()->all() : [];

        $assigned = (bool) ($result['assigned'] ?? false);

        return response()->json([
            'success' => $assigned,
            'message' => $result['message'] ?? ($assigned ? 'Tim teknisi berhasil ditugaskan.' : 'Belum ada tim teknisi yang siap.'),
            'data' => [
                'assigned' => $assigned,
                'task_id' => $task->id,
                'task_number' => $task->task_number,
                'task_status' => $task->status,
                'team' => $selectedTeam,
                'selected_team_name' => $selectedTeam?->name ?? $task->assigned_team,
                'technicians' => $technicians,
            ],
        ]);
    }

    /**
     * Reassign an existing Task (Superadmin only).
     */
    public function reassignTask(Request $request, Task $task, ManualBfassProvisioningService $service): JsonResponse
    {
        $user = $request->user();

        if ($user && ! $user->can('tasks.reassign') && ! $user->can('psb.manage')) {
            return $this->errorResponse('Hak akses ditolak: Hanya pengguna dengan izin psb.manage yang berhak melakukan penugasan ulang (reassign) tugas teknisi.', 403);
        }

        $validated = $request->validate([
            'assignment_mode' => 'nullable|string|in:round_robin,manual',
            'team' => 'nullable|string|max:50',
            'technician_id' => 'nullable|integer|exists:users,id',
        ]);

        try {
            $updatedTask = $service->reassignTask($task, $validated, $user->id);
        } catch (ValidationException $e) {
            return $this->errorResponse($e->getMessage(), 422, $e->errors());
        }

        return $this->successResponse(
            new TaskResource($updatedTask),
            "Tugas berhasil dialihkan ke tim {$updatedTask->assigned_team}."
        );
    }

    public function retry(Provisioning $provisioning): JsonResponse
    {
        Gate::authorize('retry', $provisioning);

        if ($provisioning->status === ProvisioningStatus::PROCESSING ||
            $provisioning->bfass_status === BfassStatus::PROCESSING ||
            $provisioning->status === ProvisioningStatus::PENDING ||
            $provisioning->bfass_status === BfassStatus::PENDING) {
            return $this->errorResponse('Provisioning is still being processed. Please wait or run the queue worker.', 400);
        }

        if ($provisioning->status === ProvisioningStatus::SUCCESS ||
            $provisioning->bfass_status === BfassStatus::SUCCESS ||
            $provisioning->status === ProvisioningStatus::COMPLETED ||
            $provisioning->bfass_status === BfassStatus::COMPLETED ||
            $provisioning->status === ProvisioningStatus::READY ||
            $provisioning->bfass_status === BfassStatus::READY) {
            return $this->errorResponse('Provisioning has already been completed.', 400);
        }

        $provisioning = DB::transaction(function () use ($provisioning) {
            $provisioning->update([
                'status' => ProvisioningStatus::PENDING,
                'bfass_status' => BfassStatus::PENDING,
                'retry_count' => $provisioning->retry_count + 1,
                'error_log' => null,
            ]);

            DB::afterCommit(function () use ($provisioning) {
                CreateBFASSAccount::dispatch($provisioning);
            });

            return $provisioning;
        });

        return $this->successResponse(new ProvisioningResource($provisioning), 'Provisioning queued for retry.');
    }

    public function stats(): JsonResponse
    {
        Gate::authorize('viewAny', Provisioning::class);

        $lifecycleService = app(\App\Services\TicketLifecycleService::class);
        $qaEnabled = $lifecycleService->isQaCheckingEnabled();

        $waitingAcc = Submission::whereIn('status', [
            SubmissionStatus::PENDING->value,
            'pending_validation',
            'menunggu_acc',
        ])->count();

        $unassigned = Provisioning::whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
            ->where(function ($q) use ($lifecycleService, $qaEnabled) {
                $q->whereDoesntHave('tasks')
                    ->orWhereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_UNASSIGNED, $qaEnabled))
                    ->orWhere(function ($q2) use ($lifecycleService, $qaEnabled) {
                        $q2->where('bfass_status', '!=', BfassStatus::SUCCESS->value)
                            ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_IN_PROGRESS, $qaEnabled));
                    });
            })->count();

        $installation = Provisioning::whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
            ->where('bfass_status', BfassStatus::SUCCESS->value)
            ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_IN_PROGRESS, $qaEnabled))
            ->count();

        $qaValidation = Provisioning::whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
            ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_QA_REVIEW, $qaEnabled))
            ->count();

        $adminApproval = Provisioning::whereNotIn('status', [ProvisioningStatus::COMPLETED, ProvisioningStatus::FAILED])
            ->whereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_ADMIN_APPROVAL, $qaEnabled))
            ->count();

        $completed = Provisioning::where(function ($q) use ($lifecycleService, $qaEnabled) {
            $q->where('status', ProvisioningStatus::COMPLETED)
                ->orWhereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_COMPLETED, $qaEnabled));
        })->count();

        $cancelled = Provisioning::where(function ($q) use ($lifecycleService, $qaEnabled) {
            $q->where('status', ProvisioningStatus::FAILED)
                ->orWhereHas('submission', fn ($sq) => $sq->where('status', SubmissionStatus::REJECTED->value))
                ->orWhereHas('tasks', fn ($tq) => $lifecycleService->applyTaskStageFilter($tq, \App\Services\TicketLifecycleService::STAGE_CANCELLED, $qaEnabled));
        })->count();

        return $this->successResponse([
            'waiting_acc' => $waitingAcc,
            'unassigned' => $unassigned,
            'installation' => $installation,
            'qa_validation' => $qaValidation,
            'admin_approval' => $adminApproval,
            'completed' => $completed,
            'cancelled' => $cancelled,
            'total' => Provisioning::count(),
        ], 'Provisioning statistics retrieved.');
    }

    public function show(Provisioning $provisioning): JsonResponse
    {
        Gate::authorize('view', $provisioning);

        $provisioning->load([
            'submission',
            'admin',
            'tasks.assignments.user',
            'tasks.assignments.evidence',
            'tasks.assignedTeam.activeUsers',
            'tasks.phase2Requirements',
            'tasks.ticketAttendances',
        ]);

        return $this->successResponse(new ProvisioningResource($provisioning), 'Provisioning detail retrieved.');
    }
}
