param([switch]$PrepareOnly)

$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$labNetwork = 'egresados_ai_lab_net'
$labDb = 'egresados_ai_lab_db'
$labRunner = 'egresados_ai_lab_runner'

function Assert-DockerResult {
    if ($LASTEXITCODE -ne 0) { throw 'No se completó la operación Docker de laboratorio.' }
}

$backendImage = docker inspect --type container --format '{{.Image}}' egresados_backend
Assert-DockerResult
if ($backendImage -notmatch '^sha256:[0-9a-f]{64}$') { throw 'La imagen local del backend no está disponible.' }

$networkFound = @(docker network ls --format '{{.Name}}') -contains $labNetwork
Assert-DockerResult
if (-not $networkFound) {
    docker network create --internal $labNetwork | Out-Null
    Assert-DockerResult
}
$isInternal = docker network inspect --format '{{.Internal}}' $labNetwork
Assert-DockerResult
if ($isInternal -ne 'true') { throw 'La red del laboratorio debe ser interna.' }

$containers = @(docker ps -a --format '{{.Names}}')
Assert-DockerResult
$dbExists = $containers -contains $labDb
$runnerExists = $containers -contains $labRunner
if ($dbExists -ne $runnerExists) {
    throw 'El laboratorio está incompleto. Conserva los contenedores y revisa el aprovisionamiento.'
}

if (-not $dbExists) {
    $labPassword = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
    docker create --pull never --name $labDb --network $labNetwork --memory 384m --cpus 1 `
        --mount 'type=volume,source=egresados_ai_lab_data,target=/var/lib/postgresql/data' `
        --env 'POSTGRES_DB=red_alumni_ai_lab' --env 'POSTGRES_USER=assistant_lab_owner' `
        --env 'POSTGRES_HOST_AUTH_METHOD=scram-sha-256' --env "POSTGRES_PASSWORD=$labPassword" `
        postgres:16 -c shared_buffers=64MB -c max_connections=30 | Out-Null
    Assert-DockerResult
    $mountOptions = foreach ($folder in @('backend','frontend','docs/asistente','pruebas_desarrollo','documentacion')) {
        $source = Join-Path $projectRoot $folder
        '--mount'
        "type=bind,source=$source,target=/usr/src/app/$folder,readonly"
    }
    docker create --pull never --name $labRunner --network $labNetwork --memory 512m --cpus 1 `
        @mountOptions --env 'NODE_ENV=test' --env "ASSISTANT_LAB_BOOTSTRAP_PASSWORD=$labPassword" `
        --entrypoint node $backendImage backend/scripts/assistantLab.js | Out-Null
    Assert-DockerResult
}

foreach ($name in @($labDb, $labRunner)) {
    $actual = docker inspect --type container --format '{{.HostConfig.NetworkMode}}' $name
    Assert-DockerResult
    if ($actual -ne $labNetwork) { throw 'Un contenedor de laboratorio está en una red inesperada.' }
    $bindings = docker inspect --type container --format '{{json .HostConfig.PortBindings}}' $name
    Assert-DockerResult
    if ($bindings -notin @('null','{}')) { throw 'El laboratorio tiene puertos publicados.' }
}

if ($PrepareOnly) { return }

$running = docker inspect --type container --format '{{.State.Running}}' $labDb
Assert-DockerResult
$startedHere = $running -ne 'true'
if ($startedHere) {
    docker start $labDb | Out-Null
    Assert-DockerResult
}

try {
    $ready = $false
    for ($attempt = 0; $attempt -lt 25; $attempt++) {
        docker exec $labDb pg_isready -h 127.0.0.1 -U assistant_lab_owner -d red_alumni_ai_lab | Out-Null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Milliseconds 400
    }
    if (-not $ready) { throw 'PostgreSQL de laboratorio no está preparado.' }
    docker start -a $labRunner
    Assert-DockerResult
} finally {
    if ($startedHere) {
        docker stop $labDb | Out-Null
        Assert-DockerResult
    }
}
