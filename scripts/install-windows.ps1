# Yılbaşı Ağacı — Windows tek satırlık kurulum
#   irm https://raw.githubusercontent.com/sametyesilot/yilbasidesktop/main/scripts/install-windows.ps1 | iex

& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'   # Windows PowerShell 5.1'de indirmeyi çok hızlandırır

    $repo    = 'sametyesilot/yilbasidesktop'
    $appName = 'YilbasiAgaci'

    function Write-Hata([string]$mesaj) {
        Write-Host ""
        Write-Host "❌ $mesaj" -ForegroundColor Red
        Write-Host "   Elle kurulum: https://github.com/$repo/releases/latest" -ForegroundColor Yellow
    }

    try {
        try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

        # Windows PowerShell 5.1 varsayılan olarak eski TLS kullanabilir; GitHub TLS 1.2 ister.
        try {
            [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        } catch { }

        Write-Host "🎄 Yılbaşı Ağacı kuruluyor..." -ForegroundColor Green
        Write-Host "🔎 En son sürüm aranıyor..."

        $headers = @{ 'User-Agent' = 'yilbasi-installer'; 'Accept' = 'application/vnd.github+json' }
        $indirmeUrl = $null; $dosyaAdi = $null
        try {
            $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/releases/latest" -Headers $headers -UseBasicParsing
            $asset = $release.assets | Where-Object { $_.name -like "$appName-Setup-*.exe" } | Select-Object -First 1
            if ($asset) { $indirmeUrl = $asset.browser_download_url; $dosyaAdi = $asset.name }
        } catch { }
        if (-not $indirmeUrl) {
            # API'ye ulaşılamazsa (ör. istek sınırı): "latest" sayfasının yönlendirmesinden sürümü bul
            try {
                $req = [System.Net.HttpWebRequest]::Create("https://github.com/$repo/releases/latest")
                $req.AllowAutoRedirect = $false; $req.UserAgent = 'yilbasi-installer'
                $resp = $req.GetResponse(); $konum = $resp.Headers['Location']; $resp.Close()
                $etiket = ($konum -split '/')[-1]
                if ($etiket -match '^v(.+)$') {
                    $dosyaAdi = "$appName-Setup-$($Matches[1]).exe"
                    $indirmeUrl = "https://github.com/$repo/releases/download/$etiket/$dosyaAdi"
                }
            } catch { }
        }
        if (-not $indirmeUrl) {
            throw "Yayınlanmış bir sürüm bulunamadı (ya da GitHub'a ulaşılamadı). https://github.com/$repo/releases"
        }

        $hedef = Join-Path $env:TEMP $dosyaAdi
        Write-Host "⬇️  İndiriliyor: $dosyaAdi"
        Invoke-WebRequest -Uri $indirmeUrl -OutFile $hedef -UseBasicParsing -Headers @{ 'User-Agent' = 'yilbasi-installer' }
        Unblock-File -Path $hedef -ErrorAction SilentlyContinue

        Write-Host "🛑 Açık olan eski sürüm kapatılıyor (varsa)..."
        Get-Process -Name $appName -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 1

        Write-Host "📦 Kuruluyor (yönetici izni gerekmez)..."
        $p = Start-Process -FilePath $hedef -ArgumentList '/S' -Wait -PassThru
        if ($p.ExitCode -ne 0) {
            throw "Kurulum programı hata koduyla bitti: $($p.ExitCode)"
        }
        Remove-Item -Path $hedef -Force -ErrorAction SilentlyContinue

        # Kurulum klasörü sürüme göre değişebilir: bilinen yerlere bak, yoksa Programs altında ara
        $exe = $null
        foreach ($aday in @("Programs\$appName\$appName.exe", "Programs\yilbasidesktop\$appName.exe")) {
            $yol = Join-Path $env:LOCALAPPDATA $aday
            if (Test-Path $yol) { $exe = $yol; break }
        }
        if (-not $exe) {
            $bulunan = Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Programs') -Filter "$appName.exe" -Recurse -Depth 2 -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($bulunan) { $exe = $bulunan.FullName }
        }
        if ($exe) {
            Write-Host "🚀 Uygulama başlatılıyor..."
            Write-Host "   $exe"
            Start-Process -FilePath $exe
        } else {
            Write-Host "ℹ️  Uygulama Başlat menüsünden '$appName' adıyla açılabilir." -ForegroundColor Yellow
        }

        Write-Host ""
        Write-Host "✅ Kurulum tamam! Mutlu yıllar! 🎉" -ForegroundColor Green
        Write-Host "   🎄 Ayarlar için görev çubuğunun sağındaki bildirim alanında 🎄 simgesine tıklayın"
        Write-Host "      (görünmüyorsa ^ okuna tıklayın)."
        Write-Host "   🎅 Noel Baba'yı yola çıkarmak için ağaca tıklayın."
        Write-Host "   🗑️  Kaldırmak için: Ayarlar → Uygulamalar → $appName → Kaldır"
    } catch {
        Write-Hata $_.Exception.Message
    }
}
