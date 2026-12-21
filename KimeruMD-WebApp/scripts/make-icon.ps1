# Makes public/favicon.ico from the design in public/favicon.svg (keep the two in step).
# The .ico is the desktop shortcut's icon and the favicon fallback. Run: pwsh scripts/make-icon.ps1
# Uses only System.Drawing, which ships with Windows; each size is a PNG inside the .ico.

Add-Type -AssemblyName System.Drawing

$sizes = 16, 24, 32, 48, 64, 128, 256
$out = Join-Path $PSScriptRoot '..\public\favicon.ico'

function New-IconPng([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.PixelOffsetMode = 'HighQuality'
    $g.ScaleTransform($size / 64, $size / 64)

    # Tile: 60x60 at (2,2), corner radius 14.
    $tile = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 28
    $tile.AddArc(2, 2, $d, $d, 180, 90)
    $tile.AddArc(62 - $d, 2, $d, $d, 270, 90)
    $tile.AddArc(62 - $d, 62 - $d, $d, $d, 0, 90)
    $tile.AddArc(2, 62 - $d, $d, $d, 90, 90)
    $tile.CloseFigure()
    $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#1f1e1d'))), $tile)

    $pen = {
        param($hex)
        $p = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($hex)), 6
        $p.StartCap = 'Round'; $p.EndCap = 'Round'; $p.LineJoin = 'Round'
        $p
    }
    $pt = { param($x, $y) New-Object System.Drawing.PointF $x, $y }

    # M
    $g.DrawLines((& $pen '#faf9f5'), [System.Drawing.PointF[]]@(
            (& $pt 12 46), (& $pt 12 18), (& $pt 20.5 33), (& $pt 29 18), (& $pt 29 46)))
    # Down arrow
    $green = & $pen '#5fae6f'
    $g.DrawLine($green, 45, 18, 45, 45)
    $g.DrawLines($green, [System.Drawing.PointF[]]@((& $pt 38 38), (& $pt 45 45), (& $pt 52 38)))

    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    , $ms.ToArray()
}

$images = foreach ($s in $sizes) { , (New-IconPng $s) }

# ICO: 6-byte header, a 16-byte entry per image, then the PNG data.
$fs = [System.IO.File]::Create($out)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]
    $dim = if ($s -ge 256) { 0 } else { $s }   # 0 means 256
    $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([uint16]1); $w.Write([uint16]32)
    $w.Write([uint32]$images[$i].Length); $w.Write([uint32]$offset)
    $offset += $images[$i].Length
}
foreach ($img in $images) { $w.Write($img) }
$w.Dispose()
Write-Output "Wrote $out"
