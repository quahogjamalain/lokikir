<script
    lang="ts"
    setup
>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, toRefs, watch } from 'vue';
import FuiCanvas from '/src/components/fui/FuiCanvas.vue';
import Icon from '/src/components/layout/Icon.vue';
import BoardGrid from './BoardGrid.vue';
import InlineEdit from './InlineEdit.vue';
import { SCALE_LIST } from '/src/const';
import { Point } from '/src/core/point';
import { useSession } from '/src/core/session';
import { displayRadius } from '/src/projects/display-radius';
import { activateScreen, getActiveScreen, moveScreen, projectState, renameScreen, selectAt } from '/src/projects/project-store';
import { ProjectScreenRecord } from '/src/projects/types';

const session = useSession();
const { scale, selectionUpdates, immidiateUpdates } = toRefs(session.state);
const { activeTool } = toRefs(session.editor.state);

const root = ref<HTMLElement>();
const pan = reactive({ x: 0, y: 0 });
const isPanning = ref(false);
const isSpacePressed = ref(false);

const GRIDS = [
    { id: 'none', title: 'No grid', step: 0 },
    { id: 'medium', title: 'Medium grid, 8 px', step: 8 },
    { id: 'small', title: 'Small grid, 1 px', step: 1 },
];
const gridIndex = ref(Math.max(0, GRIDS.findIndex((grid) => grid.id === (localStorage.getItem('lopaka_grid_size') ?? 'small'))));

const project = computed(() => projectState.project);
const active = computed(() => getActiveScreen());
const radius = computed(() => displayRadius(project.value));
const isSmooth = computed(() => session.getPlatformFeatures(project.value.platform)?.smooth);
// The screen itself is selected while none of its layers are
const isScreenSelected = computed(
    () => selectionUpdates.value && immidiateUpdates.value && !session.layersManager.selected.length
);

const GRID_ICONS = {
    none: 'M2.5 2.5h15v15h-15z',
    medium: 'M2.5 2.5h15v15h-15zM10.5 2.5v15M2.5 10.5h15',
    small: 'M2.5 2.5h15v15h-15zM5.5 2.5v15M8.5 2.5v15M11.5 2.5v15M14.5 2.5v15M2.5 5.5h15M2.5 8.5h15M2.5 11.5h15M2.5 14.5h15',
};

/* Zoom */

const MIN_SCALE = 0.25;
// Browsers limit canvas size, and the editor overlay grows with the zoom
const maxScale = computed(() => Math.min(20, Math.max(1, 4000 / Math.max(project.value.width, project.value.height))));
// Room for the toolbar, screen names and rulers around the fitted area
const PADDING = { x: 72, top: 96, bottom: 40 };

const clampScale = (value: number) => Math.min(maxScale.value, Math.max(MIN_SCALE, value));

// From this zoom on every display pixel covers a whole number of physical pixels,
// also with Windows display scaling such as 125%. Otherwise pixels and grid cells differ in size.
const SNAP_SCALE = 3;

function snapScale(value: number) {
    if (value < SNAP_SCALE) return value;
    const ratio = window.devicePixelRatio;
    const snapped = Math.round(value * ratio) / ratio;
    return snapped > maxScale.value ? Math.floor(maxScale.value * ratio) / ratio : snapped;
}

// Panning by a part of a physical pixel would blur the screens
const origin = computed(() => {
    const ratio = window.devicePixelRatio;
    return { x: Math.round(pan.x * ratio) / ratio, y: Math.round(pan.y * ratio) / ratio };
});

function zoomTo(value: number, x = root.value.clientWidth / 2, y = root.value.clientHeight / 2) {
    const next = snapScale(clampScale(value));
    if (next === scale.value.x) return;
    const ratio = next / scale.value.x;
    pan.x = x - (x - pan.x) * ratio;
    pan.y = y - (y - pan.y) * ratio;
    session.setScale(next * 100);
}

function zoomStep(direction: 1 | -1) {
    const percent = Math.round(scale.value.x * 100);
    const steps = direction > 0 ? SCALE_LIST : [...SCALE_LIST].reverse();
    const next = steps.find((step) => (direction > 0 ? step > percent : step < percent));
    if (next) zoomTo(next / 100);
}

function fit(screens: ProjectScreenRecord[], limit = maxScale.value) {
    const { width, height } = project.value;
    const left = Math.min(...screens.map((s) => s.x));
    const top = Math.min(...screens.map((s) => s.y));
    const boardWidth = Math.max(...screens.map((s) => s.x)) + width - left;
    const boardHeight = Math.max(...screens.map((s) => s.y)) + height - top;
    const areaWidth = Math.max(100, root.value.clientWidth - PADDING.x * 2);
    const areaHeight = Math.max(60, root.value.clientHeight - PADDING.top - PADDING.bottom);
    let value = Math.min(areaWidth / boardWidth, areaHeight / boardHeight, limit);
    // Whole steps keep pixels equal in size
    if (value > 1) value = Math.floor(value * 2) / 2;
    value = snapScale(clampScale(value));
    session.setScale(value * 100);
    pan.x = PADDING.x + (areaWidth - boardWidth * value) / 2 - left * value;
    pan.y = PADDING.top + (areaHeight - boardHeight * value) / 2 - top * value;
}

const fitAll = (limit?: number) => fit(project.value.screens, limit);
const fitActive = () => fit([active.value]);

function isVisible(screen: ProjectScreenRecord, width = root.value.clientWidth, height = root.value.clientHeight) {
    const left = pan.x + screen.x * scale.value.x;
    const top = pan.y + screen.y * scale.value.y;
    return (
        left >= 0 &&
        top >= 0 &&
        left + project.value.width * scale.value.x <= width &&
        top + project.value.height * scale.value.y <= height
    );
}

// Exact zoom of the running gesture, so small trackpad steps add up to the next snapped zoom
let wheelScale = 0;
let wheelTime = 0;
let wheelFrame = 0;

function onWheel(event: WheelEvent) {
    event.preventDefault();
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    if (event.ctrlKey || event.metaKey) {
        const rect = root.value.getBoundingClientRect();
        // Limit one event, so a mouse wheel notch and a trackpad pinch feel alike
        const delta = Math.max(-50, Math.min(50, event.deltaY * lines));
        if (event.timeStamp - wheelTime > 300) wheelScale = scale.value.x;
        wheelTime = event.timeStamp;
        wheelScale = clampScale(wheelScale * Math.exp(-delta * 0.005));
        // Resizing the canvas is the slow part, once per frame is enough
        cancelAnimationFrame(wheelFrame);
        wheelFrame = requestAnimationFrame(
            () => root.value && zoomTo(wheelScale, event.clientX - rect.left, event.clientY - rect.top)
        );
        return;
    }
    const horizontal = event.shiftKey && !event.deltaX;
    pan.x -= (horizontal ? event.deltaY : event.deltaX) * lines;
    pan.y -= (horizontal ? 0 : event.deltaY) * lines;
}

/* Pan */

function trackDrag(event: MouseEvent, onMove: (dx: number, dy: number) => void, onEnd?: (moved: boolean) => void) {
    let moved = false;
    const move = (e: MouseEvent) => {
        const dx = e.clientX - event.clientX;
        const dy = e.clientY - event.clientY;
        moved ||= Math.hypot(dx, dy) > 3;
        if (moved) onMove(dx, dy);
    };
    const stop = () => {
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', stop);
        onEnd?.(moved);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
}

function startPan(event: MouseEvent, onClick?: () => void) {
    event.preventDefault();
    (document.activeElement as HTMLElement)?.blur();
    const start = { ...pan };
    isPanning.value = true;
    trackDrag(
        event,
        (dx, dy) => {
            pan.x = start.x + dx;
            pan.y = start.y + dy;
        },
        (moved) => {
            isPanning.value = false;
            if (!moved) onClick?.();
        }
    );
}

// Runs before the canvas sees the event, so panning works on top of screens too
function onMouseDownCapture(event: MouseEvent) {
    if (event.button === 1 || (event.button === 0 && isSpacePressed.value)) {
        event.stopPropagation();
        startPan(event);
    }
}

function onBoardMouseDown(event: MouseEvent) {
    if (event.button !== 0) return;
    startPan(event, () => {
        session.layersManager.clearSelection();
        session.virtualScreen.redraw();
    });
}

/* Screens */

function onScreenMouseDown(screen: ProjectScreenRecord, event: MouseEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    const point = new Point(event.offsetX, event.offsetY).divide(scale.value).floor();
    const hadTool = Boolean(activeTool.value);
    activateScreen(screen.id);
    if (!hadTool) selectAt(point);
}

// With a drawing tool in hand the screen under the cursor is ready before the first click
function onScreenEnter(screen: ProjectScreenRecord) {
    const { editor } = session;
    const isDrawing = editor.mouseDownCaptured || editor.plugins.some((p) => (p as any).multiClickActive);
    if (activeTool.value && activeTool.value.getName() !== 'paint' && !isDrawing && !isPanning.value) {
        activateScreen(screen.id);
    }
}

const SNAP_DISTANCE = 6;

function snap(value: number, others: number[]) {
    const near = others.find((other) => Math.abs(other - value) * scale.value.x < SNAP_DISTANCE);
    return near ?? Math.round(value);
}

function onTitleMouseDown(screen: ProjectScreenRecord, event: MouseEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    (document.activeElement as HTMLElement)?.blur();
    activateScreen(screen.id);
    session.layersManager.clearSelection();
    session.virtualScreen.redraw();
    const { x, y } = screen;
    const others = project.value.screens.filter((s) => s.id !== screen.id);
    trackDrag(event, (dx, dy) =>
        moveScreen(
            screen.id,
            snap(x + dx / scale.value.x, others.map((s) => s.x)),
            snap(y + dy / scale.value.y, others.map((s) => s.y))
        )
    );
}

/* Keyboard */

function onKeydown(event: KeyboardEvent) {
    if (document.querySelector('[data-modal]')) return;
    if (event.code === 'Space' && event.target === document.body) {
        event.preventDefault();
        isSpacePressed.value = true;
    }
    if (!event.ctrlKey && !event.metaKey) return;
    const action = { '=': () => zoomStep(1), '+': () => zoomStep(1), '-': () => zoomStep(-1), 0: () => fitAll() }[event.key];
    if (action) {
        event.preventDefault();
        action();
    }
}

function onKeyup(event: KeyboardEvent) {
    if (event.code === 'Space') isSpacePressed.value = false;
}

function releaseSpace() {
    isSpacePressed.value = false;
}

function nextGrid() {
    gridIndex.value = (gridIndex.value + 1) % GRIDS.length;
    localStorage.setItem('lopaka_grid_size', GRIDS[gridIndex.value].id);
}

// Show a screen that was just added, and refit after the display size changes
watch(
    () => project.value?.screens.length,
    () => nextTick(() => root.value && active.value && !isVisible(active.value) && fitAll())
);
watch(
    () => [project.value?.width, project.value?.height],
    () => nextTick(() => root.value && project.value && fitAll())
);

// Side panels change the board size: keep the view centered, and the active screen in sight
let boardSize = { width: 0, height: 0 };
const sizeObserver = new ResizeObserver(() => {
    if (!root.value || !active.value) return;
    const { clientWidth: width, clientHeight: height } = root.value;
    const previous = boardSize;
    boardSize = { width, height };
    if (!previous.width || (previous.width === width && previous.height === height)) return;
    const wasVisible = isVisible(active.value, previous.width, previous.height);
    pan.x += (width - previous.width) / 2;
    pan.y += (height - previous.height) / 2;
    if (wasVisible && !isVisible(active.value)) fitAll();
});

onMounted(() => {
    sizeObserver.observe(root.value);
    fitAll(6);
    root.value.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('keyup', onKeyup);
    window.addEventListener('blur', releaseSpace);
});
onBeforeUnmount(() => {
    sizeObserver.disconnect();
    cancelAnimationFrame(wheelFrame);
    document.removeEventListener('keydown', onKeydown);
    document.removeEventListener('keyup', onKeyup);
    window.removeEventListener('blur', releaseSpace);
});
</script>

<template>
    <div
        ref="root"
        class="board"
        :class="{ board_grab: isSpacePressed, board_grabbing: isPanning }"
        @mousedown.capture="onMouseDownCapture"
        @mousedown.self="onBoardMouseDown"
    >
        <div
            class="absolute left-0 top-0 w-0 h-0"
            :style="{ transform: `translate(${origin.x}px, ${origin.y}px)` }"
        >
            <div
                v-for="screen in project.screens"
                :key="screen.id"
                class="absolute"
                :style="{
                    left: `${screen.x * scale.x}px`,
                    top: `${screen.y * scale.y}px`,
                    width: `${project.width * scale.x}px`,
                    height: `${project.height * scale.y}px`,
                }"
            >
                <div
                    class="board-title"
                    :class="{ 'text-primary': screen.id === active?.id }"
                    @mousedown="onTitleMouseDown(screen, $event)"
                >
                    <InlineEdit
                        :text="screen.title"
                        label="Screen name"
                        @update="renameScreen(screen.id, $event)"
                    />
                </div>
                <img
                    :src="screen.preview"
                    :alt="screen.title"
                    draggable="false"
                    class="block w-full h-full max-w-none"
                    :class="{ pixelated: !isSmooth }"
                    :style="{ borderRadius: radius, cursor: activeTool ? 'crosshair' : 'default' }"
                    @mousedown="onScreenMouseDown(screen, $event)"
                    @mouseenter="onScreenEnter(screen)"
                    @dragenter="activateScreen(screen.id)"
                />
            </div>
            <div
                v-if="active"
                class="board-live"
                :class="{ 'board-live_selected': isScreenSelected }"
                :style="{ left: `${active.x * scale.x}px`, top: `${active.y * scale.y}px` }"
            >
                <FuiCanvas
                    hide-grid
                    :radius="radius"
                    :background="project.colorBg"
                />
            </div>
        </div>
        <BoardGrid
            :step="GRIDS[gridIndex].step"
            :scale="scale.x"
            :pan="origin"
            :width="project.width"
            :height="project.height"
            :rounded="project.rounded"
            :screens="project.screens"
        />
        <div class="board-controls">
            <button
                class="btn btn-sm btn-square"
                title="Zoom in (Ctrl +)"
                aria-label="Zoom in"
                @click="zoomStep(1)"
            >
                <Icon type="zoom-in" />
            </button>
            <button
                class="btn btn-sm btn-square"
                title="Zoom out (Ctrl −)"
                aria-label="Zoom out"
                @click="zoomStep(-1)"
            >
                <Icon type="zoom-out" />
            </button>
            <button
                class="btn btn-sm btn-square"
                title="Fit all screens (Ctrl 0)"
                aria-label="Fit all screens"
                @click="fitAll()"
            >
                <Icon type="arrows-out" />
            </button>
            <button
                class="btn btn-sm btn-square"
                title="Fit active screen"
                aria-label="Fit active screen"
                @click="fitActive"
            >
                <Icon type="padding" />
            </button>
            <button
                class="btn btn-sm btn-square"
                :class="{ 'text-primary': GRIDS[gridIndex].step }"
                :title="`${GRIDS[gridIndex].title} (click to change)`"
                :aria-label="GRIDS[gridIndex].title"
                @click="nextGrid"
            >
                <svg
                    class="w-5 h-5"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                >
                    <path :d="GRID_ICONS[GRIDS[gridIndex].id]" />
                </svg>
            </button>
            <output class="text-xs text-gray-400 text-center">{{ Math.round(scale.x * 100) }}%</output>
        </div>
    </div>
</template>

<style lang="css">
.board {
    position: relative;
    overflow: hidden;
    min-height: 0;
    background: #1e1e1e;
    user-select: none;
}

.board_grab,
.board_grab * {
    cursor: grab !important;
}

.board_grabbing,
.board_grabbing * {
    cursor: grabbing !important;
}

/* Starts above the rulers of the active screen */
.board-title {
    position: absolute;
    left: 0;
    bottom: calc(100% + 10px);
    display: flex;
    max-width: 100%;
    padding: 2px 4px 2px 0;
    font-size: 12px;
    white-space: nowrap;
    cursor: move;
}

.board-live {
    position: absolute;
    z-index: 1;
}

.board-live .canvas-wrapper {
    position: static;
    display: block;
    border: 0;
    background: none;
}

/* A border would shift the canvas off the physical pixels, an outline takes no space */
.board-live .fui-grid {
    border: 0;
    outline: 1px solid #444;
}

.board-live_selected .fui-grid {
    outline-color: #3b82f6;
}

.board-controls {
    position: absolute;
    right: 12px;
    top: 12px;
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 4px;
}
</style>
