import parseBDF from '../draw/fonts/bdf-parser';
import {FontFormat} from '../draw/fonts/font';
import parseGFX from '../draw/fonts/gfx-parser';
import {toCppVariableName} from '../utils';
import {ProjectFontRecord} from './types';

// These libraries can not use fonts in GFX or BDF format
const NO_CUSTOM_FONTS = ['flipper', 'esphome', 'micropython', 'lvgl'];

/**
 * File extensions that can be imported for a library, empty when it has no custom fonts.
 */
export function importableFonts(platform: string): string {
    if (NO_CUSTOM_FONTS.includes(platform)) return '';
    return platform === 'u8g2' ? '.bdf' : '.h,.bdf,.ttf,.otf,.woff';
}

export function isFontUsable(font: {format?: number}, platform: string): boolean {
    if (NO_CUSTOM_FONTS.includes(platform)) return false;
    return font.format === (platform === 'u8g2' ? FontFormat.FORMAT_BDF : FontFormat.FORMAT_GFX);
}

/**
 * Check a font source and give it a name that is free in the project.
 * The name is also the C identifier, so a GFX source is renamed together with it.
 */
export function createFontRecord(
    source: string,
    filename: string,
    existing: ProjectFontRecord[],
    reserved: string[]
): ProjectFontRecord {
    const isBdf = filename.toLowerCase().endsWith('.bdf');
    const pack = isBdf ? parseBDF(source) : parseGFX(source);
    if (!pack.glyphs.size || !pack.meta.size) throw new Error('This font has no characters.');
    const original = isBdf ? toCppVariableName(filename.replace(/\.bdf$/i, '')) : pack.meta.name;
    const same = existing.find((font) => font.name === original && font.source === source);
    if (same) return same;

    const taken = [...reserved, ...existing.map((font) => font.name)];
    let name = original;
    for (let n = 2; taken.includes(name); n++) name = `${original}_${n}`;
    if (!isBdf && name !== original) {
        source = source.replace(new RegExp(`\\b${original}(?=Bitmaps\\b|Glyphs\\b|\\b)`, 'g'), name);
    }
    return {name, format: isBdf ? FontFormat.FORMAT_BDF : FontFormat.FORMAT_GFX, source};
}

export function toPlatformFont({name, format, source}: ProjectFontRecord): TPlatformFont {
    return {
        name,
        title: name,
        format,
        // Fonts are loaded and downloaded by URL
        file: `data:text/plain;charset=utf-8,${encodeURIComponent(source)}`,
    };
}
