<?php

namespace App\Http\Controllers\Admin;

use App\Exports\CustomersExport;
use App\Exports\CustomerTemplateExport;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\CustomerStoreRequest;
use App\Http\Requests\Customer\CustomerUpdateRequest;
use App\Http\Resources\CustomerResource;
use App\Http\Resources\CustomerSecretResource;
use App\Imports\CustomersImport;
use App\Models\Customer;
use App\Models\Package;
use App\Models\Submission;
use App\Utils\IdentifierGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class CustomerController extends Controller
{
    /**
     * Auto-Search Duplikat & Blacklist (PRD Addendum 13 Nov 2026).
     */
    public function checkDuplicate(Request $request): JsonResponse
    {
        $duplicateCheckService = app(\App\Modules\Customer\Services\DuplicateCheckService::class);
        $result = $duplicateCheckService->check(
            $request->all(),
            $request->input('exclude_submission_id')
        );

        return response()->json([
            'success' => true,
            'is_duplicate' => $result['has_duplicate'],
            ...$result,
        ]);
    }

    /**
     * Export customers to Excel (.xlsx) dengan 35 kolom.
     * NIK dan Password hanya disertakan jika pengguna memiliki izin 'customers.view_secret'.
     */
    public function export(Request $request): BinaryFileResponse
    {
        $status = $request->query('status');
        $search = $request->query('search');
        $filename = 'data-pelanggan-fibermedia-'.date('Y-m-d').'.xlsx';

        $user = $request->user();
        $canViewSecrets = $user && $user->can('customers.view_secret');

        return Excel::download(new CustomersExport($status, $search, $canViewSecrets), $filename);
    }

    /**
     * Download sample Excel / CSV template for customer import (35 columns).
     */
    public function importTemplate(Request $request)
    {
        $format = strtolower((string) $request->query('format', 'xlsx'));
        if ($format === 'csv') {
            return Excel::download(new CustomerTemplateExport, 'template-import-pelanggan-35-kolom.csv', \Maatwebsite\Excel\Excel::CSV, [
                'Content-Type' => 'text/csv; charset=UTF-8',
            ]);
        }

        return Excel::download(new CustomerTemplateExport, 'template-import-pelanggan-35-kolom.xlsx');
    }

    /**
     * Import customers from Excel / CSV file with 35 columns, dry-run mode, and error report.
     */
    public function import(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|mimes:xlsx,xls,csv,txt|max:20480',
            'dry_run' => 'nullable|boolean',
        ]);

        $file = $request->file('file');
        $isDryRun = $request->boolean('dry_run');

        // Deteksi delimiter otomatis jika berkas CSV
        $delimiter = ',';
        $ext = strtolower($file->getClientOriginalExtension());
        if ($ext === 'csv' || $ext === 'txt') {
            $handle = @fopen($file->getRealPath(), 'r');
            if ($handle) {
                $firstLine = fgets($handle);
                fclose($handle);
                if ($firstLine) {
                    $delims = [
                        ',' => substr_count($firstLine, ','),
                        ';' => substr_count($firstLine, ';'),
                        "\t" => substr_count($firstLine, "\t"),
                    ];
                    arsort($delims);
                    $delimiter = array_key_first($delims) ?: ',';
                }
            }
        }

        $strictNik = ! $request->boolean('lenient_nik', true);
        $import = new CustomersImport($isDryRun, $delimiter, $strictNik);

        try {
            Excel::import($import, $file);

            $imported = $import->getImportedCount();
            $updated = $import->getUpdatedCount();
            $skipped = $import->getSkippedCount();
            $duplicates = $import->getDuplicateCount();
            $portConflicts = $import->getPortConflictCount();
            $errors = $import->getErrors();

            $msg = $isDryRun ? "Simulasi selesai (Dry-Run): {$imported} pelanggan siap diimpor" : "Impor selesai: {$imported} pelanggan baru ditambahkan";
            if ($updated > 0) {
                $msg .= ", {$updated} diperbarui";
            }
            if ($skipped > 0) {
                $msg .= ", {$skipped} dilewati";
            }
            $msg .= '.';

            return response()->json([
                'success' => true,
                'message' => $msg,
                'data' => [
                    'dry_run' => $isDryRun,
                    'imported' => $imported,
                    'updated' => $updated,
                    'skipped' => $skipped,
                    'duplicates' => $duplicates,
                    'port_conflicts' => $portConflicts,
                    'total_processed' => $imported + $updated + $skipped,
                    'errors' => $errors,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal memproses berkas impor: '.$e->getMessage(),
            ], 422);
        }
    }

    /**
     * Display a listing of customers with 35-column filtering, search, sorting, and pagination.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->ensureSynced();

        $query = Customer::query()->with([
            'servicePackage',
            'odp.odc',
            'bras',
            'installedByTeam',
            'sales',
            'complaints',
        ]);

        // Filter: Status
        if ($request->filled('status') && $request->input('status') !== 'all') {
            if ($request->input('status') === 'terminated') {
                $query->whereIn('status', ['terminated', 'held']);
            } else {
                $query->where('status', $request->input('status'));
            }
        }

        // Filter: Wilayah
        if ($request->filled('wilayah') && $request->input('wilayah') !== 'all') {
            $query->where('wilayah', $request->input('wilayah'));
        }

        // Filter: Paket
        if ($request->filled('package_id')) {
            $query->where('package_id', $request->input('package_id'));
        }

        // Filter: ODP
        if ($request->filled('odp_id')) {
            $query->where('odp_id', $request->input('odp_id'));
        }

        // Filter: Tipe Layanan
        if ($request->filled('service_type')) {
            $query->where('service_type', $request->input('service_type'));
        }

        // Filter: Sales
        if ($request->filled('sales_id')) {
            $query->where('sales_id', $request->input('sales_id'));
        }

        // Filter: Tim Pemasang / Teknisi
        if ($request->filled('installed_by_team_id')) {
            $query->where('installed_by_team_id', $request->input('installed_by_team_id'));
        }

        // Filter: Hutang > 0
        if ($request->boolean('has_debt') || $request->input('debt_gt_zero') === 'true' || $request->input('debt_gt_zero') === '1') {
            $query->where('debt', '>', 0);
        }

        // Filter: Rentang Expired Date
        if ($request->filled('expires_from')) {
            $query->whereDate('expires_at', '>=', $request->input('expires_from'));
        }
        if ($request->filled('expires_to')) {
            $query->whereDate('expires_at', '<=', $request->input('expires_to'));
        }

        // Pencarian trigram / fuzzy (nama, ID, telepon, username, ODP) - Kompatibel MySQL & PostgreSQL
        if ($request->filled('search')) {
            $s = trim((string) $request->input('search'));
            $isPgsql = DB::connection()->getDriverName() === 'pgsql';
            $likeOp = $isPgsql ? 'ilike' : 'like';

            $query->where(function ($q) use ($s, $likeOp) {
                $q->where('customer_code', $likeOp, "%{$s}%")
                    ->orWhere('name', $likeOp, "%{$s}%")
                    ->orWhere('phone', $likeOp, "%{$s}%")
                    ->orWhere('phone_normalized', $likeOp, "%{$s}%")
                    ->orWhere('username', $likeOp, "%{$s}%")
                    ->orWhere('address', $likeOp, "%{$s}%")
                    ->orWhereHas('odp', function ($oq) use ($s, $likeOp) {
                        $oq->where('code', $likeOp, "%{$s}%")
                            ->orWhere('name', $likeOp, "%{$s}%");
                    });
            });
        }

        // Sorting
        $sortBy = $request->input('sort_by', 'id');
        $sortDir = strtolower($request->input('sort_dir', 'desc')) === 'asc' ? 'asc' : 'desc';
        $allowedSort = [
            'id', 'customer_code', 'name', 'status', 'expires_at', 'subscribed_at',
            'monthly_price', 'debt', 'service_type', 'wilayah', 'created_at',
        ];
        if (in_array($sortBy, $allowedSort)) {
            $query->orderBy($sortBy, $sortDir);
        } else {
            $query->orderBy('id', 'desc');
        }

        $perPage = (int) $request->input('per_page', 15);
        $customers = $query->paginate($perPage);

        return CustomerResource::collection($customers);
    }

    /**
     * Ambil seluruh data titik koordinat pelanggan untuk peta sebaran operasional.
     */
    public function mapPoints(Request $request): JsonResponse
    {
        $this->ensureSynced();

        $query = Customer::query()
            ->select([
                'id',
                'customer_code',
                'name',
                'phone',
                'address',
                'latitude',
                'longitude',
                'status',
                'package',
                'odp_code',
                'odp_port',
                'wilayah',
                'debt',
            ])
            ->whereNotNull('latitude')
            ->where('latitude', '<>', 0)
            ->whereNotNull('longitude')
            ->where('longitude', '<>', 0)
            ->whereBetween('latitude', [-9.0, -6.5])
            ->whereBetween('longitude', [110.5, 115.5]);

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        if ($request->filled('wilayah') && $request->wilayah !== 'all') {
            $query->where('wilayah', $request->wilayah);
        }

        if ($request->filled('service_type') && $request->service_type !== 'all') {
            $query->where('service_type', $request->service_type);
        }

        if ($request->filled('package_id') && $request->package_id !== 'all') {
            $query->where('package_id', $request->package_id);
        }

        if ($request->filled('odp_id') && $request->odp_id !== 'all') {
            $query->where('odp_id', $request->odp_id);
        }

        if ($request->filled('installed_by_team_id') && $request->installed_by_team_id !== 'all') {
            $query->where('installed_by_team_id', $request->installed_by_team_id);
        }

        if ($request->filled('sales_id') && $request->sales_id !== 'all') {
            $query->where('sales_id', $request->sales_id);
        }

        if ($request->input('has_debt') === 'true') {
            $query->where('debt', '>', 0);
        }

        if ($request->filled('search')) {
            $s = trim($request->search);
            $query->where(function ($q) use ($s) {
                $q->where('name', 'ILIKE', "%{$s}%")
                    ->orWhere('customer_code', 'ILIKE', "%{$s}%")
                    ->orWhere('phone', 'ILIKE', "%{$s}%")
                    ->orWhere('address', 'ILIKE', "%{$s}%");
            });
        }

        $customers = $query->orderBy('id', 'asc')->get();

        return response()->json([
            'success' => true,
            'total' => $customers->count(),
            'data' => $customers,
        ]);
    }

    /**
     * Store a newly created customer with full 35 columns validation.
     */
    public function store(CustomerStoreRequest $request): JsonResponse
    {
        $validated = $request->validated();

        // Buat ID Pelanggan otomatis (IdentifierGenerator)
        $customerCode = IdentifierGenerator::generateCustomerCode(null, now());
        while (Customer::where('customer_code', $customerCode)->exists()) {
            $customerCode = 'FM-'.date('Ymd').'-'.strtoupper(substr(uniqid(), -4));
        }
        $validated['customer_code'] = $customerCode;

        // Auto-fill harga jika paket dipilih dan harga belum diisi
        if (! empty($validated['package_id']) && empty($validated['monthly_price'])) {
            $package = Package::find($validated['package_id']);
            if ($package) {
                $validated['monthly_price'] = (float) $package->price;
                $validated['package'] = $package->name;
            }
        }

        $customer = Customer::create($validated);

        activity('customer')
            ->performedOn($customer)
            ->causedBy($request->user())
            ->withProperties(['customer_code' => $customer->customer_code, 'name' => $customer->name])
            ->log("Pelanggan baru {$customer->customer_code} ({$customer->name}) berhasil ditambahkan.");

        return (new CustomerResource($customer))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified customer detail.
     */
    public function show(Customer $customer): CustomerResource
    {
        $customer->load([
            'servicePackage',
            'odp.odc',
            'bras',
            'installedByTeam',
            'sales',
            'complaints',
            'submission.user',
            'submission.provisioning.tasks.teknisi',
            'submission.provisioning.tasks.assignments.evidence',
        ]);

        return new CustomerResource($customer);
    }

    /**
     * Endpoint terpisah untuk melihat NIK mentah dan password pelanggan.
     * Wajib memiliki izin 'customers.view_secret'.
     * Setiap akses dicatat di Spatie Activitylog.
     */
    public function showSecrets(Request $request, Customer $customer): CustomerSecretResource
    {
        $user = $request->user();
        if (! $user || ! $user->can('customers.view_secret')) {
            abort(403, 'Anda tidak memiliki izin (customers.view_secret) untuk melihat data sensitif pelanggan.');
        }

        activity('customer_security')
            ->performedOn($customer)
            ->causedBy($user)
            ->withProperties([
                'customer_id' => $customer->id,
                'customer_code' => $customer->customer_code,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ])
            ->log("Pengguna {$user->name} membuka kredensial rahasia (NIK/Password) pelanggan {$customer->customer_code}");

        return new CustomerSecretResource($customer);
    }

    /**
     * Update customer status (active, suspended, terminated).
     */
    public function updateStatus(Request $request, Customer $customer): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|string|in:active,suspended,inactive,terminated',
            'notes' => 'nullable|string|max:500',
        ]);

        $oldStatus = $customer->status;
        $targetStatus = $validated['status'];

        if ($targetStatus === 'terminated' && $customer->odp_id && $customer->odp_port) {
            // PRD v1.2: Port ODP ditahan 30 hari kalender setelah pelanggan terminated
            $targetStatus = 'held';

            \App\Models\OdpPortHistory::create([
                'odp_id' => $customer->odp_id,
                'port_number' => (int) $customer->odp_port,
                'customer_id' => $customer->id,
                'action' => 'held',
                'held_until' => now()->addDays(30),
                'notes' => 'Port ODP ditahan selama 30 hari kalender setelah pelanggan berhenti berlangganan (terminated).',
                'created_by_id' => $request->user()?->id,
            ]);
        }

        $customer->update([
            'status' => $targetStatus,
        ]);

        activity('customer')
            ->performedOn($customer)
            ->causedBy($request->user())
            ->withProperties(['old_status' => $oldStatus, 'new_status' => $validated['status'], 'notes' => $validated['notes'] ?? null])
            ->log("Status pelanggan {$customer->customer_code} diubah menjadi {$validated['status']}");

        return response()->json([
            'success' => true,
            'message' => "Status pelanggan berhasil diubah menjadi {$validated['status']}.",
            'data' => new CustomerResource($customer),
        ]);
    }

    /**
     * Update customer details. ID Pelanggan tidak dapat diubah.
     */
    public function update(CustomerUpdateRequest $request, Customer $customer): JsonResponse
    {
        $validated = $request->validated();

        // Pastikan customer_code tidak dapat diubah
        unset($validated['customer_code']);

        // Jika package_id berubah dan monthly_price kosong, ambil dari harga paket bawaan
        if (! empty($validated['package_id']) && ! isset($validated['monthly_price'])) {
            $package = Package::find($validated['package_id']);
            if ($package) {
                $validated['package'] = $package->name;
            }
        }

        $customer->update($validated);

        activity('customer')
            ->performedOn($customer)
            ->causedBy($request->user())
            ->withProperties(['customer_code' => $customer->customer_code, 'name' => $customer->name])
            ->log("Data pelanggan {$customer->customer_code} diperbarui.");

        return response()->json([
            'success' => true,
            'message' => 'Data pelanggan berhasil diperbarui.',
            'data' => new CustomerResource($customer),
        ]);
    }

    /**
     * Delete the customer record (Superadmin only).
     */
    public function destroy(Request $request, Customer $customer): JsonResponse
    {
        if (! $request->user()?->can('customers.delete')) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya Superadmin yang memiliki izin untuk menghapus data pelanggan.',
            ], 403);
        }

        // Disassociate related submission if any
        Submission::where('customer_id', $customer->id)
            ->update(['customer_id' => null, 'customer_code' => null]);

        activity('customer')
            ->performedOn($customer)
            ->causedBy($request->user())
            ->withProperties(['customer_code' => $customer->customer_code, 'name' => $customer->name])
            ->log("Customer {$customer->customer_code} deleted by {$request->user()->name}");

        $customer->delete();

        return response()->json([
            'success' => true,
            'message' => 'Data pelanggan berhasil dihapus.',
        ]);
    }

    /**
     * Get summary metrics for customers.
     */
    public function stats(): JsonResponse
    {
        $this->ensureSynced();

        $total = Customer::count();
        $active = Customer::where('status', 'active')->count();
        $suspended = Customer::where('status', 'suspended')->count();
        $terminated = Customer::whereIn('status', ['terminated', 'held'])->count();

        return response()->json([
            'success' => true,
            'data' => [
                'total' => $total,
                'active' => $active,
                'suspended' => $suspended,
                'terminated' => $terminated,
            ],
        ]);
    }

    /**
     * Automatically ensure any completed/approved submissions are populated into customers table.
     */
    private function ensureSynced(): void
    {
        $submissions = Submission::whereIn('status', ['completed', 'provisioned', 'approved'])
            ->whereNull('customer_id')
            ->get();

        foreach ($submissions as $submission) {
            $customerCode = $submission->customer_code
                ?? IdentifierGenerator::generateCustomerCode($submission->id, $submission->created_at);

            $customer = Customer::firstOrCreate([
                'customer_code' => $customerCode,
            ], [
                'name' => $submission->customer_name,
                'address' => $submission->address,
                'phone' => $submission->phone,
                'package' => $submission->package_name,
                'status' => 'active',
            ]);

            $submission->update([
                'customer_id' => $customer->id,
                'customer_code' => $customer->customer_code,
            ]);
        }
    }
}
