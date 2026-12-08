import {describe, expect, it} from 'vitest';
import {iconCategories, iconCategory, iconPacks, sevenSegment} from '../icons/icon-packs';
import parseGFX from '../draw/fonts/gfx-parser';
import {createFontRecord, importableFonts, isFontUsable} from './custom-fonts';

const gfx = (name: string, byte = '0x80') => `const uint8_t ${name}Bitmaps[] PROGMEM = { ${byte} };
const GFXglyph ${name}Glyphs[] PROGMEM = { {0, 1, 1, 2, 0, 0} };
const GFXfont ${name} PROGMEM = { (uint8_t *)${name}Bitmaps, (GFXglyph *)${name}Glyphs, 0x41, 0x41, 8 };`;

describe('custom fonts', () => {
    it('uses the C name from a GFX header', () => {
        expect(createFontRecord(gfx('Tiny'), 'whatever.h', [], []).name).toBe('Tiny');
    });

    it('renames the whole header when the name is taken', () => {
        const font = createFontRecord(gfx('Tiny'), 'tiny.h', [], ['Tiny']);
        expect(font.name).toBe('Tiny_2');
        expect(parseGFX(font.source).meta.name).toBe('Tiny_2');
        expect(font.source).toContain('(uint8_t *)Tiny_2Bitmaps');
        expect(font.source).not.toMatch(/Tiny(?!_2)/);
    });

    it('reuses an identical font and rejects broken files', () => {
        const first = createFontRecord(gfx('Tiny'), 'a.h', [], []);
        expect(createFontRecord(gfx('Tiny'), 'a.h', [first], [])).toBe(first);
        expect(createFontRecord(gfx('Tiny', '0x00'), 'a.h', [first], []).name).toBe('Tiny_2');
        expect(() => createFontRecord('hello', 'a.h', [], [])).toThrow();
        expect(() => createFontRecord('hello', 'a.bdf', [], [])).toThrow();
    });

    it('matches formats to libraries', () => {
        expect(importableFonts('lvgl')).toBe('');
        expect(isFontUsable({format: 1}, 'u8g2')).toBe(true);
        expect(isFontUsable({format: 3}, 'u8g2')).toBe(false);
        expect(isFontUsable({format: 3}, 'adafruit_gfx')).toBe(true);
    });
});

describe('icon packs', () => {
    it('draws separate seven-segment digits', () => {
        const draw = (s: string) => sevenSegment(s, 9, 17, 2).map((r) => r.join('')).join('\n');
        expect(draw('bc')).not.toContain('11111');
        expect(new Set(['abcdef', 'abcdefg', 'abcdfg', 'afgedc'].map(draw)).size).toBe(4);
    });

    it('keeps pack ids unique and sorts icons into categories', () => {
        expect(new Set(iconPacks.map((p) => p.id)).size).toBe(iconPacks.length);
        expect(iconCategory('battery_charging')).toBe('Power');
        expect(iconCategory('arrow_left')).toBe('Arrows');
        expect(iconCategories([{name: 'a'}])).toEqual([]);
    });
});
