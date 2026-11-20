param(
    [ValidateSet('Start','Stop','Test','Export')][string]$Mode = 'Start',
    [ValidateRange(1024,65535)][int]$Port = 3100,
    [switch]$NoBrowser
)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$serverPath = Join-Path $projectRoot 'backend\topic-context\server.js'
$localDir = Join-Path $projectRoot 'backend\topic-context\.local'
$launcherFile = Join-Path $localDir 'launcher.json'
Set-Location -LiteralPath $projectRoot

function Find-Node {
    $candidates = @()
    $installed = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($installed) { $candidates += $installed.Source }
    $candidates += (Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe')
    foreach ($candidate in ($candidates | Select-Object -Unique)) {
        if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
        $versionText = & $candidate --version
        if ($LASTEXITCODE -eq 0 -and $versionText -match '^v(\d+)\.' -and [int]$Matches[1] -ge 22) { return $candidate }
    }
    throw '需要 Node.js 22 或更高版本。请安装后再运行，或在当前电脑保留 Codex 内置运行时。'
}
function Read-Launcher {
    if (Test-Path -LiteralPath $launcherFile) { return (Get-Content -LiteralPath $launcherFile -Raw -Encoding UTF8 | ConvertFrom-Json) }
    return $null
}
function Is-ThisServer($processId) {
    if (-not $processId -or [int]$processId -le 0) { return $false }
    $info = Get-CimInstance Win32_Process -Filter "ProcessId = $([int]$processId)" -ErrorAction SilentlyContinue
    return ($info -and $info.Name -eq 'node.exe' -and $info.CommandLine -and $info.CommandLine.IndexOf($serverPath,[StringComparison]::OrdinalIgnoreCase) -ge 0)
}

if ($Mode -eq 'Stop') {
    $saved = Read-Launcher
    if (-not $saved) { Write-Host '没有本版本启动器创建的服务记录。'; exit 0 }
    if ($saved.serverPath -ne $serverPath) { throw '服务记录不属于当前目录，未停止任何进程。' }
    if (Is-ThisServer $saved.processId) { Stop-Process -Id ([int]$saved.processId) -ErrorAction Stop; Write-Host '问卷第一版已停止。' }
    else {
        $otherListeners = @(Get-NetTCPConnection -LocalPort ([int]$saved.port) -State Listen -ErrorAction SilentlyContinue)
        if ($otherListeners.Count) { throw '服务记录已过期，但端口仍有进程。为避免影响其他服务，保留锁和记录。' }
        Write-Host '原服务已退出；未停止其他进程。'
    }
    $lockFile = Join-Path $localDir 'server.lock'
    if (Test-Path -LiteralPath $lockFile) { Remove-Item -LiteralPath $lockFile }
    Remove-Item -LiteralPath $launcherFile
    exit 0
}

if ($Mode -eq 'Test') {
    $nodeBinary = Find-Node
    Set-Location -LiteralPath (Join-Path $projectRoot 'backend')
    & $nodeBinary --test
    exit $LASTEXITCODE
}

if ($Mode -eq 'Export') {
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $outputDir = Join-Path $projectRoot '导出'
    [IO.Directory]::CreateDirectory($outputDir) | Out-Null
    $zipPath = Join-Path $outputDir ('问卷第一版_可分享_' + (Get-Date -Format 'yyyyMMdd_HHmmss') + '.zip')
    $allFiles = @(Get-ChildItem -LiteralPath $projectRoot -File -Recurse -Force)
    $archive = [IO.Compression.ZipFile]::Open($zipPath,[IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in $allFiles) {
            $relative = $file.FullName.Substring($projectRoot.Length + 1).Replace('\','/')
            if ($relative -match '(^|/)(\.git|node_modules|导出|\.local)(/|$)') { continue }
            if ($file.Name -eq '.env' -or $file.Name -like '知乎_key*' -or $file.Name -like 'DS_key*' -or $file.Extension -eq '.log') { continue }
            if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw '存在链接文件，停止导出。' }
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$relative,[IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    } finally { $archive.Dispose() }
    Write-Host ('已导出去除密钥、会话和日志的源码包：' + $zipPath)
    exit 0
}

$nodeBinary = Find-Node
$saved = Read-Launcher
if ($saved -and $saved.serverPath -eq $serverPath -and (Is-ThisServer $saved.processId)) {
    $url = 'http://127.0.0.1:' + $saved.port + '/'
    Write-Host ('服务已经运行：' + $url)
    if (-not $NoBrowser) { Start-Process $url }
    exit 0
}
$portListener = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
if ($portListener.Count) { throw ('端口 ' + $Port + ' 已被占用。请先停止旧服务，或使用 -Port 3101 启动当前版本。') }
$keyFiles = @('知乎_key.txt','知乎_key' | ForEach-Object { Join-Path $projectRoot ('backend\' + $_) } | Where-Object { Test-Path -LiteralPath $_ })
if ($keyFiles.Count -ne 1) { throw '请在 backend 下保留且仅保留一个 知乎_key.txt 或 知乎_key 文件。' }
[IO.Directory]::CreateDirectory($localDir) | Out-Null
$lockFile = Join-Path $localDir 'server.lock'
if (Test-Path -LiteralPath $lockFile) {
    $sameServers = @(Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($serverPath,[StringComparison]::OrdinalIgnoreCase) -ge 0 })
    if ($sameServers.Count) { throw '当前目录还有服务进程，保留锁文件，请先检查。' }
    Remove-Item -LiteralPath $lockFile
}
$env:TOPIC_CONTEXT_PORT = [string]$Port
$started = Start-Process -FilePath $nodeBinary -ArgumentList ('"' + $serverPath + '"') -WorkingDirectory $projectRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $localDir 'stdout.log') -RedirectStandardError (Join-Path $localDir 'stderr.log') -PassThru
@{ processId = $started.Id; port = $Port; serverPath = $serverPath } | ConvertTo-Json | Set-Content -LiteralPath $launcherFile -Encoding UTF8
$url = 'http://127.0.0.1:' + $Port + '/'
$ready = $false
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    try {
        $check = Invoke-RestMethod -Uri ($url + 'api/v1/topic-context/model/status') -TimeoutSec 2
        if ($check.provider -eq 'zhihu' -and $check.configured) { $ready = $true; break }
    } catch { }
    if ($started.HasExited) { break }
    Start-Sleep -Milliseconds 200
}
if (-not $ready) { throw '服务未能就绪，请查看 backend/topic-context/.local/stderr.log。' }
Write-Host ('问卷第一版已启动：' + $url)
Write-Host '服务在后台运行；关闭页面不会停止服务。双击“停止问卷.cmd”可停止。'
if (-not $NoBrowser) { Start-Process $url }
