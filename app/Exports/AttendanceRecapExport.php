<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithTitle;

class AttendanceRecapExport implements FromArray, WithHeadings, WithTitle
{
    protected array $data;

    protected string $month;

    public function __construct(array $recapData)
    {
        $this->data = $recapData['people'] ?? [];
        $this->month = $recapData['month'] ?? date('Y-m');
    }

    public function array(): array
    {
        return array_map(function ($row) {
            return [
                'name' => $row['name'],
                'role' => $row['role'] ?? 'Staf',
                'team' => $row['team_name'] ?? 'Tanpa Tim',
                'effective_work_days' => $row['effective_work_days'] ?? ($row['work_days'] ?? 0),
                'on_time_count' => $row['on_time_count'] ?? ($row['hadir'] ?? 0),
                'late_days_count' => $row['late_days_count'] ?? 0,
                'late_minutes_total' => $row['late_minutes_total'] ?? 0,
                'manual_count' => $row['manual_count'] ?? 0,
                'sakit' => $row['sakit'] ?? 0,
                'izin' => $row['izin'] ?? 0,
                'cuti' => $row['cuti'] ?? 0,
                'alpa' => $row['alpa'] ?? 0,
                'attendance_rate' => ($row['attendance_rate'] ?? 0).'%',
            ];
        }, $this->data);
    }

    public function headings(): array
    {
        return [
            'Nama Karyawan',
            'Role / Jabatan',
            'Tim',
            'Hari Kerja Efektif',
            'Hadir Tepat Waktu (≤08.00)',
            'Terlambat (Hari)',
            'Terlambat (Total Menit)',
            'Absen Manual',
            'Sakit (S)',
            'Izin (I)',
            'Cuti (C)',
            'Alpa (A)',
            'Persentase Kehadiran',
        ];
    }

    public function title(): string
    {
        return 'Rekap Absensi '.$this->month;
    }
}
