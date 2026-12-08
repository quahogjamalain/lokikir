import {createProjectRecord} from './project-record';
import {ProjectRecord, ProjectSettings} from './types';

type Template = {description: string; settings: ProjectSettings; screens: {title: string; layers: any[]}[]};

// Short builders for saved layer states, see @mapping aliases in src/core/layers
const WHITE = '#ffffff';
const text = (x: number, y: number, d: string, f: string, c = WHITE, z = 1) => ({t: 'string', p: [x, y], d, f, c, z});
const rect = (x: number, y: number, w: number, h: number, c = WHITE, f = false, r = 0) => ({
    t: 'rect',
    p: [x, y],
    s: [w, h],
    c,
    f,
    r,
});
const line = (x1: number, y1: number, x2: number, y2: number, c = WHITE) => ({
    t: 'line',
    p1: [x1, y1],
    p2: [x2, y2],
    c,
});
const circle = (cx: number, cy: number, r: number, c = WHITE, f = false) => ({
    t: 'circle',
    p: [cx - r, cy - r],
    r,
    c,
    f,
});

const menuRow = (index: number, label: string, active: boolean) => [
    ...(active ? [rect(0, 15 + index * 12, 124, 12, WHITE, true)] : []),
    {...text(6, 25 + index * 12, label, '6x10'), in: active},
];

const tile = (x: number, y: number, label: string, value: string, color: string) => [
    rect(x, y, 146, 84, '#1c2733', true, 8),
    rect(x + 12, y + 14, 4, 56, color, true),
    text(x + 26, y + 28, label, 'FreeSans9pt7b', '#9fb3c8'),
    text(x + 26, y + 66, value, 'FreeSansBold12pt7b', WHITE),
];

const ticks = Array.from({length: 12}, (_, i) => {
    const angle = (i * Math.PI) / 6;
    const at = (radius: number) => [
        Math.round(120 + Math.sin(angle) * radius),
        Math.round(120 - Math.cos(angle) * radius),
    ];
    const [x1, y1] = at(i % 3 ? 106 : 100);
    const [x2, y2] = at(112);
    return line(x1, y1, x2, y2, i % 3 ? '#667788' : WHITE);
});

const templates: Template[] = [
    {
        description: 'Sensor readout with a history page',
        settings: {title: 'Climate', platform: 'u8g2', width: 128, height: 64, rounded: false, colorBg: '#000000'},
        screens: [
            {
                title: 'Now',
                layers: [
                    text(2, 9, 'LIVING ROOM', '5x8'),
                    text(101, 9, '12:40', '5x8'),
                    line(0, 12, 127, 12),
                    text(2, 43, '23.5', 'profont29'),
                    text(70, 30, 'C', 'helvB08'),
                    rect(84, 19, 42, 25, WHITE, false, 3),
                    text(90, 36, '48%', 't0_15b'),
                    text(2, 60, 'Feels comfortable', '5x8'),
                ],
            },
            {
                title: 'History',
                layers: [
                    text(2, 9, 'LAST 8 HOURS', '5x8'),
                    line(0, 12, 127, 12),
                    ...[18, 22, 27, 34, 38, 33, 26, 21].map((h, i) => rect(4 + i * 15, 60 - h, 11, h, WHITE, i === 4)),
                    line(0, 61, 127, 61),
                ],
            },
        ],
    },
    {
        description: 'Splash, list and dialog screens',
        settings: {
            title: 'Device menu',
            platform: 'u8g2',
            width: 128,
            height: 64,
            rounded: false,
            colorBg: '#000000',
        },
        screens: [
            {
                title: 'Menu',
                layers: [
                    text(6, 10, 'MENU', '6x10'),
                    text(98, 10, '1/4', '6x10'),
                    ...menuRow(0, 'Start', true),
                    ...menuRow(1, 'Calibrate', false),
                    ...menuRow(2, 'Network', false),
                    ...menuRow(3, 'About', false),
                    rect(126, 15, 2, 14, WHITE, true),
                ],
            },
            {
                title: 'Splash',
                layers: [
                    rect(0, 0, 128, 64, WHITE, false, 6),
                    text(19, 34, 'HELLO!', 'profont29'),
                    text(31, 50, 'Loading...', '6x10'),
                ],
            },
            {
                title: 'Confirm',
                layers: [
                    text(22, 20, 'Start motor?', '6x10'),
                    rect(10, 36, 50, 18, WHITE, false, 4),
                    text(29, 49, 'No', '6x10'),
                    rect(68, 36, 50, 18, WHITE, true, 4),
                    {...text(84, 49, 'Yes', '6x10'), in: true},
                ],
            },
        ],
    },
    {
        description: 'Color dashboard for a 320×240 panel',
        settings: {title: 'Home panel', platform: 'tft-espi', width: 320, height: 240, rounded: false, colorBg: '#0b1118'},
        screens: [
            {
                title: 'Overview',
                layers: [
                    text(10, 27, 'Home', 'FreeSansBold12pt7b'),
                    text(262, 26, '12:40', 'FreeSans9pt7b', '#9fb3c8'),
                    ...tile(10, 46, 'Indoor', '23.5 C', '#ffb020'),
                    ...tile(164, 46, 'Humidity', '48 %', '#3fa9f5'),
                    ...tile(10, 142, 'Power', '312 W', '#f2545b'),
                    ...tile(164, 142, 'Door', 'Closed', '#3ddc97'),
                ],
            },
        ],
    },
    {
        description: 'Analog face for a round 240×240 panel',
        settings: {title: 'Round watch', platform: 'tft-espi', width: 240, height: 240, rounded: true, colorBg: '#000000'},
        screens: [
            {
                title: 'Face',
                layers: [
                    circle(120, 120, 118, '#334455'),
                    ...ticks,
                    text(93, 176, 'TUE 8', 'FreeSans9pt7b', '#ff8200'),
                    ...[-1, 0, 1].map((d) => line(120 + d, 120, 76 + d, 82)),
                    ...[-1, 0, 1].map((d) => line(120, 120 + d, 190, 70 + d)),
                    line(120, 134, 120, 30, '#ff8200'),
                    circle(120, 120, 5, '#ff8200', true),
                ],
            },
        ],
    },
];

export function createTemplateProjects(): {project: ProjectRecord; description: string}[] {
    return templates.map(({settings, screens, description}) => ({
        description,
        project: createProjectRecord(
            settings,
            screens.map(({title, layers}) => ({title, layers: layers.map((layer, i) => ({...layer, i: i + 1}))}))
        ),
    }));
}
