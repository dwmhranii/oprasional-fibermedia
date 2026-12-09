<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SequenceCounter extends Model
{
    use HasFactory;

    protected $fillable = [
        'type',
        'period_key',
        'last_number',
    ];

    protected $casts = [
        'last_number' => 'integer',
    ];
}
