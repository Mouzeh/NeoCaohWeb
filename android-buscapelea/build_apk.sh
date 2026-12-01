#!/bin/bash
# Compila y firma ~/Buscapelea.apk (TWA de neotcg.cl/buscapelea).
# Uso: bash android-buscapelea/build_apk.sh   (sube appVersionCode en twa-manifest.json y app/build.gradle antes)
# OJO: NO correr `bubblewrap update`: regenera AndroidManifest.xml y borra LaunchGameActivity (botón Jugar → juego).
set -e
cd "$(dirname "$0")"
export JAVA_HOME=${JAVA_HOME:-/usr/local/Cellar/openjdk@17/17.0.20/libexec/openjdk.jdk/Contents/Home}
export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
echo "sdk.dir=$ANDROID_HOME" > local.properties
./gradlew assembleRelease -q
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
PW=$(grep -m1 "^keystore/release_password=" "$HOME/pokemon-tcg/.godot/export_credentials.cfg" | cut -d= -f2- | tr -d '"')
"$BT/zipalign" -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk /tmp/buscapelea-aligned.apk
KSPW="$PW" "$BT/apksigner" sign --ks "$HOME/neotcg-release.keystore" --ks-key-alias neotcg \
  --ks-pass env:KSPW --key-pass env:KSPW --out "$HOME/Buscapelea.apk" /tmp/buscapelea-aligned.apk
rm -f /tmp/buscapelea-aligned.apk
"$BT/aapt" dump badging "$HOME/Buscapelea.apk" | head -1
