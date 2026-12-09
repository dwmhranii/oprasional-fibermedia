<?php

$files = [
    'full_face' => 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578770389_fef33723.jpg',
    'tilted_up' => 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578772821_108e03fa.jpg',
];

$isSkin = function (int $r, int $g, int $b): array {
    if ($r < 45 || $g < 30 || $b < 18) return [false, 'dark'];
    if ($r <= $g || $r <= $b) return [false, 'r<=g/b'];
    if ($r - $g < 6) return [false, 'r-g<6'];
    $t = $r + $g + $b;
    if ($t === 0) return [false, 'zero'];
    $nr = $r / $t;
    $ng = $g / $t;
    $nb = $b / $t;
    if ($nr < 0.33 || $nr > 0.58) return [false, "nr=$nr"];
    if ($ng < 0.24 || $ng > 0.40) return [false, "ng=$ng"];
    if ($nb < 0.10 || $nb > 0.34) return [false, "nb=$nb"];
    $cb = -0.168736 * $r - 0.331264 * $g + 0.5 * $b + 128;
    $cr = 0.5 * $r - 0.418688 * $g - 0.081312 * $b + 128;
    if ($cr < 130 || $cr > 178) return [false, sprintf('cr=%.1f', $cr)];
    if ($cb < 74 || $cb > 133) return [false, sprintf('cb=%.1f', $cb)];
    if ($cb > $cr - 6) return [false, sprintf('cb>cr-6 (%.1f vs %.1f)', $cb, $cr)];
    return [true, 'ok'];
};

foreach ($files as $name => $path) {
    $img = imagecreatefromjpeg($path);
    $iw = imagesx($img);
    $ih = imagesy($img);
    echo "=== $name ($iw x $ih) ===\n";
    $vx1 = (int) ($iw * 0.308);
    $vx2 = (int) ($iw * 0.692);
    $vy1 = (int) ($ih * 0.293);
    $vy2 = (int) ($ih * 0.789);
    $vw = $vx2 - $vx1;
    $vh = $vy2 - $vy1;

    $W = 160;
    $H = 120;
    $crop = imagecreatetruecolor($W, $H);
    imagecopyresampled($crop, $img, 0, 0, $vx1, $vy1, $W, $H, $vw, $vh);

    $centerSampled = 0;
    $centerSkin = 0;
    $sumL = 0;
    $sumL2 = 0;
    $leftSkin = 0; $leftCount = 0;
    $rightSkin = 0; $rightCount = 0;

    for ($y = 19; $y < 101; $y += 2) {
        for ($x = 35; $x < 125; $x += 2) {
            $rgb = imagecolorat($crop, $x, $y);
            $r = ($rgb >> 16) & 0xFF;
            $g = ($rgb >> 8) & 0xFF;
            $b = $rgb & 0xFF;
            $lum = 0.299 * $r + 0.587 * $g + 0.114 * $b;
            $sumL += $lum;
            $sumL2 += $lum * $lum;
            $centerSampled++;
            [$ok] = $isSkin($r, $g, $b);
            if ($ok) $centerSkin++;

            if ($y >= 57 && $y <= 84) {
                if ($x >= 40 && $x <= 72) { $leftCount++; if ($ok) $leftSkin++; }
                if ($x >= 88 && $x <= 120) { $rightCount++; if ($ok) $rightSkin++; }
            }
        }
    }

    $meanL = $sumL / $centerSampled;
    $stdDevL = sqrt(max(0, $sumL2 / $centerSampled - $meanL * $meanL));
    $csr = $centerSkin / $centerSampled;

    $corners = [[2, 26, 2, 24], [132, 156, 2, 24], [2, 26, 94, 116], [132, 156, 94, 116]];
    $cs = 0;
    $ck = 0;
    foreach ($corners as $c) {
        for ($cy = $c[2]; $cy < $c[3]; $cy += 2) {
            for ($cx = $c[0]; $cx < $c[1]; $cx += 2) {
                $rgb = imagecolorat($crop, $cx, $cy);
                $r = ($rgb >> 16) & 0xFF;
                $g = ($rgb >> 8) & 0xFF;
                $b = $rgb & 0xFF;
                $cs++;
                [$ok] = $isSkin($r, $g, $b);
                if ($ok) $ck++;
            }
        }
    }

    echo sprintf(
        "meanL=%.1f stdDevL=%.1f centerSkin=%.3f cornerSkin=%.3f leftSkin=%.3f rightSkin=%.3f\n",
        $meanL,
        $stdDevL,
        $csr,
        $ck / max(1, $cs),
        $leftSkin / max(1, $leftCount),
        $rightSkin / max(1, $rightCount)
    );

    // Sample points on face
    foreach ([[75, 55], [75, 65], [75, 75], [70, 62], [82, 62]] as [$sx, $sy]) {
        $rgb = imagecolorat($crop, $sx, $sy);
        $r = ($rgb >> 16) & 0xFF;
        $g = ($rgb >> 8) & 0xFF;
        $b = $rgb & 0xFF;
        [$ok, $reason] = $isSkin($r, $g, $b);
        echo sprintf("  pt(%d,%d) rgb=(%d,%d,%d) -> %s (%s)\n", $sx, $sy, $r, $g, $b, $ok ? 'SKIN' : 'NO', $reason);
    }
}
