# 🎄 Yılbaşı Ağacı

Dock'un (macOS) ya da görev çubuğunun (Windows) üstüne kurulan, şeffaf ve etkileşimli bir yılbaşı sahnesi.

![Yılbaşı Ağacı önizleme](docs/onizleme.png)

- ❄️ Dock'un / görev çubuğunun kenarından sarkan gerçekçi kar, buz sarkıtları ve damlayan su
- 🎄 Sağda ışıklı yılbaşı ağacı, solda bacası tüten karlı bir ev
- ⛄ Yol boyunca kardan adam yapan ve kartopu oynayan çocuklar
- 🎅 **Ağaca tıklayınca** ren geyikli kızağıyla eve gidip bacaya hediye atan minyon Noel Baba
- 🎁 Bacadaki hediyeyi açınca 90'dan fazla dilekten rastgele bir yeni yıl dileği
- 🖱️ Sahne tıklamaları engellemez: Dock'u ve görev çubuğunu her zamanki gibi kullanırsınız

---

## ⚡ Kurulum (tek satır)

### 🍎 macOS

**Terminal**'i açın (`⌘ + Boşluk` → "Terminal") ve yapıştırın:

```bash
curl -fsSL https://raw.githubusercontent.com/sametyesilot/yilbasidesktop/main/scripts/install-mac.sh | bash
```

### 🪟 Windows

Başlat menüsünden **PowerShell**'i açın (yönetici gerekmez) ve yapıştırın:

```powershell
irm https://raw.githubusercontent.com/sametyesilot/yilbasidesktop/main/scripts/install-windows.ps1 | iex
```

Her iki komut da bilgisayarınıza uygun son sürümü indirir, kurar ve açar. Bu kadar! 🎉

<details>
<summary><b>Elle kurmak isterseniz</b></summary>

[Son sürüm sayfasından](https://github.com/sametyesilot/yilbasidesktop/releases/latest) uygun dosyayı indirin:

| Sistem | Dosya |
|---|---|
| macOS — Apple Silicon (M1/M2/M3/M4) | `YilbasiAgaci-<sürüm>-mac-arm64.zip` |
| macOS — Intel | `YilbasiAgaci-<sürüm>-mac-x64.zip` |
| Windows — kurulumlu (önerilen) | `YilbasiAgaci-Setup-<sürüm>.exe` |
| Windows — kurulumsuz | `YilbasiAgaci-Portable-<sürüm>.exe` |

- **macOS:** zip'i açın, `YilbasiAgaci.app`'i **Uygulamalar**'a sürükleyin, sağ tıklayıp **Aç** deyin.
  "Hasarlı" uyarısı çıkarsa: `xattr -dr com.apple.quarantine /Applications/YilbasiAgaci.app`
- **Windows:** dosyayı çalıştırın. "Windows bilgisayarınızı korudu" çıkarsa **Ek bilgi → Yine de çalıştır**.

Bu uyarılar uygulama ücretli bir sertifikayla imzalanmadığı için çıkar; tek satır kurulum bunları sizin yerinize halleder.
</details>

---

## 🎅 Nasıl kullanılır

| Ne yaparsanız | Ne olur |
|---|---|
| 🎄 **Ağaca tıklayın** | Noel Baba yola çıkar: eve gider (10 sn), hediyeyi bacaya atar, geri döner (5 sn). |
| 🎄 Yoldayken tekrar tıklayın | "Zaten yolda" der. Her tıklama tek bir gidiş-dönüştür, kendiliğinden asla gitmez. |
| 🎁 Bacadaki hediyeye tıklayın | Yeni yıl dileği kartı açılır; karta tıklayınca kapanır. |
| ⭐ Yıldıza tıklayın | Işık modu değişir, havai fişek patlar. |
| 🖱️ Ağacın üstüne gelin | Yılbaşına kalan süre görünür. |
| 🎅 🏠 👧 ⛄ Noel Baba'ya, eve, çocuklara, kardan adama tıklayın | Her seferinde farklı bir tepki ve mesaj. |

**🎄 menüsü** — macOS'ta üstteki menü çubuğunda, Windows'ta sağ alttaki bildirim alanında (görünmüyorsa `^`):
Noel Baba'yı yolla · ışık modu · kar · ses · sahne genişliği · **Başlangıçta aç** · Çıkış

---

## 🗑️ Kaldırma

Önce 🎄 menüsünden **Çıkış**, sonra:

- **macOS:** `rm -rf ~/Applications/YilbasiAgaci.app`
- **Windows:** Ayarlar → Uygulamalar → **YilbasiAgaci** → Kaldır (kurulumsuz sürümde `.exe`'yi silin)

---

## 🛠️ Sorun giderme

| Sorun | Çözüm |
|---|---|
| Sahne Dock'un uçlarıyla hizalı değil | 🎄 menüsü → **Sahne genişliği** |
| Sahne görünmüyor | Tam ekran uygulamalarda gizlenir; masaüstüne dönün. Dock yandaysa ya da gizleniyorsa sahne ekranın altına yerleşir. |
| macOS "uygulama hasarlı" diyor | `xattr -dr com.apple.quarantine ~/Applications/YilbasiAgaci.app` |
| Windows SmartScreen uyarısı | **Ek bilgi → Yine de çalıştır** |

---

## 👩‍💻 Geliştiriciler için

[Node.js](https://nodejs.org) LTS gerekir.

```bash
npm install        # bağımlılıklar
npm start          # kaynak koddan hemen çalıştır
npm test           # uçtan uca testler (Playwright + gerçek Electron penceresi)
npm run dist:mac   # macOS paketleri (arm64 + x64 zip)
npm run dist:win   # Windows paketleri (Setup + Portable)
```

- Testler her push'ta [GitHub Actions](https://github.com/sametyesilot/yilbasidesktop/actions)'ta **Windows ve macOS**'ta çalışır ve ekran görüntüleri kaydeder.
- **Yeni sürüm:** `package.json`'daki sürümü artırıp etiket gönderin (`git tag v1.0.1 && git push origin v1.0.1`).
  Actions paketleri derler, [Releases](https://github.com/sametyesilot/yilbasidesktop/releases)'e ekler ve tek satır kurulumu gerçek Windows ve macOS makinelerinde dener.
- Mesajları ve dilekleri değiştirmek için: [`src/messages.js`](src/messages.js)

**Proje yapısı:** `src/main.js` (pencere, Dock/görev çubuğu konumu, menü) · `src/scene.js` (çizim ve etkileşim) ·
`tests/` (testler) · `scripts/` (kurulum betikleri) · `macos-native/` (yalnızca macOS için Swift sürümü: `cd macos-native && ./derle.sh`)

---

Mutlu yıllar! 🎉
