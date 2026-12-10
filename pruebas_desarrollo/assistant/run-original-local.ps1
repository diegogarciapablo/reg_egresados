param(
    [switch]$Detener,
    [switch]$EvaluacionLocal
)

$ErrorActionPreference = 'Stop'
$portalContainer = 'egresados_ai_original_local'
$labNetwork = 'egresados_ai_lab_net'
$edgeNetwork = 'egresados_ai_lab_ui_net'
$labDatabase = 'egresados_ai_lab_db'
$runner = 'egresados_ai_lab_runner'
$portalOrigin = 'http://127.0.0.1:8081'
$desiredEval = if ($EvaluacionLocal) { 'true' } else { 'false' }

function Assert-Docker {
    if ($LASTEXITCODE -ne 0) { throw 'Docker no completó la operación de integración local.' }
}

if ($Detener) {
    $running = @(docker ps --format '{{.Names}}')
    Assert-Docker
    if ($running -contains $portalContainer) {
        docker stop $portalContainer | Out-Null
        Assert-Docker
    }
    return
}

$frontendNetworks = docker inspect --format '{{json .NetworkSettings.Networks}}' egresados_frontend | ConvertFrom-Json
Assert-Docker
$originalNetworks = @($frontendNetworks.PSObject.Properties.Name)
if ($originalNetworks.Count -ne 1 -or $originalNetworks[0] -in @($labNetwork, $edgeNetwork)) {
    throw 'No se pudo identificar la red de la aplicación original.'
}
$originalNetwork = $originalNetworks[0]
$labInfo = (docker network inspect $labNetwork | ConvertFrom-Json)[0]
Assert-Docker
$edgeInfo = (docker network inspect $edgeNetwork | ConvertFrom-Json)[0]
Assert-Docker
if (!$labInfo.Internal -or $edgeInfo.Driver -ne 'bridge' -or $edgeInfo.EnableIPv6 -or
    $edgeInfo.Options.'com.docker.network.bridge.enable_ip_masquerade' -ne 'false') {
    throw 'La base de conocimiento debe estar aislada y la red de entrada local debe carecer de NAT.'
}

$existing = @(docker ps -a --format '{{.Names}}')
Assert-Docker
if ($existing -contains $portalContainer) {
    $currentEnv = @(docker inspect --type container --format '{{range .Config.Env}}{{println .}}{{end}}' $portalContainer)
    Assert-Docker
    $currentEval = if ($currentEnv -contains 'ASSISTANT_LOCAL_EVALUATION=true') { 'true' } else { 'false' }
    if ($currentEval -ne $desiredEval) {
        docker stop $portalContainer 2>$null | Out-Null
        docker rm $portalContainer | Out-Null
        Assert-Docker
        $existing = @($existing | Where-Object { $_ -ne $portalContainer })
    }
}
if ($existing -notcontains $portalContainer) {
    $rootPath = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
    $image = docker inspect --type container --format '{{.Image}}' egresados_backend
    Assert-Docker
    if ($image -notmatch '^sha256:[0-9a-f]{64}$') { throw 'La imagen local del backend no está disponible.' }
    $bootstrapLine = @(docker inspect --type container --format '{{range .Config.Env}}{{println .}}{{end}}' $runner) |
        Where-Object { $_ -match '^ASSISTANT_LAB_BOOTSTRAP_PASSWORD=[0-9a-f]{64}$' }
    Assert-Docker
    if (@($bootstrapLine).Count -ne 1) { throw 'Las credenciales de lectura del corpus no están disponibles.' }
    $mounts = foreach ($folder in @('backend', 'frontend', 'docs/asistente')) {
        $source = Join-Path $rootPath $folder
        '--mount'
        "type=bind,source=$source,target=/usr/src/app/$folder,readonly"
    }
    $variables = @()
    $rolePrefix = if ($EvaluacionLocal) { 'ai_eval_' } else { 'ai_read_' }
    $hmac = [System.Security.Cryptography.HMACSHA256]::new([Text.Encoding]::UTF8.GetBytes($bootstrapLine.Split('=',2)[1]))
    try {
        $readerFlags = foreach ($scope in @('publico','graduados','admin')) {
            $role = "$rolePrefix$scope"
            $variable = 'ASSISTANT_' + $role.ToUpperInvariant() + '_PASSWORD'
            $encoded = [Convert]::ToBase64String($hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes($role)))
            [Environment]::SetEnvironmentVariable($variable,$encoded.TrimEnd('=').Replace('+','-').Replace('/','_'),'Process')
            $variables += $variable
            '--env'
            $variable
        }
        docker create --pull never --name $portalContainer --network $labNetwork --memory 384m --cpus 1 `
            --publish '127.0.0.1:8081:8081' @mounts @readerFlags --env NODE_ENV=development `
            --env ASSISTANT_MODE=original-local --env "ASSISTANT_LOCAL_EVALUATION=$desiredEval" `
            --env "ASSISTANT_PGHOST=$labDatabase" `
            --entrypoint node $image backend/scripts/assistantOriginalLocal.js | Out-Null
        Assert-Docker
    } finally {
        $hmac.Dispose()
        foreach ($variable in $variables) { [Environment]::SetEnvironmentVariable($variable,$null,'Process') }
    }
}

$bindings = docker inspect --type container --format '{{json .HostConfig.PortBindings}}' $portalContainer | ConvertFrom-Json
Assert-Docker
$ports = @($bindings.PSObject.Properties)
if ($ports.Count -ne 1 -or $ports[0].Name -ne '8081/tcp' -or @($ports[0].Value).Count -ne 1 -or
    $ports[0].Value[0].HostIp -ne '127.0.0.1' -or $ports[0].Value[0].HostPort -ne '8081') {
    throw 'La integración debe publicar un único puerto en loopback.'
}
$networks = docker inspect --type container --format '{{json .NetworkSettings.Networks}}' $portalContainer | ConvertFrom-Json
Assert-Docker
$joined = @($networks.PSObject.Properties.Name)
if ($joined -notcontains $labNetwork -or @($joined | Where-Object { $_ -notin @($labNetwork,$edgeNetwork,$originalNetwork) }).Count) {
    throw 'La integración tiene conexiones de red inesperadas.'
}
if ($joined -notcontains $originalNetwork) {
    docker network connect --gw-priority -1 $originalNetwork $portalContainer
    Assert-Docker
}
if ($joined -notcontains $edgeNetwork) {
    docker network connect --gw-priority 1 $edgeNetwork $portalContainer
    Assert-Docker
}
docker start $labDatabase | Out-Null
Assert-Docker
for ($i=0; $i -lt 25; $i++) {
    docker exec $labDatabase pg_isready -h 127.0.0.1 -U assistant_lab_owner -d red_alumni_ai_lab | Out-Null
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Milliseconds 400
}
Assert-Docker
docker start $portalContainer | Out-Null
Assert-Docker
for ($i=0; $i -lt 25; $i++) {
    try {
        $context = Invoke-RestMethod -TimeoutSec 2 -Uri "$portalOrigin/api/asistente/contexto?pantalla=publico:directorio"
        $health = Invoke-RestMethod -TimeoutSec 2 -Uri "$portalOrigin/api/health"
        if ($context.entorno -eq 'original-local' -and $health.status -eq 'ok') {
            Write-Output $portalOrigin
            return
        }
    } catch {
        $running = docker inspect --type container --format '{{.State.Running}}' $portalContainer
        if ($running -ne 'true') { throw 'La integración se detuvo durante el arranque.' }
    }
    Start-Sleep -Milliseconds 500
}
throw "La integración local no respondió en $portalOrigin."
