import {AbstractLayer, EditMode} from '../core/layers/abstract.layer';
import {Point} from '../core/point';
import {Rect} from '../core/rect';
import {PaintLayer} from '../core/layers/paint.layer';
import {TChange} from '../core/history';
import {useSession} from '../core/session';
import {generateUID} from '../utils';

/**
 * Live layers and undo history of one screen.
 * The session edits a single screen, so switching screens swaps this data in and out of it.
 */
export class ScreenRuntime {
    layersMap = new Map<string, AbstractLayer>();
    groupsMap = new Map<string, string[]>();
    groupCounter = 0;
    history: TChange[] = [];
    redoHistory: TChange[] = [];
    redoStack: any[] = [];
    // Serialized layers of the last commit, used to detect real changes
    committed = '[]';

    get layers(): AbstractLayer[] {
        return Array.from(this.layersMap.values()).sort((a, b) => a.index - b.index);
    }
}

let attached: ScreenRuntime | null = null;

export function attachRuntime(runtime: ScreenRuntime | null) {
    const {layersManager, history} = useSession();
    if (attached) {
        attached.groupCounter = layersManager.groupCounter;
        attached.history = history.history;
        attached.redoHistory = history.redoHistory;
        attached.redoStack = history.redoStack;
    }
    attached = runtime;
    const next = runtime ?? new ScreenRuntime();
    layersManager.layersMap = next.layersMap;
    layersManager.groupsMap = next.groupsMap;
    layersManager.groupCounter = next.groupCounter;
    history.history = next.history;
    history.redoHistory = next.redoHistory;
    history.redoStack = next.redoStack;
}

/**
 * Load every font used by the given layers plus the default font of the current library.
 */
export async function loadFontsOf(states: any[]) {
    const names = states.map((state) => state.f).filter((font) => typeof font === 'string');
    await useSession().layersManager.loadFontsForLayers([...new Set<string>(names)]);
}

/**
 * Build live layers from saved states. Fonts must be loaded first.
 */
export function createRuntime(states: any[]): ScreenRuntime {
    const {layersManager, editor} = useSession();
    const previous = attached;
    const runtime = new ScreenRuntime();
    attachRuntime(runtime);
    states.forEach((source) => {
        const tool = editor.tools[source.t];
        if (!tool) return;
        try {
            const state = JSON.parse(JSON.stringify(source));
            // Layer ids are map keys, so a missing or repeated id would drop a layer
            if (!state.u || runtime.layersMap.has(state.u)) state.u = generateUID();
            layersManager.validateLayerState(state);
            const layer = tool.createLayer();
            layer.state = state;
            layersManager.add(layer, false);
        } catch (error) {
            console.error('Skipped a broken layer', source, error);
        }
    });
    attachRuntime(previous);
    runtime.committed = JSON.stringify(serializeRuntime(runtime));
    return runtime;
}

export function serializeRuntime(runtime: ScreenRuntime): any[] {
    return (
        runtime.layers
            // A paint layer without pixels only exists while the brush is waiting for the first stroke
            .filter((layer) => !(layer instanceof PaintLayer && !layer.data))
            .map((layer) => layer.state)
    );
}

/**
 * Run code with another runtime attached, for example to edit layers that are not on the live canvas.
 */
export function withRuntime<T>(runtime: ScreenRuntime, action: () => T): T {
    const previous = attached;
    attachRuntime(runtime);
    try {
        return action();
    } finally {
        attachRuntime(previous);
    }
}

export function unionBounds(layers: AbstractLayer[]): Rect {
    const left = Math.min(...layers.map((l) => l.bounds.x));
    const top = Math.min(...layers.map((l) => l.bounds.y));
    const right = Math.max(...layers.map((l) => l.bounds.x + l.bounds.w));
    const bottom = Math.max(...layers.map((l) => l.bounds.y + l.bounds.h));
    return new Rect(left, top, right - left, bottom - top);
}

/**
 * Move a layer the same way as dragging it does, for every kind of layer.
 */
export function translateLayer(layer: AbstractLayer, dx: number, dy: number) {
    if (!dx && !dy) return;
    layer.startEdit(EditMode.MOVING, new Point(0, 0));
    layer.edit(new Point(dx, dy));
    layer.stopEdit();
}

/**
 * Copies of saved layer states, moved by dx and dy.
 */
export function translateStates(states: any[], dx: number, dy: number): any[] {
    const runtime = createRuntime(states);
    return withRuntime(runtime, () => {
        runtime.layers.forEach((layer) => translateLayer(layer, dx, dy));
        return runtime.layers.map((layer) => JSON.parse(JSON.stringify(layer.state)));
    });
}

/**
 * Same compositing as VirtualScreen.redraw, for screens that are not on the live canvas.
 */
export function renderRuntime(runtime: ScreenRuntime, background?: string, showOverlays = false): HTMLCanvasElement {
    return renderLayers(runtime.layers, background, showOverlays);
}

export function renderLayers(layers: AbstractLayer[], background?: string, showOverlays = false): HTMLCanvasElement {
    const {display} = useSession().state;
    const composite = document.createElement('canvas');
    composite.width = display.x;
    composite.height = display.y;
    const ctx = composite.getContext('2d');
    const overlays: AbstractLayer[] = [];
    layers.forEach((layer) => {
        if (layer.hidden) return;
        if (layer.overlay) {
            overlays.push(layer);
            return;
        }
        ctx.globalCompositeOperation = layer.inverted ? 'xor' : 'source-over';
        ctx.drawImage(layer.getBuffer(), 0, 0);
    });
    ctx.globalCompositeOperation = 'source-over';
    if (showOverlays) {
        ctx.globalAlpha = 0.3;
        overlays.forEach((layer) => ctx.drawImage(layer.getBuffer(), 0, 0));
        ctx.globalAlpha = 1;
    }
    if (background) {
        // The background goes last and behind, so XOR layers only affect other layers
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, display.x, display.y);
    }
    return composite;
}
