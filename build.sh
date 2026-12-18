#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tools=${BUILD_TOOLS:-${ANDROID_HOME:-}/build-tools/35.0.0}
platform=${ANDROID_JAR:-${ANDROID_HOME:-}/platforms/android-35/android.jar}
test -x "$tools/aapt2" && test -f "$platform" || { echo 'Set ANDROID_HOME with platform 35 and build tools 35.0.0' >&2; exit 1; }
mkdir -p build
work=$(mktemp -d "$PWD/build/compile-XXXXXXXX")
mkdir -p "$work"/{classes,assets}
python3 android/bundle.py "$work/assets/index.html"
cp game/fonts/*LICENSE.txt "$work/assets/"
"$tools/aapt2" compile --dir android/res -o "$work/res.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A "$work/assets" -o "$work/game.apk" "$work/res.zip"
java com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$work/classes" android/MainActivity.java
"$tools/d8" --lib "$platform" --min-api 26 --output "$work" "$work"/classes/com/theprobyte/loopyloom/*.class
(cd "$work" && zip -q -0 game.apk classes.dex)
"$tools/zipalign" -f 4 "$work/game.apk" "$work/aligned.apk"
if [[ -z ${KEYSTORE:-} ]]; then
  KEYSTORE="$PWD/build/loopy-debug.p12"
  export STORE_PASSWORD=android
  if [[ ! -f "$KEYSTORE" ]]; then
    (umask 077; keytool -genkeypair -noprompt -keystore "$KEYSTORE" -storetype PKCS12 -storepass:env STORE_PASSWORD \
      -alias loopy -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Loopy Loom Local Build")
  fi
fi
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STORE_PASSWORD --out build/LoopyLoom.apk "$work/aligned.apk"
"$tools/apksigner" verify --verbose build/LoopyLoom.apk
"$tools/zipalign" -c 4 build/LoopyLoom.apk
sha256sum build/LoopyLoom.apk
