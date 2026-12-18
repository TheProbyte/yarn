# Loopy Loom

[Download Loopy Loom for Android](https://github.com/TheProbyte/yarn/raw/refs/heads/main/downloads/LoopyLoom.apk)

Unravel 12 knitted woodland scenes, from a frog on a lily pad to a mountain sunrise. Each starts with 1,600 stitches and 20 numbered spools. Finish the field journal to revisit the pictures with new deals.

<img src="docs/start.png" alt="A frog beside a mushroom above the tray and 20 spools" width="30%"> <img src="docs/pull.png" alt="A blue thread unwinding from the bottom of the pond" width="30%"> <img src="docs/half.png" alt="A partly unraveled square with waiting spools" width="30%">

## Install

Use Android 8 or newer with an up-to-date Android System WebView. Open the APK from Downloads. If Android prompts you, allow your browser or file manager to install this app. You can turn that permission off again after installation.

Version 2 is signed with the same certificate as version 1. Choose **Update** to keep your sound preference and the number of levels unlocked. The new game starts at the pond because in-progress stitching puzzles cannot be converted to unraveling puzzles.

The APK is a locally signed build for direct installation. It requests no Android permissions. All artwork, sound generation, game logic and fonts run on the phone. There are no ads, purchases, account requirements or analytics. Clearing app data or uninstalling removes local progress.

## Play

- Tap a spool in the top row of the supply to send it to one of ten slots. Start with the blue spool in the middle to pull out the pond.
- Spools collect matching stitches connected to the bottom edge. The thread travels through shared sides. Diagonals and isolated patches wait.
- Each stitch winds five units onto the spool. Its number shows how much room remains. At zero, the spool leaves and frees a slot.
- Yarn above a gap falls straight down. Waiting spools begin pulling automatically when a match lands. You can send more spools while yarn is moving.
- If all ten slots are full and none can pull, use **Revive** to return the spools to the supply. The picture and every spool keep their progress.
- **Undo** reverses a move, **Mix** brings a matching color up, and **Hint** points the way. Use the gear for sound and restart, or open the field journal to replay a picture.

## Build and test

The Android activity loads one self-contained HTML document. The build needs Bash, Java 17 or 21 with the compiler module, Python 3, zip, Android SDK Platform 35 and Android Build Tools 35.0.0. Set `ANDROID_HOME` to your SDK directory, or set `ANDROID_JAR` and `BUILD_TOOLS` separately.

```sh
./build.sh
node tests/puzzles.cjs
```

The script signs and verifies `build/LoopyLoom.apk`. By default it creates a local development keystore under the ignored build directory. For your own releases set `KEYSTORE` to a private single-key PKCS12 store and supply `STORE_PASSWORD` securely in the environment. Use the same signing key for in-place updates. A different key requires uninstalling the existing app first.

For touch tests, install Playwright and Chromium in your development environment. Run `node tests/play.cjs` with Node 20+ and unzip. Optionally set `CHROMIUM` to an existing Chromium executable. These checks exercise the game extracted from the APK in a browser. To test the Android wrapper, install on a connected device with `adb install -r build/LoopyLoom.apk`.

To work on the game in a browser, run `python3 -m http.server 4800 --bind 127.0.0.1 --directory game` and open the local server. The Fredoka and Lilita One font licenses are included under `game/fonts` and in the APK.
