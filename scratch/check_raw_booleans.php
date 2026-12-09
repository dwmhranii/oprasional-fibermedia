<?php

$dir = new RecursiveDirectoryIterator(__DIR__ . '/../app');
$iterator = new RecursiveIteratorIterator($dir);

$booleanCols = [
    'is_active', 'is_approved', 'is_mass', 'is_mass_outage', 'is_sla_breached',
    'is_online', 'is_manual', 'is_suspicious', 'is_anomaly', 'is_backbone',
    'route_drawn', 'needs_review', 'wifi_incident_active', 'is_popular',
    'has_port_conflict', 'qa_bypassed_timeout', 'is_manual_assignment',
    'is_within_radius', 'requires_photo', 'incident_auto_create', 'is_read_only'
];

$found = [];

foreach ($iterator as $file) {
    if (!$file->isFile() || $file->getExtension() !== 'php') continue;
    $filePath = $file->getPathname();
    $relPath = str_replace('\\', '/', substr($filePath, strlen(realpath(__DIR__ . '/..')) + 1));
    $content = file_get_contents($filePath);

    foreach ($booleanCols as $col) {
        if (preg_match_all("/\b{$col}\s*(=|!=|<>)\s*(?:1|0)\b/i", $content, $m, PREG_OFFSET_CAPTURE)) {
            foreach ($m[0] as $match) {
                // Find line number
                $lineNum = substr_count(substr($content, 0, $match[1]), "\n") + 1;
                $found[] = [
                    'file' => $relPath,
                    'line' => $lineNum,
                    'col' => $col,
                    'snippet' => $match[0]
                ];
            }
        }
    }
}

echo "Found " . count($found) . " potential raw boolean literals:\n";
foreach ($found as $f) {
    echo "{$f['file']}:{$f['line']} -> {$f['snippet']}\n";
}
