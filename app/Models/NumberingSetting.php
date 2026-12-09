<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NumberingSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'type',
        'label',
        'prefix',
        'date_format',
        'delimiter',
        'sequence_length',
        'reset_cycle',
    ];

    protected $casts = [
        'sequence_length' => 'integer',
    ];
}
