# Building a signed ContactsX Android APK

Native client: `apps/android` (Kotlin/Compose, package `dev.xeroneon.contactsx`,
minSdk 26, compile/target 36). Public APK channel: Forgejo
`xeroneon/contactsx-releases`, Obtainium source
`https://git.xeroneon.dev/xeroneon/contactsx-releases` (source type Forgejo,
regex `[.]apk`, version by release tag name).

Latest: **v1.8.0** (`android-v1.8.0`, Forgejo release id 241, asset id 215) —
**instant contact open / local cache seeding**: list requests carry
`details=1`, all contacts are cached on-device for instant detail views and
offline access, detail refresh runs silently in the background, and activity
events are cached in memory. Asset `contactsx-native-v1.8.0.apk` **8,585,574
bytes**, SHA-256
`7ddfb71a870f0fd2dfaaa865a2c6f6a62caf534df94e6ac67a1253ae901a3cd4`,
versionCode 10800, versionName 1.8.0, 15 JVM tests, same signing cert
`66948af316b59ee99c06288070975e6b67e12465a21e725747ae2ff2cbcf3ddf`. Built from
clean worktree `~/contactsx-v1.8.0-wk` at commit `56860e0`; verified
anonymously (sha256 match, aapt2 badging, apksigner cert on build; asset
download 8,585,574 B sha match). Registry: `xeroneon/contactsx-releases`
(Obtainium: Forgejo source, regex `[.]apk`, version by tag name).

Previous: **v1.7.0** (`android-v1.7.0`, Forgejo release id 237) — **Paper
Signal theme matching MailX**: warm paper `#F2F0E8` / sheet `#FBFAF4` /
carbon ink `#0A0B09` / acid lime `#C8FF14`, light system bars, chamfered
top-right/bottom-left cuts, Anton/Archivo/Plex Mono; login rebuilt as MailX
auth sheet, contact detail on paper record sheet with lime shadow and ink
quick actions, list/search/filters and editor headers in ink/lime, shared
Paper Signal Contact Card launcher icon. Asset `contactsx-native-v1.7.0.apk`
**8,585,578 bytes**, SHA-256
`a40ff184357ffbef410474cbded3694e0fa09d87baa3799cc2a8475b403e7d14`,
versionCode 10700, versionName 1.7.0, 13 JVM tests, same signing cert
`66948af316b59ee99c06288070975e6b67e12465a21e725747ae2ff2cbcf3ddf`. Built from
clean worktree at commit `9fdf456`; verified anonymously (sha256 match, aapt2
badging, apksigner cert). Registry: `xeroneon/contactsx-releases`
(Obtainium: Forgejo source, regex `[.]apk`, version by tag name).

Previous: **v1.6.0** (`android-v1.6.0`, Forgejo release id 235) — **contact
view redesign**: one cream index card with punched-hole edge + mint hard
shadow, card-header star/edit/delete actions, left-aligned hero, mint
Email/Call/Share quick actions, flat ruled sections (Email/Phone with MAIL/CALL
chips, two-column Work/Details grids, Address, Websites OPEN, Relations, Notes
block) and an Activity timeline loaded from `GET /contacts/:id/events` (new
Android API client support). Asset `contactsx-native-v1.6.0.apk` **8,586,254
bytes**, SHA-256
`32493ef84e08d837d77d35362b19dc732e0740150731697296a74acfe457912f`,
versionCode 10600, versionName 1.6.0, 13 JVM tests, same signing cert
`66948af316b59ee99c06288070975e6b67e12465a21e725747ae2ff2cbcf3ddf`. Built from
clean worktree at commit `6a0e58e`; verified anonymously (sha256 match, aapt2
badging, apksigner cert). Registry: `xeroneon/contactsx-releases`
(Obtainium: Forgejo source, regex `[.]apk`, version by tag name).

Previous: **v1.5.0** (`android-v1.5.0`, Forgejo release id 234) — **Switchboard
Graphic Realism redesign**: deep teal shell, cream record cards with
punched-hole edge/cut bottom-right corner, mint signal + amber star, hard
offset shadows, Archivo/Plex Mono fonts, fixed palette (Appearance picker
removed), new Switchboard launcher/monochrome/status icon. Behavior unchanged
from v1.4.1. Asset `contactsx-native-v1.5.0.apk` **8,569,870 bytes**, SHA-256
`296956d87fc89e0c1928b96a2b83c783232459be3627e53380dab86f0424c62d`,
versionCode 10500, versionName 1.5.0, 13 JVM tests. Built at `87e8e95`.

Previous: **v1.4.1** (`android-v1.4.1`, Forgejo release id 231) — emulator-smoke
fixes on top of v1.4.0: immediate list refresh after create/delete; full
contact details cached on-device so opened contacts can be viewed/edited
offline; offline save/delete/star queue immediately (no 15s HTTP timeout waiter);
clear message for uncached contacts offline. Emulator tested on Mac Hermes
AVD `Medium_Phone_API_35` (7/7 PASS, 0 FATAL, offline save ≈0.3s, queued edit
synced on reconnect). Asset `contactsx-native-v1.4.1.apk` **8,062,834 bytes**,
SHA-256 `1b18187bfeeea27e905b9bc94e1937c45c157dca43ee1a7bcfb9f8e53829e7ec`,
versionCode 10401, versionName 1.4.1, 13 JVM tests.

Previous: **v1.4.0** (`android-v1.4.0`, Forgejo release id 228) — adds gender,
phonetic names and extra dates in the editor/detail; shared-label contacts
read-only with "shared" marker; list Select mode with bulk add/remove label and
move-to-trash; persistent offline edit queue (create/update/delete/star)
replayed on reconnect with queued count in the top bar. Asset
`contactsx-native-v1.4.0.apk` **8,062,802 bytes**, SHA-256
`56555791634ecbb46135e4c0a83ebe716b7b367c9478e7953cfcfbd385c0f933`,
versionCode 10400, versionName 1.4.0, 13 JVM tests. Built at `c8e154c`.

Previous: **v1.3.0** (`android-v1.3.0`, Forgejo release id 227) — adds Settings
Import & export: vCard (.vcf) / Google CSV import via SAF file picker and
full-book export as vCard/Google CSV via CreateDocument. Asset
`contactsx-native-v1.3.0.apk` **8,030,030 bytes**, SHA-256
`6dabdebe38dbb9dc747b1fd953863e17d0a37f03937eb31f2c4fb6d035c5b8a9`,
versionCode 10300, versionName 1.3.0, 12 JVM tests, same signing cert.
Built from clean worktree at commit `c9142fd`; verified anonymously.

Previous: **v1.2.0** (`android-v1.2.0`, Forgejo release id 225) — adds Settings
Devices & sessions (revoke one / sign out other devices), change password,
primary email/phone/address star buttons, Merge duplicates screen, share-sheet
capture (`ACTION_SEND` text/vCard + `ACTION_PROCESS_TEXT`), label rename/color
dialog. Asset `contactsx-native-v1.2.0.apk` **8,013,646 bytes**, SHA-256
`f757fd4e9480883fb6e775421d3a4069ef7aedab63a61df02f67c20e894b72f3`,
versionCode 10200, versionName 1.2.0, 11 JVM tests, same signing cert.

Previous: **v1.1.0** (`android-v1.1.0`, Forgejo release id 224) — adds photo
upload/remove (gallery picker, ≤3 MB), full editor (addresses, websites,
relations), Trash screen (restore / delete forever / empty), share contact as
vCard, label add/delete in Settings, calendar feed URL + copy. Asset
`contactsx-native-v1.1.0.apk` **7,980,694 bytes**, SHA-256
`36915f47fb7322752319280e5e37c99ca5960d150da8e0d91b0dcaaffd54a3ea`,
versionCode 10100, versionName 1.1.0, 8 JVM tests, same signing cert.

Previous: **v1.0.0** (`android-v1.0.0`, Forgejo release id 220, asset id 198) —
first release: login with server URL, grouped contact list with avatars/photos,
search, All/Starred/label filters, detail, create/edit/delete, star toggle,
offline cache, light/dark/system theme. Asset `contactsx-native-v1.0.0.apk`
**7,915,154 bytes**, SHA-256
`7d1df63275cc32a25d71721d8eab1f8e856501b71dd06c7d531b54689ce89e62`,
versionCode 10000, 7 JVM tests, same signing cert
`66948af316b59ee99c06288070975e6b67e12465a21e725747ae2ff2cbcf3ddf`
(CN=ContactsX, OU=ContactsX, O=Xeroneon). Built from clean worktree
`~/contactsx-v1.0.0-wk` at commit `292c1de`. Obtainium source
`https://git.xeroneon.dev/xeroneon/contactsx-releases` (Forgejo, regex
`[.]apk`, version by tag name).

## Signing setup (already done — back these up)

- Keystore: `~/.secrets/contactsx/contactsx.keystore` (PKCS12, alias `contactsx`,
  key password == store password).
- Env: `~/.secrets/xeroneon-contactsx-android-signing.env` (0600), source with
  `set -a; . ~/.secrets/xeroneon-contactsx-android-signing.env; set +a`.
- `apps/android/app/build.gradle.kts` reads `CONTACTSX_KEYSTORE_PATH`,
  `CONTACTSX_KEYSTORE_PASSWORD`, `CONTACTSX_KEY_ALIAS`, `CONTACTSX_KEY_PASSWORD`
  (or matching `-P` properties); absent → unsigned release APK.

## Local verification (no signing needed)

```bash
cd apps/android
echo "sdk.dir=$HOME/android-sdk" > local.properties   # gitignored
export ANDROID_HOME=$HOME/android-sdk
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
flock /tmp/orb-gradle.lock ./gradlew --no-daemon :app:assembleDebug :app:testDebugUnitTest
```

Artifact: `app/build/outputs/apk/debug/app-debug.apk`.

## Release build (from a clean detached worktree at the pushed commit)

```bash
git worktree add --detach ~/contactsx-v1.0.0-wk <sha>
cd ~/contactsx-v1.0.0-wk/apps/android
echo "sdk.dir=$HOME/android-sdk" > local.properties
set -a; . ~/.secrets/xeroneon-contactsx-android-signing.env; set +a
export ANDROID_HOME=$HOME/android-sdk JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
flock /tmp/orb-gradle.lock ./gradlew --no-daemon :app:assembleRelease \
  :app:testDebugUnitTest -PversionCode=10000 -PversionName=1.0.0
```

Verify: `aapt2 dump badging` (package `dev.xeroneon.contactsx`,
versionCode/versionName, minSdk 26/target 36), `apksigner verify --print-certs`
(record cert SHA-256), APK SHA-256 + size, JVM tests green, and scan all APK
entries for passwords/PEM markers with Python `zipfile`.

## Publish to Forgejo `xeroneon/contactsx-releases`

Tag `android-v<ver>`, asset `contactsx-native-v<ver>.apk`, versionCode
`major*10000+minor*100+patch`. Create the release via
`POST /api/v1/repos/xeroneon/contactsx-releases/releases`, upload the APK via
`POST /releases/<id>/assets?name=…` as a raw `application/octet-stream` body
(never multipart), then verify **anonymously**: list releases, download the
asset, compare SHA-256 and run `aapt2`/`apksigner` on the downloaded copy.
Auth token = password part of the Forgejo `origin` remote URL — never print it.
