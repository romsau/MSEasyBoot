#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

: "${APPLE_SIGNING_IDENTITY:?Certificat « Developer ID Application » à indiquer}"
export APPLE_SIGNING_IDENTITY
unset APPLE_ID APPLE_PASSWORD APPLE_TEAM_ID APPLE_API_KEY APPLE_API_ISSUER

node scripts/check-versions.js
version=$(node -p 'require("./package.json").version')
bundle=src-tauri/target/universal-apple-darwin/release/bundle
app="$bundle/macos/MSEasyBoot.app"
image="$bundle/dmg/MSEasyBoot_${version}_universal.dmg"

rustup target add aarch64-apple-darwin x86_64-apple-darwin
npx --no-install tauri build --target universal-apple-darwin --bundles app,dmg
codesign --verify --deep --strict --verbose=2 "$app"
codesign --verify --strict "$image"

if [[ -z "${NOTARY_PROFILE:-}" ]]; then
  echo "Signé, pas notarisé : indiquer NOTARY_PROFILE avant de diffuser $image"
  exit 0
fi

xcrun notarytool submit "$image" --keychain-profile "$NOTARY_PROFILE" --wait
xcrun stapler staple "$image"
xcrun stapler staple "$app"
COPYFILE_DISABLE=1 tar -czf "$bundle/macos/MSEasyBoot_${version}_universal.app.tar.gz" -C "$bundle/macos" MSEasyBoot.app
spctl --assess --type open --context context:primary-signature --verbose=2 "$image"
echo "Prêt à diffuser : $image"
