# Loopy Loom

[Download Loopy Loom for Android](https://github.com/TheProbyte/yarn/raw/refs/heads/main/downloads/LoopyLoom.apk)

Unravel 112 knitted scenes, from a frog on a lily pad to a mountain sunrise. Each picture has 6,400 large knit stitches, one per playable tile. The 100 new paintings pair 20 subjects with alpine, moonlit, autumn, seaside and snowy landscapes. Another 96 rows of patchwork roll down from above the frame as you pull. Clear all 14,080 stitches to finish a level. Finish the field journal to revisit the pictures with new deals.

<img src="docs/start.png" alt="A frog beside a mushroom above the tray and 20 spools" width="30%"> <img src="docs/pull.png" alt="Blue strands curling from the whole width of the pond into one spool" width="30%"> <img src="docs/magnet-pull.png" alt="Magnet pulling red yarn from a mushroom into a tray spool" width="30%">

[View all 100 new paintings](docs/paintings.png)

## Install

Use Android 8 or newer with an up-to-date Android System WebView. Open the APK from Downloads. If Android prompts you, allow your browser or file manager to install this app. You can turn that permission off again after installation.

Version 13 uses the same signing certificate as earlier builds. Choose **Update** to keep your saved puzzle from versions 3–12, unlocked pictures and sound preference. Any spools beyond the seven new tray slots return to the supply with their remaining yarn counts.

The APK is a locally signed build for direct installation. It requests no Android permissions. All artwork, sound generation, game logic and fonts run on the phone. There are no ads, purchases, account requirements or analytics. Clearing app data or uninstalling removes local progress.

## Pull speed

Tap the gear to pause winding. Drag **Pull speed** to choose one of 21 speeds from 0.1× to 5×. For a leisurely pull, try 0.5×. Tap **1× Normal** to reset. **Keep playing** resumes from the same stitch. The game remembers your choice.

<img src="docs/settings.png" alt="Settings with the pull speed slider centered at normal speed" width="30%">

## Play

- Tap any of the five top spools. A new one slides into the bottom of that column until the reserve runs out. Each level starts with 20 spools on display and at least 30 in reserve. Some deals split yarn into smaller spools to keep a solution available with seven slots.
- The seven slots above the supply hold spools that automatically wind matching yarn. The colored strip on the lower rail shows the exposed stitch in each column. A different color stops that column immediately, even if the same yarn continues around it on either side. Try the middle blue spool first to pull the pond apart.
- Loose ends shoot toward the reel, then every exposed patch of that color starts pulling at once. The fabric slides down as the strands gather. If only part of a row fits, the spool shares its remaining space across the patches.
- Each stitch fills two units. A gold bar fills as the number counts down. The rim and winding sounds follow the flow of yarn. Short ends sweep in first while the long strands curl toward the reel. At zero, the rim coasts through the final wrap and the spool springs out. You can use the freed slot immediately.
- Keep tapping while the yarn winds. New spools and waiting colors join as soon as matching columns are available. An active reel picks up newly exposed columns of its own color as soon as the yarn below clears. For example, red on the right keeps winding while red on the left joins it as orange comes away.
- Three spools of the same color in the tray merge into one. Their remaining numbers add up and two slots open.
- **Shuffle** rearranges the spools on display.
- **Magnet** lets you tap a spool already in the seven-slot tray. It fills that spool from matching stitches anywhere in the picture, then frees its slot. If the picture has too little of that color, the remaining yarn comes from the roll above the frame.
- If all seven slots are full and nothing can pull or merge, **Revive** returns the waiting spools to the supply. The fabric and spool counts keep their progress.
- When the roll is empty, the picture knits itself back together on the results screen. Use the gear to toggle sound.

## Build and test

The Android activity loads one self-contained HTML document. The build needs Bash, Java 17 or 21 with the compiler module, Python 3, zip, Android SDK Platform 35 and Android Build Tools 35.0.0. Set `ANDROID_HOME` to your SDK directory, or set `ANDROID_JAR` and `BUILD_TOOLS` separately.

```sh
./build.sh
node tests/puzzles.cjs
```

The script signs and verifies `build/LoopyLoom.apk`. By default it creates a local development keystore under the ignored build directory. For your own releases set `KEYSTORE` to a private single-key PKCS12 store and supply `STORE_PASSWORD` securely in the environment. Use the same signing key for in-place updates. A different key requires uninstalling the existing app first.

For touch tests, install Playwright and Chromium in your development environment. Run `node tests/routes.cjs`, `node tests/speed.cjs`, `node tests/overlap.cjs` and `node tests/play.cjs` with Node 20+ and unzip. Optionally set `CHROMIUM` to an existing Chromium executable. These checks exercise the game extracted from the APK in a browser. To test the Android wrapper, install on a connected device with `adb install -r build/LoopyLoom.apk`.

To work on the game in a browser, run `python3 -m http.server 4800 --bind 127.0.0.1 --directory game` and open the local server. The Fredoka and Lilita One font licenses are included under `game/fonts` and in the APK.
