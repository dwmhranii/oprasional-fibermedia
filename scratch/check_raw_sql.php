<?php

$dir = new RecursiveDirectoryIterator(__DIR__ . '/../app');
$iterator = new RecursiveIteratorIterator($dir);
$matches = [];
$patterns = [
    'DB::raw',
    'selectRaw',
    'whereRaw',
    'orderByRaw',
    'havingRaw',
    'DATE_FORMAT',
    'DATEDIFF',
    'TIMEDIFF',
    'FIELD(',
    'IFNULL',
    'UNIX_TIMESTAMP',
    'RAND()',
    'LIKE',
    'GROUP BY'
];

foreach ($iterator as $file) {
    if ($file->isFile() && $file->getExtension() === 'php') {
        $content = file_get_contents($file->getPathname());
        $relPath = str_replace('\\', '/', substr($file->getPathname(), strlen(realpath(__DIR__ . '/..')) + 1));
        
        $lines = explode("\n", $content);
        foreach ($lines as $lineNum => $line) {
            foreach ($patterns as $pattern) {
                if (stripos($line, $pattern) !== false) {
                    // Check if it's not a standard php if or comment
                    if ($pattern === 'IF(' && !preg_match('/(?:DB::raw|selectRaw|whereRaw|orderByRaw).*\bIF\s*\(/i', $line)) {
                        continue;
                    }
                    $matches[] = [
                        'file' => $relPath,
                        'line' => $lineNum + 1,
                        'pattern' => $pattern,
                        'content' => trim($line)
                    ];
                }
            }
        }
    }
}

file_put_contents(__DIR__ . '/raw_sql_scan.json', json_encode($matches, JSON_PRETTY_PRINT));
echo "Scan complete. Found " . count($matches) . " matches.\n";
