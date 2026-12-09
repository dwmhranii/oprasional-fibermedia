<?php

$dir = new RecursiveDirectoryIterator(__DIR__ . '/../app');
$iterator = new RecursiveIteratorIterator($dir);

$hardcodedLike = [];

foreach ($iterator as $file) {
    if (!$file->isFile() || $file->getExtension() !== 'php') continue;
    $filePath = $file->getPathname();
    $relPath = str_replace('\\', '/', substr($filePath, strlen(realpath(__DIR__ . '/..')) + 1));
    $content = file_get_contents($filePath);

    if (preg_match_all('/->(?:where|orWhere)\s*\(\s*[\'"][^\'"]+[\'"]\s*,\s*[\'"](?:like|not like)[\'"]/i', $content, $m, PREG_OFFSET_CAPTURE)) {
        foreach ($m[0] as $match) {
            $lineNum = substr_count(substr($content, 0, $match[1]), "\n") + 1;
            $hardcodedLike[] = [
                'file' => $relPath,
                'line' => $lineNum,
                'snippet' => $match[0]
            ];
        }
    }
}

echo "Found " . count($hardcodedLike) . " occurrences of hardcoded 'like':\n";
foreach ($hardcodedLike as $h) {
    echo "{$h['file']}:{$h['line']} -> {$h['snippet']}\n";
}
