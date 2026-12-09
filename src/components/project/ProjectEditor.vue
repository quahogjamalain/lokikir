<script
    lang="ts"
    setup
>
import { computed, onBeforeUnmount, onMounted, ref, toRefs, watch } from 'vue';
import FuiTools from '/src/components/fui/FuiTools.vue';
import Inspector from '/src/components/fui/inspector/Inspector.vue';
import PaintBrushColorInput from '/src/components/fui/PaintBrushColorInput.vue';
import PaintColorModeToggle from '/src/components/fui/PaintColorModeToggle.vue';
import Icon from '/src/components/layout/Icon.vue';
import { PaintLayer } from '/src/core/layers/paint.layer';
import { Point } from '/src/core/point';
import { useSession } from '/src/core/session';
import { FlipperPlatform } from '/src/platforms/flipper';
import { FreestylePlatform } from '/src/platforms/freestyle';
import { downloadProject } from '/src/projects/download';
import {
    commitActiveScreen,
    getActiveScreen,
    projectState,
    saveNow,
    touch,
    updateSettings,
} from '/src/projects/project-store';
import { showToast } from '/src/projects/toast';
import CodePanel from './CodePanel.vue';
import FlipperLive from './FlipperLive.vue';
import ImagesPanel from './ImagesPanel.vue';
import InlineEdit from './InlineEdit.vue';
import LooseInspector from './LooseInspector.vue';
import ProjectBoard from './ProjectBoard.vue';
import ProjectDialog from './ProjectDialog.vue';
import ScreenInspector from './ScreenInspector.vue';
import ScreensPanel from './ScreensPanel.vue';

const session = useSession();
const { platform, immidiateUpdates, selectionUpdates, warnings } = toRefs(session.state);
const { activeTool } = toRefs(session.editor.state);

const project = computed(() => projectState.project);
const activeScreen = computed(() => getActiveScreen());
const leftTab = ref<'layers' | 'images'>('layers');
const isSettingsOpen = ref(false);

const STATUS = { saved: 'Saved', dirty: 'Unsaved', saving: 'Saving…', error: 'Not saved' };

const hasSelection = computed(
    () => immidiateUpdates.value && selectionUpdates.value && session.layersManager.selected.length > 0
);
const features = computed(() => session.getPlatformFeatures(platform.value));
const isPainting = computed(() => activeTool.value?.getName() === 'paint');
const showColorMode = computed(
    () => isPainting.value && features.value?.hasRGBSupport && (features.value.hasMonochromeSupport ?? true)
);
const showBrushColor = computed(
    () => isPainting.value && features.value?.hasRGBSupport && session.state.paintColorMode === 'rgb'
);

watch(warnings, (list) => list.forEach((text) => showToast(text, { error: true })));

function rename(title: string) {
    if (title === project.value.title) return;
    project.value.title = title;
    touch();
}

function save() {
    commitActiveScreen();
    saveNow();
}

function exportProject() {
    commitActiveScreen();
    downloadProject(project.value);
}

/* Images */

function insertImage({ name, width, height, icon, colorMode }) {
    const { layersManager, virtualScreen, editor, state } = session;
    layersManager.clearSelection();
    const layer = new PaintLayer(session.getPlatformFeatures(), session.createRenderer(), colorMode);
    layer.name = name;
    layer.size = new Point(width, height);
    layersManager.selectLayer(layer);
    Object.assign(icon.dataset, { name, colorMode: colorMode ?? '', w: `${width}`, h: `${height}` });
    layer.modifiers.icon.setValue(icon);
    layer.position = new Point(Math.floor((state.display.x - width) / 2), Math.floor((state.display.y - height) / 2));
    layer.updateBounds();
    layer.stopEdit();
    session.addLayer(layer);
    virtualScreen.redraw();
    editor.setTool(null);
}

/* Window */

function onKeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.code === 'KeyS') {
        event.preventDefault();
        save();
    }
}

function onHide() {
    if (document.visibilityState === 'hidden') save();
}

function onBeforeUnload(event: BeforeUnloadEvent) {
    save();
    // Ask to stay only while the last change is still being written
    if (projectState.status !== 'saved') event.preventDefault();
}

onMounted(() => {
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onBeforeUnload);
});
onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeydown);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('beforeunload', onBeforeUnload);
});
</script>

<template>
    <ProjectDialog
        v-if="isSettingsOpen"
        :project="project"
        @close="isSettingsOpen = false"
        @save="updateSettings"
    />
    <div
        class="editor"
        :class="{ editor_wide: leftTab === 'images' }"
    >
        <header class="editor-header">
            <a
                href="#/"
                class="flex items-center gap-2 text-white font-bold text-lg"
                title="All projects"
            >
                <img
                    src="/assets/lokikir-logo.png"
                    alt=""
                    class="w-8 h-8"
                />
                Lokikir
            </a>
            <span class="text-gray-600">/</span>
            <div class="flex min-w-0 text-white">
                <InlineEdit
                    :text="project.title"
                    label="Project title"
                    @update="rename"
                />
            </div>
            <button
                class="btn btn-ghost btn-sm font-normal text-gray-400 flex-nowrap"
                title="Project settings"
                @click="isSettingsOpen = true"
            >
                <span class="whitespace-nowrap">
                    {{ session.platforms[project.platform].getName() }} · {{ project.width }}×{{ project.height }}
                </span>
                <Icon
                    type="cog"
                    primary
                />
            </button>
            <div class="flex items-center gap-2 ml-auto">
                <span
                    class="text-sm whitespace-nowrap"
                    :class="projectState.status === 'error' ? 'text-error' : 'text-gray-400'"
                    role="status"
                >
                    {{ STATUS[projectState.status] }}
                </span>
                <FlipperLive v-if="platform === FlipperPlatform.id" />
                <button
                    class="btn btn-sm"
                    title="Download the project as a file"
                    @click="exportProject"
                >
                    Export
                </button>
                <button
                    class="btn btn-sm btn-primary"
                    title="Ctrl+S"
                    @click="save"
                >
                    Save
                </button>
            </div>
        </header>
        <aside class="editor-left">
            <nav class="editor-rail">
                <button
                    class="rail-button"
                    :class="{ 'rail-button_active': leftTab === 'layers' }"
                    @click="leftTab = 'layers'"
                >
                    <Icon type="stack" />
                    Layers
                </button>
                <button
                    class="rail-button"
                    :class="{ 'rail-button_active': leftTab === 'images' }"
                    @click="leftTab = 'images'"
                >
                    <Icon type="image" />
                    Images
                </button>
            </nav>
            <div class="flex flex-col grow min-w-0 min-h-0">
                <ScreensPanel v-if="leftTab === 'layers'" />
                <ImagesPanel
                    v-else
                    @insert="insertImage"
                />
            </div>
        </aside>
        <main class="editor-main">
            <div class="relative grow min-h-0 flex flex-col">
                <ProjectBoard class="grow" />
                <div class="editor-toolbar">
                    <button
                        class="btn btn-sm btn-square btn-ghost"
                        title="Undo (Ctrl+Z)"
                        aria-label="Undo"
                        @click="session.history.undo()"
                    >
                        <Icon type="undo" />
                    </button>
                    <button
                        class="btn btn-sm btn-square btn-ghost mr-2"
                        title="Redo (Ctrl+Shift+Z)"
                        aria-label="Redo"
                        @click="session.history.redo()"
                    >
                        <Icon type="redo" />
                    </button>
                    <FuiTools :exclude="['image']" />
                    <PaintColorModeToggle v-if="showColorMode" />
                    <PaintBrushColorInput v-if="showBrushColor" />
                </div>
            </div>
            <CodePanel v-if="platform !== FreestylePlatform.id" />
        </main>
        <aside class="editor-right">
            <LooseInspector v-if="projectState.selectedLoose" />
            <ScreenInspector v-else-if="!hasSelection" />
            <Inspector
                :key="platform"
                :project="project as any"
                :screen="activeScreen as any"
            />
        </aside>
    </div>
</template>

<style lang="css">
.editor {
    display: grid;
    grid-template: 52px minmax(0, 1fr) / 292px minmax(0, 1fr) 244px;
    height: 100vh;
    height: 100dvh;
    min-width: 960px;
}

/* Icon packs need room for several columns */
.editor_wide {
    grid-template-columns: clamp(292px, 30vw, 560px) minmax(0, 1fr) 244px;
}

.editor-header {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 12px 0 16px;
    border-bottom: 1px solid oklch(var(--b3));
}

.editor-left {
    display: flex;
    min-height: 0;
    border-right: 1px solid oklch(var(--b3));
}

.editor-rail {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 68px;
    padding: 8px 6px;
    flex-shrink: 0;
    border-right: 1px solid oklch(var(--b2));
}

.rail-button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 0;
    border-radius: 6px;
    font-size: 12px;
    color: #9ca3af;
}

.rail-button:hover,
.rail-button_active {
    color: #fff;
    background: oklch(var(--n));
}

.editor-main {
    display: flex;
    flex-direction: column;
    min-height: 0;
}

.editor-toolbar {
    position: absolute;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 6;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    border-radius: 8px;
    background: oklch(var(--n));
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.5);
}

.editor-right {
    min-height: 0;
    overflow-y: auto;
    padding: 12px;
    border-left: 1px solid oklch(var(--b3));
}
</style>
