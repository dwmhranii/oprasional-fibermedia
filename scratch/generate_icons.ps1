Add-Type -AssemblyName System.Drawing

function Create-Icon([string]$srcPath, [string]$outPath, [int]$size, [bool]$maskable = $false) {
    $src = [System.Drawing.Image]::FromFile($srcPath)
    $dest = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($dest)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    # Background
    $bgColor = [System.Drawing.ColorTranslator]::FromHtml("#0b0f19")
    $brush = New-Object System.Drawing.SolidBrush($bgColor)
    $g.FillRectangle($brush, 0, 0, $size, $size)

    # Scale source maintaining aspect ratio inside padded area
    $padding = if ($maskable) { [int]($size * 0.18) } else { [int]($size * 0.10) }
    $availW = $size - (2 * $padding)
    $availH = $size - (2 * $padding)

    $scale = [Math]::Min($availW / $src.Width, $availH / $src.Height)
    $drawW = [int]($src.Width * $scale)
    $drawH = [int]($src.Height * $scale)
    $drawX = [int](($size - $drawW) / 2)
    $drawY = [int](($size - $drawH) / 2)

    $g.DrawImage($src, $drawX, $drawY, $drawW, $drawH)

    $dest.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $g.Dispose()
    $brush.Dispose()
    $dest.Dispose()
    $src.Dispose()
    Write-Host "Created $outPath ($size x $size)"
}

$root = "$PSScriptRoot/.."
$logo = "$root/public/logo-fibermedia.png"

Create-Icon $logo "$root/public/pwa-192x192.png" 192 $false
Create-Icon $logo "$root/public/pwa-512x512.png" 512 $false
Create-Icon $logo "$root/public/pwa-maskable-512x512.png" 512 $true
