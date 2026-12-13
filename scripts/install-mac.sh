#!/usr/bin/env bash
# Yılbaşı Ağacı — macOS tek satırlık kurulum
#   curl -fsSL https://raw.githubusercontent.com/sametyesilot/yilbasidesktop/main/scripts/install-mac.sh | bash
set -euo pipefail

REPO="sametyesilot/yilbasidesktop"
APP_NAME="YilbasiAgaci"
INSTALL_DIR="$HOME/Applications"
APP_PATH="$INSTALL_DIR/$APP_NAME.app"

hata() {
  echo "❌ $*" >&2
  exit 1
}

main() {
  echo "🎄 Yılbaşı Ağacı kuruluyor..."

  [ "$(uname -s)" = "Darwin" ] || hata "Bu betik yalnızca macOS içindir. Windows için README'deki PowerShell komutunu kullanın."

  local arch
  if [ "$(uname -m)" = "arm64" ]; then
    arch="arm64"
    echo "💻 Apple Silicon (M serisi) Mac algılandı."
  else
    arch="x64"
    echo "💻 Intel Mac algılandı."
  fi

  echo "🔎 En son sürüm aranıyor..."
  local api_json url=""
  api_json="$(curl -fsSL -H "Accept: application/vnd.github+json" \
    "https://api.github.com/repos/$REPO/releases/latest" 2>/dev/null)" || api_json=""
  if [ -n "$api_json" ]; then
    url="$(printf '%s\n' "$api_json" \
      | grep -o '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]*-mac-'"$arch"'\.zip"' \
      | head -n 1 \
      | sed -E 's/.*"(https:[^"]*)"$/\1/')" || true
  fi
  if [ -z "$url" ]; then
    # API'ye ulaşılamazsa (ör. istek sınırı): "latest" sayfasının yönlendirmesinden sürümü bul
    local loc tag
    loc="$(curl -fsSI -o /dev/null -w '%{redirect_url}' "https://github.com/$REPO/releases/latest" 2>/dev/null)" || loc=""
    tag="${loc##*/}"
    case "$tag" in
      v?*) url="https://github.com/$REPO/releases/download/$tag/$APP_NAME-${tag#v}-mac-$arch.zip" ;;
    esac
  fi
  [ -n "$url" ] || hata "Yayınlanmış bir sürüm bulunamadı (ya da GitHub'a ulaşılamadı). Lütfen https://github.com/$REPO/releases adresini kontrol edin."

  [ -n "${url:-}" ] || hata "Bu Mac için ($arch) indirme dosyası bulunamadı. Lütfen https://github.com/$REPO/releases/latest adresinden elle indirin."

  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "${TMP_DIR:-}"' EXIT
  local tmp="$TMP_DIR"

  echo "⬇️  İndiriliyor: $(basename "$url")"
  curl -fL --progress-bar -o "$tmp/app.zip" "$url" || hata "İndirme başarısız oldu."

  echo "📦 Arşiv açılıyor..."
  /usr/bin/ditto -x -k "$tmp/app.zip" "$tmp/unzip" || hata "Zip dosyası açılamadı."

  local src
  src="$(find "$tmp/unzip" -maxdepth 2 -name "$APP_NAME.app" -type d | head -n 1)"
  [ -n "$src" ] || hata "Zip içinde $APP_NAME.app bulunamadı."

  echo "🛑 Açık olan eski sürüm kapatılıyor (varsa)..."
  pkill -x "$APP_NAME" 2>/dev/null || true
  sleep 1

  echo "📁 $APP_PATH konumuna kuruluyor..."
  mkdir -p "$INSTALL_DIR"
  rm -rf "$APP_PATH"
  /usr/bin/ditto "$src" "$APP_PATH"

  echo "🔓 macOS karantina etiketi kaldırılıyor..."
  xattr -dr com.apple.quarantine "$APP_PATH" 2>/dev/null || true

  echo "🚀 Uygulama başlatılıyor..."
  open "$APP_PATH" || hata "Uygulama açılamadı. Finder'da $APP_PATH dosyasına sağ tıklayıp \"Aç\" deneyin."

  echo
  echo "✅ Kurulum tamam! Mutlu yıllar! 🎉"
  echo "   🎄 Ayarlar için menü çubuğundaki (sağ üst) 🎄 simgesine tıklayın."
  echo "   🎅 Noel Baba'yı yola çıkarmak için ağaca tıklayın."
  echo "   🗑️  Kaldırmak için: önce menüden \"Çıkış\", sonra:  rm -rf \"$APP_PATH\""
}

main "$@"
