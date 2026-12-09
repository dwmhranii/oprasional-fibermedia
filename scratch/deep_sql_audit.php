<?php

require_once __DIR__ . '/../vendor/autoload.php';

$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

echo "Running Deep SQL Audit for PostgreSQL compatibility...\n";

$dir = new RecursiveDirectoryIterator(__DIR__ . '/../app');
$iterator = new RecursiveIteratorIterator($dir);

$issues = [];
$mysqlSpecificPatterns = [
    '/\bTIMESTAMPDIFF\b/i' => 'TIMESTAMPDIFF is MySQL-specific. Use EXTRACT(EPOCH FROM (end - start)) or date arithmetic.',
    '/\bDATEDIFF\b/i' => 'DATEDIFF is MySQL-specific. In Postgres use DATE(a) - DATE(b).',
    '/\bTIMEDIFF\b/i' => 'TIMEDIFF is MySQL-specific.',
    '/\bDATE_FORMAT\b/i' => 'DATE_FORMAT is MySQL-specific. Use TO_CHAR.',
    '/\bSTR_TO_DATE\b/i' => 'STR_TO_DATE is MySQL-specific. Use TO_DATE or TO_TIMESTAMP.',
    '/\bUNIX_TIMESTAMP\b/i' => 'UNIX_TIMESTAMP is MySQL-specific. Use EXTRACT(EPOCH FROM ...).',
    '/\bFROM_UNIXTIME\b/i' => 'FROM_UNIXTIME is MySQL-specific. Use TO_TIMESTAMP.',
    '/\bIFNULL\b/i' => 'IFNULL is MySQL-specific. Use COALESCE.',
    '/\bIF\s*\(/i' => 'IF() function in SQL is MySQL-specific. Use CASE WHEN.',
    '/\bFIELD\s*\(/i' => 'FIELD() is MySQL-specific. Use CASE WHEN ... END or array_position.',
    '/\bGROUP_CONCAT\b/i' => 'GROUP_CONCAT is MySQL-specific. Use STRING_AGG.',
    '/\bREGEXP\b/i' => 'REGEXP in MySQL. Postgres uses ~ or SIMILAR TO.',
    '/\bRLIKE\b/i' => 'RLIKE in MySQL. Postgres uses ~.',
    '/\bRAND\s*\(\s*\)/i' => 'RAND() is MySQL-specific. Postgres uses RANDOM().',
    '/\bFIND_IN_SET\b/i' => 'FIND_IN_SET is MySQL-specific.',
    '/\bCONCAT_WS\b/i' => 'CONCAT_WS in MySQL.',
];

foreach ($iterator as $file) {
    if (!$file->isFile() || $file->getExtension() !== 'php') continue;
    $filePath = $file->getPathname();
    $relPath = str_replace('\\', '/', substr($filePath, strlen(realpath(__DIR__ . '/..')) + 1));
    $content = file_get_contents($filePath);

    // Look for DB::raw, selectRaw, whereRaw, havingRaw, orderByRaw, DB::statement, DB::select
    $rawCalls = [];
    if (preg_match_all('/(?:DB::raw|selectRaw|whereRaw|havingRaw|orderByRaw|DB::statement|DB::select|DB::unprepared)\s*\(\s*([\'"])(.*?)\1/s', $content, $m)) {
        foreach ($m[2] as $sqlSnippet) {
            foreach ($mysqlSpecificPatterns as $pattern => $desc) {
                if (preg_match($pattern, $sqlSnippet)) {
                    $issues[] = [
                        'file' => $relPath,
                        'pattern' => $pattern,
                        'snippet' => $sqlSnippet,
                        'desc' => $desc,
                    ];
                }
            }
        }
    }
}

echo "Found " . count($issues) . " potential issues:\n";
foreach ($issues as $issue) {
    echo "- File: {$issue['file']}\n";
    echo "  Desc: {$issue['desc']}\n";
    echo "  Snippet: {$issue['snippet']}\n\n";
}
