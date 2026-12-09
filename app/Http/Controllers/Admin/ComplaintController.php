<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ComplaintStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Complaint\ComplaintAssignRequest;
use App\Http\Requests\Complaint\ComplaintCreateRequest;
use App\Http\Requests\Complaint\ComplaintReasonRequest;
use App\Http\Requests\Complaint\ComplaintVerifyRequest;
use App\Http\Resources\ComplaintDetailResource;
use App\Http\Resources\ComplaintResource;
use App\Models\Complaint;
use App\Models\ComplaintAssignment;
use App\Models\Customer;
use App\Models\User;
use App\Services\ComplaintAssignmentService;
use App\Services\ComplaintService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ComplaintController extends Controller
{
    public function __construct(
        private ComplaintService $complaintService,
        private ComplaintAssignmentService $assignmentService
    ) {}

    /**
     * GET /api/admin/complaints
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $query = Complaint::with(['createdBy', 'currentAssignment.technician', 'assignedTeam', 'evidence', 'phase2Requirements'])
            ->filter($request->all())
            ->orderByDesc('created_at');

        if ($user && ! $user->can('complaints.view')) {
            $query->where(function ($q) use ($user) {
                $q->where('created_by_id', $user->id)
                    ->orWhere('created_by', $user->name);
            });
        }

        $complaints = $query->paginate($request->input('per_page', 20));

        return ComplaintResource::collection($complaints);
    }

    /**
     * GET /api/admin/complaints/stats
     */
    public function stats(Request $request): JsonResponse
    {
        $now = now();
        $startOfDay = $now->copy()->startOfDay();
        $user = $request->user();
        $lifecycleService = app(\App\Services\TicketLifecycleService::class);
        $qaEnabled = $lifecycleService->isQaCheckingEnabled();

        $baseQuery = Complaint::query();
        if ($user && ! $user->can('complaints.view')) {
            $baseQuery->where(function ($q) use ($user) {
                $q->where('created_by_id', $user->id)
                    ->orWhere('created_by', $user->name);
            });
        }

        $driver = DB::connection()->getDriverName();
        $diffHoursExpr = match ($driver) {
            'sqlite' => 'AVG((strftime(\'%s\', resolved_at) - strftime(\'%s\', created_at)) / 3600.0)',
            'pgsql' => 'AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600.0)',
            default => 'AVG(TIMESTAMPDIFF(HOUR, created_at, resolved_at))',
        };

        $stageCount = fn (string $stage) => $lifecycleService->applyComplaintStageFilter(clone $baseQuery, $stage, $qaEnabled)->count();

        $unassigned = $stageCount(\App\Services\TicketLifecycleService::STAGE_UNASSIGNED);
        $inProgress = $stageCount(\App\Services\TicketLifecycleService::STAGE_IN_PROGRESS);
        $pendingCustomer = $stageCount(\App\Services\TicketLifecycleService::STAGE_PENDING_CUSTOMER);
        $qaReview = $stageCount(\App\Services\TicketLifecycleService::STAGE_QA_REVIEW);
        $adminApproval = $stageCount(\App\Services\TicketLifecycleService::STAGE_ADMIN_APPROVAL);
        $completed = $stageCount(\App\Services\TicketLifecycleService::STAGE_COMPLETED);
        $cancelled = $stageCount(\App\Services\TicketLifecycleService::STAGE_CANCELLED);

        $stats = [
            'total' => (clone $baseQuery)->count(),
            'unassigned' => $unassigned,
            'in_progress' => $inProgress,
            'pending_customer' => $pendingCustomer,
            'qa_review' => $qaReview,
            'admin_approval' => $adminApproval,
            'completed' => $completed,
            'cancelled' => $cancelled,
            'open' => (clone $baseQuery)->where('status', ComplaintStatus::OPEN->value)->count(),
            'assigned' => (clone $baseQuery)->where('status', ComplaintStatus::ASSIGNED->value)->count(),
            'resolved' => (clone $baseQuery)->where('status', ComplaintStatus::RESOLVED->value)->count(),
            'resolved_today' => (clone $baseQuery)->where('status', ComplaintStatus::RESOLVED->value)->where('resolved_at', '>=', $startOfDay)->count(),
            'closed' => (clone $baseQuery)->where('status', ComplaintStatus::CLOSED->value)->count(),
            'sla_breached' => (clone $baseQuery)->where('is_sla_breached', true)->count(),
            'avg_resolve_hours' => round((float) ((clone $baseQuery)->whereNotNull('resolved_at')
                ->selectRaw("{$diffHoursExpr} as avg_hours")
                ->value('avg_hours') ?? 0), 1),
        ];

        return response()->json(['data' => $stats]);
    }

    /**
     * GET /api/admin/areas
     */
    public function areas(): JsonResponse
    {
        $hierarchy = config('regions.hierarchy', []);
        $districts = [];
        foreach ($hierarchy as $city => $kecamatans) {
            foreach (array_keys($kecamatans) as $kecamatan) {
                $districts[] = "{$kecamatan} ({$city})";
            }
        }

        return response()->json([
            'data' => $districts,
            'default_city' => config('regions.default_city', 'Kota Malang'),
        ]);
    }

    /**
     * GET /api/admin/areas/hierarchy
     * Struktur berjenjang: Kab/Kota -> Kecamatan -> Desa/Kelurahan
     */
    public function areaHierarchy(): JsonResponse
    {
        $hierarchy = config('regions.hierarchy', []);
        $cities = config('regions.cities', ['Kota Malang', 'Kabupaten Malang']);

        $result = [];
        foreach ($cities as $city) {
            $city = trim($city);
            $districtsData = [];
            if (isset($hierarchy[$city])) {
                foreach ($hierarchy[$city] as $districtName => $villages) {
                    $districtsData[] = [
                        'name' => $districtName,
                        'villages' => $villages,
                    ];
                }
            }
            $result[] = [
                'city' => $city,
                'districts' => $districtsData,
            ];
        }

        return response()->json([
            'data' => $result,
            'default_city' => config('regions.default_city', 'Kota Malang'),
            'province' => config('regions.province', 'Jawa Timur'),
        ]);
    }

    /**
     * GET /api/admin/teams/available
     */
    public function availableTeams(Request $request): JsonResponse
    {
        $teams = $this->assignmentService->getAvailableTeams($request->query('area'));

        return response()->json(['data' => $teams]);
    }

    /**
     * GET /api/admin/technicians/available
     */
    public function availableTechnicians(Request $request): JsonResponse
    {
        $area = $request->query('area');

        $technicians = User::role('Teknisi')
            ->when($area, function ($q) use ($area) {
                $q->where(function ($sub) use ($area) {
                    $sub->whereJsonContains('coverage_areas', $area)
                        ->orWhereNull('coverage_areas');
                });
            })
            ->get()
            ->map(function ($tech) {
                $activeCount = ComplaintAssignment::where('technician_id', $tech->id)
                    ->whereIn('status', ['assigned', 'in_progress'])
                    ->count();
                $max = $tech->max_active_complaints ?? 5;
                $isAvail = $tech->availability === 'active' && $activeCount < $max;

                return [
                    'id' => $tech->id,
                    'name' => $tech->name,
                    'email' => $tech->email,
                    'phone' => $tech->phone,
                    'team' => $tech->team,
                    'coverage_areas' => $tech->coverage_areas,
                    'active_complaints_count' => $activeCount,
                    'max_active_complaints' => $max,
                    'availability' => $tech->availability ?? 'active',
                    'is_available' => $isAvail,
                ];
            });

        return response()->json(['data' => $technicians]);
    }

    /**
     * Cari semua tiket pengaduan aktif milik pelanggan berdasarkan ID, nomor telepon, atau kode pelanggan.
     */
    protected function findActiveComplaintsForCustomer(?int $customerId, ?string $phone, ?string $code)
    {
        $cleanPhone = $phone ? trim($phone) : null;
        $cleanCode = $code ? trim($code) : null;

        if (! $customerId && ! $cleanPhone && ! $cleanCode) {
            return collect();
        }

        $activeValues = array_map(fn ($s) => $s->value, ComplaintStatus::activeStatuses());

        return Complaint::where(function ($q) use ($customerId, $cleanPhone, $cleanCode) {
            if ($customerId) {
                $q->orWhere('customer_id', $customerId);
            }
            if ($cleanPhone) {
                $q->orWhere('customer_phone', $cleanPhone);
            }
            if ($cleanCode) {
                $q->orWhere('customer_code', $cleanCode);
            }
        })
            ->whereIn('status', $activeValues)
            ->latest('id')
            ->get();
    }

    /**
     * GET /api/admin/complaints/check-duplicate
     */
    public function checkDuplicate(Request $request): JsonResponse
    {
        $request->validate([
            'customer_id' => 'nullable|integer',
            'phone' => 'nullable|string',
            'customer_code' => 'nullable|string',
        ]);

        $customerId = $request->integer('customer_id') ?: null;
        $phone = $request->query('phone');
        $code = $request->query('customer_code');

        if (! $customerId && ! $phone && ! $code) {
            return response()->json([
                'has_duplicate' => false,
                'existing_ticket' => null,
                'active_complaints' => [],
            ]);
        }

        $activeComplaints = $this->findActiveComplaintsForCustomer($customerId, $phone, $code);
        $existing = $activeComplaints->first();

        // Cek apakah pelanggan berada di bawah gangguan massal yang sedang aktif
        $openIncident = null;
        $customer = Customer::where(function ($q) use ($customerId, $phone, $code) {
            if ($customerId) {
                $q->orWhere('id', $customerId);
            }
            if ($phone) {
                $q->orWhere('phone', $phone);
            }
            if ($code) {
                $q->orWhere('customer_code', $code);
            }
        })->first();

        if ($customer && $customer->odp_id) {
            $inc = $this->findOpenIncidentForOdp($customer->odp_id);
            if ($inc) {
                $openIncident = [
                    'id' => $inc->id,
                    'code' => $inc->code,
                    'node_type' => $inc->node_type,
                    'node_name' => $inc->node?->name ?? strtoupper($inc->node_type)." #{$inc->node_id}",
                    'complaint_id' => $inc->complaint?->id,
                    'ticket_number' => $inc->complaint?->ticket_number,
                    'summary' => $inc->summary,
                ];
            }
        }

        return response()->json([
            'has_duplicate' => $activeComplaints->isNotEmpty(),
            'existing_ticket' => $existing ? new ComplaintResource($existing) : null,
            'active_complaints' => ComplaintResource::collection($activeComplaints)->resolve(),
            'has_open_incident' => (bool) $openIncident,
            'open_incident' => $openIncident,
        ]);
    }

    /**
     * POST /api/admin/complaints
     */
    public function store(ComplaintCreateRequest $request): JsonResponse
    {
        // Jika admin memilih untuk menautkan ke gangguan massal yang sedang aktif
        if ($request->boolean('link_to_incident')) {
            $incidentId = $request->input('incident_id');
            $customer = Customer::where('phone', $request->input('customer_phone'))
                ->orWhere('customer_code', $request->input('customer_code'))
                ->first();

            $incident = null;
            if ($incidentId) {
                $incident = Incident::where('id', $incidentId)->where('status', 'open')->first();
            } elseif ($customer && $customer->odp_id) {
                $incident = $this->findOpenIncidentForOdp($customer->odp_id);
            }

            if ($incident && $customer) {
                DB::table('incident_customers')->insertOrIgnore([
                    'incident_id' => $incident->id,
                    'customer_id' => $customer->id,
                    'state' => 'affected',
                    'first_seen_at' => now(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                if ($incident->complaint) {
                    return (new ComplaintDetailResource($incident->complaint->load(['customer', 'createdBy'])))
                        ->response()
                        ->setStatusCode(200);
                }
            }
        }

        // Blokir pembuatan tiket ganda jika pelanggan masih memiliki tiket pengaduan aktif
        $activeComplaints = $this->findActiveComplaintsForCustomer(
            $request->integer('customer_id') ?: null,
            $request->input('customer_phone'),
            $request->input('customer_code')
        );

        if ($activeComplaints->isNotEmpty()) {
            $first = $activeComplaints->first();
            $statusLabel = $first->status instanceof ComplaintStatus
                ? $first->status->label()
                : (string) $first->status;

            return response()->json([
                'success' => false,
                'message' => "Tidak dapat membuat tiket baru: pelanggan masih memiliki tiket aktif ({$first->ticket_number} — {$statusLabel}). Selesaikan atau batalkan tiket aktif terlebih dahulu.",
                'has_duplicate' => true,
                'existing_ticket' => new ComplaintResource($first),
                'active_complaints' => ComplaintResource::collection($activeComplaints)->resolve(),
            ], 422);
        }

        $complaint = $this->complaintService->create($request->validated(), $request->user());

        return (new ComplaintDetailResource($complaint->load(['customer', 'createdBy'])))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Cari insiden terbuka yang memengaruhi suatu ODP.
     */
    protected function findOpenIncidentForOdp(int $odpId): ?Incident
    {
        $inc = Incident::where('node_type', 'odp')->where('node_id', $odpId)->where('status', 'open')->first();
        if ($inc) {
            return $inc;
        }

        $odp = Odp::find($odpId);
        if ($odp && $odp->odc_id) {
            $inc = Incident::where('node_type', 'odc')->where('node_id', $odp->odc_id)->where('status', 'open')->first();
            if ($inc) {
                return $inc;
            }

            $odc = Odc::find($odp->odc_id);
            if ($odc && $odc->olt_id) {
                $inc = Incident::where('node_type', 'olt')->where('node_id', $odc->olt_id)->where('status', 'open')->first();
                if ($inc) {
                    return $inc;
                }
            }
        }

        return null;
    }

    /**
     * GET /api/admin/complaints/{complaint}
     */
    public function show(Complaint $complaint, Request $request): ComplaintDetailResource
    {
        $user = $request->user();
        if ($user && ! $user->can('complaints.view') && (int) $complaint->created_by_id !== (int) $user->id && $complaint->created_by !== $user->name) {
            abort(403, 'Anda hanya dapat melihat tiket pengaduan yang Anda ajukan sendiri.');
        }

        $complaint->load([
            'customer',
            'createdBy',
            'verifiedBy',
            'assignedTeam',
            'currentAssignment.technician',
            'assignments.technician',
            'evidence',
            'media',
            'logs.actor',
            'attendances.technician',
            'ticketAttendances.user',
            'ticketAttendances.selfieMedia',
            'phase2Requirements',
        ]);

        return new ComplaintDetailResource($complaint);
    }

    /**
     * POST /api/admin/complaints/{complaint}/assign
     */
    public function assign(ComplaintAssignRequest $request, Complaint $complaint): JsonResponse
    {
        $user = $request->user();
        $team = $request->validated('team');
        $technicianId = $request->validated('technician_id');

        if (! $user->can('complaints.assign')) {
            return response()->json([
                'message' => 'Hak akses ditolak: Anda tidak memiliki izin untuk menugaskan tiket pengaduan.',
            ], 403);
        }

        if (! app(\App\Modules\Dispatch\Services\DispatchService::class)->canModifyAssignment($complaint)) {
            return response()->json([
                'message' => 'Penugasan tim tidak dapat diubah karena teknisi sudah dalam perjalanan (OTW), sedang bekerja, atau tiket telah selesai.',
            ], 422);
        }

        try {
            $assignment = ($team || $technicianId)
                ? $this->assignmentService->assignAsSuperadmin($complaint, $team, $technicianId, $request->validated('notes'), $user)
                : $this->assignmentService->assignAsAdmin($complaint, $request->validated('notes'), $user);

            $assignedTeamName = $complaint->fresh()->assignedTeam?->name ?? $assignment->assigned_team ?? 'Tim Teknisi';

            return response()->json([
                'message' => "Tiket berhasil ditugaskan ke {$assignedTeamName}.",
                'assignment' => $assignment->load('technician'),
                'complaint' => new ComplaintDetailResource($complaint->fresh(['currentAssignment.technician', 'teamMembers', 'assignedTeam'])),
            ]);
        } catch (\DomainException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Gagal menugaskan tiket: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * PUT /api/admin/complaints/{complaint}/resolve-remote
     */
    public function resolveRemote(Request $request, Complaint $complaint): JsonResponse
    {
        $data = $request->validate([
            'resolution_category' => 'required|in:cable_broken,ont_faulty,ont_reset,splitter_odp_issue,config_issue,customer_side,billing_resolved,other',
            'notes' => 'nullable|string|max:1000',
        ]);

        $resolved = $this->complaintService->resolveRemote($complaint, $data, $request->user());

        return response()->json([
            'message' => 'Pengaduan berhasil diselesaikan secara remote.',
            'complaint' => new ComplaintDetailResource($resolved->load(['verifiedBy', 'logs.actor'])),
        ]);
    }

    /**
     * PUT /api/admin/complaints/{complaint}/verify-close
     */
    public function verifyClose(ComplaintVerifyRequest $request, Complaint $complaint): JsonResponse
    {
        $closed = $this->complaintService->verifyAndClose($complaint, $request->validated(), $request->user());

        return response()->json([
            'message' => 'Bukti fisik telah diverifikasi dan tiket resmi ditutup.',
            'complaint' => new ComplaintDetailResource($closed->load(['verifiedBy', 'evidence', 'logs.actor'])),
        ]);
    }

    /**
     * PUT /api/admin/complaints/{complaint}/return
     */
    public function returnToTechnician(ComplaintReasonRequest $request, Complaint $complaint): JsonResponse
    {
        $returned = $this->complaintService->returnToTechnician($complaint, $request->validated('reason'), $request->user());

        return response()->json([
            'message' => 'Tiket dikembalikan ke teknisi untuk perbaikan.',
            'complaint' => new ComplaintDetailResource($returned->load(['currentAssignment.technician', 'logs.actor'])),
        ]);
    }

    /**
     * PUT /api/admin/complaints/{complaint}/cancel
     */
    public function cancel(ComplaintReasonRequest $request, Complaint $complaint): JsonResponse
    {
        $cancelled = $this->complaintService->cancel($complaint, $request->validated('reason'), $request->user());

        return response()->json([
            'message' => 'Tiket pengaduan telah dibatalkan.',
            'complaint' => new ComplaintDetailResource($cancelled->load(['logs.actor'])),
        ]);
    }

    /**
     * PUT/POST /api/complaints/{complaint}/reopen
     */
    public function reopen(Request $request, Complaint $complaint): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string|max:500',
            'priority' => 'nullable|in:critical,high,medium,low',
            'complaint_type_id' => 'nullable|exists:complaint_types,id',
        ]);

        try {
            $reopened = $this->complaintService->reopen($complaint, $validated['reason'], $request->user(), $validated);

            return response()->json([
                'success' => true,
                'message' => 'Tiket pengaduan dibuka kembali dan SLA dihitung ulang dari awal.',
                'complaint' => new ComplaintDetailResource($reopened->load(['logs.actor'])),
            ]);
        } catch (\DomainException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * PUT/POST /api/complaints/{complaint}/pause
     */
    public function pause(Request $request, Complaint $complaint): JsonResponse
    {
        $validated = $request->validate([
            'pause_reason_id' => 'required|exists:pause_reasons,id',
            'notes' => 'required|string|max:500',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        $extra = [
            'pause_reason_id' => $validated['pause_reason_id'],
            'pause_lat' => $validated['latitude'] ?? null,
            'pause_lng' => $validated['longitude'] ?? null,
        ];

        $paused = $this->complaintService->pauseForCustomer($complaint, $validated['notes'], $request->user(), $extra);

        return response()->json([
            'success' => true,
            'message' => 'Status diubah ke Menunggu Pelanggan (SLA timer dijeda).',
            'complaint' => new ComplaintDetailResource($paused->load(['logs.actor', 'pauseReason'])),
        ]);
    }

    /**
     * PUT/POST /api/complaints/{complaint}/pending-customer
     */
    public function pendingCustomer(ComplaintReasonRequest $request, Complaint $complaint): JsonResponse
    {
        $pending = $this->complaintService->pauseForCustomer($complaint, $request->validated('reason'), $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Status diubah ke Menunggu Pelanggan (SLA timer dijeda).',
            'complaint' => new ComplaintDetailResource($pending->load(['logs.actor', 'pauseReason'])),
        ]);
    }

    /**
     * PUT/POST /api/complaints/{complaint}/resume
     */
    public function resumeFromPending(Request $request, Complaint $complaint): JsonResponse
    {
        $resumed = $this->complaintService->resumeFromPending($complaint, $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Penanganan tiket dilanjutkan (SLA timer diteruskan).',
            'complaint' => new ComplaintDetailResource($resumed->load(['logs.actor'])),
        ]);
    }
}
