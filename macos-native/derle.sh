#!/bin/zsh
# Derler, .app paketler ve masaüstüne koyar.
set -e
cd "$(dirname "$0")"
APP="Yılbaşı Ağacı.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS"
swiftc -O YilbasiAgaci.swift -o "$APP/Contents/MacOS/YilbasiAgaci"
cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Yılbaşı Ağacı</string>
  <key>CFBundleIdentifier</key><string>local.yilbasi.agaci</string>
  <key>CFBundleExecutable</key><string>YilbasiAgaci</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>1.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
EOF
codesign --force -s - "$APP"
rm -rf ~/Desktop/"$APP"
cp -R "$APP" ~/Desktop/
echo "Hazır: ~/Desktop/$APP"
