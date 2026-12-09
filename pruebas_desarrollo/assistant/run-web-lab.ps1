param(
    [ValidateSet('simulado','documental')][string]$Modo = 'simulado',
    [switch]$Detener
)

$ErrorActionPreference = 'Stop'
$name = "egresados_ai_lab_ui_$Modo"
$port = if ($Modo -eq 'simulado') { 8091 } else { 8092 }
$origin = "http://127.0.0.1:$port"
$network = 'egresados_ai_lab_net'
$edge = 'egresados_ai_lab_ui_net'
$db = 'egresados_ai_lab_db'
$runner = 'egresados_ai_lab_runner'

function Assert-Docker {
    if ($LASTEXITCODE -ne 0) { throw 'Docker no completó la operación de laboratorio.' }
}

if ($Detener) {
    $active = @(docker ps --format '{{.Names}}')
    Assert-Docker
    if ($active -contains $name) { docker stop $name | Out-Null; Assert-Docker }
    return
}

& (Join-Path $PSScriptRoot 'run-local.ps1') -PrepareOnly
$networks = @(docker network ls --format '{{.Name}}')
Assert-Docker
if ($networks -notcontains $edge) {
    docker network create --driver bridge --opt com.docker.network.bridge.enable_ip_masquerade=false $edge | Out-Null
    Assert-Docker
}
$edgeInfo = (docker network inspect $edge | ConvertFrom-Json)[0]
Assert-Docker
if ($edgeInfo.Driver -ne 'bridge' -or $edgeInfo.Options.'com.docker.network.bridge.enable_ip_masquerade' -ne 'false' -or $edgeInfo.EnableIPv6) {
    throw 'El puente de la interfaz debe carecer de NAT e IPv6.'
}
$rootPath = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$containers = @(docker ps -a --format '{{.Names}}')
Assert-Docker
if ($containers -notcontains $name) {
    $image = docker inspect --type container --format '{{.Image}}' egresados_backend
    Assert-Docker
    if ($image -notmatch '^sha256:[0-9a-f]{64}$') { throw 'La imagen local del backend no está disponible.' }
    $envLine = @(docker inspect --type container --format '{{range .Config.Env}}{{println .}}{{end}}' $runner) |
        Where-Object { $_ -match '^ASSISTANT_LAB_BOOTSTRAP_PASSWORD=[0-9a-f]{64}$' }
    Assert-Docker
    if (@($envLine).Count -ne 1) { throw 'La credencial interna del laboratorio no está disponible.' }
    $mounts = foreach ($folder in @('backend', 'frontend', 'docs/asistente')) {
        $source = Join-Path $rootPath $folder
        '--mount'
        "type=bind,source=$source,target=/usr/src/app/$folder,readonly"
    }
    $mediaRoot = Join-Path $rootPath '.assistant-lab/media'
    New-Item -ItemType Directory -Path $mediaRoot -Force | Out-Null
    $mounts += @('--mount', "type=bind,source=$mediaRoot,target=/tmp/red-alumni-farol")
    $env:ASSISTANT_LAB_BOOTSTRAP_PASSWORD = $envLine.Split('=',2)[1]
    try {
        docker create --pull never --name $name --network $network --memory 512m --cpus 1 `
            --publish "127.0.0.1:${port}:${port}" @mounts --env NODE_ENV=test --env ASSISTANT_LAB_BOOTSTRAP_PASSWORD `
            --entrypoint node $image backend/scripts/assistantWebLab.js $Modo | Out-Null
        Assert-Docker
    } finally {
        Remove-Item Env:ASSISTANT_LAB_BOOTSTRAP_PASSWORD -ErrorAction SilentlyContinue
    }
}

$mountsInfo = (docker inspect --type container --format '{{json .Mounts}}' $name) | ConvertFrom-Json
Assert-Docker
if (-not ($mountsInfo | Where-Object { $_.Destination -eq '/tmp/red-alumni-farol' })) {
    Write-Warning "El contenedor existente $name no tiene montado .assistant-lab/media en /tmp/red-alumni-farol; si se reemplaza el contenedor, respalda primero /tmp/red-alumni-farol en .assistant-lab/media."
}
$mode = docker inspect --type container --format '{{.HostConfig.NetworkMode}}' $name
Assert-Docker
$bindings = (docker inspect --type container --format '{{json .HostConfig.PortBindings}}' $name) | ConvertFrom-Json
Assert-Docker
$published = @($bindings.PSObject.Properties)
if ($mode -ne $network -or $published.Count -ne 1 -or $published[0].Name -ne "$port/tcp" -or
    @($published[0].Value).Count -ne 1 -or $published[0].Value[0].HostIp -ne '127.0.0.1' -or $published[0].Value[0].HostPort -ne "$port") {
    throw 'La interfaz requiere una red aislada y un solo puerto de loopback.'
}
$interfaces = (docker inspect --format '{{json .NetworkSettings.Networks}}' $name) | ConvertFrom-Json
Assert-Docker
if (@($interfaces.PSObject.Properties.Name | Where-Object { $_ -notin @($network, $edge) }).Count) {
    throw 'La interfaz de laboratorio está conectada a una red inesperada.'
}
if ($interfaces.PSObject.Properties.Name -notcontains $edge) {
    docker network connect --gw-priority 1 $edge $name
    Assert-Docker
}
docker start $db | Out-Null
Assert-Docker
for ($i = 0; $i -lt 25; $i++) {
    docker exec $db pg_isready -h 127.0.0.1 -U assistant_lab_owner -d red_alumni_ai_lab | Out-Null
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Milliseconds 400
}
Assert-Docker
docker start $name | Out-Null
Assert-Docker
for ($i = 0; $i -lt 40; $i++) {
    try {
        $context = Invoke-RestMethod -TimeoutSec 2 -Uri "$origin/api/asistente/contexto?pantalla=publico:portada"
        if ($context.ambito -eq 'publico') { Write-Output $origin; return }
    } catch {
        $running = docker inspect --type container --format '{{.State.Running}}' $name
        if ($running -ne 'true') { throw "La interfaz se detuvo durante el arranque. Consulta docker logs $name." }
    }
    Start-Sleep -Milliseconds 500
}
throw "La interfaz no respondió en $origin."
