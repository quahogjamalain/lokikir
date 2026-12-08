<script
    lang="ts"
    setup
>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import platforms from '/src/core/platforms';
import { FlipperPlatform } from '/src/platforms/flipper';
import { U8g2Platform } from '/src/platforms/u8g2';
import { platformInfo } from '/src/projects/platform-info';
import { clampSize, MAX_SIZE, MIN_SIZE } from '/src/projects/project-record';
import { isLayerSupported } from '/src/projects/project-store';
import { ProjectRecord, ProjectSettings } from '/src/projects/types';

const props = defineProps<{
    // Existing project to edit, empty for a new one
    project?: ProjectRecord;
}>();
const emit = defineEmits<{ close: []; save: [settings: ProjectSettings] }>();

const LAST_USED_KEY = 'lopaka_new_project';

// Opened projects change features.screenBgColor in place, so defaults are listed here
const DEFAULT_BACKGROUNDS = {
    flipper: '#ff8200',
    gxepd2: '#f8f8f8',
    inkplate: '#f8f8f8',
    lvgl: '#ffffff',
    freestyle: '#ffffff',
};
const defaultBg = (id: string) => DEFAULT_BACKGROUNDS[id] ?? '#000000';

function initialSettings(): ProjectSettings {
    if (props.project) {
        const { title, platform, width, height, rounded, colorBg } = props.project;
        return { title, platform, width, height, rounded, colorBg };
    }
    let lastUsed = {};
    try {
        lastUsed = JSON.parse(localStorage.getItem(LAST_USED_KEY)) ?? {};
    } catch {
        // Broken preferences fall back to defaults
    }
    return {
        platform: 'u8g2',
        width: 128,
        height: 64,
        rounded: false,
        colorBg: '#000000',
        ...lastUsed,
        title: 'New project',
    };
}

const form = reactive(initialSettings());
const titleInput = ref<HTMLInputElement>();
const isPickerOpen = ref(false);

const sizeKey = (width: number, height: number) => `${width}×${height}`;
const presets = computed(() => {
    const keys = platforms[form.platform].displays.map(({ size }) => sizeKey(size.x, size.y));
    return [...new Set(keys)];
});
const isFixedSize = computed(() => form.platform === FlipperPlatform.id);
const isCustom = ref(!presets.value.includes(sizeKey(form.width, form.height)));
const preset = computed({
    get: () => sizeKey(form.width, form.height),
    set: (value: string) => ([form.width, form.height] = value.split('×').map(Number)),
});
const hasBackground = computed(() => ![U8g2Platform.id, FlipperPlatform.id].includes(form.platform));

// Layers that the newly chosen library can not draw
const unsupported = computed(() =>
    props.project && props.project.platform !== form.platform
        ? props.project.screens.flatMap((s) => s.layers).filter((l) => !isLayerSupported(l, form.platform)).length
        : 0
);

function useValidPreset() {
    if (isCustom.value || presets.value.includes(preset.value)) return;
    preset.value = presets.value.includes('128×64') ? '128×64' : presets.value[0];
}

watch(
    () => form.platform,
    (platform) => {
        if (isFixedSize.value) isCustom.value = false;
        useValidPreset();
        form.colorBg = platform === props.project?.platform ? props.project.colorBg : defaultBg(platform);
    }
);
watch(isCustom, useValidPreset);

function pickPlatform(id: string) {
    form.platform = id;
    isPickerOpen.value = false;
}

function save() {
    const settings = {
        ...form,
        title: form.title.trim() || 'Untitled',
        width: clampSize(form.width, 128),
        height: clampSize(form.height, 64),
    };
    if (!props.project) {
        const { title, ...lastUsed } = settings;
        localStorage.setItem(LAST_USED_KEY, JSON.stringify(lastUsed));
    }
    emit('save', settings);
    emit('close');
}

function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    if (isPickerOpen.value) {
        isPickerOpen.value = false;
    } else {
        emit('close');
    }
}

onMounted(() => {
    document.addEventListener('keydown', onKeydown);
    titleInput.value.focus();
    titleInput.value.select();
});
onUnmounted(() => document.removeEventListener('keydown', onKeydown));
</script>

<template>
    <div
        class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
        data-modal
        @mousedown.self="emit('close')"
    >
        <form
            class="w-full max-w-xl m-auto p-6 rounded-lg bg-base-100 border border-base-300"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-dialog-title"
            @submit.prevent="save"
        >
            <h2
                id="project-dialog-title"
                class="text-xl font-bold text-white mb-5"
            >
                {{ project ? 'Project settings' : 'New project' }}
            </h2>
            <div class="dialog-grid">
                <label for="project-title">Title</label>
                <input
                    id="project-title"
                    ref="titleInput"
                    v-model="form.title"
                    maxlength="80"
                    class="input input-sm input-bordered w-full"
                />

                <span id="project-library-label">Library</span>
                <div class="relative">
                    <button
                        type="button"
                        class="select select-sm select-bordered w-full items-center"
                        aria-haspopup="listbox"
                        aria-labelledby="project-library-label project-library-value"
                        :aria-expanded="isPickerOpen"
                        @click="isPickerOpen = !isPickerOpen"
                    >
                        <span id="project-library-value">{{ platforms[form.platform].getName() }}</span>
                    </button>
                    <template v-if="isPickerOpen">
                        <div
                            class="fixed inset-0 z-10"
                            @click="isPickerOpen = false"
                        ></div>
                        <ul
                            class="picker"
                            role="listbox"
                        >
                            <li
                                v-for="(item, id) in platforms"
                                :key="id"
                            >
                                <button
                                    type="button"
                                    role="option"
                                    class="picker-item"
                                    :class="{ 'picker-item_active': id === form.platform }"
                                    :aria-selected="id === form.platform"
                                    @click="pickPlatform(`${id}`)"
                                >
                                    <span class="flex items-center justify-between gap-2">
                                        <b class="text-white">{{ item.getName() }}</b>
                                        <span class="text-xs text-gray-400">{{ platformInfo[id]?.language }}</span>
                                    </span>
                                    <span class="text-sm text-gray-400">{{ platformInfo[id]?.text }}</span>
                                </button>
                            </li>
                        </ul>
                    </template>
                </div>

                <span>Screen size</span>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div
                        v-if="isCustom"
                        class="flex items-center gap-2"
                    >
                        <input
                            v-model.number="form.width"
                            type="number"
                            required
                            :min="MIN_SIZE"
                            :max="MAX_SIZE"
                            aria-label="Width"
                            class="input input-sm input-bordered w-20"
                        />
                        ×
                        <input
                            v-model.number="form.height"
                            type="number"
                            required
                            :min="MIN_SIZE"
                            :max="MAX_SIZE"
                            aria-label="Height"
                            class="input input-sm input-bordered w-20"
                        />
                    </div>
                    <select
                        v-else
                        v-model="preset"
                        aria-label="Screen size"
                        class="select select-sm select-bordered w-32"
                    >
                        <option
                            v-for="key in presets"
                            :key="key"
                        >
                            {{ key }}
                        </option>
                    </select>
                    <label
                        v-if="!isFixedSize"
                        class="flex items-center gap-2 cursor-pointer"
                    >
                        <input
                            v-model="isCustom"
                            type="checkbox"
                            class="toggle toggle-sm toggle-primary"
                        />
                        Custom
                    </label>
                    <label class="flex items-center gap-2 cursor-pointer">
                        <input
                            v-model="form.rounded"
                            type="checkbox"
                            class="toggle toggle-sm toggle-primary"
                        />
                        Rounded
                    </label>
                </div>

                <template v-if="hasBackground">
                    <label for="project-background">Background</label>
                    <div class="flex items-center gap-2">
                        <input
                            id="project-background"
                            v-model="form.colorBg"
                            type="color"
                            list="presetColors"
                            class="w-10 h-8 bg-transparent cursor-pointer"
                        />
                        <code class="text-sm">{{ form.colorBg }}</code>
                    </div>
                </template>
            </div>
            <p
                v-if="unsupported"
                class="mt-4 text-sm text-warning"
            >
                {{ unsupported }} layer{{ unsupported > 1 ? 's' : '' }} can't be drawn with this library and will be
                removed. Duplicate the project first if you want to keep them.
            </p>
            <div class="flex justify-between mt-6">
                <button
                    type="button"
                    class="btn btn-sm"
                    @click="emit('close')"
                >
                    Cancel
                </button>
                <button class="btn btn-sm btn-primary">{{ project ? 'Save settings' : 'Create project' }}</button>
            </div>
        </form>
    </div>
</template>

<style
    lang="css"
    scoped
>
.dialog-grid {
    display: grid;
    grid-template-columns: 110px minmax(0, 1fr);
    align-items: center;
    gap: 16px;
    font-size: 14px;
}

@media (max-width: 480px) {
    .dialog-grid {
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
    }
}

.picker {
    position: absolute;
    z-index: 20;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    max-height: 320px;
    overflow-y: auto;
    padding: 6px;
    border: 1px solid oklch(var(--b3));
    border-radius: 8px;
    background: oklch(var(--n));
}

.picker-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    padding: 8px 10px;
    border: 1px solid transparent;
    border-radius: 6px;
    text-align: left;
}

.picker-item:hover,
.picker-item:focus-visible {
    background: oklch(var(--b2));
}

.picker-item_active {
    border-color: var(--primary-color);
}
</style>
