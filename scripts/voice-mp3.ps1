# Converts voice-output\*.wav to the app's format with Windows' own MP3 encoder:
# mono, 64 kbps, 24 kHz. Nothing to install. Already converted files are skipped.
param([string]$Folder = 'voice-output')
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$methods = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asTaskResult = ($methods | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
$asTaskProgress = ($methods | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1'
  })[0]

function Wait-Result($operation, [type]$type) {
  $task = $asTaskResult.MakeGenericMethod($type).Invoke($null, @($operation))
  $task.Wait() | Out-Null
  $task.Result
}

[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType = WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType = WindowsRuntime]

$folderPath = (Resolve-Path $Folder).Path
$made = 0
foreach ($wav in Get-ChildItem $folderPath -Filter '*.wav') {
  $mp3Path = [IO.Path]::ChangeExtension($wav.FullName, '.mp3')
  if ((Test-Path $mp3Path) -and (Get-Item $mp3Path).LastWriteTime -gt $wav.LastWriteTime) { continue }
  if (Test-Path $mp3Path) { Remove-Item $mp3Path }
  New-Item $mp3Path -ItemType File | Out-Null

  $source = Wait-Result ([Windows.Storage.StorageFile]::GetFileFromPathAsync($wav.FullName)) ([Windows.Storage.StorageFile])
  $target = Wait-Result ([Windows.Storage.StorageFile]::GetFileFromPathAsync($mp3Path)) ([Windows.Storage.StorageFile])
  $profile = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Low)
  $profile.Audio.Bitrate = 64000
  $profile.Audio.ChannelCount = 1
  $profile.Audio.SampleRate = 24000

  $transcoder = New-Object Windows.Media.Transcoding.MediaTranscoder
  $prepared = Wait-Result ($transcoder.PrepareFileTranscodeAsync($source, $target, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prepared.CanTranscode) { throw "$($wav.Name): $($prepared.FailureReason)" }
  $task = $asTaskProgress.MakeGenericMethod([double]).Invoke($null, @($prepared.TranscodeAsync()))
  $task.Wait() | Out-Null

  $size = (Get-Item $mp3Path).Length
  if ($size -lt 20000) { throw "$($wav.Name): the MP3 came out suspiciously small ($size bytes)" }
  $made += 1
  "$($wav.BaseName): $([math]::Round($size / 1KB)) KB"
}
"Converted $made."
