param(
  [string]$InputPath = (Join-Path $PSScriptRoot "..\assets\models\orange_cat_sym_raw.glb"),
  [string]$OutputPath = (Join-Path $PSScriptRoot "..\assets\models\orange_cat.glb")
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$inFile = (Resolve-Path $InputPath).Path
$outFile = [System.IO.Path]::GetFullPath($OutputPath)
$rawBytes = [System.IO.File]::ReadAllBytes($inFile)

# Parse GLB 2.0 header
$magic = [BitConverter]::ToUInt32($rawBytes, 0)
$version = [BitConverter]::ToUInt32($rawBytes, 4)
if ($magic -ne 0x46546C67 -or $version -ne 2) {
  throw "Invalid GLB 2.0 file: $inFile"
}

$jsonLen = [BitConverter]::ToInt32($rawBytes, 12)
$jsonType = [BitConverter]::ToUInt32($rawBytes, 16)
if ($jsonType -ne 0x4E4F534A) { throw "Expected JSON chunk first" }

$jsonText = [System.Text.Encoding]::UTF8.GetString($rawBytes, 20, $jsonLen)
$gltf = $jsonText | ConvertFrom-Json

$binOffset = 20 + $jsonLen
$binLen = [BitConverter]::ToInt32($rawBytes, $binOffset)
$binType = [BitConverter]::ToUInt32($rawBytes, $binOffset + 4)
if ($binType -ne 0x004E4942) { throw "Expected BIN chunk second" }
$binStart = $binOffset + 8

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
$qualityParam = [System.Drawing.Imaging.Encoder]::Quality

function Resize-ToJpeg {
  param([byte[]]$ImgBytes, [int]$TargetW, [int]$TargetH, [long]$Quality)

  $inStream = New-Object System.IO.MemoryStream(,$ImgBytes)
  $srcImg = [System.Drawing.Image]::FromStream($inStream)
  $bmp = New-Object System.Drawing.Bitmap($TargetW, $TargetH, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.DrawImage($srcImg, 0, 0, $TargetW, $TargetH)

  $encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
  $encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter($qualityParam, $Quality)

  $outStream = New-Object System.IO.MemoryStream
  $bmp.Save($outStream, $jpegCodec, $encParams)
  $result = $outStream.ToArray()

  $outStream.Dispose()
  $encParams.Dispose()
  $g.Dispose()
  $bmp.Dispose()
  $srcImg.Dispose()
  $inStream.Dispose()

  return $result
}

# Map bufferView index -> replacement bytes
$bvReplacements = @{}
for ($i = 0; $i -lt $gltf.images.Count; $i++) {
  $img = $gltf.images[$i]
  $bvIdx = [int]$img.bufferView
  $bv = $gltf.bufferViews[$bvIdx]
  $srcOffset = $binStart + [int]$bv.byteOffset
  $srcLen = [int]$bv.byteLength
  $imgBytes = New-Object byte[] $srcLen
  [Array]::Copy($rawBytes, $srcOffset, $imgBytes, 0, $srcLen)

  $name = "$($img.name)"
  if ($name -match 'Color' -or $i -eq 0) {
    $newBytes = Resize-ToJpeg -ImgBytes $imgBytes -TargetW 1024 -TargetH 1024 -Quality 82
  } elseif ($name -match 'ORM' -or $i -eq 1) {
    $newBytes = Resize-ToJpeg -ImgBytes $imgBytes -TargetW 512 -TargetH 512 -Quality 76
  } else {
    # NormalGL (PNG -> 512x512 JPEG Q86)
    $newBytes = Resize-ToJpeg -ImgBytes $imgBytes -TargetW 512 -TargetH 512 -Quality 86
  }

  $img.mimeType = 'image/jpeg'
  $bvReplacements[$bvIdx] = $newBytes
  Write-Host ("Image[{0}] '{1}' (BV {2}): {3:N1} KB -> {4:N1} KB" -f $i, $name, $bvIdx, ($srcLen / 1KB), ($newBytes.Length / 1KB))
}

# Rebuild BIN chunk with 4-byte alignment per bufferView
$newBinStream = New-Object System.IO.MemoryStream
for ($bvIdx = 0; $bvIdx -lt $gltf.bufferViews.Count; $bvIdx++) {
  $bv = $gltf.bufferViews[$bvIdx]
  $pad = (4 - ($newBinStream.Position % 4)) % 4
  for ($p = 0; $p -lt $pad; $p++) { $newBinStream.WriteByte(0) }

  $newOffset = [int]$newBinStream.Position
  if ($bvReplacements.ContainsKey($bvIdx)) {
    $bytes = $bvReplacements[$bvIdx]
    $newBinStream.Write($bytes, 0, $bytes.Length)
    $bv.byteOffset = $newOffset
    $bv.byteLength = $bytes.Length
  } else {
    $oldOffset = if ($null -ne $bv.byteOffset) { [int]$bv.byteOffset } else { 0 }
    $oldLen = [int]$bv.byteLength
    $newBinStream.Write($rawBytes, $binStart + $oldOffset, $oldLen)
    $bv.byteOffset = $newOffset
    $bv.byteLength = $oldLen
  }
}

# Pad BIN chunk to 4-byte boundary
$binPad = (4 - ($newBinStream.Position % 4)) % 4
for ($p = 0; $p -lt $binPad; $p++) { $newBinStream.WriteByte(0) }
$newBinBytes = $newBinStream.ToArray()
$newBinStream.Dispose()

$gltf.buffers[0].byteLength = $newBinBytes.Length

# Serialize JSON and pad to 4-byte boundary with 0x20
$newJsonStr = $gltf | ConvertTo-Json -Depth 32 -Compress
$newJsonRaw = [System.Text.Encoding]::UTF8.GetBytes($newJsonStr)
$jsonPad = (4 - ($newJsonRaw.Length % 4)) % 4
$jsonChunkLen = $newJsonRaw.Length + $jsonPad
$totalLen = 12 + 8 + $jsonChunkLen + 8 + $newBinBytes.Length

$outStream = New-Object System.IO.MemoryStream($totalLen)
$bw = New-Object System.IO.BinaryWriter($outStream)
# Header
$bw.Write([uint32]0x46546C67)
$bw.Write([uint32]2)
$bw.Write([uint32]$totalLen)
# JSON Chunk
$bw.Write([uint32]$jsonChunkLen)
$bw.Write([uint32]0x4E4F534A)
$bw.Write($newJsonRaw)
for ($p = 0; $p -lt $jsonPad; $p++) { $bw.Write([byte]0x20) }
# BIN Chunk
$bw.Write([uint32]$newBinBytes.Length)
$bw.Write([uint32]0x004E4942)
$bw.Write($newBinBytes)
$bw.Flush()

[System.IO.File]::WriteAllBytes($outFile, $outStream.ToArray())
$bw.Dispose()
$outStream.Dispose()

$origKB = $rawBytes.Length / 1KB
$outKB = $totalLen / 1KB
$pct = (1 - ($totalLen / $rawBytes.Length)) * 100
Write-Host ("Done: {0:N1} KB -> {1:N1} KB (-{2:N1}%) -> {3}" -f $origKB, $outKB, $pct, $outFile)
