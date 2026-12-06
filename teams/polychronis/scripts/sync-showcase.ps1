# Pulls the showcase from origin/front/mock-showcase into public/showcase and re-applies the app's
# integration edits: absolute asset paths, Respect Mode hidden, links into the real flows,
# the Spotify "Eternal song" module. js/voice.js is ours (it calls /api/tts first) and is not overwritten.
# Usage (repo root):  powershell -File scripts/sync-showcase.ps1
$ErrorActionPreference = "Stop"
$utf8 = New-Object Text.UTF8Encoding $false
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("showcase-" + [guid]::NewGuid())
git fetch -q origin front/mock-showcase
git archive -o "$tmp.zip" origin/front/mock-showcase mock
Expand-Archive "$tmp.zip" -DestinationPath $tmp -Force
$src = Join-Path $tmp "mock"

New-Item -ItemType Directory -Force public/showcase/js, public/showcase/css | Out-Null
Copy-Item -Force "$src/css/*" public/showcase/css/
Get-ChildItem "$src/js" -File | Where-Object { $_.Name -ne "voice.js" } | ForEach-Object { Copy-Item -Force $_.FullName public/showcase/js/ }
if (-not (Test-Path public/showcase/js/voice.js)) { Copy-Item "$src/js/voice.js" public/showcase/js/ }

$c = [IO.File]::ReadAllText("$src/index.html", [Text.Encoding]::UTF8)
$c = $c.Replace('href="css/styles.css"', 'href="/showcase/css/styles.css"')
$c = [regex]::Replace($c, 'src="js/', 'src="/showcase/js/')
$c = $c.Replace('<link rel="stylesheet" href="/showcase/css/styles.css">', @"
<link rel="stylesheet" href="/showcase/css/styles.css">
<link rel="stylesheet" href="/showcase/css/eternal.css">
<link rel="manifest" href="/manifest.webmanifest">
<style>/* Respect Mode is off the screen by the frontend owner's call */ .respect{display:none!important} .btn.full{background:transparent;color:inherit;box-shadow:inset 0 0 0 2px currentColor;text-decoration:none}</style>
"@)
$c = $c.Replace('<div class="row"><button class="btn" id="gpBtn">Compare faces</button></div>', '<div class="row"><button class="btn" id="gpBtn">Compare faces</button><a class="btn full" href="/hatch">Use real photos</a></div>')
$c = $c.Replace('<div class="row"><button class="btn" id="auntBtn">Scan the room</button>', '<div class="row"><button class="btn" id="auntBtn">Scan the room</button><a class="btn full" href="/match">Use your camera</a>')
$c = $c.Replace('<div class="row"><button class="btn" id="soilBtn">', '<div class="row"><a class="btn full" href="/dispatch">Design your own coffin</a><button class="btn" id="soilBtn">')
$c = [regex]::Replace($c, '(<button class="btn big" id="lanternBtn">[^<]*</button>)', '$1<a class="btn big full" href="/dispatch">Plan it for real</a>')
$c = $c.Replace('<script src="/showcase/js/main.js"></script>', "<script src=`"/showcase/js/main.js`"></script>`n<script src=`"/showcase/js/eternal.js`"></script>")
[IO.File]::WriteAllText((Join-Path (Get-Location) "public/showcase/index.html"), $c, $utf8)

Remove-Item -Recurse -Force $tmp, "$tmp.zip"
Write-Output "showcase synced from $(git rev-parse --short origin/front/mock-showcase)"
