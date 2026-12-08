<script
    lang="ts"
    setup
>
import { computed } from 'vue';
import { downloadUrl } from '/src/projects/download';
import {
    deleteScreen,
    duplicateScreen,
    getActiveScreen,
    moveScreen,
    projectState,
    renameScreen,
    renderScreenPng,
} from '/src/projects/project-store';
import { toCppVariableName } from '/src/utils';
import InlineEdit from './InlineEdit.vue';

const screen = computed(() => getActiveScreen());

function setPosition(axis: 'x' | 'y', event: Event) {
    const input = event.target as HTMLInputElement;
    const value = Math.round(Number(input.value)) || 0;
    const { id, x, y } = screen.value;
    moveScreen(id, axis === 'x' ? value : x, axis === 'y' ? value : y);
    input.value = `${value}`;
}

function exportPng() {
    downloadUrl(renderScreenPng(screen.value.id), `${toCppVariableName(screen.value.title)}.png`);
}
</script>

<template>
    <div
        v-if="screen"
        class="pb-4 mb-4 border-b border-base-300"
    >
        <div class="flex text-lg text-white pb-3 min-w-0">
            <InlineEdit
                :text="screen.title"
                label="Screen name"
                @update="renameScreen(screen.id, $event)"
            />
        </div>
        <div class="flex gap-2 mb-3">
            <label
                v-for="axis in ['x', 'y'] as const"
                :key="axis"
                class="input input-sm input-bordered flex items-center gap-2 w-1/2 px-2 text-gray-500"
            >
                {{ axis.toUpperCase() }}
                <input
                    type="number"
                    class="w-full min-w-0 text-gray-300"
                    :value="screen[axis]"
                    @change="setPosition(axis, $event)"
                />
            </label>
        </div>
        <div class="flex flex-wrap gap-2">
            <button
                class="btn btn-xs"
                @click="duplicateScreen(screen.id)"
            >
                Duplicate
            </button>
            <button
                class="btn btn-xs"
                @click="exportPng"
            >
                Export PNG
            </button>
            <button
                v-if="projectState.project.screens.length > 1"
                class="btn btn-xs text-error"
                @click="deleteScreen(screen.id)"
            >
                Delete
            </button>
        </div>
    </div>
</template>
