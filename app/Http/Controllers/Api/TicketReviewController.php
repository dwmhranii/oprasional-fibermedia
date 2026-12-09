<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Review\ReviewEvidenceItemRequest;
use App\Models\Complaint;
use App\Models\Task;
use App\Modules\Field\Services\PhaseWorkflowService;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class TicketReviewController extends Controller
{
    public function __construct(protected PhaseWorkflowService $workflowService) {}

    /**
     * Memastikan user memiliki izin tickets.review.
     */
    protected function authorizeReview(Request $request): void
    {
        $user = $request->user();

        // Ensure permission exists in DB and default assign to Admin role
        try {
            $perm = Permission::firstOrCreate(['name' => 'tickets.review', 'guard_name' => 'web']);
            $adminRole = Role::where('name', 'Admin')->first();
            if ($adminRole && ! $adminRole->hasPermissionTo('tickets.review')) {
                $adminRole->givePermissionTo($perm);
            }
        } catch (\Throwable) {
            // Ignored if table not ready or permission caching
        }

        $hasPermission = false;
        try {
            $hasPermission = $user->can('tickets.review') || $user->can('complaints.review');
        } catch (\Throwable) {
            $hasPermission = false;
        }

        if (! $hasPermission) {
            abort(403, 'Anda tidak memiliki izin tickets.review untuk melakukan tindakan peninjauan tiket.');
        }
    }

    /**
     * Resolves task or complaint ticket by type and id.
     */
    protected function resolveTicket(string $type, $id)
    {
        $numericId = is_numeric($id) ? (int) $id : (int) preg_replace('/[^0-9]/', '', (string) $id);
        $finalId = $numericId > 0 ? $numericId : $id;

        return ($type === 'psb' || $type === 'task')
            ? Task::findOrFail($finalId)
            : Complaint::findOrFail($finalId);
    }

    /**
     * Setujui hasil pekerjaan tiket.
     */
    public function approve(Request $request, string $type, $id)
    {
        $this->authorizeReview($request);
        $ticket = $this->resolveTicket($type, $id);

        $request->validate([
            'note' => 'nullable|string|max:1000',
        ]);

        try {
            $this->workflowService->approveReview($ticket, $request->user(), $request->input('note'));

            return response()->json([
                'success' => true,
                'message' => 'Tiket berhasil disetujui.',
                'data' => $ticket->fresh(),
            ]);
        } catch (\DomainException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Setujui / tolak item bukti pekerjaan atau absensi secara individual atau massal oleh Admin.
     */
    public function reviewEvidence(ReviewEvidenceItemRequest $request, string $type, $id)
    {
        $ticket = $this->resolveTicket($type, $id);
        $validated = $request->validated();

        $approvals = $this->workflowService->reviewEvidenceItems(
            $ticket,
            $request->user(),
            $validated['item_keys'],
            $validated['decision'],
            $validated['note'] ?? null
        );

        $message = match ($validated['decision']) {
            'approved' => 'Bukti berhasil disetujui oleh Admin.',
            'rejected' => 'Bukti ditandai ditolak oleh Admin.',
            default => 'Status tinjauan bukti dikembalikan ke menunggu.',
        };

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => [
                'admin_evidence_approvals' => $approvals,
                'ticket' => $ticket->fresh(),
            ],
        ]);
    }

    /**
     * Minta ulang pengerjaan tiket (rework). Tiket kembali ke tim dengan status Dikerjakan.
     */
    public function rework(Request $request, string $type, $id)
    {
        $this->authorizeReview($request);
        $ticket = $this->resolveTicket($type, $id);

        $request->validate([
            'reason' => 'required|string|min:5|max:1000',
        ], [
            'reason.required' => 'Alasan minta ulang pengerjaan tiket wajib diisi.',
            'reason.min' => 'Alasan minta ulang minimal 5 karakter.',
        ]);

        try {
            $this->workflowService->reworkReview($ticket, $request->user(), $request->input('reason'));

            return response()->json([
                'success' => true,
                'message' => 'Tiket dikembalikan ke tim dengan status Dikerjakan untuk pengerjaan ulang.',
                'data' => $ticket->fresh(),
            ]);
        } catch (\DomainException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Tandai tiket bermasalah (flagged).
     */
    public function flag(Request $request, string $type, $id)
    {
        $this->authorizeReview($request);
        $ticket = $this->resolveTicket($type, $id);

        $request->validate([
            'reason' => 'required|string|min:5|max:1000',
        ], [
            'reason.required' => 'Alasan penandaan tiket bermasalah wajib diisi.',
            'reason.min' => 'Alasan penandaan minimal 5 karakter.',
        ]);

        try {
            $this->workflowService->flagReview($ticket, $request->user(), $request->input('reason'));

            return response()->json([
                'success' => true,
                'message' => 'Tiket berhasil ditandai bermasalah.',
                'data' => $ticket->fresh(),
            ]);
        } catch (\DomainException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Bebaskan anggota dari absensi Fase 2 dengan alasan wajib.
     */
    public function waive(Request $request, string $type, $id)
    {
        $this->authorizeReview($request);
        $ticket = $this->resolveTicket($type, $id);

        $request->validate([
            'user_id' => 'required|exists:users,id',
            'reason' => 'required|string|min:5|max:1000',
        ], [
            'reason.required' => 'Alasan pembebasan teknisi wajib diisi.',
            'reason.min' => 'Alasan pembebasan minimal 5 karakter.',
        ]);

        $req = $this->workflowService->waivePhase2Requirement(
            $ticket,
            (int) $request->user_id,
            $request->user(),
            $request->input('reason')
        );

        return response()->json([
            'success' => true,
            'message' => 'Teknisi berhasil dibebaskan dari persyaratan absensi tiket.',
            'data' => $req,
            'is_fully_completed' => $this->workflowService->isPhase2FullyCompleted($ticket),
            'ticket' => $ticket->fresh(),
        ]);
    }

    /**
     * Selesaikan tiket secara resmi oleh Admin setelah divalidasi oleh QA/PIC.
     */
    public function solve(Request $request, string $type, $id)
    {
        $ticket = $this->resolveTicket($type, $id);
        $user = $request->user();

        $canSolve = $user->can('complaints.review') || $user->can('workorders.view') || $user->hasRole(['Admin', 'Admin/CS', 'Superadmin', 'superadmin']);
        if (! $canSolve) {
            abort(403, 'Anda tidak memiliki hak akses untuk menyelesaikan tiket ini.');
        }

        try {
            $this->workflowService->completeTicket($ticket, $user);
            $freshTicket = $ticket->fresh();

            return response()->json([
                'success' => true,
                'message' => $freshTicket->qa_bypassed_timeout
                    ? 'Tiket resmi diselesaikan oleh Admin tanpa approval PIC (batas waktu 15 menit telah terlampaui).'
                    : 'Tiket resmi diselesaikan oleh Admin.',
                'data' => $freshTicket,
            ]);
        } catch (\DomainException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Superadmin Override / Force-Close: Memaksa penyelesaian tiket dalam kondisi darurat (PRD v1.4).
     * Wajib mencantumkan alasan tertulis dan dicatat ke audit log.
     */
    public function forceClose(Request $request, string $type, $id)
    {
        $ticket = $this->resolveTicket($type, $id);
        $user = $request->user();

        $isSuperadmin = $user && ($user->hasRole(['Superadmin', 'Super Admin', 'superadmin']) || $user->can('settings.manage') || $user->can('tickets.override'));
        if (! $isSuperadmin) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya Superadmin yang memiliki wewenang untuk melakukan Force-Close / Override pada tiket ini.',
            ], 403);
        }

        $validated = $request->validate([
            'reason' => 'required|string|min:5|max:1000',
        ], [
            'reason.required' => 'Alasan tertulis wajib diisi untuk melakukan Force-Close / Override.',
            'reason.min' => 'Alasan tertulis minimal 5 karakter.',
        ]);

        try {
            $reason = $validated['reason'];

            // Selesaikan tiket dengan bypass flag $force = true
            $this->workflowService->completeTicket($ticket, $user, true);
            $freshTicket = $ticket->fresh();

            // Catat ke ticket_events
            \Illuminate\Support\Facades\DB::table('ticket_events')->insert([
                'eventable_type' => get_class($ticket),
                'eventable_id' => $ticket->id,
                'actor_id' => $user->id,
                'event' => 'superadmin_override_close',
                'from_status' => (string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status),
                'to_status' => (string) ($freshTicket->status instanceof \BackedEnum ? $freshTicket->status->value : $freshTicket->status),
                'payload' => json_encode([
                    'message' => "Superadmin {$user->name} melakukan Force-Close tiket: {$reason}",
                    'reason' => $reason,
                ]),
                'occurred_at' => now(),
            ]);

            // Catat ke activity / audit log
            activity('superadmin_override_close')
                ->performedOn($ticket)
                ->causedBy($user)
                ->withProperties(['reason' => $reason])
                ->log("Superadmin {$user->name} memaksa penyelesaian (Force-Close) tiket {$freshTicket->ticket_number}: {$reason}");

            return response()->json([
                'success' => true,
                'message' => "Tiket berhasil diselesaikan secara paksa (Superadmin Override) dengan alasan: {$reason}",
                'data' => $freshTicket,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal melakukan Force-Close: ' . $e->getMessage(),
            ], 422);
        }
    }
}
