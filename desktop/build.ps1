# 物理实验台 · Physics Bench —— 单文件 EXE 打包脚本（PyInstaller + pywebview）
#
# 用法（在“物理实验台”文件夹里打开 PowerShell）：
#   powershell -ExecutionPolicy Bypass -File desktop\build.ps1
#
# 产物：物理实验台.exe（放在项目根目录，双击即可运行，已内嵌 index.html / style.css / 第三方组件声明.txt / js / assets）
# 依赖：python（3.10+）、python -m pip install pywebview pyinstaller
# 说明：中间文件（workpath / specpath）写到系统临时目录，不污染项目文件夹。

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$name = '物理实验台'

# ---------- 1. 环境检查 ----------
$py = Get-Command python -ErrorAction SilentlyContinue
if (-not $py) { throw '未找到 python，请先安装 Python 3.10+ 并加入 PATH。' }
& python -c "import PyInstaller, webview" 2>$null
if ($LASTEXITCODE -ne 0) {
    throw '缺少打包依赖，请先执行： python -m pip install pywebview pyinstaller'
}

# ---------- 2. 清理旧产物 ----------
$outExe = Join-Path $root "$name.exe"
Remove-Item -LiteralPath $outExe -Force -ErrorAction SilentlyContinue

# ---------- 3. PyInstaller ----------
$work = Join-Path $env:TEMP 'pb_pyi_work'
$spec = Join-Path $env:TEMP 'pb_pyi_spec'
$ver  = Join-Path $here 'version_info.txt'

& python -m PyInstaller `
    --noconfirm --clean --onefile --windowed `
    --name $name `
    --icon (Join-Path $root 'assets\app_icon.ico') `
    --version-file $ver `
    --add-data "$root\index.html;." `
    --add-data "$root\style.css;." `
    --add-data "$root\第三方组件声明.txt;." `
    --add-data "$root\js;js" `
    --add-data "$root\assets;assets" `
    --distpath $root `
    --workpath $work `
    --specpath $spec `
    (Join-Path $here 'app.py')

if ($LASTEXITCODE -ne 0) { throw 'PyInstaller 打包失败，请查看上方日志。' }
if (-not (Test-Path -LiteralPath $outExe)) { throw "打包完成但未找到产物：$outExe" }

$sizeMB = [math]::Round((Get-Item -LiteralPath $outExe).Length / 1MB, 1)
Write-Host "打包完成：$outExe  ($sizeMB MB)" -ForegroundColor Green
