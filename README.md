# 🎄 Yılbaşı Ağacı

Dock'un (macOS) ya da görev çubuğunun (Windows) üstüne kurulan küçük, şeffaf bir yılbaşı sahnesi.
Dock'un kenarından sarkan karlar ve buz sarkıtları, sağda minik bir yılbaşı ağacı, solda bacası tüten
karlı bir ev, yol boyunca kardan adam yapan ve kartopu oynayan çocuklar… ve ağacın yanında bekleyen,
ren geyikli kızağıyla minicik bir Noel Baba. Sahne tıklamaları engellemez; Dock'u ve görev çubuğunu
her zamanki gibi kullanmaya devam edersiniz. Windows ve macOS'ta çalışır.

**Neler var?**

- ❄️ Dock / görev çubuğunun üstünde gerçekçi kar ve buz sarkıtları
- 🎄 Işıkları değiştirilebilen yılbaşı ağacı (yıldıza tıklayınca havai fişek!)
- 🏠 Bacası tüten karlı ev, ⛄ kardan adam yapan ve kartopu oynayan çocuklar
- 🎅 Ağaca tıklayınca yola çıkıp eve hediye bırakan Noel Baba
- 🎁 Hediyeyi açınca rastgele bir yeni yıl dileği (bir sürü farklı dilek var)
- ⏳ Ağacın üstüne gelince yılbaşına geri sayım
- 🔔 Menü çubuğunda / bildirim alanında 🎄 simgesiyle ayarlar (kar, ses, ışık modu, başlangıçta açılma…)

---

## ⚡ Hızlı kurulum

### macOS

**Terminal**'i açın (Spotlight'ı `⌘ + Boşluk` ile açıp "Terminal" yazın) ve şu satırı yapıştırıp Enter'a basın:

```bash
curl -fsSL https://raw.githubusercontent.com/sametyesilot/yilbasidesktop/main/scripts/install-mac.sh | bash
```

Betik Mac'inize uygun sürümü (Apple Silicon ya da Intel) indirir, `~/Applications` klasörüne kurar ve açar.

### Windows

Başlat menüsüne **PowerShell** yazıp açın (yönetici olarak açmanıza gerek yok) ve şu satırı yapıştırıp Enter'a basın:

```powershell
irm https://raw.githubusercontent.com/sametyesilot/yilbasidesktop/main/scripts/install-windows.ps1 | iex
```

Betik kurulum dosyasını indirir, sessizce kurar ve uygulamayı başlatır.

---

## 📦 Elle kurulum

1. [Son sürüm sayfasını](https://github.com/sametyesilot/yilbasidesktop/releases/latest) açın.
2. Aşağıdaki tablodan size uygun dosyayı indirin:

   | Sistem  | İşlemci / tür                         | Dosya                                   |
   |---------|----------------------------------------|-----------------------------------------|
   | macOS   | Apple Silicon (M1, M2, M3, M4…)        | `YilbasiAgaci-<sürüm>-mac-arm64.zip`    |
   | macOS   | Intel                                  | `YilbasiAgaci-<sürüm>-mac-x64.zip`      |
   | Windows | Kurulumlu (önerilen)                   | `YilbasiAgaci-Setup-<sürüm>.exe`        |
   | Windows | Taşınabilir (kurulum yok)              | `YilbasiAgaci-Portable-<sürüm>.exe`     |

   > Mac'inizin işlemcisini öğrenmek için: sol üstteki Apple menüsü → **Bu Mac Hakkında**. "Apple M…" yazıyorsa Apple Silicon'dır.

3. **macOS:** zip'i açın, çıkan `YilbasiAgaci.app` dosyasını **Uygulamalar** klasörüne sürükleyin ve açın.
   **Windows:** `Setup` dosyasını çalıştırın; tek tıkla, yönetici izni istemeden kurulur. Taşınabilir sürümü ise doğrudan çalıştırmanız yeterli.

### ⚠️ "Güvenlik uyarısı" çıkarsa

Uygulama ücretli bir geliştirici sertifikasıyla imzalanmadığı için sistem ilk açılışta uyarı verebilir. Bu normaldir:

- **Windows (SmartScreen):** "Windows kişisel bilgisayarınızı korudu" penceresinde **Ek bilgi** → **Yine de çalıştır**.
- **macOS (Gatekeeper):** Uygulamaya sağ tıklayıp **Aç**'ı seçin ve çıkan pencerede tekrar **Aç**'a basın.
  "Hasarlı" ya da "açılamıyor" derse Terminal'de şunu çalıştırın:

  ```bash
  xattr -dr com.apple.quarantine /Applications/YilbasiAgaci.app
  ```

  (Uygulamayı başka bir yere koyduysanız yolu ona göre değiştirin. Hızlı kurulum bunu sizin yerinize zaten yapar.)

---

## 🎅 Nasıl kullanılır

| Ne yaparsanız              | Ne olur                                                                                   |
|----------------------------|-------------------------------------------------------------------------------------------|
| 🎄 Ağaca tıklayın          | Noel Baba kızağıyla eve gider (10 sn), bacadan hediye atar ve geri döner (5 sn).           |
| 🎄 O yoldayken tekrar tıklayın | Sıraya alınmaz, "zaten yolda" der. Her tıklama tek bir gidiş-dönüştür; kendiliğinden asla yola çıkmaz. |
| 🎁 Bacanın üstündeki hediyeye tıklayın | Rastgele bir yeni yıl dileğinin yazılı olduğu bir kart açılır.                 |
| ⭐ Yıldıza tıklayın        | Işık modu değişir, havai fişekler patlar.                                                  |
| 🖱️ Ağacın üstüne gelin     | Yılbaşına kalan süre görünür.                                                              |
| 🎅 Noel Baba'ya, 🏠 eve, 👧 çocuklara, ⛄ kardan adama tıklayın | Küçük tepkiler ve mesajlar.                         |

**🎄 simgesi (menü):** macOS'ta sağ üstteki menü çubuğunda, Windows'ta görev çubuğunun sağındaki bildirim
alanındadır (görünmüyorsa `^` okuna tıklayın). Buradan:

- Işık modunu seçebilir,
- Karı ve sesi açıp kapatabilir,
- **Noel Baba'yı yolla 🎅** ile ağaca tıklamadan da yollayabilir,
- **Başlangıçta aç** seçeneğini işaretleyebilir,
- **Sahne genişliği**ni ayarlayabilir,
- **Çıkış** ile uygulamayı kapatabilirsiniz.

Uygulamanın Dock'ta / görev çubuğunda ayrı bir simgesi yoktur; kontrol tamamen 🎄 menüsündedir.

---

## 🚀 Başlangıçta otomatik açılsın

🎄 menüsünü açın ve **Başlangıçta aç** seçeneğini işaretleyin. Bilgisayar her açıldığında sahne kendiliğinden gelir.
Kapatmak için aynı seçeneğin işaretini kaldırmanız yeterli.

---

## 🗑️ Kaldırma

Önce 🎄 menüsünden **Çıkış** yapın (ve "Başlangıçta aç" işaretliyse kaldırın), sonra:

- **macOS:** `~/Applications/YilbasiAgaci.app` dosyasını (elle kurduysanız `/Applications/YilbasiAgaci.app`) çöp kutusuna atın.
  Terminal'den: `rm -rf ~/Applications/YilbasiAgaci.app`
- **Windows (kurulumlu):** **Ayarlar → Uygulamalar → YilbasiAgaci → Kaldır**.
- **Windows (taşınabilir):** `.exe` dosyasını silmeniz yeterli.

---

## 🛠️ Sorun giderme

- **Sahne Dock ile tam hizalı değil (küçük Dock kullanıyorum):** 🎄 menüsünden **Sahne genişliği** ayarını değiştirin.
- **Dock'um yanda ya da otomatik gizleniyor:** Bu durumda sahne ekranın en altına yerleşir; bu beklenen davranıştır.
- **macOS "uygulama hasarlı" diyor:** İndirilen dosyaya konan karantina etiketi yüzündendir. Şunu çalıştırın:
  `xattr -dr com.apple.quarantine ~/Applications/YilbasiAgaci.app` (ya da uygulamanın bulunduğu yol).
- **Windows "kişisel bilgisayarınızı korudu" diyor:** **Ek bilgi → Yine de çalıştır**.

---

## 👩‍💻 Geliştiriciler için

[Node.js](https://nodejs.org) (LTS) kurulu olmalı.

```bash
npm install        # bağımlılıkları kur
npm start          # uygulamayı geliştirme modunda çalıştır
npm test           # Playwright testleri
npm run dist:mac   # macOS paketleri (zip, arm64 + x64)
npm run dist:win   # Windows paketleri (Setup + Portable)
```

Testler GitHub Actions'ta hem Windows'ta hem macOS'ta çalışır: [Actions sayfası](https://github.com/sametyesilot/yilbasidesktop/actions).

**Yeni sürüm çıkarmak:** `package.json` içindeki sürümü güncelleyin, ardından bir etiket gönderin:

```bash
git tag v1.0.1
git push origin v1.0.1
```

GitHub Actions dosyaları derler ve [Releases](https://github.com/sametyesilot/yilbasidesktop/releases) sayfasındaki sürüme ekler.
Hızlı kurulum betikleri her zaman en son sürümü indirir.

---

## 🍎 macOS'a özel yerel sürüm

`macos-native/` klasöründe yalnızca macOS'ta çalışan yerel (Swift/AppKit) bir sürüm de var. Xcode komut satırı araçları yeterli:

```bash
cd macos-native && ./derle.sh
```

Derlenen `Yılbaşı Ağacı.app` masaüstüne kopyalanır.

---

Mutlu yıllar! 🎉
