<?php

namespace App\Http\Controllers\Teknisi;

use App\Enums\ComplaintStatus;
use App\Enums\SubmissionStatus;
use App\Enums\TaskStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ComplaintDetailResource;
use App\Http\Resources\TaskResource;
use App\Models\Complaint;
use App\Models\ComplaintLog;
use App\Models\Task;
use App\Services\WorkOrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkOrderController extends Controller
{
    public function __construct(
        private WorkOrderService $workOrderService
    ) {}

    /**
     * GET /api/teknisi/work-orders
     * Feed terpadu seluruh tugas lapangan teknisi (PSB + Gangguan)
     */
    public function index(Request $request): JsonResponse
    {
        $filters = [
            'type' => $request->query('type', 'all'),     // all | psb | complaint
            'tab' => $request->query('tab', $request->query('status', 'all')),
            'status' => $request->query('status', 'all'),
            'search' => $request->query('search'),
            'team' => $request->query('team'),
            'date' => $request->query('date'),
        ];

        $workOrders = $this->workOrderService->getTechnicianWorkOrders($request->user(), $filters);
        $counts = $this->workOrderService->getWorkOrderCounts($request->user(), [
            'type' => $filters['type'],
            'search' => $filters['search'],
            'team' => $filters['team'],
            'date' => $filters['date'],
        ]);

        return response()->json([
            'success' => true,
            'data' => $workOrders,
            'items' => $workOrders,
            'total' => $workOrders->count(),
            'counts' => $counts,
        ]);
    }

    /**
     * GET /api/teknisi/work-orders/{id}
     * Ambil detail spesifik dari Work Order (misal: "WO-CMP-12", "WO-TSK-4", "2", atau nomor tiket)
     */
    public function show(Request $request, string $id): JsonResponse
    {
        if (str_starts_with($id, 'WO-CMP-')) {
            $complaintId = (int) str_replace('WO-CMP-', '', $id);
            $complaint = Complaint::with(['customer', 'attendances.technician', 'currentAssignment.technician', 'evidence'])->findOrFail($complaintId);

            return response()->json([
                'success' => true,
                'type' => 'complaint',
                'data' => new ComplaintDetailResource($complaint),
            ]);
        }

        if (str_starts_with($id, 'WO-TSK-')) {
            $taskId = (int) str_replace('WO-TSK-', '', $id);
            $task = Task::with(['provisioning.submission', 'assignments.user', 'assignments.evidence', 'teknisi'])->findOrFail($taskId);

            return response()->json([
                'success' => true,
                'type' => 'psb',
                'data' => new TaskResource($task),
            ]);
        }

        // 1. Dukung ID numerik langsung (misal: /work-orders/2)
        if (is_numeric($id)) {
            $task = Task::with(['provisioning.submission', 'assignments.user', 'assignments.evidence', 'teknisi'])->find((int) $id);
            if ($task) {
                return response()->json([
                    'success' => true,
                    'type' => 'psb',
                    'data' => new TaskResource($task),
                ]);
            }

            $complaint = Complaint::with(['customer', 'attendances.technician', 'currentAssignment.technician', 'evidence'])->find((int) $id);
            if ($complaint) {
                return response()->json([
                    'success' => true,
                    'type' => 'complaint',
                    'data' => new ComplaintDetailResource($complaint),
                ]);
            }
        }

        // 2. Dukung pencarian menurut Nomor Tiket / Nomor Task
        $task = Task::with(['provisioning.submission', 'assignments.user', 'assignments.evidence', 'teknisi'])->where('task_number', $id)->first();
        if ($task) {
            return response()->json([
                'success' => true,
                'type' => 'psb',
                'data' => new TaskResource($task),
            ]);
        }

        $complaint = Complaint::with(['customer', 'attendances.technician', 'currentAssignment.technician', 'evidence'])->where('ticket_number', $id)->first();
        if ($complaint) {
            return response()->json([
                'success' => true,
                'type' => 'complaint',
                'data' => new ComplaintDetailResource($complaint),
            ]);
        }

        return response()->json(['message' => 'Format ID Work Order tidak valid atau data tidak ditemukan.'], 404);
    }

    /**
     * POST /api/work-orders/{id}/accept
     * Alur Terima Tiket oleh Teknisi untuk seluruh jenis Work Order (PSB + Pengaduan)
     */
    public function accept(Request $request, string $id): JsonResponse
    {
        $user = $request->user();

        if (str_starts_with($id, 'WO-CMP-') || is_numeric($id)) {
            $complaintId = is_numeric($id) ? (int) $id : (int) str_replace('WO-CMP-', '', $id);
            $complaint = Complaint::findOrFail($complaintId);

            if ($complaint->status === ComplaintStatus::ASSIGNED || $complaint->status === ComplaintStatus::OPEN) {
                $complaint->update(['status' => ComplaintStatus::IN_PROGRESS]);

                if ($complaint->currentAssignment) {
                    $complaint->currentAssignment->update([
                        'status' => 'in_progress',
                        'started_at' => now(),
                    ]);
                }

                ComplaintLog::create([
                    'complaint_id' => $complaint->id,
                    'from_status' => ComplaintStatus::ASSIGNED->value,
                    'to_status' => ComplaintStatus::IN_PROGRESS->value,
                    'action' => 'accepted',
                    'notes' => 'Tiket pengaduan diterima oleh teknisi di PWA.',
                    'actor_id' => $user?->id,
                ]);

                return response()->json([
                    'success' => true,
                    'message' => 'Tiket pengaduan berhasil diterima.',
                    'data' => [
                        'id' => $complaint->id,
                        'status' => ComplaintStatus::IN_PROGRESS->value,
                    ],
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => "Tiket sudah berstatus {$complaint->status->value}.",
                'data' => [
                    'id' => $complaint->id,
                    'status' => $complaint->status->value,
                ],
            ]);
        }

        if (str_starts_with($id, 'WO-TSK-')) {
            $taskId = (int) str_replace('WO-TSK-', '', $id);
            $task = Task::findOrFail($taskId);

            $task->update([
                'status' => TaskStatus::IN_PROGRESS,
                'started_at' => $task->started_at ?? now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Tugas PSB berhasil diterima.',
                'data' => [
                    'id' => $task->id,
                    'status' => TaskStatus::IN_PROGRESS->value,
                ],
            ]);
        }

        return response()->json(['message' => 'Format ID Work Order tidak valid.'], 400);
    }

    /**
     * POST /api/work-orders/{id}/status
     * Pembaruan status operasional lapangan oleh teknisi (on_the_way, arrived, in_progress, dll)
     */
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $user = $request->user();
        $status = (string) $request->input('status', 'in_progress');

        // 1. Resolve Target Entity: Task (PSB) atau Complaint (Gangguan)
        $task = null;
        $complaint = null;

        if (str_starts_with($id, 'WO-TSK-')) {
            $task = Task::findOrFail((int) str_replace('WO-TSK-', '', $id));
        } elseif (str_starts_with($id, 'WO-CMP-')) {
            $complaint = Complaint::findOrFail((int) str_replace('WO-CMP-', '', $id));
        } elseif (is_numeric($id)) {
            $task = Task::find((int) $id);
            if (! $task) {
                $complaint = Complaint::findOrFail((int) $id);
            }
        } else {
            $task = Task::where('task_number', $id)->first();
            if (! $task) {
                $complaint = Complaint::where('ticket_number', $id)->first();
            }
        }

        if (! $task && ! $complaint) {
            return response()->json(['message' => 'Work Order tidak ditemukan.'], 404);
        }

        // 2. Handle Task (PSB)
        if ($task) {
            $updates = [];

            switch ($status) {
                case 'on_the_way':
                    $updates['status'] = TaskStatus::ON_THE_WAY;
                    $updates['departed_at'] = $task->departed_at ?? now();
                    break;
                case 'arrived':
                    $updates['status'] = TaskStatus::IN_PROGRESS;
                    $updates['arrived_at'] = $task->arrived_at ?? now();
                    $updates['started_at'] = $task->started_at ?? now();
                    break;
                case 'in_progress':
                    $updates['status'] = TaskStatus::IN_PROGRESS;
                    $updates['started_at'] = $task->started_at ?? now();
                    break;
                case 'phase1_completed':
                case 'phase_1_submitted':
                    $updates['status'] = TaskStatus::PHASE_1_SUBMITTED;
                    $updates['phase_1_submitted_at'] = $task->phase_1_submitted_at ?? now();
                    break;
                case 'completed':
                    $updates['status'] = TaskStatus::COMPLETED;
                    $updates['completed_at'] = $task->completed_at ?? now();
                    break;
                default:
                    $updates['status'] = TaskStatus::IN_PROGRESS;
                    break;
            }

            $task->update($updates);

            if ($status === 'completed' && $task->provisioning) {
                $task->provisioning->update([
                    'completed_at' => $task->provisioning->completed_at ?? now(),
                ]);
                if ($task->provisioning->submission) {
                    $task->provisioning->submission->update([
                        'status' => SubmissionStatus::COMPLETED,
                    ]);
                }
            }

            if ($user) {
                TaskAssignment::where('task_id', $task->id)
                    ->where('user_id', $user->id)
                    ->update([
                        'started_at' => now(),
                    ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Status work order PSB berhasil diperbarui.',
                'data' => [
                    'id' => $task->id,
                    'status' => $task->status?->value ?? $task->status,
                ],
            ]);
        }

        // 3. Handle Complaint (Gangguan)
        $targetStatus = match ($status) {
            'phase1_completed' => ComplaintStatus::PHASE_1_COMPLETED,
            default => ComplaintStatus::IN_PROGRESS,
        };

        $oldStatus = $complaint->status?->value ?? 'assigned';
        $complaint->update(['status' => $targetStatus]);

        if ($complaint->currentAssignment) {
            $complaint->currentAssignment->update([
                'status' => 'in_progress',
                'started_at' => $complaint->currentAssignment->started_at ?? now(),
            ]);
        }

        ComplaintLog::create([
            'complaint_id' => $complaint->id,
            'from_status' => $oldStatus,
            'to_status' => $targetStatus->value,
            'action' => $status,
            'notes' => $request->input('notes', "Status diperbarui oleh {$user?->name} ({$status})"),
            'actor_id' => $user?->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Status work order berhasil diperbarui.',
            'data' => [
                'id' => $complaint->id,
                'status' => $status,
            ],
        ]);
    }
}
