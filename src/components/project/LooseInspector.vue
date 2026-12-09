<script
    lang="ts"
    setup
>
import { computed } from 'vue';
import { deleteLoose, getLoose, moveLoose, projectState } from '/src/projects/project-store';

const item = computed(() => getLoose(projectState.selectedLoose));

function setPosition(axis: 'x' | 'y', event: Event) {
    const input = event.target as HTMLInputElement;
    const value = Math.round(Number(input.value)) || 0;
    const { id, x, y } = item.value;
    moveLoose(id, axis === 'x' ? value : x, axis === 'y' ? value : y);
    input.value = `${value}`;
}
</script>

<template>
    <div
        v-if="item"
        class="pb-4"
    >
        <div class="text-lg text-white pb-1 truncate">{{ item.title }}</div>
        <p class="text-xs text-gray-400 pb-3">Outside every screen · {{ item.width }}×{{ item.height }}</p>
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
                    :value="item[axis]"
                    @change="setPosition(axis, $event)"
                />
            </label>
        </div>
        <p class="text-sm text-gray-400 mb-3">
            Drag it onto a screen to edit it and to include it in the code.
        </p>
        <button
            class="btn btn-xs text-error"
            @click="deleteLoose(item.id)"
        >
            Delete
        </button>
    </div>
</template>
