param([string]$ClienteMySql, [int]$Porta = 3307)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $config = Get-Content -LiteralPath '.env' -Raw | ConvertFrom-StringData
    $arquivo = Join-Path $PSScriptRoot 'acessos-locais.txt'
    if (Test-Path -LiteralPath $arquivo) {
        $senha = ((Get-Content -LiteralPath $arquivo | Select-String '^Senha = ').Line -split ' = ',2)[1]
    } else {
        $senha = [Guid]::NewGuid().ToString('N').Substring(0,16)
    }
    $sal = New-Object byte[] 16
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($sal)
    $rng.Dispose()
    $derivador = [Security.Cryptography.Rfc2898DeriveBytes]::new($senha,$sal,600000,[Security.Cryptography.HashAlgorithmName]::SHA256)
    $hash = 'pbkdf2-sha256$600000$' + [Convert]::ToBase64String($sal) + '$' + [Convert]::ToBase64String($derivador.GetBytes(32))
    $derivador.Dispose()
    $sql = "SET @demo_hash='$hash';" + [Environment]::NewLine + (Get-Content -LiteralPath 'database/demo-local.sql' -Raw -Encoding utf8)
    $OutputEncoding = New-Object Text.UTF8Encoding($false)
    if ($ClienteMySql) {
        $env:MYSQL_PWD = $config.MYSQL_ROOT_PASSWORD
        $sql | & $ClienteMySql --host=127.0.0.1 "--port=$Porta" --user=root --default-character-set=utf8mb4 adocao_bd
    } else {
        $sql | docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --default-character-set=utf8mb4 -uroot adocao_bd'
    }
    if ($LASTEXITCODE) {throw 'Falha ao preparar a demonstração.'}
    @('Acessos da demonstração local','', 'Adotante de casa = casa@demo.plumaris.invalid',
      'Adotante de apartamento = apartamento@demo.plumaris.invalid','Abrigo do Ipê = ipe@demo.plumaris.invalid',
      'Casa do Sol = sol@demo.plumaris.invalid','Administrador = admin@demo.plumaris.invalid',"Senha = $senha") |
      Set-Content -LiteralPath $arquivo -Encoding utf8
    Write-Output "Acessos disponíveis em $arquivo"
} finally {
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
    Pop-Location
}
