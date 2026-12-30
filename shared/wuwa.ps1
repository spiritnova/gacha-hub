# Wuthering Waves: the WuWa app reads the pulls with a script of its own, which also works without the hub. gacha-hub.ps1 loads this file to
# run that script in the background, without opening its page, and follows it through the app's own status file and what it prints.
function Read-AppStatus([string]$dir) {   # { state, msg, at }, or $null
    $f = Join-Path $dir "wuwa-data\status.js"; if (-not (Test-Path -LiteralPath $f)) { return $null }
    try {
        $m = [regex]::Match([IO.File]::ReadAllText($f), '(?s)__wuwaStatus\((\{.*\})\)'); if (-not $m.Success) { return $null }
        $j = $m.Groups[1].Value | ConvertFrom-Json; return @{ state = [string]$j.state; msg = [string]$j.msg; at = (Get-Item -LiteralPath $f).LastWriteTimeUtc }
    } catch { return $null }   # it's being written right now
}
function Get-AppCounts([string]$dir) {   # how many pulls are saved, for each UID
    $n = @{}; foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $dir "wuwa-data") -Filter *.json -File -ErrorAction SilentlyContinue | Where-Object { $_.BaseName -match '^\d+$' })) { $n[$f.BaseName] = [regex]::Matches([IO.File]::ReadAllText($f.FullName), '"cardPoolType"').Count }
    return $n
}
function Start-AppPulls($c) {
    $dir = Get-GameDir $c
    # what a run left behind when its window was closed half way
    foreach ($f in @(Get-ChildItem -LiteralPath ([IO.Path]::GetTempPath()) -Filter "hub-*.txt" -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^hub-[0-9a-f]{32}\.txt$' -and $_.LastWriteTime -lt (Get-Date).AddMinutes(-30) })) { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue }
    return @{ c = $c; dir = $dir; p = $null; log = ""; at = [DateTime]::UtcNow; other = $false; had = (Get-AppCounts $dir); ready = $false; over = $false; step = ""; out = $null }
}
# Looks how far it is. ready: the new pulls are saved (it goes on with banners and guides). over: done, and out says how it went
function Step-AppPulls($a) {
    if ($a.over) { return }
    $s = Read-AppStatus $a.dir; $now = [DateTime]::UtcNow
    if (-not $a.p) {
        # its own .bat was started a moment ago: two at once would write the same files, so this one waits and takes what that one read
        if ($s -and $s.state -eq "loading" -and ($now - $s.at).TotalSeconds -lt 45 -and ($now - $a.at).TotalMinutes -lt 10) { $a.other = $true; return }
        if ($a.other -and $s -and $s.state -ne "loading") { Complete-AppPulls $a $s ""; return }
        $a.log = Join-Path ([IO.Path]::GetTempPath()) ("hub-" + [guid]::NewGuid().ToString("N") + ".txt"); $a.at = $now
        $a.p = Start-Process (Join-Path $PSHOME "powershell.exe") -WindowStyle Hidden -PassThru -WorkingDirectory $a.dir -RedirectStandardOutput $a.log -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "{0}" {1}' -f (Join-Path $a.dir $a.c.main), $a.c.rerun)
        [void]$a.p.Handle   # without this Windows forgets how it ended
        return
    }
    $own = $s -and $s.at -ge $a.at.AddSeconds(-1)
    if ($a.p.HasExited) {
        $t = ""; try { $t = [IO.File]::ReadAllText($a.log); Remove-Item -LiteralPath $a.log -Force } catch { }
        Complete-AppPulls $a $(if ($own) { $s } else { $null }) $t
    } elseif ($own -and $s.msg -match '^(Pulls updated|Checking)') { $a.ready = $true }
    elseif (($now - $a.at).TotalMinutes -gt 20) { $a.over = $true; $a.out = New-AppAnswer "busy" "It's still working. Your new pulls show up the next time you open the hub." }
    if ($own) { $a.step = $s.msg }
}
function New-AppAnswer([string]$state, [string]$msg) { return [ordered]@{ state = $state; msg = $msg; ran = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() } }
function Complete-AppPulls($a, $s, [string]$said) {
    $a.over = $true; $new = 0; $now = Get-AppCounts $a.dir; foreach ($u in $now.Keys) { $new += [Math]::Max(0, $now[$u] - [int]$a.had[$u]) }
    $how = "Open Convene, then History in the game and press Update pulls."
    $a.out = $(
        if (-not $s -or $s.state -eq "loading") { New-AppAnswer "error" "Something went wrong. Start $($a.c.start) in its folder to see what." }
        elseif ($s.msg -match '^No pulls yet') { New-AppAnswer "nolink" $how }
        elseif ($s.msg -match '^(Import|Nothing new in that file)') { New-AppAnswer $(if ($s.state -eq "error") { "error" } else { "ok" }) $s.msg }
        elseif ($s.state -eq "error") { New-AppAnswer "error" $s.msg }
        elseif ($said -match 'None of the \d+ link\(s\) worked\. Last error: API error') { New-AppAnswer "expired" "Your link has expired. $how" }
        elseif ($said -match 'None of the \d+ link\(s\) worked|(?m)^Fetch failed') { New-AppAnswer "busy" "The game's server can't be reached right now. Your saved pulls are safe." }
        elseif ($said -match "Couldn't find a convene link" -or $s.msg -match '^Showing saved data') { New-AppAnswer "expired" "There's no new link to your pulls. $how" }
        elseif ($new) { New-AppAnswer "ok" "$new new pull$(if ($new -ne 1) { 's' })" }
        else { New-AppAnswer "ok" "Up to date" }
    )
}
