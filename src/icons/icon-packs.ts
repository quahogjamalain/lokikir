import {iconsList} from './icons';
import pixelarticons from './pixelarticons.json';

export type PackIcon = {name: string; width: number; height: number; image: string};
export type IconPack = {id: string; title: string; icons: PackIcon[]};

type Bitmap = [width: number, height: number, hex: string];

/**
 * Icon from a 1-bit bitmap, rows are padded to whole bytes. The PNG is only made when it is shown.
 */
function bitmapIcon(name: string, [width, height, hex]: Bitmap): PackIcon {
    let image = '';
    return {
        name,
        width,
        height,
        get image() {
            if (image) return image;
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            const bytesPerRow = Math.ceil(width / 8);
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const index = y * bytesPerRow + (x >> 3);
                    const byte = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
                    // Packs are black on transparent, like the PNG ones
                    if (byte & (0x80 >> (x & 7))) ctx.fillRect(x, y, 1, 1);
                }
            }
            image = canvas.toDataURL();
            return image;
        },
    };
}

const fromBitmaps = (bitmaps: Record<string, any>) =>
    Object.entries(bitmaps).map(([name, bitmap]) => bitmapIcon(name.replace(/-/g, '_'), bitmap as Bitmap));

/* Seven-segment digits */

//  aaa
// f   b
//  ggg
// e   c
//  ddd
const SEGMENTS: Record<string, string> = {
    0: 'abcdef',
    1: 'bc',
    2: 'abged',
    3: 'abgcd',
    4: 'fgbc',
    5: 'afgcd',
    6: 'afgedc',
    7: 'abc',
    8: 'abcdefg',
    9: 'abcdfg',
    minus: 'g',
    C: 'afed',
    F: 'afge',
    degree: 'abfg',
};

/**
 * Pixels of a seven-segment character with pointed segment ends.
 */
export function sevenSegment(segments: string, width: number, height: number, thickness: number): number[][] {
    const rows = Array.from({length: height}, () => new Array(width).fill(0));
    const middle = (height - 1) >> 1;
    const half = thickness >> 1;
    for (let t = 0; t < thickness; t++) {
        // One pixel of space keeps neighbouring segments apart
        for (let x = t + 1; x < width - t - 1; x++) {
            if (segments.includes('a')) rows[t][x] = 1;
            if (segments.includes('d')) rows[height - 1 - t][x] = 1;
        }
        const inset = 1 + Math.abs(t - half);
        for (let x = half + inset; x < width - half - inset; x++) {
            if (segments.includes('g')) rows[middle - half + t][x] = 1;
        }
        const end = Math.max(0, t - half);
        for (let y = t + 1; y < middle - end; y++) {
            if (segments.includes('f')) rows[y][t] = 1;
            if (segments.includes('b')) rows[y][width - 1 - t] = 1;
            if (segments.includes('e')) rows[height - 1 - y][t] = 1;
            if (segments.includes('c')) rows[height - 1 - y][width - 1 - t] = 1;
        }
    }
    return rows;
}

function toBitmap(rows: number[][]): Bitmap {
    const bytes = rows.flatMap((row) =>
        Array.from({length: Math.ceil(row.length / 8)}, (_, i) =>
            parseInt(
                row
                    .slice(i * 8, i * 8 + 8)
                    .join('')
                    .padEnd(8, '0'),
                2
            )
        )
    );
    return [rows[0].length, rows.length, bytes.map((b) => b.toString(16).padStart(2, '0')).join('')];
}

function sevenSegmentPack(width: number, height: number, thickness: number): IconPack {
    const size = `${width}x${height}`;
    const icons = Object.entries(SEGMENTS).map(([name, segments]) =>
        bitmapIcon(`seg_${name}_${size}`, toBitmap(sevenSegment(segments, width, height, thickness)))
    );
    const isDot = (y: number, center: number) => Math.abs(y - center) <= thickness / 2 - 0.5;
    const dots = (centers: number[]) =>
        toBitmap(
            Array.from({length: height}, (_, y) => new Array(thickness).fill(centers.some((c) => isDot(y, c)) ? 1 : 0))
        );
    const low = (thickness - 1) / 2;
    icons.push(
        bitmapIcon(`seg_colon_${size}`, dots([Math.round(height * 0.3) + (low % 1), Math.round(height * 0.7) + (low % 1)])),
        bitmapIcon(`seg_dot_${size}`, dots([height - 1 - low]))
    );
    return {id: `seg-${size}`, title: `7-Seg ${width}×${height}`, icons};
}

export const iconPacks: IconPack[] = [
    ...Object.entries(iconsList).map(([id, {title, icons}]) => ({id, title, icons: icons as any as PackIcon[]})),
    {id: 'pixelarticons-small', title: 'Pixelarticons small', icons: fromBitmaps(pixelarticons.small)},
    {id: 'pixelarticons', title: 'Pixelarticons large', icons: fromBitmaps(pixelarticons.full)},
    sevenSegmentPack(9, 17, 2),
    sevenSegmentPack(13, 23, 3),
    sevenSegmentPack(19, 33, 4),
    sevenSegmentPack(26, 42, 5),
];

/* Categories */

// The first match wins, so specific topics come before generic ones
const CATEGORIES: [string, RegExp][] = [
    ['Power', /batter|charg|power|volt|plug|zap|lightn|energy/],
    ['Connection', /wifi|wi_fi|network|bluetooth|^ble|nfc|rfid|signal|antenna|_ant_|usb|radio|modem|cast|link|connect|cellular|^[45]g$|server|satellite/],
    ['Media', /music|play|pause|^next|^prev|video|movie|camera|image|volume|vol(up|dwn|down|_)|mute|speaker|headphone|headset|microphone|record|audio|sound|film|picture|gif/],
    ['Arrows', /arrow|chevron|corner_|^(up|down|left|right)_|button(up|down|left|right)|scroll|expand|collapse|move|trending|undo|redo|reply|forward|sort/],
    ['Time', /clock|calendar|hour|timer|date_|alarm|stopwatch|timeline/],
    ['Weather', /weather|sun|moon|cloud|rain|snow|wind|temperature|thermo|celsius|fahren|umbrella|drop|cool|heat|dry|humid/],
    ['Files', /file|folder|save|sd|note|archive|article|book|clipboard|script|print|download|upload|draft|^dir/],
    ['Messages', /mail|message|chat|comment|notification|inbox|envelope|call|phone|bell/],
    ['People', /user|human|face|mood|smil|avatar|people|hand_|contact|dolph|passport|heart/],
    ['Devices', /device|monitor|laptop|keyboard|mouse|key|lock|chip|lamp|light|bulb|display|reader|game|tv|watch|calculator|door/],
];
const OTHER = 'Other';

export function iconCategory(name: string): string {
    const normalized = name.toLowerCase();
    return CATEGORIES.find(([, pattern]) => pattern.test(normalized))?.[0] ?? OTHER;
}

/**
 * Categories present in a list of icons. Small lists are not worth splitting.
 */
export function iconCategories(icons: {name: string}[]): string[] {
    if (icons.length < 40) return [];
    const used = new Set(icons.map((icon) => iconCategory(icon.name)));
    return [...CATEGORIES.map(([title]) => title), OTHER].filter((title) => used.has(title));
}
