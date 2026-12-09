# Changes

Lokikir is based on Lopaka 0.6. All changes were made in 2026 by quahogjamalain.

## Modified files

- `.gitignore`: Ignore the single-file build
- `docker-compose.yml`: New image name
- `index.html`: New name, full-width layout
- `src/components/App.vue`: Home page, project routing and notifications
- `src/components/fui/FuiCanvas.vue`: Multi-screen board support, drags outside the canvas
- `src/components/fui/FuiCodeSettings.vue`: Shared code settings with working defaults
- `src/components/fui/FuiTools.vue`: Tools can be excluded
- `src/components/fui/importImage/ImportImageWizard.vue`: Opens with given files or a single import type
- `src/components/fui/inspector/Inspector.vue`: Hex color field next to the color swatch
- `src/components/fui/inspector/SelectFont.vue`: New font menu with search and custom fonts
- `src/components/fui/inspector/SelectFontPreview.vue`: Optional preview text
- `src/components/fui/inspector/SelectFontWizard.vue`: Error handling, smaller minimum width
- `src/components/fui/inspector/ShortcutsPanel.vue`: Typo fix
- `src/components/layout/Icon.vue`: More icons
- `src/draw/fonts/index.ts`: Fonts can be unloaded
- `src/editor/editor.ts`: Pointer position measured from the canvas
- `src/editor/plugins/history.plugin.ts`: Ctrl+Y is redo
- `src/editor/plugins/image-drop.plugin.ts`: Color mode of dropped images, whole-pixel position
- `src/icons/icons.ts`: Removed the Flipper Zero icon pack
- `src/platforms/templates/adafruit/default.pug`: Wrapped screens reset text size and font
- `src/platforms/templates/adafruit/mono.pug`: Wrapped screens reset text size and font
- `src/platforms/templates/arduinogfx/default.pug`: Wrapped screens reset text size and font
- `src/platforms/templates/u8g2/c_esp_idf.pug`: Wrapped screens reset the draw color
- `src/platforms/templates/u8g2/default.pug`: Wrapped screens reset the draw color
- `vite.config.mts`: Relative paths, so the website works in a subfolder such as GitHub Pages.
- `package.json`: name, description, license id, build scripts, links to the original repository removed
- `README.md`: rewritten for Lokikir
- `public/assets/site.webmanifest`: name, relative paths
- `public/assets/*.png`, `public/assets/favicon.ico`: replaced with the EEPROM logo

## Added

- `.github/workflows/pages.yml`
- `src/projects`, `src/components/home`, `src/components/project`, `specs/projects`
- `src/icons/icon-packs.ts`, `src/icons/pixelarticons.json`, `src/icons/pixelarticons.LICENSE`
- `public/assets/lokikir-logo.png`, `screenshot.png`, `vite.single.config.mts`, `NOTICE`, `CHANGES.md`
- `public/LICENSE.txt`, `public/NOTICE.txt`, `public/pixelarticons.LICENSE.txt`: copies that ship with the built website

## Removed

- Flipper Zero icon pack (`src/icons/flipper.icons.pack`, `src/assets/img/flipper`, `img/flipper`), because the firmware it comes from is GPL-3.0
- Lopaka logo and screenshot
