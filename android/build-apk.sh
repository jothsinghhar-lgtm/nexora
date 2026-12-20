#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SDK_DIR="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="${SDK_DIR}/build-tools/35.0.0"
PLATFORM_JAR="${SDK_DIR}/platforms/android-35/android.jar"
BUILD_DIR="${SCRIPT_DIR}/build"
DIST_DIR="${SCRIPT_DIR}/dist"
KEYSTORE="${SCRIPT_DIR}/debug.keystore"

rm -rf "${BUILD_DIR}"
mkdir -p "${BUILD_DIR}/compiled" "${BUILD_DIR}/gen" "${BUILD_DIR}/classes" "${BUILD_DIR}/dex" "${DIST_DIR}"

echo "[1/6] Compiling Android resources with aapt2..."
"${BUILD_TOOLS}/aapt2" compile --dir "${SCRIPT_DIR}/res" -o "${BUILD_DIR}/compiled/res.zip"

echo "[2/6] Linking resources and generating R.java..."
"${BUILD_TOOLS}/aapt2" link \
  -o "${BUILD_DIR}/unaligned.apk" \
  -I "${PLATFORM_JAR}" \
  --manifest "${SCRIPT_DIR}/AndroidManifest.xml" \
  --java "${BUILD_DIR}/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 3 \
  --version-name 1.2.0 \
  "${BUILD_DIR}/compiled/res.zip" \
  -A "${SCRIPT_DIR}/assets"

echo "[3/6] Compiling Java sources..."
javac --release 11 \
  -cp "${PLATFORM_JAR}" \
  -d "${BUILD_DIR}/classes" \
  "${BUILD_DIR}/gen/com/nexora/studio/R.java" \
  "${SCRIPT_DIR}/src/com/nexora/studio/MainActivity.java"

echo "[4/6] Converting bytecode to DEX with d8..."
"${BUILD_TOOLS}/d8" \
  --lib "${PLATFORM_JAR}" \
  --min-api 24 \
  --output "${BUILD_DIR}/dex" \
  $(find "${BUILD_DIR}/classes" -name '*.class')

echo "[5/6] Packaging classes.dex and aligning APK..."
python3 -c "
import zipfile
with zipfile.ZipFile('${BUILD_DIR}/unaligned.apk', 'a', compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write('${BUILD_DIR}/dex/classes.dex', 'classes.dex')
"
"${BUILD_TOOLS}/zipalign" -f -p 4 "${BUILD_DIR}/unaligned.apk" "${BUILD_DIR}/aligned.apk"

echo "[6/6] Signing APK..."
if [ ! -f "${KEYSTORE}" ]; then
  keytool -genkeypair \
    -keystore "${KEYSTORE}" \
    -storepass android \
    -keypass android \
    -alias androiddebugkey \
    -dname "CN=Nexora Debug,O=Nexora,C=US" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -noprompt
fi

OUT_APK="${DIST_DIR}/Nexora.apk"
"${BUILD_TOOLS}/apksigner" sign \
  --ks "${KEYSTORE}" \
  --ks-pass pass:android \
  --ks-key-alias androiddebugkey \
  --key-pass pass:android \
  --out "${OUT_APK}" \
  "${BUILD_DIR}/aligned.apk"

echo "Built signed APK at: ${OUT_APK}"
ls -lh "${OUT_APK}"
