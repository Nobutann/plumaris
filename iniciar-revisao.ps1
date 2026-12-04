# Abre a revisão nativa preparada neste computador, usando somente a interface local.
param([string]$PastaRuntime=(Join-Path $PSScriptRoot '../work'))
$ErrorActionPreference='Stop'
$runtime=(Resolve-Path -LiteralPath $PastaRuntime).Path
$dados=Join-Path $runtime 'mysql-dados'
$base=(Get-ChildItem -LiteralPath $runtime -Directory -Filter 'mysql-*-winx64' | Select-Object -First 1).FullName
if (!$base -or !(Test-Path -LiteralPath (Join-Path $dados 'auto.cnf'))) {throw 'Use iniciar.bat para o Docker Compose. A revisão nativa precisa da pasta de dados já preparada.'}
$config=Get-Content -LiteralPath (Join-Path $PSScriptRoot '.env') -Raw | ConvertFrom-StringData
function EmUso([int]$porta){return [bool](Get-NetTCPConnection -State Listen -LocalPort $porta -ErrorAction SilentlyContinue)}
if (!(EmUso 3307)) {
    $argsBanco=@('--no-defaults',"--basedir=`"$base`"","--datadir=`"$dados`"",'--bind-address=127.0.0.1','--port=3307','--mysqlx=0','--log-bin-trust-function-creators=1','--console')
    Start-Process (Join-Path $base 'bin/mysqld.exe') -ArgumentList $argsBanco -WindowStyle Hidden -RedirectStandardError (Join-Path $runtime 'mysql-revisao.log')
}
$env:MYSQL_PWD=$config.MYSQL_PASSWORD
try {
    for($i=0;$i -lt 25;$i++){
        & (Join-Path $base 'bin/mysql.exe') --host=127.0.0.1 --port=3307 --user=plumaris --connect-timeout=1 adocao_bd -e 'SELECT COUNT(*) FROM Moradia' 2>$null | Out-Null
        if (!$LASTEXITCODE){break}
        Start-Sleep -Seconds 1
    }
    if ($LASTEXITCODE){throw 'Não foi possível acessar a base preparada na porta 3307.'}
} finally {Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue}
if (!(EmUso 8080)) {
    $env:DB_URL='jdbc:mysql://127.0.0.1:3307/adocao_bd'
    $env:DB_USERNAME='plumaris'
    $env:DB_PASSWORD=$config.MYSQL_PASSWORD
    $env:SERVER_ADDRESS='127.0.0.1'
    $jar=(Get-ChildItem -Path (Join-Path $PSScriptRoot 'backend/target/*.jar') | Select-Object -First 1).FullName
    if (!$jar){throw 'Compile o backend com backend/mvnw.cmd package antes de abrir a revisão.'}
    Start-Process java -ArgumentList @('-jar',"`"$jar`"") -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runtime 'api-revisao.log')
}
if (!(EmUso 5173)) {
    $front=Join-Path $PSScriptRoot 'frontend'
    $vite=Join-Path $front 'node_modules/vite/bin/vite.js'
    if (!(Test-Path -LiteralPath (Join-Path $front 'dist/index.html'))) {throw 'Execute npm ci e npm run build em frontend.'}
    $env:API_PROXY_TARGET='http://127.0.0.1:8080'
    Start-Process node -WorkingDirectory $front -ArgumentList @("`"$vite`"",'preview','--port','5173','--host','127.0.0.1','--strictPort') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runtime 'frontend-revisao.log')
}
Write-Output 'Plumaris em http://127.0.0.1:5173/'
