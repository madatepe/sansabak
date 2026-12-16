$pgData = Join-Path $env:LOCALAPPDATA "sansabak-pgdata"
$pgCtl = "C:\Program Files\PostgreSQL\16\bin\pg_ctl.exe"
if (-not (Test-Path $pgData)) {
  Write-Error "Postgres veri klasoru yok: $pgData"
  exit 1
}
& $pgCtl -D $pgData status
if ($LASTEXITCODE -ne 0) {
  & $pgCtl -D $pgData -l (Join-Path $env:LOCALAPPDATA "sansabak-pg.log") start
}
