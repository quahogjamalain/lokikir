import {FontFormat} from '../draw/fonts/font';
import {generateUID} from '../utils';
import {createFontRecord} from './custom-fonts';
import {ProjectRecord, ProjectScreenRecord, ProjectSettings} from './types';

// Space between screens on the board, in display pixels
export const SCREEN_GAP = 24;
export const MIN_SIZE = 8;
export const MAX_SIZE = 2048;

export function newProjectId(): number {
    return Date.now() * 1000 + Math.floor(Math.random() * 1000);
}

export function clampSize(value: unknown, fallback: number): number {
    const size = Math.round(Number(value));
    return Number.isFinite(size) && size > 0 ? Math.min(MAX_SIZE, Math.max(MIN_SIZE, size)) : fallback;
}

export function uniqueTitle(desired: string, taken: string[]): string {
    if (!taken.includes(desired)) return desired;
    let n = 2;
    while (taken.includes(`${desired} ${n}`)) n++;
    return `${desired} ${n}`;
}

export function nextScreenTitle(taken: string[]): string {
    let n = taken.length + 1;
    while (taken.includes(`Screen ${n}`)) n++;
    return `Screen ${n}`;
}

export function nextScreenPosition(project: Pick<ProjectRecord, 'screens' | 'width'>, y = 0): {x: number; y: number} {
    if (!project.screens.length) return {x: 0, y: 0};
    return {x: Math.max(...project.screens.map((s) => s.x)) + project.width + SCREEN_GAP, y};
}

export function createProjectRecord(
    settings: ProjectSettings,
    screens: {title: string; layers: any[]}[] = [{title: 'Screen 1', layers: []}]
): ProjectRecord {
    const now = Date.now();
    const project: ProjectRecord = {
        ...settings,
        id: newProjectId(),
        starred: false,
        createdAt: now,
        updatedAt: now,
        screens: [],
        images: [],
    };
    screens.forEach(({title, layers}) => {
        project.screens.push({id: generateUID(), title, layers, ...nextScreenPosition(project)});
    });
    return project;
}

/**
 * Keep the board arrangement when the display size changes.
 */
export function rearrangeScreens(screens: ProjectScreenRecord[], from: [number, number], to: [number, number]) {
    screens.forEach((screen) => {
        screen.x = Math.round((screen.x * (to[0] + SCREEN_GAP)) / (from[0] + SCREEN_GAP));
        screen.y = Math.round((screen.y * (to[1] + SCREEN_GAP)) / (from[1] + SCREEN_GAP));
    });
}

const FILE_FORMAT = 'lopaka-project';

export function serializeProject(project: ProjectRecord): string {
    const {starred, ...data} = project;
    return JSON.stringify({
        format: FILE_FORMAT,
        version: 1,
        // Previews are rendered again on import
        project: {
            ...data,
            screens: data.screens.map(({preview, ...screen}) => screen),
            loose: (data.loose ?? []).map(({preview, ...item}) => item),
        },
    });
}

/**
 * Read an exported project. Always returns a new project, never overwrites an existing one.
 */
export function parseProject(text: string, knownPlatforms: string[]): ProjectRecord {
    let data: any;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('This file is not valid JSON.');
    }
    const source = data?.project;
    if (data?.format !== FILE_FORMAT || !source || !Array.isArray(source.screens) || !source.screens.length) {
        throw new Error('This file is not a Lokikir project.');
    }
    if (!knownPlatforms.includes(source.platform)) {
        throw new Error(`Unknown library "${source.platform}".`);
    }
    const project = createProjectRecord(
        {
            title: String(source.title || 'Imported project'),
            platform: source.platform,
            width: clampSize(source.width, 128),
            height: clampSize(source.height, 64),
            rounded: Boolean(source.rounded),
            colorBg: /^#[0-9a-f]{6}$/i.test(source.colorBg) ? source.colorBg : '#000000',
        },
        []
    );
    source.screens.forEach((screen: any) => {
        const taken = project.screens.map((s) => s.title);
        const fallback = nextScreenPosition(project);
        project.screens.push({
            id: generateUID(),
            title: uniqueTitle(String(screen?.title || nextScreenTitle(taken)), taken),
            x: Number.isFinite(screen?.x) ? screen.x : fallback.x,
            y: Number.isFinite(screen?.y) ? screen.y : fallback.y,
            layers: Array.isArray(screen?.layers) ? screen.layers.filter((l: any) => l && typeof l === 'object') : [],
        });
    });
    // Only embedded images are accepted, so a project file can never load remote resources
    project.images = (Array.isArray(source.images) ? source.images : []).filter(
        (i: any) => typeof i?.src === 'string' && i.src.startsWith('data:image/')
    );
    project.imagePacks = (Array.isArray(source.imagePacks) ? source.imagePacks : [])
        .filter((p: any) => p?.id && p?.title)
        .map((p: any) => ({id: String(p.id), title: String(p.title)}));
    project.loose = (Array.isArray(source.loose) ? source.loose : [])
        .filter((item: any) => Array.isArray(item?.layers) && item.layers.length)
        .map((item: any) => ({
            id: generateUID(),
            title: String(item.title || 'Layer'),
            x: Number.isFinite(item.x) ? item.x : 0,
            y: Number.isFinite(item.y) ? item.y : 0,
            layers: item.layers.filter((l: any) => l && typeof l === 'object'),
        }));
    project.fonts = [];
    (Array.isArray(source.fonts) ? source.fonts : []).forEach((font: any) => {
        try {
            // Parsing again keeps broken data and invalid names out of the project
            const filename = font.format === FontFormat.FORMAT_BDF ? `${font.name}.bdf` : `${font.name}.h`;
            project.fonts.push(createFontRecord(String(font.source), filename, project.fonts, []));
        } catch (error) {
            console.error('Skipped a broken font', font?.name, error);
        }
    });
    return project;
}
