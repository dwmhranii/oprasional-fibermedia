<?php

namespace App\Http\Controllers\Superadmin;

use App\Http\Controllers\Controller;
use App\Models\QaTeamMapping;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QaTeamMappingController extends Controller
{
    /**
     * List all QA team mappings grouped by QA user, along with all active teams and QA users.
     */
    public function index(): JsonResponse
    {
        // QA users (users with role 'QA/PIC' or 'qa' or 'QA')
        $qaUsers = User::role(['QA/PIC', 'QA', 'qa', 'Pic', 'PIC'])
            ->select('id', 'name', 'email')
            ->get();

        if ($qaUsers->isEmpty()) {
            // Fallback: any user with role containing 'qa'
            $qaUsers = User::whereHas('roles', function ($q) {
                $q->where('name', 'ilike', '%qa%')->orWhere('name', 'ilike', '%pic%');
            })->select('id', 'name', 'email')->get();
        }

        $teams = Team::where('is_active', true)->select('id', 'name', 'code')->orderBy('name')->get();

        $mappings = QaTeamMapping::with(['qaUser:id,name,email', 'team:id,name,code'])->get();

        $grouped = $qaUsers->map(function ($qa) use ($mappings) {
            $userMappings = $mappings->where('qa_user_id', $qa->id);
            return [
                'qa_user_id' => $qa->id,
                'qa_user_name' => $qa->name,
                'qa_user_email' => $qa->email,
                'mapped_teams' => $userMappings->map(fn ($m) => [
                    'mapping_id' => $m->id,
                    'team_id' => $m->team_id,
                    'team_name' => $m->team?->name,
                ])->values(),
                'monitors_all' => $userMappings->isEmpty(),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => [
                'qa_users' => $qaUsers,
                'teams' => $teams,
                'mappings' => $grouped,
            ],
        ]);
    }

    /**
     * Sync teams assigned to a QA user.
     */
    public function sync(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qa_user_id' => 'required|exists:users,id',
            'team_ids' => 'nullable|array',
            'team_ids.*' => 'exists:teams,id',
        ]);

        $qaUserId = (int) $validated['qa_user_id'];
        $teamIds = $validated['team_ids'] ?? [];

        // Delete existing mappings for this QA user
        QaTeamMapping::where('qa_user_id', $qaUserId)->delete();

        // Insert new mappings
        foreach ($teamIds as $tId) {
            QaTeamMapping::create([
                'qa_user_id' => $qaUserId,
                'team_id' => $tId,
            ]);
        }

        $qaUser = User::find($qaUserId);
        activity('qa_team_mapping_updated')
            ->performedOn($qaUser)
            ->causedBy($request->user())
            ->withProperties(['qa_user_id' => $qaUserId, 'team_ids' => $teamIds])
            ->log("Superadmin {$request->user()?->name} memperbarui pemetaan tim untuk QA {$qaUser?->name}");

        return response()->json([
            'success' => true,
            'message' => "Pemetaan tim untuk QA {$qaUser?->name} berhasil diperbarui.",
        ]);
    }
}
