Get-CimInstance Win32_Process -Filter "Name = 'php.exe'" | ForEach-Object {
    Write-Output "$($_.ProcessId) : $($_.CommandLine)"
}
