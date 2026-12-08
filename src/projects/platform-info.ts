/**
 * Short hints for the library picker.
 */
export const platformInfo: Record<string, {language: string; text: string}> = {
    'tft-espi': {language: 'C++', text: 'Color SPI panels on ESP32 and ESP8266, also M5GFX and LovyanGFX.'},
    u8g2: {language: 'C++ / C', text: 'Monochrome OLED and LCD such as SSD1306 and SH1106, with many pixel fonts.'},
    lvgl: {language: 'C', text: 'Interface widgets: buttons, sliders, switches. Needs a 32-bit board.'},
    adafruit_gfx: {language: 'C++', text: 'Color panels with an Adafruit driver such as ILI9341 or ST7789.'},
    adafruit_gfx_mono: {language: 'C++', text: 'Monochrome panels with an Adafruit driver such as SSD1306.'},
    arduino_gfx: {language: 'C++', text: 'Arduino_GFX for a wide range of color displays and buses.'},
    esphome: {language: 'YAML', text: 'Display lambdas for Home Assistant devices.'},
    micropython: {language: 'Python', text: 'FrameBuffer drawing with the built-in 8×8 font.'},
    flipper: {language: 'C', text: 'Flipper Zero apps, with live view over USB.'},
    inkplate: {language: 'C++', text: 'Inkplate e-paper boards.'},
    gxepd2: {language: 'C++', text: 'E-paper displays driven by GxEPD2.'},
    uint32: {language: 'C', text: 'The whole screen as one packed bitmap.'},
    freestyle: {language: 'No code', text: 'Draw without generating code.'},
};
