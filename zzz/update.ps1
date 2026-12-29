# Zenless Zone Zero: reads your pulls and gets the pictures. gacha-hub.ps1 loads this file and calls Invoke-GameUpdate; it also
# brings $root, $Page, Write-Text, Read-Json, Set-Step, Show-Page and Read-Answer. Your data stays in zzz\data on this PC.
# Opening the search history in the game leaves its link in the game's own web cache, an ordinary file on this PC. That link is
# read from there, only ever sent to HoYoverse's own server, and never saved: it works for about a day.
$zDir = Join-Path $root "zzz"
$dataDir = Join-Path $zDir "data"
$artDir = Join-Path $dataDir "art"
New-Item -ItemType Directory -Force $dataDir, $artDir | Out-Null
$UA = @{ "User-Agent" = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Gacha-Hub" }

# channels: our number (the one the game's history uses), the one its address wants, and our name for the window
$channels = @(@("2", "2001", "Exclusive Channel"), @("3", "3001", "W-Engine Channel"), @("102", "12001", "Exclusive Rescreening"), @("103", "13001", "W-Engine Reverberation"), @("1", "1001", "Stable Channel"), @("5", "5001", "Bangboo Channel"))
# the servers' clocks, in hours from UTC: Europe, America, Asia, and Taiwan, Hong Kong and Macao
$clock = @{ prod_gf_eu = 1; prod_gf_us = -5; prod_gf_jp = 8; prod_gf_sg = 8 }

# ---------------------------------------------------------------- every agent, W-Engine and Bangboo, and the banners (lists.js, made by tools\zzz-lists.js)
# New ones come from the hub's own page on GitHub, looked at twice a day. Only names, dates and numbers are taken from it, each one checked,
# and written to data\lists.js by this script, so nothing that was downloaded can run on the page.
function Read-Lists([string]$text) {   # $null when it isn't a whole and proper list
    $m = [regex]::Match($text, '(?s)window\.(?:ZZZ_LISTS|__zzzLists)=(\{.*?\]\]\});'); if (-not $m.Success) { return $null }
    $j = $m.Groups[1].Value | ConvertFrom-Json; if ([string]$j.made -notmatch '^\d{4}-\d\d-\d\d( \d\d:\d\d)?$') { return $null }
    $it = [ordered]@{}; $bs = New-Object System.Collections.ArrayList
    foreach ($p in $j.items.PSObject.Properties) {
        $v = @($p.Value); if ($p.Name -notmatch '^\d{3,8}$' -or $v.Count -notin 4, 5 -or $v[1] -notin "a", "w", "b" -or $v[2] -notin 3, 4, 5) { return $null }
        foreach ($s in $v[0], $v[3], $v[4]) { if ([string]$s -match '[<>\\|\x00-\x1f]' -or ([string]$s).Length -gt 90) { return $null } }; if (-not $v[0]) { return $null }
        $it[$p.Name] = @([string]$v[0], [string]$v[1], [int]$v[2], [string]$v[3], [string]$v[4])
    }
    foreach ($b in $j.banners) {
        $ids = @($b[4]); if (@($b).Count -ne 5 -or $b[0] -notin 2, 3, 102, 103 -or $b[2] -notin 0, 1 -or -not $ids.Count) { return $null }
        foreach ($t in $b[1], $b[3]) { if ([string]$t -notmatch '^\d{4}-\d\d-\d\d \d\d:\d\d$') { return $null } }; foreach ($i in $ids) { if (-not $it.Contains([string]$i)) { return $null } }
        [void]$bs.Add(@([int]$b[0], [string]$b[1], [int]$b[2], [string]$b[3], [int[]]$ids))
    }
    return @{ made = [string]$j.made; items = $it; banners = $bs }
}
function Get-Lists {
    $own = Join-Path $dataDir "lists.js"; $best = Read-Lists ([IO.File]::ReadAllText((Join-Path $zDir "lists.js")))
    if (Test-Path -LiteralPath $own) { try { $x = Read-Lists ([IO.File]::ReadAllText($own)); if ($x -and [string]::CompareOrdinal($x.made, $best.made) -gt 0) { $best = $x } } catch { } } else { Write-Text $own "// newer lists than ../lists.js, when there are any`n" }
    $f = Join-Path $dataDir "lists.txt"; if ((Test-Path -LiteralPath $f) -and ((Get-Date) - (Get-Item -LiteralPath $f).LastWriteTime).TotalHours -lt 12) { return $best }
    try {
        $r = Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/spiritnova/gacha-hub/main/zzz/lists.js" -TimeoutSec 12 -Headers $UA
        $x = $(if ($r.RawContentLength -lt 1MB) { Read-Lists ([Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())) } else { $null })
        if ($x -and [string]::CompareOrdinal($x.made, $best.made) -gt 0 -and $x.items.Count -ge $best.items.Count * .95 -and $x.banners.Count -ge $best.banners.Count * .95) {
            Write-Text $own ("window.__zzzLists=" + ([ordered]@{ made = $x.made; items = $x.items; banners = $x.banners } | ConvertTo-Json -Depth 5 -Compress) + ";if(!window.ZZZ_LISTS||__zzzLists.made>ZZZ_LISTS.made)window.ZZZ_LISTS=__zzzLists;`n"); $best = $x
        }
        Write-Text $f $best.made
    } catch { }   # no internet, or GitHub is busy: the lists that are here do
    return $best
}
$items = @{}; $lists = Get-Lists
foreach ($p in $lists.items.GetEnumerator()) { $v = @($p.Value); $items[[string]$p.Key] = @{ n = [string]$v[0]; k = [string]$v[1]; q = [int]$v[2]; small = [string]$v[3]; large = [string]$v[4] } }
$kinds = @{ "Agents" = "a"; "Agent" = "a"; "W-Engines" = "w"; "W-Engine" = "w"; "Bangboo" = "b" }
# one pull, always under the same name, whatever language or tracker it came from
function New-Pull([string]$id, [string]$item, [string]$time, [string]$name, [string]$kind, [int]$q) {
    $x = $items[$item]; if ($x) { $name = $x.n; $kind = $x.k; $q = $x.q } elseif ($kinds[$kind]) { $kind = $kinds[$kind] }
    if (-not $name) { $name = "Item $item" }
    return [pscustomobject][ordered]@{ id = $id; i = $item; t = $time; n = $name; k = $kind; l = $q }
}

# ---------------------------------------------------------------- the game's folder and its web cache
function Read-Shared([string]$path) {   # also while the game has it open
    $f = New-Object IO.FileStream $path, ([IO.FileMode]::Open), ([IO.FileAccess]::Read), ([IO.FileShare]"ReadWrite, Delete")
    try { $ms = New-Object IO.MemoryStream; $f.CopyTo($ms); return [Text.Encoding]::GetEncoding(28591).GetString($ms.ToArray()) } finally { $f.Dispose() }
}
function Get-ZzzFolder {
    $kept = Join-Path $dataDir "game.txt"; $logs = Join-Path $env:USERPROFILE "AppData\LocalLow\miHoYo\ZenlessZoneZero"
    foreach ($n in "Player.log", "Player-prev.log") {
        $f = Join-Path $logs $n; if (-not (Test-Path -LiteralPath $f)) { continue }
        try { $m = [regex]::Match((Read-Shared $f), '[A-Za-z]:[\\/][^\r\n"<>|*?]*?ZenlessZoneZero_Data') } catch { continue }
        $d = $m.Value; if ($m.Success) { $d = [Text.Encoding]::UTF8.GetString([Text.Encoding]::GetEncoding(28591).GetBytes($d)) -replace '/', '\' }
        if ($d -and (Test-Path -LiteralPath $d)) { Write-Text $kept $d; return $d }
    }
    if (Test-Path -LiteralPath $kept) { $d = ([IO.File]::ReadAllText($kept)).Trim(); if ($d -and (Test-Path -LiteralPath $d)) { return $d } }
    return ""
}
# the cache files, newest first (every version of the game's browser has its own)
function Get-CacheText([string]$game) {
    $w = Join-Path $game "webCaches"; if (-not (Test-Path -LiteralPath $w)) { return }
    foreach ($f in @(Get-ChildItem -LiteralPath $w -Directory | ForEach-Object { Join-Path $_.FullName "Cache\Cache_Data\data_2" } | Where-Object { Test-Path -LiteralPath $_ } | Sort-Object { (Get-Item -LiteralPath $_).LastWriteTime } -Descending)) { try { Read-Shared $f } catch { } }
}
# the links in there, newest first: @{ host; region; auth }. Only HoYoverse's own servers, only the history's own kind of key
function Get-Links($texts) {
    $out = @(); $seen = @{}
    foreach ($t in $texts) {
        $L = @([regex]::Matches($t, 'https://([a-z0-9\-]+\.hoyoverse\.com)/[^\s"\0?]*\?([^\s"\0]*authkey=[^\s"\0]+)')); [array]::Reverse($L)
        foreach ($x in $L) {
            $q = @{}; foreach ($kv in $x.Groups[2].Value.Split("&")) { $i = $kv.IndexOf("="); if ($i -gt 0) { $q[$kv.Substring(0, $i)] = $kv.Substring($i + 1) } }
            if ($q.auth_appid -ne "webview_gacha" -or $q.game_biz -ne "nap_global" -or -not $clock.ContainsKey([string]$q.region) -or $q.authkey -notmatch '^[A-Za-z0-9%+/=_\-]{50,}$' -or $seen[$q.authkey]) { continue }
            $seen[$q.authkey] = 1; $h = $x.Groups[1].Value; if ($h -notmatch '^public-operation-[a-z\-]+\.hoyoverse\.com$') { $h = "public-operation-common-sg.hoyoverse.com" }
            $out += @{ host = $h; region = [string]$q.region; auth = "authkey_ver=$([int]$q.authkey_ver)&sign_type=$([int]$q.sign_type)&auth_appid=webview_gacha&authkey=$($q.authkey)" }
        }
    }
    return , $out
}

# ---------------------------------------------------------------- reading one channel, newest first. The server decides how many it
# hands out at a time (5, whatever size asks for), so only an empty page is the end of the history
# returns @{ state = ok | expired | busy; uid; list }. It stops at the newest pull already saved.
function Get-Channel($link, $c, $known) {
    $list = New-Object System.Collections.ArrayList; $uid = ""; $end = "0"
    for ($page = 1; $page -le 4000; $page++) {
        $url = "https://$($link.host)/common/gacha_record/api/getGachaLog?$($link.auth)&lang=en&region=$($link.region)&game_biz=nap_global&plat_type=pc&page=$page&size=20&gacha_type=$($c[1])&real_gacha_type=$($c[0])&end_id=$end"
        $j = $null
        foreach ($wait in 0, 2, 5, 10) {
            if ($wait) { Start-Sleep -Seconds $wait }
            try { $j = Invoke-RestMethod -UseBasicParsing -Uri $url -Headers $UA -TimeoutSec 25 } catch { $j = $null }
            if ($j -and [int]$j.retcode -ne -110) { break }   # -110: asked too quickly
        }
        if (-not $j -or [int]$j.retcode -eq -110) { return @{ state = "busy" } }
        if ([int]$j.retcode -ne 0) { return @{ state = "expired" } }
        $rows = @($j.data.list | Where-Object { $_ }); $old = $false; $from = $end
        foreach ($r in $rows) {
            $uid = [string]$r.uid; $end = [string]$r.id; if ($known.ContainsKey($end)) { $old = $true; break }
            if ($list.Count % 25 -eq 24) { Set-Step "$($c[2]): $($list.Count + 1) new pulls" }
            [void]$list.Add((New-Pull $end ([string]$r.item_id) ([string]$r.time) ([string]$r.name) ([string]$r.item_type) ([int]$r.rank_type + 1)))
        }
        if ($old -or -not $rows.Count -or $end -eq $from) { break }
        Start-Sleep -Milliseconds 350
    }
    return @{ state = "ok"; uid = $uid; list = $list }
}

# ---------------------------------------------------------------- saved pulls: data\<uid>.json. Every pull has the game's own number, so nothing can end up in there twice
function Read-Account([string]$uid) {
    $f = Join-Path $dataDir "$uid.json"; $a = @{ uid = $uid; updated = ""; region = ""; pools = @{} }; if (-not (Test-Path -LiteralPath $f)) { return $a }
    $j = Read-Json $f; if (-not $j) { throw "Your saved pulls could not be read, so nothing was changed." }
    $a.updated = [string]$j.updated; $a.region = [string]$j.region; foreach ($p in $j.pools.PSObject.Properties) { $a.pools[$p.Name] = @($p.Value) }
    return $a
}
function Save-Account($a) {
    $f = Join-Path $dataDir "$($a.uid).json"; if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination "$f.bak" -Force }
    $o = [ordered]@{}; foreach ($c in $channels) { if ($a.pools[$c[0]]) { $o[$c[0]] = @($a.pools[$c[0]]) } }
    Write-Text $f ([ordered]@{ uid = $a.uid; region = $a.region; updated = $a.updated; pools = $o } | ConvertTo-Json -Depth 5 -Compress); Write-Text (Join-Path $dataDir "current.txt") $a.uid
}
# puts $list into a channel, in the order the pulls were made. Returns how many were new
function Add-Pulls($a, [string]$ch, $list) {
    $all = New-Object 'System.Collections.Generic.SortedDictionary[string,object]' ([StringComparer]::Ordinal)
    foreach ($r in @($a.pools[$ch])) { if ($r) { $all[([string]$r.id).PadLeft(24, "0")] = $r } }; $had = $all.Count
    foreach ($r in $list) { $all[([string]$r.id).PadLeft(24, "0")] = $r }
    $a.pools[$ch] = @($all.Values); return $all.Count - $had
}
function Get-Current { $f = Join-Path $dataDir "current.txt"; if (Test-Path -LiteralPath $f) { return ([IO.File]::ReadAllText($f)).Trim() } return "" }

# ---------------------------------------------------------------- a backup from another tracker: rng.moe's own file, or UIGF, the one many trackers share
function Import-Backup([string]$file) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { return @{ state = "error"; msg = "That file can't be found." } }
    $no = @{ state = "error"; msg = "That file isn't a Zenless Zone Zero backup this can read. It takes the ones from rng.moe and UIGF files." }
    try { $j = [IO.File]::ReadAllText($file, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { return $no }
    Write-Host "Reading your backup..." -ForegroundColor Cyan
    # who it belongs to and which clock to use: rng.moe leaves both out, but the game's cache knows
    $me = Get-Current; $region = ""; if ($me) { $region = (Read-Account $me).region }
    if (-not $me -or -not $region) {
        $g = Get-ZzzFolder; $texts = @(); if ($g) { $texts = @(Get-CacheText $g) }
        if (-not $region) { foreach ($t in $texts) { $m = [regex]::Match($t, '[?&]region=(prod_gf_(?:eu|us|jp|sg))\b'); if ($m.Success) { $region = $m.Groups[1].Value; break } } }
        if (-not $me) { $u = @($texts | ForEach-Object { [regex]::Matches($_, '[?&]badge_uid=(\d{6,12})\b') } | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique); if ($u.Count -eq 1) { $me = $u[0] } else { $me = "backup" } }
    }
    $hours = $(if ($region) { $clock[$region] } else { [TimeZoneInfo]::Local.BaseUtcOffset.TotalHours }); $map = @{}; foreach ($c in $channels) { $map[$c[1]] = $c[0] }
    $in = @()   # @{ uid; region; pools = @{ channel = pulls } }
    if ($j.game -eq "zzz" -and $j.data.profiles) {
        $prof = $j.data.profiles.([string]$j.data.curProfileId); if (-not $prof) { $prof = @($j.data.profiles.PSObject.Properties)[0].Value }
        $it = $prof.stores.'0'.items; if (-not $it) { return $no }; $P = @{}
        foreach ($ch in $it.PSObject.Properties) { if (-not $map[$ch.Name]) { continue }
            $P[$map[$ch.Name]] = @($ch.Value | Where-Object { [string]$_.uid -match '^\d{12,24}$' } | ForEach-Object { New-Pull ([string]$_.uid) ([string]$_.id) ([DateTimeOffset]::FromUnixTimeMilliseconds([long]$_.timestamp).UtcDateTime.AddHours($hours).ToString("yyyy-MM-dd HH:mm:ss")) "" "" ([int]$_.rarity + 1) }) }
        $in += @{ uid = $me; region = $region; pools = $P }
    } elseif ($j.nap) {
        foreach ($e in @($j.nap)) { if ([string]$e.uid -notmatch '^\d{6,12}$') { continue }; $P = @{}
            foreach ($r in @($e.list)) { $ch = [string]$r.gacha_type; if ([string]$r.id -notmatch '^\d{12,24}$' -or -not ($channels | Where-Object { $_[0] -eq $ch })) { continue }; if (-not $P[$ch]) { $P[$ch] = New-Object System.Collections.ArrayList }
                [void]$P[$ch].Add((New-Pull ([string]$r.id) ([string]$r.item_id) ([string]$r.time) ([string]$r.name) ([string]$r.item_type) $(if ($r.rank_type) { [int]$r.rank_type + 1 } else { 3 }))) }
            $in += @{ uid = [string]$e.uid; region = ""; pools = $P } }
    }
    $total = 0; $new = 0; foreach ($x in $in) { foreach ($ch in @($x.pools.Keys)) { $total += @($x.pools[$ch]).Count } }; if (-not $total) { return $no }
    foreach ($x in $in) {
        $a = Read-Account $x.uid; if ($x.region) { $a.region = $x.region }; foreach ($c in $channels) { if ($x.pools[$c[0]]) { $n = Add-Pulls $a $c[0] @($x.pools[$c[0]]); $new += $n; Write-Host ("  {0,-24} {1} pulls" -f $c[2], @($a.pools[$c[0]]).Count) } }
        Save-Account $a   # its date stays as it was: a backup says nothing about how new its pulls are
    }
    return @{ state = "ok"; msg = $(if ($new) { "$new pulls added from your backup" } else { "Everything in that backup was here already" }) }
}

# ---------------------------------------------------------------- new pulls from the game
function Update-Zzz {
    $g = Get-ZzzFolder; if (-not $g) { return @{ state = "nogame"; msg = "Zenless Zone Zero wasn't found on this PC. Start the game once, then try again." } }
    $links = Get-Links @(Get-CacheText $g)
    if (-not $links.Count) { return @{ state = "nolink"; msg = "The game hasn't saved a history link yet." } }
    $me = Get-Current; $a = $null; $new = 0; $bad = 0; $lk = $null; $got = @{}; $known = @{}; $uid = ""
    if ($me) { $a = Read-Account $me; foreach ($ch in $a.pools.Keys) { foreach ($r in $a.pools[$ch]) { $known[[string]$r.id] = 1 } } }
    foreach ($try in @($links | Select-Object -First 4)) { $r = Get-Channel $try $channels[0] $known; if ($r.state -ne "expired") { $lk = $try; break } }
    if (-not $lk) { return @{ state = "expired"; msg = "The game's history link is too old. Your saved pulls are safe." } }
    Set-Step "Reading your Zenless Zone Zero pulls..."; Show-Page   # nothing left to ask
    foreach ($c in $channels) {
        if ($c[0] -ne $channels[0][0]) { Start-Sleep -Milliseconds 350; $r = Get-Channel $lk $c $known }
        if ($r.state -ne "ok") { $bad++; Write-Host ("  {0}: {1}" -f $c[2], $r.state) -ForegroundColor Yellow; continue }
        if ($r.uid) { $uid = $r.uid }; $got[$c[0]] = $r.list
    }
    if (-not $uid) { $uid = $me }
    if (-not $uid) { return @{ state = $(if ($bad) { "busy" } else { "ok" }); msg = $(if ($bad) { "The game's server was busy. Try again in a minute." } else { "The game has no pulls from the last six months." }) } }
    if ($uid -ne $me) {   # another account, or the first pulls after a backup that didn't say whose it was
        if ($me -and $me -ne "backup") { Write-Host "  This is another account: $uid" }
        $b = $a; $a = Read-Account $uid; if ($me -eq "backup") { foreach ($ch in @($b.pools.Keys)) { [void](Add-Pulls $a $ch $b.pools[$ch]) }; Move-Item -LiteralPath (Join-Path $dataDir "backup.json") -Destination (Join-Path $dataDir "backup.json.bak") -Force }
    }
    $a.region = $lk.region
    foreach ($c in $channels) { if ($got.ContainsKey($c[0])) { if ($got[$c[0]].Count) { $new += Add-Pulls $a $c[0] $got[$c[0]] }; if ($a.pools[$c[0]]) { Write-Host ("  {0,-24} {1} pulls" -f $c[2], @($a.pools[$c[0]]).Count) } } }
    if (-not $bad) { $a.updated = (Get-Date).ToString("yyyy-MM-dd HH:mm") }
    Save-Account $a
    if ($bad) { return @{ state = "busy"; msg = "The game's server was busy, so some channels weren't updated. Try again in a minute." } }
    return @{ state = "ok"; msg = $(if ($new -eq 1) { "1 new pull" } elseif ($new) { "$new new pulls" } else { "Up to date" }) }
}

# ---------------------------------------------------------------- pictures: downloaded once, kept on this PC
function Get-Key([string]$n) { return ($n.ToLowerInvariant() -replace '[^a-z0-9]', '') }
function Get-Kind([byte[]]$b) { if ($b.Length -lt 200) { return "" }; $h = [BitConverter]::ToString($b, 0, 4); if ($h -eq "52-49-46-46") { return "webp" }; if ($h -eq "89-50-4E-47") { return "png" }; if ($h -like "FF-D8-FF*") { return "jpg" }; if ($h -eq "77-4F-46-32") { return "woff2" }; return "" }
# everything the Collection can show, and the currencies for the Pull Planner. The one Bangboo with an Agent's name gets "boo" after it, like in zzz.js
function Update-Art {
    $want = @{}; foreach ($id in $items.Keys) { if ($items[$id].q -gt 3) { $want[$id] = 1 } }; $agents = @{}; foreach ($x in $items.Values) { if ($x.k -eq "a") { $agents[(Get-Key $x.n)] = 1 } }
    $have = @{}; foreach ($f in Get-ChildItem -LiteralPath $artDir -File) { $have[$f.BaseName] = 1 }
    $need = @(); foreach ($id in $want.Keys) { $x = $items[$id]; $k = Get-Key $x.n; if ($x.k -eq "b" -and $agents[$k]) { $k += "boo" }; if ($x.small -and -not $have["s-$k"]) { $need += , @("s-$k", $x.small, $(if ($x.k -eq "a") { "" } else { "/scale-to-width-down/240" })) }; if ($x.large -and $x.k -eq "a" -and -not $have["l-$k"]) { $need += , @("l-$k", $x.large, "/scale-to-width-down/460") } }
    foreach ($c in @("poly", "Polychrome"), @("mono", "Monochrome"), @("tape", "Encrypted Master Tape"), @("res", "Residual Signal"), @("fad", "Fading Signal")) { if (-not $have["i-$($c[0])"]) { $need += , @("i-$($c[0])", "Item $($c[1]).png", "/scale-to-width-down/96") } }
    $triedFile = Join-Path $artDir "tried.json"; $tried = Read-Json $triedFile; $today = (Get-Date).ToString("yyyy-MM-dd"); $names = (@($need | ForEach-Object { $_[0] }) | Sort-Object) -join ","
    if (-not $need.Count -or ($tried -and $tried.at -eq $today -and $tried.names -eq $names)) { return }   # what the wiki doesn't have is looked for once a day
    [Net.ServicePointManager]::DefaultConnectionLimit = 8; $get = New-Object System.Collections.ArrayList
    Set-Step "Getting $($need.Count) pictures..."
    for ($i = 0; $i -lt $need.Count; $i += 50) {
        $part = @($need[$i..([Math]::Min($i + 49, $need.Count - 1))]); $url = @{}
        $j = Invoke-RestMethod -UseBasicParsing -Headers $UA -TimeoutSec 25 -Uri ("https://zenless-zone-zero.fandom.com/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=" + [uri]::EscapeDataString((@($part | ForEach-Object { "File:" + $_[1] }) -join "|")))
        foreach ($p in $j.query.pages.PSObject.Properties) { if ($p.Value.imageinfo) { $url[([string]$p.Value.title -replace '^File:', '')] = [string]@($p.Value.imageinfo)[0].url } }
        foreach ($w in $part) {
            $u = $url[$w[1]]; if ($u -notmatch '^https://static\.wikia\.nocookie\.net/zenless-zone-zero/') { continue }
            [void]$get.Add(@($w[0], ($u -replace '\?', "$($w[2])?")))
        }
    }
    for ($i = 0; $i -lt $get.Count; $i += 8) {   # eight at a time
        $now = @(foreach ($g in $get[$i..([Math]::Min($i + 7, $get.Count - 1))]) { $wc = New-Object Net.WebClient; $wc.Headers["User-Agent"] = $UA["User-Agent"]; @{ to = $g[0]; wc = $wc; job = $wc.DownloadDataTaskAsync($g[1]) } })
        try { [void][Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]@($now | ForEach-Object { $_.job }), 40000) } catch { }   # one that failed is asked for again tomorrow
        foreach ($x in $now) { if ($x.job.Status -eq "RanToCompletion") { $k = Get-Kind $x.job.Result; if ($k -and $k -ne "woff2") { [IO.File]::WriteAllBytes((Join-Path $artDir "$($x.to).$k"), $x.job.Result) } } else { $x.wc.CancelAsync() }; $x.wc.Dispose() }
        if ($i % 24 -eq 16) { Set-Step "Pictures: $($i + $now.Count) of $($get.Count)" }
    }
    Write-Text $triedFile (@{ at = $today; names = $names } | ConvertTo-Json -Compress)
}
# ---------------------------------------------------------------- the look: logo, lettering and font from the game's official site. Everything else on
# the page is drawn by look\look.css, so without them it only misses the lettering. $true when they're all there
$lookDir = Join-Path $dataDir "look"; $lookSite = "https://zenless.hoyoverse.com"
$lookFiles = @(@("logo.png", "img/logo.1e072ee.png"), @("z.png", "img/fill-bg.c5ecc5f.png"), @("word.png", "img/fill-text.b4d7ce4.png"), @("font.woff2", "fonts/hongmengti.7e79f4e.woff2"))
function Update-Look {
    $need = @($lookFiles | Where-Object { -not (Test-Path -LiteralPath (Join-Path $lookDir $_[0])) }); if (-not $need.Count) { return $true }
    New-Item -ItemType Directory -Force $lookDir | Out-Null; $tried = Join-Path $lookDir "tried.txt"; $today = (Get-Date).ToString("yyyy-MM-dd")
    if ((Test-Path -LiteralPath $tried) -and ([IO.File]::ReadAllText($tried)).Trim() -eq $today) { return $false }
    Set-Step "Getting the look from the official site..."; $wc = New-Object Net.WebClient; $bad = 0; $now = ""; $off = $false
    $get = { param($path, $out) try { $wc.Headers["User-Agent"] = $UA["User-Agent"]; $b = $wc.DownloadData("$lookSite/_nuxt/$path"); if ($b.Length -gt 8MB -or (Get-Kind $b) -ne [IO.Path]::GetExtension($out).Trim(".")) { return $false }; [IO.File]::WriteAllBytes((Join-Path $lookDir $out), $b); return $true } catch { return $false } }
    foreach ($w in $need) {
        if ($off) { $bad++; continue }; if (& $get $w[1] $w[0]) { continue }
        if (-not $now) {   # the site was updated and its files have new codes in their names: read them out of its own styles
            try { $h = $wc.DownloadString("$lookSite/en-us/main"); $now = $h; foreach ($m in @([regex]::Matches($h, '/_nuxt/([\w./\-]+\.(?:css|js))') | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique)) { try { $now += $wc.DownloadString("$lookSite/_nuxt/$m") } catch { } } } catch { $off = $true; $bad++; continue }
        }
        $m = [regex]::Match($now, [regex]::Replace([regex]::Escape($w[1]), '\\\.[0-9a-f]{7}\\\.', '\.[0-9a-f]{7}\.')); if (-not $m.Success -or -not (& $get $m.Value $w[0])) { $bad++ }
    }
    $wc.Dispose(); if ($off) { Write-Host "  The official site can't be reached. Trying again next time." -ForegroundColor Yellow } elseif ($bad) { Write-Text $tried $today } else { Remove-Item -LiteralPath $tried -ErrorAction SilentlyContinue }
    return -not $bad
}

function Write-ZzzData($res) {
    $look = $false; try { $look = [bool](Update-Look) } catch { Write-Host "Look: $($_.Exception.Message)" -ForegroundColor Yellow }
    $me = Get-Current; $a = @{ uid = ""; updated = ""; pools = @{} }; if ($me) { try { $a = Read-Account $me } catch { } }
    try { Update-Art } catch { Write-Host "Pictures: $($_.Exception.Message)" -ForegroundColor Yellow }
    $art = [ordered]@{}; foreach ($f in @(Get-ChildItem -LiteralPath $artDir -File | Where-Object { $_.Extension -in ".webp", ".png", ".jpg" } | Sort-Object Name)) { $art[$f.BaseName] = "data/art/" + $f.Name }
    if (Get-Command Save-PicCopies -ErrorAction SilentlyContinue) { try { Save-PicCopies $dataDir "zzz" @(foreach ($c in $channels) { foreach ($r in @($a.pools[$c[0]])) { if ($r -and $r.l -ge 4) { $k = Get-Key $r.n; "s-$k"; if ($r.k -eq "a") { "l-$k" } elseif ($r.k -eq "b") { "s-${k}boo" } } } }) } catch { Write-Host "Pictures: $($_.Exception.Message)" -ForegroundColor Yellow } }   # for the share card
    $pools = [ordered]@{}; foreach ($c in $channels) { if ($a.pools[$c[0]]) { $pools[$c[0]] = [ordered]@{ records = @($a.pools[$c[0]] | ForEach-Object { [ordered]@{ t = $_.t; n = $_.n; k = $_.k; l = $_.l } }) } } }
    $o = [ordered]@{ uid = $(if ($a.uid -eq "backup") { "" } else { $a.uid }); region = [string]$a.region; updated = $a.updated; ran = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); state = $res.state; msg = $res.msg; look = $look; pools = $pools; art = $art }
    Write-Text (Join-Path $dataDir "data.js") ("window.__zzz(" + ($o | ConvertTo-Json -Depth 6 -Compress) + ");")
}

# $Import: a backup file to add. $Ask: the window may ask you to open the history in the game; only Zenless Zone Zero.bat does,
# because the link is too old on most days and the hub shouldn't stop for that every time.
function Invoke-GameUpdate([switch]$NewLink, [switch]$Ask, [string]$Link = "", [string]$Import = "") {
    try {
        if ($Import) { $res = Import-Backup $Import; if ($res.state -eq "ok") { $u = Update-Zzz; if ($u.state -eq "ok" -and $u.msg -match '^\d') { $res.msg += ", and " + $u.msg + " from the game" } } }
        else {
            $res = Update-Zzz; $mine = $Page -eq "zzz"
            while ($res.state -in "nolink", "expired" -and $Ask -and $mine) {
                Write-Host ""; Write-Host $res.msg -ForegroundColor Yellow
                Write-Host "To read your new pulls: start Zenless Zone Zero, open Signal Search, then its history, and wait until the list shows."
                if ((Read-Answer "Then press Enter here. Or type S and press Enter to skip") -match '^\s*s') { break }
                $res = Update-Zzz
            }
            if ($res.state -in "nolink", "expired", "nogame" -and (Get-Current)) { $res.msg = $(if ($mine) { "No new pulls read. To update, open the history in Signal Search first." } else { "" }) }   # what you have is still shown, with its date
        }
    } catch { $res = @{ state = "error"; msg = "Something went wrong: $($_.Exception.Message)" } }
    Show-Page; Write-ZzzData $res
    return $res
}
