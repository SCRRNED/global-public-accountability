#!/usr/bin/env bash
# Build the Android APK (debug) from the web app. Free tooling only:
# Node/Vite for the web build + Android Gradle Plugin for the shell.
#
# Prerequisites (one-time, all free):
#   - Node.js 18+ and npm
#   - JDK 17+ (with jlink)        e.g. Eclipse Temurin 21
#   - Android SDK: platform android-34 + build-tools;34.0.0
#     (install with sdkmanager from cmdline-tools; set ANDROID_HOME)
#
# Usage:  bash scripts/build-apk.sh [release]
#   debug   -> android/app/build/outputs/apk/debug/app-debug.apk  (test-signed)
#   release -> needs a signing keystore, see README "Signed release APK"
set -euo pipefail
cd "$(dirname "$0")/.."

MODE="${1:-debug}"

echo "==> Building web app"
npm run data:build
npm run build

cd android
if [ "$MODE" = "release" ]; then
  echo "==> Building release APK (requires keystore.properties — see README)"
  ./gradlew assembleRelease
  cp app/build/outputs/apk/release/app-release.apk ../global-public-accountability.apk
else
  echo "==> Building debug APK"
  ./gradlew assembleDebug
  cp app/build/outputs/apk/debug/app-debug.apk ../global-public-accountability.apk
fi
echo "==> Done: $(ls -lh ../global-public-accountability.apk)"
