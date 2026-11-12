<#
  Установка/обновление ips-helper-suite-5 в каталог IPS.

  Копирует сьют и его дочерние скиллы в IPSSuiteDir (по умолчанию <Корень IPS>\ips-helper-suite-5),
  переносит абсолютные пути в SKILL.md/AGENTS.md и пишет opencode.json в корне IPS.

  Пример:
    powershell -File install-ips-suite.ps1
    powershell -File install-ips-suite.ps1 -IpsRoot 'C:\IPS' -Force
#>
[CmdletBinding()]
param(
  [string]$IpsRoot,
  [string]$IPSMcpPath,
  [string]$PythonPath,
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$Source = $PSScriptRoot
$ChildSkills = @('ips-system-helper', 'ips-programmer', 'ips-technologist', 'ips-workflow')

# IPS-MCP лежит в корне IPS, поэтому корень ищем по нему, а не по расположению сьюта.
function Find-IpsMcpPath {
  $candidates = @()
  if ($env:IPS_MCP_PATH) { $candidates += $env:IPS_MCP_PATH }
  if ($env:IPS_ROOT) { $candidates += (Join-Path $env:IPS_ROOT 'IPS-MCP') }
  $dir = $Source
  while ($dir) {
    $candidates += (Join-Path $dir 'IPS-MCP')
    # IPS-MCP может быть и в соседнем каталоге того же диска, например D:\IPS\IPS-MCP.
    $siblings = Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue
    if ($siblings) { $candidates += @($siblings | ForEach-Object { Join-Path $_.FullName 'IPS-MCP' }) }
    $parent = Split-Path -Parent $dir
    if (-not $parent -or $parent -eq $dir) { break }
    $dir = $parent
  }
  $candidates | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'src')) } | Select-Object -First 1
}

if (-not $IPSMcpPath) { $IPSMcpPath = Find-IpsMcpPath }
if (-not $IPSMcpPath) {
  throw "Не найден IPS-MCP. Укажите путь явно: -IPSMcpPath 'D:\IPS\IPS-MCP' (или задайте IPS_ROOT)."
}
$IPSMcpPath = (Resolve-Path -LiteralPath $IPSMcpPath).Path
if (-not $IpsRoot) { $IpsRoot = Split-Path -Parent $IPSMcpPath }

$Target = Join-Path $IpsRoot 'ips-helper-suite-5'

if (-not (Test-Path -LiteralPath (Join-Path $IPSMcpPath 'src'))) {
  throw "Не найден IPS-MCP: $IPSMcpPath. Укажите -IPSMcpPath."
}

if ((Test-Path $Target) -and -not $Force) {
  throw "Каталог уже существует: $Target. Запустите с -Force для переустановки."
}
if (Test-Path $Target) { Remove-Item $Target -Recurse -Force }
New-Item -ItemType Directory -Force -Path $Target | Out-Null

# Копируем только то, что нужно для работы скиллов: руководства, примеры, правила, компоненты.
$Include = @('SKILL.md', 'AGENTS.md', 'README.md', 'manuals', 'references', 'shared', 'skills')
foreach ($item in $Include) {
  $from = Join-Path $Source $item
  if (Test-Path $from) { Copy-Item -Path $from -Destination $Target -Recurse -Force }
}

# Скиллы должны лежать рядом с root SKILL.md, иначе OpenCode не увидит дочерние.
New-Item -ItemType Directory -Force -Path (Join-Path $Target 'skills') | Out-Null
foreach ($skill in $ChildSkills) {
  $src = Join-Path $Source (Join-Path 'skills' $skill)
  $dst = Join-Path $Target (Join-Path 'skills' $skill)
  if (Test-Path $dst) { Remove-Item $dst -Recurse -Force }
  Copy-Item $src $dst -Recurse -Force
}

# Мусор от локальных запусков не нужен на целевой машине.
Get-ChildItem $Target -Recurse -Directory -Filter '__pycache__' | Remove-Item -Recurse -Force
Get-ChildItem $Target -Recurse -File -Filter '*.pyc' | Remove-Item -Force
# Каталоги evaluations — рабочее окружение проверки скиллов, на целевой машине не нужны.
Get-ChildItem $Target -Recurse -Directory -Filter '*-workspace' | Remove-Item -Recurse -Force

# Заменяем любой абсолютный путь, оканчивающийся на ips-helper-suite-5, на фактический каталог установки.
$Files = Get-ChildItem $Target -Recurse -File -Include '*.md', '*.json', '*.py'
$pathPattern = '[A-Za-z]:[^\r\n]*?ips-helper-suite-5'
$replacement = $Target.Replace('$', '$$')
foreach ($file in $Files) {
  $text = Get-Content $file.FullName -Raw -Encoding UTF8
  if (-not $text -or $text -notmatch $pathPattern) { continue }
  Set-Content $file.FullName -Value ([regex]::Replace($text, $pathPattern, $replacement)) -Encoding UTF8 -NoNewline
}

# opencode.json в корне IPS: дочерние скиллы + MCP. Маршрутизатор — корневой SKILL.md сьюта.
$configPath = Join-Path $IpsRoot 'opencode.json'
$config = $null
if (Test-Path $configPath) {
  $raw = Get-Content $configPath -Raw -Encoding UTF8
  if ($raw.Trim()) { $config = $raw | ConvertFrom-Json }
}
if (-not $config) { $config = [pscustomobject]@{} }

$existing = @()
if ($config.PSObject.Properties['skills']) { $existing = @($config.skills) }
$paths = @(
  (Join-Path $Target 'skills\ips-system-helper')
  (Join-Path $Target 'skills\ips-programmer')
  (Join-Path $Target 'skills\ips-technologist')
  (Join-Path $Target 'skills\ips-workflow')
)
$sourceSkills = @($existing | Where-Object { $_ -notmatch 'ips-helper-suite-5' })
$config | Add-Member -NotePropertyName 'skills' -NotePropertyValue (@($paths) + @($sourceSkills)) -Force

$python = if ($PythonPath) { $PythonPath } else { 'python' }
$auditLog = Join-Path $env:TEMP 'opencode\ips-mcp-audit.jsonl'
$envBlock = [ordered]@{
  PYTHONPATH    = (Join-Path $IPSMcpPath 'src')
  IPS_CONFIG    = (Join-Path $IPSMcpPath 'config.json')
  IPS_AUDIT_LOG = $auditLog
}
$ips = [ordered]@{
  type       = 'local'
  command    = @($python, '-m', 'ips_mcp.server')
  enabled    = $true
  timeout    = 20000
  environment = $envBlock
}
$config | Add-Member -NotePropertyName 'mcp' -NotePropertyValue ([pscustomobject]@{ ips = [pscustomobject]$ips }) -Force
$config | ConvertTo-Json -Depth 10 | Set-Content $configPath -Encoding UTF8

Write-Host "Готово. Сьют: $Target"
Write-Host "Конфиг: $configPath (MCP Python: $python, IPS-MCP: $IPSMcpPath)"
Write-Host "Проверьте: открыть корень IPS в OpenCode и выполнить /ips-helper-suite."
