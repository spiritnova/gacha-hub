<#
This script captures the Revelation Records (gacha history) keys for the game
"Silver Palace" and builds an import string for TrackMyPulls.

The game does not keep its history links in a log or web cache, so the script runs
a small local proxy for the length of the run:
  1. It creates a temporary certificate and asks Windows to trust it. Its private
     key is deleted right away and it only covers the gacha history hosts.
  2. It points Windows at a proxy script (PAC) that sends ONLY the gacha history
     hosts (pd-release-*-gacha.silverpalacegame.com) through the local proxy.
     Every other connection goes direct and is never inspected.
  3. While you open banners in game (one is enough, you do not need all of them), it
     reads each banner key from the request, checks that the key works, and builds the
     import string. The string is a query string, so each part is named:
       uid=<UID>&world=<server>&region=<region>&host=<history server>&pool_<id>=<key>&...
     (region only appears when the game reports it; there is one pool_ entry per banner)
  4. When it ends (also on Ctrl+C or an error) it restores your proxy settings
     and removes the temporary certificate.

Disclaimer: This script may not work correctly if the game has been modified by
third-party tools or mods, or while another VPN or proxy is running. 

Changed for Gacha Hub: the link is handed straight to the hub, and the messages no longer mention the
TrackMyPulls website. Everything else is as published: github.com/an2nin/trackmypulls-gacha-data,
static/import/sp.ps1, commit 60f1c98 (24 Dec 2026).

MIT License

Copyright (c) 2026 an2nin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
#>
[CmdletBinding()]
param([string]$OutFile = "")   # added for Gacha Hub: the link goes to this file instead of the clipboard

# PowerShell 5.1 on older Windows may not enable TLS 1.2 by default
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'


# The game has 5 banners; each one gets its own key. Any number of them can be imported,
# so this only decides whether the note at the end is shown.
$expectedBanners = 5

# Every server region has its own history host on the same pattern:
# pd-release-<region>-gacha.silverpalacegame.com (seen so far: asia, hmt).
# Only hosts that match are intercepted; everything else is tunnelled untouched.
$gachaHostPattern = '^pd-release-[a-z0-9]+-gacha\.silverpalacegame\.com$'
$gachaPacPattern = 'pd-release-*-gacha.silverpalacegame.com'
$gachaCertName = '*.silverpalacegame.com'
$listPath = '/server/index.php/gacha/get_list'
$certName = 'TrackMyPulls Silver Palace Temp'
$inetKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'

# Capture state, filled in by Receive-ProxyEvent
$script:Meta = @{}
$script:Pools = [ordered]@{}
$script:PendingPool = $null
$script:SeenTokens = @{}
$script:UnknownCount = 0
$script:RequestCount = 0
$script:ShownTlsError = $false

$proxySource = @'
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

public class TmpSpGachaProxy
{
    public readonly ConcurrentQueue<string> Events = new ConcurrentQueue<string>();
    public int Port;
    private readonly Regex hostPattern;
    private readonly string pacPattern;
    private readonly X509Certificate2 cert;
    private TcpListener listener;
    private volatile bool running;

    public TmpSpGachaProxy(string hostPattern, string pacPattern, X509Certificate2 cert)
    {
        this.hostPattern = new Regex(hostPattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        this.pacPattern = pacPattern;
        this.cert = cert;
    }

    public void Start()
    {
        listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        Port = ((IPEndPoint)listener.LocalEndpoint).Port;
        running = true;
        Task.Run((Func<Task>)AcceptLoop);
    }

    public void Stop()
    {
        running = false;
        try { listener.Stop(); } catch { }
    }

    public string PacScript()
    {
        return "function FindProxyForURL(url, host) {\n" +
               "  if (shExpMatch(host, \"" + pacPattern + "\")) return \"PROXY 127.0.0.1:" + Port + "\";\n" +
               "  return \"DIRECT\";\n}\n";
    }

    private async Task AcceptLoop()
    {
        while (running)
        {
            TcpClient client;
            try { client = await listener.AcceptTcpClientAsync(); }
            catch { if (!running) return; continue; }
            TcpClient c = client;
            Task ignored = Task.Run(() => Handle(c));
        }
    }

    private async Task Handle(TcpClient client)
    {
        using (client)
        {
            try
            {
                client.NoDelay = true;
                NetworkStream ns = client.GetStream();
                string head = await ReadHead(ns);
                if (head == null) return;
                string first = head.Substring(0, head.IndexOf("\r\n"));
                string[] parts = first.Split(' ');
                if (parts.Length < 2) return;

                if (parts[0] == "GET" && parts[1].StartsWith("/sp.pac"))
                {
                    byte[] body = Encoding.ASCII.GetBytes(PacScript());
                    await WriteAscii(ns, "HTTP/1.1 200 OK\r\nContent-Type: application/x-ns-proxy-autoconfig\r\n" +
                        "Cache-Control: no-store\r\nContent-Length: " + body.Length + "\r\nConnection: close\r\n\r\n");
                    await ns.WriteAsync(body, 0, body.Length);
                    return;
                }

                if (parts[0] == "CONNECT")
                {
                    string target = parts[1];
                    string h = target;
                    int port = 443;
                    int i = target.LastIndexOf(':');
                    if (i > 0) { h = target.Substring(0, i); port = int.Parse(target.Substring(i + 1)); }
                    await WriteAscii(ns, "HTTP/1.1 200 Connection Established\r\n\r\n");
                    if (hostPattern.IsMatch(h)) await Mitm(ns, h, port);
                    else await Tunnel(ns, h, port);
                    return;
                }

                await WriteAscii(ns, "HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
            }
            catch (Exception e)
            {
                Events.Enqueue("E\t" + e.GetBaseException().Message);
            }
        }
    }

    private async Task Mitm(NetworkStream clientNs, string h, int port)
    {
        using (SslStream down = new SslStream(clientNs, false))
        {
            try
            {
                await down.AuthenticateAsServerAsync(cert, false, SslProtocols.None, false);
            }
            catch (Exception e)
            {
                Events.Enqueue("X\t" + e.GetBaseException().Message);
                return;
            }
            using (TcpClient up = new TcpClient())
            {
                await up.ConnectAsync(h, port);
                up.NoDelay = true;
                using (SslStream upSsl = new SslStream(up.GetStream(), false))
                {
                    await upSsl.AuthenticateAsClientAsync(h, null, SslProtocols.None, true);
                    RequestParser parser = new RequestParser(this, h.ToLowerInvariant());
                    Task a = Pump(down, upSsl, parser);
                    Task b = Pump(upSsl, down, null);
                    await Task.WhenAny(a, b);
                }
            }
        }
    }

    private async Task Tunnel(NetworkStream clientNs, string h, int port)
    {
        using (TcpClient up = new TcpClient())
        {
            await up.ConnectAsync(h, port);
            NetworkStream us = up.GetStream();
            await Task.WhenAny(Pump(clientNs, us, null), Pump(us, clientNs, null));
        }
    }

    private static async Task Pump(Stream from, Stream to, RequestParser parser)
    {
        byte[] buf = new byte[16384];
        try
        {
            while (true)
            {
                int n = await from.ReadAsync(buf, 0, buf.Length);
                if (n <= 0) break;
                if (parser != null) parser.Feed(buf, n);
                await to.WriteAsync(buf, 0, n);
                await to.FlushAsync();
            }
        }
        catch { }
    }

    private static async Task<string> ReadHead(Stream s)
    {
        MemoryStream ms = new MemoryStream();
        byte[] b = new byte[1];
        while (ms.Length < 32768)
        {
            int n = await s.ReadAsync(b, 0, 1);
            if (n <= 0) return null;
            ms.WriteByte(b[0]);
            long len = ms.Length;
            if (len >= 4)
            {
                byte[] a = ms.GetBuffer();
                if (a[len - 4] == 13 && a[len - 3] == 10 && a[len - 2] == 13 && a[len - 1] == 10)
                    return Encoding.ASCII.GetString(a, 0, (int)len);
            }
        }
        return null;
    }

    private static Task WriteAscii(Stream s, string text)
    {
        byte[] b = Encoding.ASCII.GetBytes(text);
        return s.WriteAsync(b, 0, b.Length);
    }

    internal long OnRequestHead(string head, string host)
    {
        string[] lines = head.Split(new string[] { "\r\n" }, StringSplitOptions.None);
        string[] first = lines[0].Split(' ');
        if (first.Length < 2) return 0;
        string path = first[1];
        string auth = null;
        long contentLength = 0;
        for (int i = 1; i < lines.Length; i++)
        {
            int c = lines[i].IndexOf(':');
            if (c <= 0) continue;
            string name = lines[i].Substring(0, c).Trim();
            string value = lines[i].Substring(c + 1).Trim();
            if (name.Equals("authorization", StringComparison.OrdinalIgnoreCase)) auth = value;
            else if (name.Equals("content-length", StringComparison.OrdinalIgnoreCase)) long.TryParse(value, out contentLength);
        }
        Events.Enqueue("S\t" + host + "\t" + path);
        if (path.IndexOf("/gacha/redirect", StringComparison.Ordinal) >= 0) Events.Enqueue("R\t" + host + "\t" + path);
        if (path.IndexOf("/gacha/get_list", StringComparison.Ordinal) >= 0 && auth != null &&
            auth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            Events.Enqueue("T\t" + host + "\t" + auth.Substring(7).Trim());
        return contentLength;
    }
}

internal class RequestParser
{
    private readonly TmpSpGachaProxy owner;
    private readonly string host;
    private readonly List<byte> buf = new List<byte>();
    private long skip;

    public RequestParser(TmpSpGachaProxy owner, string host) { this.owner = owner; this.host = host; }

    public void Feed(byte[] data, int n)
    {
        for (int i = 0; i < n; i++)
        {
            if (skip > 0) { skip--; continue; }
            buf.Add(data[i]);
            int c = buf.Count;
            if (c >= 4 && buf[c - 4] == 13 && buf[c - 3] == 10 && buf[c - 2] == 13 && buf[c - 1] == 10)
            {
                string head = Encoding.ASCII.GetString(buf.ToArray());
                buf.Clear();
                skip = owner.OnRequestHead(head, host);
            }
            else if (c > 65536)
            {
                buf.Clear();
            }
        }
    }
}
'@

function Get-QueryValue {
    param ([string]$Url, [string]$Name)

    $match = [regex]::Match($Url, "[?&]$Name=([^&#'\s]*)")
    if ($match.Success) {
        return [Uri]::UnescapeDataString($match.Groups[1].Value)
    }
    return $null
}

# Shows only the first and last 4 characters so keys never end up whole in a screenshot
function Hide-Token {
    param ([string]$Token)

    if (-not $Token) {
        return ''
    }
    if ($Token.Length -le 8) {
        return '****'
    }
    return $Token.Substring(0, 4) + '...' + $Token.Substring($Token.Length - 4)
}

# Removes certificates left behind by an earlier run that was killed before cleanup.
# 'CA' is where Windows files a copy of the public part by itself each time a CA certificate is made (it isn't trusted there)
function Remove-OldCertificates {
    foreach ($store in @('Cert:\CurrentUser\My', 'Cert:\CurrentUser\Root', 'Cert:\CurrentUser\CA')) {
        $oldCerts = Get-ChildItem $store -ErrorAction SilentlyContinue |
            Where-Object { $_.FriendlyName -eq $certName -or $_.Subject -eq "CN=$certName CA" }

        foreach ($cert in $oldCerts) {
            try {
                if ($store -like '*\My') {
                    Remove-Item $cert.PSPath -DeleteKey -ErrorAction Stop
                }
                else {
                    Remove-Item $cert.PSPath -ErrorAction Stop
                }
            }
            catch {
                Write-Host "Could not remove old certificate $($cert.Thumbprint): $($_.Exception.Message)" -ForegroundColor DarkGray
            }
        }
    }
}

# Creates a 2-day CA (public part only kept) and a leaf certificate for the gacha hosts
function New-TempCertificates {
    $notAfter = (Get-Date).AddDays(2)
    $ca = New-SelfSignedCertificate -Subject "CN=$certName CA" -FriendlyName $certName `
        -CertStoreLocation 'Cert:\CurrentUser\My' -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 `
        -KeyUsage CertSign, CRLSign, DigitalSignature -KeyUsageProperty Sign `
        -TextExtension @('2.5.29.19={critical}{text}ca=1&pathlength=0') -NotAfter $notAfter
    $leaf = New-SelfSignedCertificate -Type SSLServerAuthentication -DnsName $gachaCertName `
        -Subject "CN=$gachaCertName" -FriendlyName $certName -Signer $ca `
        -CertStoreLocation 'Cert:\CurrentUser\My' -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 `
        -NotAfter $notAfter

    # Keep only the CA's public part; its private key is deleted so nothing else can be signed with it
    $caPublic = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 (, $ca.Export('Cert'))
    Remove-Item "Cert:\CurrentUser\My\$($ca.Thumbprint)" -DeleteKey

    Write-Host "Windows will ask whether to install the certificate `"$certName CA`": press Yes." -ForegroundColor Yellow
    Write-Host 'It is only used for the gacha history page, its private key is already deleted, and it is removed when the script ends.' -ForegroundColor DarkGray
    $root = New-Object System.Security.Cryptography.X509Certificates.X509Store('Root', 'CurrentUser')
    $root.Open('ReadWrite')
    try {
        $root.Add($caPublic)
    }
    finally {
        $root.Close()
    }
    Write-Host 'Temporary certificate installed.' -ForegroundColor Green

    return @{ Leaf = $leaf; CaThumbprint = $caPublic.Thumbprint }
}

# Tells WinINet-based apps (the game's history page) to re-read the proxy settings
function Update-InternetSettings {
    if (-not ('TmpSpWinInet' -as [type])) {
        Add-Type -Name TmpSpWinInet -Namespace '' -MemberDefinition '[DllImport("wininet.dll")] public static extern bool InternetSetOption(IntPtr h, int o, IntPtr b, int l);'
    }
    # 39 = INTERNET_OPTION_SETTINGS_CHANGED, 37 = INTERNET_OPTION_REFRESH
    [void][TmpSpWinInet]::InternetSetOption([IntPtr]::Zero, 39, [IntPtr]::Zero, 0)
    [void][TmpSpWinInet]::InternetSetOption([IntPtr]::Zero, 37, [IntPtr]::Zero, 0)
}

# Points Windows at our PAC script and returns the previous setting so it can be restored
function Set-PacProxy {
    param ([string]$PacUrl)

    $props = Get-ItemProperty $inetKey
    $saved = @{
        AutoConfigURL = $props.AutoConfigURL
        HasAutoConfig = ($null -ne $props.PSObject.Properties['AutoConfigURL'])
    }
    # A leftover PAC from a run that was killed before cleanup is not worth restoring
    if ($saved.AutoConfigURL -match '^http://127\.0\.0\.1:\d+/sp\.pac') {
        $saved = @{ AutoConfigURL = $null; HasAutoConfig = $false }
    }

    Set-ItemProperty $inetKey -Name AutoConfigURL -Value $PacUrl
    Update-InternetSettings
    return $saved
}

function Restore-PacProxy {
    param ($Saved)

    if (-not $Saved) {
        return
    }
    if ($Saved.HasAutoConfig) {
        Set-ItemProperty $inetKey -Name AutoConfigURL -Value $Saved.AutoConfigURL
    }
    else {
        Remove-ItemProperty $inetKey -Name AutoConfigURL -ErrorAction SilentlyContinue
    }
    Update-InternetSettings
}

# Returns a short description ("<banner name>, <n> pages") if the key works, otherwise $null
function Test-GachaToken {
    param ([string]$GachaHost, [string]$Token)

    if ($GachaHost -notmatch $gachaHostPattern) {
        return $null
    }

    try {
        $t = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $response = Invoke-RestMethod -Uri "https://$GachaHost$($listPath)?page=1&cursor=&t=$t" `
            -Headers @{ Authorization = "Bearer $Token" } -UseBasicParsing -TimeoutSec 20
    }
    catch {
        return $null
    }

    if ($response.code -ne 0 -or -not $response.data) {
        return $null
    }

    $rows = @($response.data.log_data)
    $name = if ($rows.Count -gt 0) { $rows[0].pool_type_name } else { 'no records yet' }
    return "$name, $($response.data.total_page) pages"
}

# Proxy events look like "<kind>`t<gacha host>`t<value>" (E and X: "<kind>`t<error>")
#   S = any request seen, R = redirect page (carries account and pool_id), T = list request (carries the key)
#   E = proxy error, X = TLS handshake rejected (certificate not trusted)
function Receive-ProxyEvent {
    param ([string]$Item)

    $kind, $rest = $Item -split "`t", 2
    $gachaHost, $value = if ($kind -in 'S', 'R', 'T') { $rest -split "`t", 2 } else { $null, $rest }

    switch ($kind) {
        'S' {
            $script:RequestCount++
        }
        'X' {
            if (-not $script:ShownTlsError) {
                $script:ShownTlsError = $true
                Write-Host 'The history page rejected the temporary certificate. Make sure you pressed Yes when Windows asked, then close and reopen the history page.' -ForegroundColor Red
            }
        }
        'R' {
            foreach ($key in @('role_id', 'world_id', 'region', 'user_id', 'timeoffset')) {
                $v = Get-QueryValue $value $key
                if ($v) {
                    $script:Meta[$key] = $v
                }
            }
            $pool = Get-QueryValue $value 'pool_id'
            if ($pool) {
                $script:PendingPool = $pool
            }
        }
        'T' {
            $token = $value
            if ($script:SeenTokens.ContainsKey($token)) {
                return
            }
            $script:SeenTokens[$token] = $true

            $info = Test-GachaToken $gachaHost $token
            if (-not $info) {
                Write-Host "Key $(Hide-Token $token) is not usable (it may have expired). Click that banner again in game." -ForegroundColor Red
                return
            }

            # The redirect for a banner arrives just before its list request, so pair them up
            $poolId = $script:PendingPool
            $script:PendingPool = $null
            if ($poolId) {
                $key = "p$poolId"
            }
            else {
                $script:UnknownCount++
                $key = "pool_unknown$($script:UnknownCount)"
            }

            $script:Pools[$key] = @{
                Token     = $token
                Info      = $info
                PoolId    = $poolId
                RoleId    = $script:Meta['role_id']
                WorldId   = $script:Meta['world_id']
                GachaHost = $gachaHost
            }
            Write-Host "Captured the key of banner $key (UID $($script:Meta['role_id'])): $info" -ForegroundColor Green
            Write-Host 'Open another banner you have pulls on, or press Enter here to finish.' -ForegroundColor DarkGray
        }
    }
}

# Returns the banners that go into the import string: a known pool_id, on the same UID and
# server as the last banner opened. Re-opening a banner replaces its older key.
function Get-ImportPools {
    $uid = [string]$script:Meta['role_id']
    $world = [string]$script:Meta['world_id']
    $byPool = [ordered]@{}

    foreach ($key in $script:Pools.Keys) {
        $pool = $script:Pools[$key]
        if (-not $pool.PoolId) {
            continue
        }
        if ($pool.RoleId -ne $uid -or $pool.WorldId -ne $world) {
            continue
        }
        $byPool[[string]$pool.PoolId] = $pool
    }

    return , @($byPool.Values)
}

# The import string is a query string, so every part says what it is:
#   uid=3600152375                                   your in-game UID (role_id)
#   &world=976                                       your server (world_id)
#   &region=asia                                     server region, as the game reports it (only if known)
#   &host=pd-release-asia-gacha.silverpalacegame.com history server to call for this account
#   &pool_2001=<key>&pool_3001=<key>...              one key per banner: pool_<pool_id>=<Bearer key>
# The website calls https://<host>/server/index.php/gacha/get_list?page=N&cursor=<next_cursor>
# with "Authorization: Bearer <key>" for each pool_ entry.
function Get-ImportText {
    param ([object[]]$Pools)

    $parts = New-Object System.Collections.Generic.List[string]
    $parts.Add('uid=' + [Uri]::EscapeDataString([string]$script:Meta['role_id']))
    $parts.Add('world=' + [Uri]::EscapeDataString([string]$script:Meta['world_id']))
    if ($script:Meta['region']) {
        $parts.Add('region=' + [Uri]::EscapeDataString([string]$script:Meta['region']))
    }
    # All banners of one account share a history host; take it from the newest banner
    $gachaHost = ($Pools | Select-Object -Last 1).GachaHost
    if ($gachaHost) {
        $parts.Add('host=' + [Uri]::EscapeDataString([string]$gachaHost))
    }
    foreach ($pool in $Pools) {
        $parts.Add("pool_$([Uri]::EscapeDataString([string]$pool.PoolId))=$([Uri]::EscapeDataString([string]$pool.Token))")
    }

    return ($parts -join '&')
}

function Test-EnterPressed {
    try {
        return ([Console]::KeyAvailable -and [Console]::ReadKey($true).Key -eq 'Enter')
    }
    catch {
        return $false
    }
}

function Copy-ToClipboard {
    param ([string]$Text)

    try {
        Set-Clipboard -Value $Text -ErrorAction Stop
        return $true
    }
    catch {
        try {
            $Text | clip.exe
            return ($LASTEXITCODE -eq 0)
        }
        catch {
            return $false
        }
    }
}

function Wait-ForBanners {
    param ($Proxy)

    Write-Host "`nNow go into the game and:" -ForegroundColor Yellow
    Write-Host '  1) Open Revelation Records (gacha history).'
    Write-Host '  2) Click each banner you have pulls on, waiting for its page to load.'
    Write-Host "     You do NOT need all the banners. One is enough, and you can skip any you never pulled on."
    Write-Host '  3) Come back to this window and press Enter to finish.'
    Write-Host "`nWaiting for the gacha history page..." -ForegroundColor Yellow

    $start = Get-Date
    $hinted = $false
    $ev = $null
    while ($true) {
        while ($Proxy.Events.TryDequeue([ref]$ev)) {
            Receive-ProxyEvent $ev
        }
        if (Test-EnterPressed) {
            break
        }

        $elapsed = ((Get-Date) - $start).TotalSeconds
        if (-not $hinted -and $elapsed -gt 60 -and $script:RequestCount -eq 0) {
            $hinted = $true
            Write-Host 'No request from the gacha history page yet. If the page was open before you ran the script, close it and open it again.' -ForegroundColor Yellow
        }
        Start-Sleep -Milliseconds 300
    }

    # Drain anything that arrived while Enter was being pressed
    while ($Proxy.Events.TryDequeue([ref]$ev)) {
        Receive-ProxyEvent $ev
    }
}

function Write-Result {
    if ($script:Pools.Count -eq 0) {
        Write-Host "`nNo banner key was captured." -ForegroundColor Red
        Write-Host 'Check that you pressed Yes when Windows asked to install the certificate, opened Revelation Records AFTER the script asked you to, and turned off any other VPN or proxy.' -ForegroundColor Red
        Write-Host 'Then run this again.' -ForegroundColor Red
        return
    }

    $importPools = Get-ImportPools
    $poolCount = $importPools.Count

    # Keys that were captured but will not be in the import string
    foreach ($key in $script:Pools.Keys) {
        $pool = $script:Pools[$key]
        if (-not $pool.PoolId) {
            Write-Host "Skipped $key ($($pool.Info)): the banner could not be identified." -ForegroundColor Yellow
        }
        elseif ($pool.RoleId -ne $script:Meta['role_id'] -or $pool.WorldId -ne $script:Meta['world_id']) {
            Write-Host "Skipped $key ($($pool.Info)): it belongs to UID $($pool.RoleId), server $($pool.WorldId)." -ForegroundColor Yellow
        }
    }

    if ($poolCount -gt 0) {
        # Explain each part of the import string, with keys shortened
        $lastHost = ($importPools | Select-Object -Last 1).GachaHost
        Write-Host "`nWhat the import string contains:"
        Write-Host ('  {0,-12} {1}' -f 'uid', "$($script:Meta['role_id'])   (your in-game UID)") -ForegroundColor DarkGray
        Write-Host ('  {0,-12} {1}' -f 'world', "$($script:Meta['world_id'])   (your server)") -ForegroundColor DarkGray
        if ($script:Meta['region']) {
            Write-Host ('  {0,-12} {1}' -f 'region', "$($script:Meta['region'])   (server region)") -ForegroundColor DarkGray
        }
        Write-Host ('  {0,-12} {1}' -f 'host', "$lastHost   (history server)") -ForegroundColor DarkGray
        foreach ($pool in $importPools) {
            Write-Host ('  {0,-12} {1}' -f "pool_$($pool.PoolId)", "$(Hide-Token $pool.Token)   (banner key: $($pool.Info))") -ForegroundColor DarkGray
        }
    }

    if ($poolCount -eq 0) {
        Write-Host "`nNone of the captured keys could be matched to a banner. Close Revelation Records, run this command again and click the banners you want to import." -ForegroundColor Red
        return
    }

    $importText = Get-ImportText $importPools
    if ($OutFile) {
        [IO.File]::WriteAllText($OutFile, $importText)
        return
    }
    if (Copy-ToClipboard $importText) {
        Write-Host "`nLink (banners included: $poolCount) copied to clipboard." -ForegroundColor Green
    }
    else {
        Write-Host "`nCould not copy to the clipboard. Copy the string below." -ForegroundColor Yellow
        Write-Host $importText -ForegroundColor Cyan
    }
    Write-Host 'This string contains keys that can read your gacha history: do not share it. The keys only work for a limited time.' -ForegroundColor DarkGray

    if ($poolCount -lt $expectedBanners) {
        Write-Host "`nThis string is ready to import: you do not need all the banners. Only if you missed one you have pulls on, run this command again and click all the banners you want." -ForegroundColor DarkGray
    }
}

function Invoke-Main {
    Write-Host "`n`nPreparing the temporary certificate and local proxy..." -ForegroundColor Yellow

    $proxySettings = Get-ItemProperty $inetKey
    if ($proxySettings.ProxyEnable -eq 1) {
        Write-Host "This PC has proxy $($proxySettings.ProxyServer) enabled (Requestly, a VPN, ...). Turn it off first to avoid conflicts." -ForegroundColor Yellow
    }

    # Our own checks must go direct, not through the proxy we are about to install
    [System.Net.WebRequest]::DefaultWebProxy = New-Object System.Net.WebProxy

    $proxy = $null
    $savedProxy = $null
    $certs = $null
    try {
        Remove-OldCertificates
        $certs = New-TempCertificates

        if (-not ('TmpSpGachaProxy' -as [type])) {
            Add-Type -TypeDefinition $proxySource -Language CSharp
        }
        $proxy = New-Object TmpSpGachaProxy($gachaHostPattern, $gachaPacPattern, $certs.Leaf)
        $proxy.Start()

        # The random query string stops Windows from serving a cached PAC from an earlier run
        $savedProxy = Set-PacProxy "http://127.0.0.1:$($proxy.Port)/sp.pac?$([Guid]::NewGuid().ToString('N'))"
        Write-Host "Local proxy 127.0.0.1:$($proxy.Port) is on, applied only to the gacha history page." -ForegroundColor Green

        Wait-ForBanners $proxy
    }
    catch {
        Write-Host "`nSomething went wrong: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host $_.InvocationInfo.PositionMessage -ForegroundColor DarkGray
    }
    finally {
        Write-Host "`nRestoring proxy settings and removing the temporary certificate..." -ForegroundColor Yellow
        Restore-PacProxy $savedProxy
        if ($proxy) {
            $proxy.Stop()
        }
        if ($certs) {
            Remove-Item "Cert:\CurrentUser\My\$($certs.Leaf.Thumbprint)" -DeleteKey -ErrorAction SilentlyContinue
            Write-Host "Windows may ask to delete the certificate `"$certName CA`": press Yes." -ForegroundColor Yellow
            Remove-Item "Cert:\CurrentUser\Root\$($certs.CaThumbprint)" -ErrorAction SilentlyContinue
            Remove-Item "Cert:\CurrentUser\CA\$($certs.CaThumbprint)" -ErrorAction SilentlyContinue
        }
        Write-Host 'Proxy settings restored and temporary certificate removed.' -ForegroundColor Green
    }

    Write-Result
}

Invoke-Main
Write-Host "`n"
