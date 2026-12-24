# Opens the Godot version. Friends at this address meet in it: ws://127.0.0.1:5192/village (change it in Rooms).
$exe = Join-Path $PSScriptRoot 'godot\build\Lampfolk.exe'
if (-not (Test-Path $exe)) { Write-Host 'Not built yet. Run: npm run godot'; exit 1 }
Start-Process $exe
