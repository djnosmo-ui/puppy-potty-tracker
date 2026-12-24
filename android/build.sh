#!/usr/bin/env bash
# Builds dist/puppy-potty.apk with Ubuntu's own packages, no Android Studio needed:
#   sudo apt-get install default-jdk aapt apksigner zipalign dalvik-exchange libandroid-23-java
# Set KEYSTORE and KEYSTORE_PASS to sign with your key. Keep that key and don't commit it:
# Android only installs an update over the old app if both were signed with the same one.
set -euo pipefail
cd "$(dirname "$0")"
: "${KEYSTORE:?Set KEYSTORE to your signing key file}" "${KEYSTORE_PASS:?Set KEYSTORE_PASS}"
export KEYSTORE_PASS
sdk=/usr/lib/android-sdk/platforms/android-23/android.jar
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p ../dist "$work/classes"
aapt2 compile --dir res -o "$work/res.zip"
aapt2 link -I "$sdk" --manifest AndroidManifest.xml -A assets -o "$work/app.apk" "$work/res.zip"
javac -nowarn -source 8 -target 8 -bootclasspath "$sdk" -d "$work/classes" $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$work/classes.dex" "$work/classes"
(cd "$work" && zip -q app.apk classes.dex)
zipalign -f 4 "$work/app.apk" "$work/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --out ../dist/puppy-potty.apk "$work/aligned.apk"
rm -f ../dist/puppy-potty.apk.idsig
apksigner verify --verbose ../dist/puppy-potty.apk | head -5
