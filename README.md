# Lokikir

<img src="public/assets/lokikir-logo.png" width="96" alt="" />

Draw screens for small displays in the browser and copy the code into your Arduino, ESP32 or STM32 project.

Edited by **quahogjamalain**. Lokikir is a modified version of [Lopaka](https://github.com/sbrin/lopaka) by Mikhail L. Ilin (sbrin) and contributors. It is not affiliated with or endorsed by the Lopaka project.

![Project board with three screens and generated code](screenshot.png)

**Open it online: https://quahogjamalain.github.io/lokikir/**

## Features

- Home page with recent projects, previews, search, filters, stars and templates
- Preset or custom display size, rounded display, background color
- Board with any number of screens: add, duplicate, rename, drag, zoom and pan
- Drag layers out of a screen onto the board, or straight into another screen
- Hex color field for every color
- Right drag pans the board, left drag selects an area
- Three grid modes: none, 8 px, 1 px
- Icon packs by category, your own image packs, custom fonts (TTF, OTF, WOFF, BDF, GFX)
- Code for one screen, or one draw function per screen with "Copy all"
- Autosave in the browser, export and import of `.lokikir.json` files. `.lopaka.json` works too

Libraries: TFT_eSPI, U8g2, LVGL, AdafruitGFX, ArduinoGFX, ESPHome, MicroPython, Flipper Zero, Inkplate, GxEPD2.

## Run

```
pnpm install
pnpm dev
```

`pnpm build` writes a website to `dist`. `pnpm build:single` writes `dist-single/lokikir.html`, the whole app in one file that opens with a double click.

## Credits

Lopaka was made by [sbrin](https://github.com/sbrin), [deadlink](https://github.com/deadlink), [gaai](https://github.com/Gaai), [alploskov](https://github.com/alploskov), [bjornd](https://github.com/bjornd) and [other contributors](https://github.com/sbrin/lopaka/graphs/contributors).

Icons: [Pixelarticons](https://github.com/halfmage/pixelarticons) 1.8.1 by Gerrit Halfmann, MIT.

## License

[Apache License 2.0](LICENSE). Attribution is in [NOTICE](NOTICE), changes to the original files are in [CHANGES.md](CHANGES.md). The EEPROM logo is not covered by this license.
