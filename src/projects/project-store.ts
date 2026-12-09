import {markRaw, reactive, watch} from 'vue';
import {AbstractLayer} from '../core/layers/abstract.layer';
import {Point} from '../core/point';
import {syncProjectClipboard} from '../core/project-clipboard';
import {useSession} from '../core/session';
import {getFont, unloadFont} from '../draw/fonts';
import {Platform} from '../platforms/platform';
import {LVGLPlatform} from '../platforms/lvgl';
import {EsphomePlatform} from '../platforms/esphome';
import {FreestylePlatform} from '../platforms/freestyle';
import {MicropythonPlatform} from '../platforms/micropython';
import {debounce, generateUID, loadImageAsync} from '../utils';
import {restoreCodeSettings} from './code-settings';
import {combineScreensCode} from './combine-code';
import {createFontRecord, isFontUsable, toPlatformFont} from './custom-fonts';
import {projectsDb} from './db';
import {nextScreenPosition, nextScreenTitle, rearrangeScreens, uniqueTitle} from './project-record';
import {
    attachRuntime,
    createRuntime,
    loadFontsOf,
    renderLayers,
    renderRuntime,
    ScreenRuntime,
    serializeRuntime,
    translateStates,
    unionBounds,
} from './screen-runtime';
import {showToast} from './toast';
import {ProjectFontRecord, ProjectLooseRecord, ProjectRecord, ProjectScreenRecord, ProjectSettings} from './types';

type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

export const projectState = reactive({
    project: null as ProjectRecord | null,
    activeId: null as string | null,
    status: 'saved' as SaveStatus,
    // Loose layers selected on the board
    selectedLoose: null as string | null,
});

const runtimes = new Map<string, ScreenRuntime>();
let revision = 0;
let stopWatching: (() => void)[] = [];

export function getActiveScreen(): ProjectScreenRecord | null {
    return projectState.project?.screens.find((s) => s.id === projectState.activeId) ?? null;
}

function getScreen(id: string) {
    return projectState.project.screens.find((s) => s.id === id);
}

function renderPreview(runtime: ScreenRuntime): string {
    return renderRuntime(runtime, projectState.project.colorBg, true).toDataURL();
}

/**
 * Point the shared session at the library, display and background of a project.
 */
async function prepareSession(project: ProjectRecord, layers: any[]) {
    const session = useSession();
    session.state.customFonts.forEach((font) => unloadFont(font.name));
    session.state.customFonts = (project.fonts ?? [])
        .filter((font) => isFontUsable(font, project.platform))
        .map(toPlatformFont);
    const platform: Platform = session.platforms[project.platform];
    session.state.platform = project.platform;
    platform.features.screenBgColor = project.colorBg;
    session.setDisplay(new Point(project.width, project.height));
    session.editor.lastColor = undefined;
    session.editor.lastFontName = undefined;
    await loadFontsOf(layers);
    session.editor.font = getFont(project.platform === LVGLPlatform.id ? 'Montserrat' : platform.getFonts()[0].name);
    session.setPaintColorMode('monochrome');
    session.setBrushColor(platform.features.defaultColor);
}

// There is one shared session, so tasks that change its library or display run one at a time
let sessionQueue: Promise<unknown> = Promise.resolve();

function withSession<T>(task: () => Promise<T>): Promise<T> {
    const result = sessionQueue.then(task);
    sessionQueue = result.catch(() => undefined);
    return result;
}

/**
 * Draw previews for a project that is not open: an imported file, a template or a migrated drawing.
 */
export function renderProjectPreviews(project: ProjectRecord): Promise<void> {
    return withSession(() => renderPreviews(project));
}

async function renderPreviews(project: ProjectRecord) {
    // Never disturb an open project
    if (projectState.project) return;
    await prepareSession(
        project,
        project.screens.flatMap((s) => s.layers)
    );
    project.screens.forEach((screen) => {
        screen.preview = renderRuntime(createRuntime(screen.layers), project.colorBg, true).toDataURL();
    });
}

export function openProject(id: number): Promise<boolean> {
    return withSession(() => loadProject(id));
}

async function loadProject(id: number): Promise<boolean> {
    const record = await projectsDb.get(id);
    if (!record) return false;
    const session = useSession();
    syncProjectClipboard(id);
    session.unlock();
    session.state.warnings = [];
    restoreCodeSettings(record.platform);
    await prepareSession(record, allStates(record));
    const images = await Promise.allSettled(
        record.images.map(async (item) => ({...item, isCustom: true, image: await loadImageAsync(item.src)}))
    );
    session.state.customImages = images.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])) as any;

    runtimes.clear();
    record.screens.forEach((screen) => {
        runtimes.set(screen.id, createRuntime(screen.layers));
        markRaw(screen.layers);
    });
    projectState.project = record;
    projectState.activeId = null;
    projectState.status = 'saved';
    projectState.project.screens.forEach((screen) => {
        screen.preview = renderPreview(runtimes.get(screen.id));
    });
    projectState.selectedLoose = null;
    (record.loose ??= []).forEach(renderLoose);
    activateScreen(record.screens[0].id);

    const commitSoon = debounce(() => projectState.project?.id === id && commitActiveScreen(), 250);
    stopWatching = [
        watch(() => session.state.immidiateUpdates, commitSoon),
        watch(() => session.state.customImages.map((i: any) => `${i.name}/${i.pack}`).join('\n'), storeImages),
    ];
    return true;
}

export async function closeProject() {
    if (!projectState.project) return;
    stopWatching.forEach((stop) => stop());
    stopWatching = [];
    const session = useSession();
    leaveScreen();
    commitActiveScreen();
    const saved = saveNow();
    attachRuntime(null);
    runtimes.clear();
    session.closeImageWizard();
    await saved;
    projectState.project = null;
    projectState.activeId = null;
}

function storeImages() {
    const toDataUrl = (image: HTMLImageElement, width: number, height: number) => {
        if (image.src.startsWith('data:')) return image.src;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(image, 0, 0, width, height);
        return canvas.toDataURL();
    };
    projectState.project.images = useSession().state.customImages.map(({name, width, height, image, colorMode, pack}: any) => ({
        name,
        width,
        height,
        colorMode,
        pack,
        src: toDataUrl(image, width, height),
    }));
    touch();
}

/* Image packs */

export function addImagePack(): string {
    const {project} = projectState;
    const packs = (project.imagePacks ??= []);
    const title = uniqueTitle(
        'New pack',
        packs.map((p) => p.title)
    );
    const id = generateUID();
    project.imagePacks = [{id, title}, ...packs];
    touch();
    return id;
}

export function renameImagePack(id: string, title: string) {
    projectState.project.imagePacks.find((p) => p.id === id).title = title;
    touch();
}

export function deleteImagePack(id: string) {
    const {project} = projectState;
    const {state} = useSession();
    const packs = project.imagePacks;
    const removed = state.customImages.filter((i: any) => i.pack === id);
    project.imagePacks = packs.filter((p) => p.id !== id);
    state.customImages = state.customImages.filter((i: any) => i.pack !== id);
    touch();
    showToast(`Deleted "${packs.find((p) => p.id === id).title}"`, {
        action: {
            label: 'Undo',
            run: () => {
                if (projectState.project !== project) return;
                project.imagePacks = [...project.imagePacks, packs.find((p) => p.id === id)];
                state.customImages = [...state.customImages, ...removed];
                touch();
            },
        },
    });
}

/* Fonts */

/**
 * Add a .h or .bdf font to the project and return the name to use in layers.
 */
export function addProjectFont(source: string, filename: string): string {
    const {project} = projectState;
    const {state, platforms} = useSession();
    const platform: Platform = platforms[project.platform];
    const fonts = project.fonts ?? [];
    const reserved = Object.values(platforms).flatMap((p) => ((p as Platform).getFonts() ?? []).map((f) => f.name));
    const font = createFontRecord(source, filename, fonts, reserved);
    if (fonts.includes(font)) return font.name;
    project.fonts = [...fonts, font];
    state.customFonts = [...state.customFonts, toPlatformFont(font)];
    // Generated code does not compile without the header of a custom font
    if (Object.keys(platform.getTemplates() ?? {}).length && 'include_fonts' in platform.getTemplateSettings()) {
        platform.setTemplateSetting('include_fonts', true);
        localStorage.setItem(
            `lopaka_${project.platform}_code_settings`,
            JSON.stringify(platform.getTemplateSettings())
        );
    }
    touch();
    return font.name;
}

export function removeProjectFont(name: string) {
    const {project} = projectState;
    const {state} = useSession();
    project.fonts = project.fonts.filter((font) => font.name !== name);
    state.customFonts = state.customFonts.filter((font) => font.name !== name);
    unloadFont(name);
    touch();
}

/* Saving */

const autosave = debounce(() => saveNow(), 800);

export function touch() {
    revision++;
    projectState.status = 'dirty';
    autosave();
}

/**
 * Copy live layers of the active screen into the project record.
 */
export function commitActiveScreen() {
    const screen = getActiveScreen();
    const runtime = screen && runtimes.get(screen.id);
    if (!runtime) return;
    const layers = serializeRuntime(runtime);
    const json = JSON.stringify(layers);
    if (json === runtime.committed) return;
    runtime.committed = json;
    screen.layers = markRaw(JSON.parse(json));
    screen.preview = renderPreview(runtime);
    touch();
}

export async function saveNow() {
    const {project, status} = projectState;
    if (!project || status === 'saved') return;
    const savedRevision = revision;
    projectState.status = 'saving';
    project.updatedAt = Date.now();
    try {
        await projectsDb.put(project);
        if (savedRevision === revision) projectState.status = 'saved';
    } catch (error) {
        console.error(error);
        projectState.status = 'error';
        showToast('Could not save in this browser. Export the project to a file to keep your work.', {error: true});
    }
}

/* Screens */

// Finish whatever the editor is doing, so nothing half-drawn moves to another screen
function leaveScreen() {
    const {editor, layersManager} = useSession();
    const {activeLayer, activeTool} = editor.state;
    if (activeTool?.isMultiClick() && activeLayer) {
        layersManager.removeLayer(activeLayer as any);
    }
    editor.plugins.forEach((plugin) => plugin.onClear());
    editor.setTool(null);
    editor.state.activeLayer = null;
    layersManager.clearSelection();
}

export function activateScreen(id: string) {
    const runtime = runtimes.get(id);
    if (!runtime || id === projectState.activeId) return;
    const session = useSession();
    // Keep the chosen tool while moving between screens
    const tool = session.editor.state.activeTool?.getName();
    if (projectState.activeId) {
        leaveScreen();
        commitActiveScreen();
    }
    attachRuntime(runtime);
    projectState.activeId = id;
    session.setScreenTitle(getScreen(id).title);
    if (tool) session.editor.setTool(tool);
    refreshSession();
}

function refreshSession() {
    const session = useSession();
    session.virtualScreen.redraw();
    session.state.immidiateUpdates++;
    session.state.selectionUpdates++;
}

function insertScreen(layers: any[], title: string) {
    const {project} = projectState;
    const screen: ProjectScreenRecord = {
        id: generateUID(),
        title,
        layers: markRaw(layers),
        ...nextScreenPosition(project, getActiveScreen()?.y ?? 0),
    };
    const runtime = createRuntime(layers);
    runtimes.set(screen.id, runtime);
    screen.preview = renderPreview(runtime);
    project.screens.push(screen);
    touch();
    activateScreen(screen.id);
}

export function addScreen() {
    insertScreen([], nextScreenTitle(projectState.project.screens.map((s) => s.title)));
}

export function duplicateScreen(id: string) {
    commitActiveScreen();
    const source = getScreen(id);
    insertScreen(
        source.layers.map((layer) => ({...layer, u: generateUID()})),
        uniqueTitle(
            `${source.title} copy`,
            projectState.project.screens.map((s) => s.title)
        )
    );
}

export function renameScreen(id: string, title: string) {
    const screen = getScreen(id);
    const name = title.trim();
    if (!name || name === screen.title) return;
    screen.title = uniqueTitle(
        name,
        projectState.project.screens.filter((s) => s !== screen).map((s) => s.title)
    );
    if (id === projectState.activeId) {
        useSession().setScreenTitle(screen.title);
        refreshSession();
    }
    touch();
}

export function deleteScreen(id: string) {
    const {project} = projectState;
    if (project.screens.length < 2) return;
    if (id === projectState.activeId) {
        leaveScreen();
        commitActiveScreen();
    }
    const index = project.screens.findIndex((s) => s.id === id);
    const [removed] = project.screens.splice(index, 1);
    const runtime = runtimes.get(id);
    runtimes.delete(id);
    if (id === projectState.activeId) {
        projectState.activeId = null;
        activateScreen(project.screens[Math.max(0, index - 1)].id);
    }
    touch();
    showToast(`Deleted "${removed.title}"`, {
        action: {
            label: 'Undo',
            run: () => {
                // The project may have been closed in the meantime
                if (projectState.project !== project) return;
                removed.title = uniqueTitle(
                    removed.title,
                    project.screens.map((s) => s.title)
                );
                project.screens.splice(index, 0, removed);
                runtimes.set(id, runtime);
                activateScreen(id);
                touch();
            },
        },
    });
}

export function moveScreen(id: string, x: number, y: number) {
    const screen = getScreen(id);
    if (screen.x === x && screen.y === y) return;
    screen.x = x;
    screen.y = y;
    touch();
}

/**
 * Click on an inactive screen: select the element under the cursor, with its whole group.
 */
export function selectAt(point: Point) {
    const {layersManager, virtualScreen} = useSession();
    const [top] = layersManager.contains(point).reverse();
    if (!top) return;
    (top.group ? layersManager.getLayersInGroup(top.group) : [top]).forEach((l) => layersManager.selectLayer(l));
    virtualScreen.redraw();
}

/* Settings */

export function isLayerSupported(layer: any, platform: string): boolean {
    return Boolean(useSession().editor.tools[layer.t]?.isSupported(platform));
}

function convertLayer(layer: any, platform: Platform, defaultFont: string, fonts: ProjectFontRecord[]) {
    const {features} = platform;
    const converted = {...layer};
    if (typeof layer.f === 'string' && ![...platform.getFonts(), ...fonts].some((font) => font.name === layer.f)) {
        converted.f = defaultFont;
    }
    // Libraries without XOR would preview it but not generate it
    if (!features.hasInvertedColors) converted.in = false;
    if (!features.hasRGBSupport && !features.hasIndexedColors) {
        converted.c = features.defaultColor;
        if (layer.t === 'paint') converted.cm = 'monochrome';
    }
    return converted;
}

export async function updateSettings(settings: ProjectSettings) {
    const {project} = projectState;
    const session = useSession();
    leaveScreen();
    commitActiveScreen();
    const platformChanged = settings.platform !== project.platform;
    const resized = settings.width !== project.width || settings.height !== project.height;
    if (resized) {
        rearrangeScreens(project.screens, [project.width, project.height], [settings.width, settings.height]);
    }
    Object.assign(project, settings);

    if (platformChanged) {
        const platform: Platform = session.platforms[settings.platform];
        const defaultFont = settings.platform === LVGLPlatform.id ? 'Montserrat' : platform.getFonts()[0].name;
        const fonts = (project.fonts ?? []).filter((font) => isFontUsable(font, settings.platform));
        restoreCodeSettings(settings.platform);
        project.screens.forEach((screen) => {
            screen.layers = markRaw(
                screen.layers
                    .filter((layer) => isLayerSupported(layer, settings.platform))
                    .map((layer) => convertLayer(layer, platform, defaultFont, fonts))
            );
        });
        // Old layers belong to the previous library and must not be touched while the session changes
        const activeId = projectState.activeId;
        projectState.activeId = null;
        attachRuntime(null);
        runtimes.clear();
        project.loose = (project.loose ?? [])
            .map((item) => ({
                ...item,
                layers: markRaw(
                    item.layers
                        .filter((layer) => isLayerSupported(layer, settings.platform))
                        .map((layer) => convertLayer(layer, platform, defaultFont, fonts))
                ),
            }))
            .filter((item) => item.layers.length);
        await prepareSession(project, allStates(project));
        project.screens.forEach((screen) => runtimes.set(screen.id, createRuntime(screen.layers)));
        activateScreen(activeId);
    } else {
        session.platforms[settings.platform].features.screenBgColor = settings.colorBg;
        session.setDisplay(new Point(settings.width, settings.height));
        if (resized) {
            const {display, scale} = session.state;
            runtimes.forEach((runtime) => runtime.layers.forEach((layer) => layer.resize(display, scale)));
        }
        refreshSession();
    }
    project.screens.forEach((screen) => {
        screen.preview = renderPreview(runtimes.get(screen.id));
    });
    project.loose?.forEach(renderLoose);
    refreshSession();
    touch();
}

/* Loose layers on the board */

function allStates(project: ProjectRecord): any[] {
    return [...project.screens.flatMap((s) => s.layers), ...(project.loose ?? []).flatMap((item) => item.layers)];
}

export function getLoose(id: string): ProjectLooseRecord | undefined {
    return projectState.project?.loose?.find((item) => item.id === id);
}

function renderLoose(item: ProjectLooseRecord) {
    const runtime = createRuntime(item.layers);
    const layers = runtime.layers;
    if (!layers.length) return;
    const bounds = unionBounds(layers);
    item.width = Math.max(1, Math.ceil(bounds.x + bounds.w));
    item.height = Math.max(1, Math.ceil(bounds.y + bounds.h));
    const source = renderLayers(layers, undefined, true);
    const canvas = document.createElement('canvas');
    canvas.width = item.width;
    canvas.height = item.height;
    canvas.getContext('2d').drawImage(source, 0, 0);
    item.preview = canvas.toDataURL();
}

function looseTitle(layers: AbstractLayer[]): string {
    return layers.length === 1 ? layers[0].name : `${layers.length} layers`;
}

// Layers that leave a screen also leave its undo history, the history of a screen can not bring them back
function takeFromActiveScreen(layers: AbstractLayer[]): any[] {
    const {layersManager, history, virtualScreen} = useSession();
    const states = layers.map((layer) => JSON.parse(JSON.stringify(layer.state)));
    const moved = new Set(layers);
    layers.forEach((layer) => layersManager.removeLayer(layer, false));
    history.history = history.history.filter((change) => !moved.has(change.layer));
    history.redoHistory = [];
    history.redoStack = [];
    virtualScreen.redraw();
    commitActiveScreen();
    return states;
}

// Add saved states on top of the active screen, as one step of its undo history
function addToActiveScreen(states: any[]) {
    const {layersManager, editor, history, virtualScreen, state} = useSession();
    const runtime = runtimes.get(projectState.activeId);
    let index = Math.max(0, ...runtime.layers.map((l) => l.index));
    layersManager.clearSelection();
    history.batchStart();
    states.forEach((source) => {
        const tool = editor.tools[source.t];
        if (!tool) return;
        const layerState = {...source, i: ++index};
        if (!layerState.u || runtime.layersMap.has(layerState.u)) layerState.u = generateUID();
        layersManager.validateLayerState(layerState);
        const layer = tool.createLayer();
        layer.state = layerState;
        layersManager.add(layer, true);
        layersManager.selectLayer(layer);
    });
    history.batchEnd();
    virtualScreen.redraw();
    state.immidiateUpdates++;
    state.selectionUpdates++;
    commitActiveScreen();
}

/**
 * Take layers of the active screen out to the board.
 */
export function detachLayers(layers: AbstractLayer[]) {
    const screen = getActiveScreen();
    const bounds = unionBounds(layers);
    const title = looseTitle(layers);
    const states = takeFromActiveScreen(layers);
    const item: ProjectLooseRecord = {
        id: generateUID(),
        title,
        x: screen.x + Math.round(bounds.x),
        y: screen.y + Math.round(bounds.y),
        layers: markRaw(translateStates(states, -Math.round(bounds.x), -Math.round(bounds.y))),
    };
    renderLoose(item);
    projectState.project.loose = [...(projectState.project.loose ?? []), item];
    projectState.selectedLoose = item.id;
    // Rendering the new item used the session, so the live canvas is drawn again
    refreshSession();
    touch();
}

/**
 * Move layers of the active screen to another screen, keeping their place on the board.
 */
export function moveLayersToScreen(layers: AbstractLayer[], screenId: string) {
    const from = getActiveScreen();
    const to = getScreen(screenId);
    const states = takeFromActiveScreen(layers);
    activateScreen(screenId);
    addToActiveScreen(translateStates(states, from.x - to.x, from.y - to.y));
}

/**
 * Put loose layers into a screen, where they can be edited again.
 */
export function dropLoose(id: string, screenId: string) {
    const item = getLoose(id);
    const screen = getScreen(screenId);
    projectState.project.loose = projectState.project.loose.filter((i) => i !== item);
    projectState.selectedLoose = null;
    activateScreen(screenId);
    addToActiveScreen(translateStates(item.layers, item.x - screen.x, item.y - screen.y));
}

/**
 * Select what an area on the board touches: layers of one screen, or else a loose item.
 */
export function selectInArea(left: number, top: number, right: number, bottom: number) {
    const {project, activeId} = projectState;
    const touches = (x: number, y: number, w: number, h: number) =>
        x < right && x + Math.max(w, 1) > left && y < bottom && y + Math.max(h, 1) > top;
    // The active screen first, it is the one in front
    const screens = [...project.screens].sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId));
    for (const screen of screens) {
        const hits = runtimes
            .get(screen.id)
            .layers.filter(
                (l) =>
                    !l.hidden &&
                    !l.locked &&
                    touches(screen.x + l.bounds.x, screen.y + l.bounds.y, l.bounds.w, l.bounds.h)
            );
        if (!hits.length) continue;
        projectState.selectedLoose = null;
        activateScreen(screen.id);
        const {layersManager, virtualScreen, state} = useSession();
        layersManager.clearSelection();
        hits.forEach((layer) => layersManager.selectLayer(layer));
        virtualScreen.redraw();
        state.selectionUpdates++;
        return;
    }
    const item = (project.loose ?? []).find((i) => touches(i.x, i.y, i.width ?? 1, i.height ?? 1));
    selectLoose(item?.id ?? null);
    if (!item) {
        useSession().layersManager.clearSelection();
        refreshSession();
    }
}

export function selectLoose(id: string | null) {
    projectState.selectedLoose = id;
    if (!id) return;
    const {layersManager, virtualScreen} = useSession();
    layersManager.clearSelection();
    virtualScreen.redraw();
}

export function moveLoose(id: string, x: number, y: number) {
    const item = getLoose(id);
    if (item.x === x && item.y === y) return;
    item.x = x;
    item.y = y;
    touch();
}

export function deleteLoose(id: string) {
    const {project} = projectState;
    const item = getLoose(id);
    project.loose = project.loose.filter((i) => i !== item);
    if (projectState.selectedLoose === id) projectState.selectedLoose = null;
    touch();
    showToast(`Deleted "${item.title}"`, {
        action: {
            label: 'Undo',
            run: () => {
                if (projectState.project !== project) return;
                project.loose = [...project.loose, item];
                touch();
            },
        },
    });
}

/* Export */

export function canCombineCode(platform: string): boolean {
    // ESPHome code is YAML with one section per project, Free Drawing has no code
    return ![EsphomePlatform.id, FreestylePlatform.id].includes(platform);
}

export function generateProjectCode(): string {
    const session = useSession();
    const {project} = projectState;
    const platform: Platform = session.platforms[project.platform];
    const hasTemplates = Object.keys(platform.getTemplates() ?? {}).length > 0;
    const settings = hasTemplates ? platform.getTemplateSettings() : {};
    const {wrap} = settings;
    // Without a function around each screen the combined code would not make sense
    settings.wrap = true;
    try {
        return combineScreensCode(
            project.screens.map((screen) => {
                const runtime = runtimes.get(screen.id);
                const source = platform.generateSourceCode(
                    runtime.layers.filter((layer) => !layer.overlay),
                    renderRuntime(runtime).getContext('2d') as any,
                    screen.title
                );
                return {title: screen.title, code: platform.sourceMapParser.parse(source).code};
            }),
            project.platform === MicropythonPlatform.id ? '#' : '//'
        );
    } finally {
        settings.wrap = wrap;
    }
}

export function renderScreenPng(id: string): string {
    return renderRuntime(runtimes.get(id), projectState.project.colorBg).toDataURL();
}
