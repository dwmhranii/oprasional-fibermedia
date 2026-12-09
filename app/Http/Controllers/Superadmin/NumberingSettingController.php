<?php

namespace App\Http\Controllers\Superadmin;

use App\Http\Controllers\Controller;
use App\Models\NumberingSetting;
use App\Services\NumberingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NumberingSettingController extends Controller
{
    protected NumberingService $numberingService;

    public function __construct(NumberingService $numberingService)
    {
        $this->numberingService = $numberingService;
    }

    /**
     * List all numbering settings.
     */
    public function index(): JsonResponse
    {
        $settings = NumberingSetting::orderBy('id')->get();

        return response()->json([
            'success' => true,
            'data' => $settings,
        ]);
    }

    /**
     * Update a specific numbering setting.
     */
    public function update(Request $request, string $type): JsonResponse
    {
        $validated = $request->validate([
            'prefix' => 'required|string|max:20',
            'date_format' => 'required|string|in:YYYYMMDD,YYYYMM,YYYY,none',
            'delimiter' => 'required|string|max:5',
            'sequence_length' => 'required|integer|between:3,8',
            'reset_cycle' => 'required|string|in:daily,monthly,never',
        ]);

        $setting = NumberingSetting::where('type', $type)->firstOrFail();
        $setting->update($validated);

        activity('numbering_setting_updated')
            ->performedOn($setting)
            ->causedBy($request->user())
            ->withProperties(['old' => $setting->getOriginal(), 'new' => $validated])
            ->log("Superadmin {$request->user()?->name} memperbarui format penomoran {$setting->label}");

        return response()->json([
            'success' => true,
            'message' => "Format penomoran {$setting->label} berhasil diperbarui.",
            'data' => $setting,
        ]);
    }

    /**
     * Live preview for numbering format.
     */
    public function preview(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'prefix' => 'nullable|string|max:20',
            'date_format' => 'required|string|in:YYYYMMDD,YYYYMM,YYYY,none',
            'delimiter' => 'nullable|string|max:5',
            'sequence_length' => 'required|integer|between:3,8',
        ]);

        $preview = $this->numberingService->preview(
            $validated['prefix'] ?? '',
            $validated['date_format'],
            $validated['delimiter'] ?? '-',
            (int) $validated['sequence_length'],
            1
        );

        return response()->json([
            'success' => true,
            'data' => [
                'preview' => $preview,
            ],
        ]);
    }
}
