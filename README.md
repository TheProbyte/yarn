# Loopy Loom

[Download Loopy Loom for Android](https://github.com/TheProbyte/yarn/raw/refs/heads/main/downloads/LoopyLoom.apk)

A tiny offline stitching puzzle with 12 original pictures. Stitch a kitten in a teacup, a sleepy fox and a very serious pirate penguin. Finish the album to play new color combinations and deals.

<img src="docs/start.png" alt="Twenty spools below a kitten embroidery" width="30%"> <img src="docs/half.png" alt="A partly stitched picture and waiting spool" width="30%"> <img src="docs/win.png" alt="Completed Kit-tea embroidery" width="30%">

## Install

Use Android 8 or newer with an up-to-date Android System WebView. Open the APK from Downloads. If Android prompts you, allow your browser or file manager to install this app. You can turn that permission off again after installation.

The APK is a locally signed build for direct installation. It requests no Android permissions. All artwork, sound generation, game logic and fonts run on the phone. There are no ads, purchases, account requirements or analytics. Clearing app data or uninstalling removes local progress.

## Play

- Tap any of the five top spools. The first color under **Next** stitches immediately. The other two colors show what's coming.
- Park other colors in the single row of ten slots. They unwind automatically when their turn arrives. Tap other columns while stitching to queue moves.
- If the tray fills, **Revive** returns waiting spools to the board and keeps every finished stitch. It's always free.
- **Undo** takes back a move, **Mix** brings the needed color to the top, and **Hint** points the way. Use the gear for sound and restart. The book contains your finished designs.

## Build and test

The Android activity loads one self-contained HTML document. The build needs Bash, Java 17 or 21 with the compiler module, Python 3, zip, Android SDK Platform 35 and Android Build Tools 35.0.0. Set `ANDROID_HOME` to your SDK directory, or set `ANDROID_JAR` and `BUILD_TOOLS` separately.

```sh
./build.sh
node tests/puzzles.cjs
```

The script signs and verifies `build/LoopyLoom.apk`. By default it creates a local development keystore under the ignored build directory. For your own releases set `KEYSTORE` to a private single-key PKCS12 store and supply `STORE_PASSWORD` securely in the environment. Use the same signing key for in-place updates. A different key requires uninstalling the existing app first.

For touch tests, install Playwright and Chromium in your development environment. Run `node tests/play.cjs` with Node 20+ and unzip. Optionally set `CHROMIUM` to an existing Chromium executable. These checks exercise the game extracted from the APK in a browser. To test the Android wrapper, install on a connected device with `adb install -r build/LoopyLoom.apk`.

To work on the game in a browser, run `python3 -m http.server 4800 --bind 127.0.0.1 --directory game` and open the local server. The Fredoka and Lilita One font licenses are included under `game/fonts` and in the APK.
