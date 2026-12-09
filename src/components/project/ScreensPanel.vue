<script
    lang="ts"
    setup
>
import { ref } from 'vue';
import FuiLayers from '/src/components/fui/layers/FuiLayers.vue';
import Icon from '/src/components/layout/Icon.vue';
import { useSession } from '/src/core/session';
import { activateScreen, addScreen, projectState, renameScreen, selectLoose } from '/src/projects/project-store';
import FrameIcon from './FrameIcon.vue';
import InlineEdit from './InlineEdit.vue';

const session = useSession();
const isCollapsed = ref(false);
const nameEditors: Record<string, InstanceType<typeof InlineEdit>> = {};

// Icon of the layer type, or a stack for several layers
const looseIcon = (layers: any[]) => (layers.length > 1 ? 'stack' : layers[0]?.t === 'paint' ? 'image' : layers[0]?.t);

function select(id: string) {
    const isActive = id === projectState.activeId;
    activateScreen(id);
    if (!isActive) isCollapsed.value = false;
    session.layersManager.clearSelection();
    session.virtualScreen.redraw();
}

function toggle(id: string) {
    if (id === projectState.activeId) {
        isCollapsed.value = !isCollapsed.value;
    } else {
        select(id);
    }
}
</script>

<template>
    <div class="flex items-center justify-between h-10 px-3 shrink-0">
        <span class="text-sm text-gray-400">Layers</span>
        <button
            class="btn btn-ghost btn-xs text-primary uppercase font-bold"
            @click="addScreen"
        >
            <Icon
                type="plus"
                sm
            />
            Add screen
        </button>
    </div>
    <ul class="grow min-h-0 overflow-y-auto pb-4 text-sm">
        <li
            v-for="item in projectState.project.loose ?? []"
            :key="item.id"
        >
            <div
                class="screen-row"
                :class="{ 'screen-row_active': item.id === projectState.selectedLoose }"
                title="Outside every screen, not part of the code"
                @click="selectLoose(item.id)"
            >
                <span class="w-[22px] shrink-0"></span>
                <Icon
                    :type="looseIcon(item.layers)"
                    xs
                    class="text-gray-400"
                />
                <span class="truncate">{{ item.title }}</span>
            </div>
        </li>
        <li
            v-for="screen in projectState.project.screens"
            :key="screen.id"
        >
            <div
                class="screen-row"
                :class="{ 'screen-row_active': screen.id === projectState.activeId }"
                @click="select(screen.id)"
            >
                <button
                    class="p-1 text-gray-500"
                    :aria-label="`Layers of ${screen.title}`"
                    :aria-expanded="screen.id === projectState.activeId && !isCollapsed"
                    @click.stop="toggle(screen.id)"
                >
                    <Icon
                        :type="screen.id === projectState.activeId && !isCollapsed ? 'collapse' : 'expand'"
                        xs
                    />
                </button>
                <FrameIcon class="text-gray-400" />
                <InlineEdit
                    :ref="(editor: any) => editor && (nameEditors[screen.id] = editor)"
                    :text="screen.title"
                    label="Screen name"
                    @update="renameScreen(screen.id, $event)"
                />
                <button
                    class="screen-row-rename"
                    title="Rename screen"
                    :aria-label="`Rename ${screen.title}`"
                    @click.stop="nameEditors[screen.id]?.edit()"
                >
                    <Icon
                        type="edit"
                        xs
                    />
                </button>
            </div>
            <FuiLayers
                v-if="screen.id === projectState.activeId && !isCollapsed"
                class="screen-layers"
            />
        </li>
    </ul>
</template>

<style lang="css">
.screen-row {
    display: flex;
    align-items: center;
    gap: 4px;
    height: 28px;
    padding: 0 8px 0 6px;
    cursor: default;
}

.screen-row:hover {
    background: oklch(var(--n));
}

.screen-row-rename {
    margin-left: auto;
    padding: 2px;
    color: #9ca3af;
    opacity: 0;
}

.screen-row:hover .screen-row-rename,
.screen-row-rename:focus-visible {
    opacity: 1;
}

.screen-row-rename:hover {
    color: #fff;
}

.screen-row_active {
    color: #fff;
    background: oklch(var(--b2)) !important;
}

/* The panel scrolls as a whole */
.screen-layers.layers-list {
    width: 100%;
    max-height: none;
    overflow: visible;
    padding: 2px 0 6px 28px;
}
</style>
