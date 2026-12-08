<script
    lang="ts"
    setup
>
import { computed, ref } from 'vue';
import Icon from '/src/components/layout/Icon.vue';
import platforms from '/src/core/platforms';
import { displayRadius } from '/src/projects/display-radius';
import { ProjectRecord } from '/src/projects/types';

const props = defineProps<{
    project: ProjectRecord;
    description?: string;
    // Templates have no star and no menu
    template?: boolean;
}>();
const emit = defineEmits(['open', 'star', 'duplicate', 'export', 'delete']);

const index = ref(0);
const count = computed(() => props.project.screens.length);
const screen = computed(() => props.project.screens[index.value % count.value]);

function shift(step: number) {
    index.value = (index.value + step + count.value) % count.value;
}

function menuAction(name: 'duplicate' | 'export' | 'delete') {
    // daisyUI keeps the menu open while something inside has focus
    (document.activeElement as HTMLElement)?.blur();
    emit(name);
}

function edited(time: number) {
    const minutes = Math.round((Date.now() - time) / 60000);
    if (minutes < 1) return 'just now';
    const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    if (minutes < 60) return format.format(-minutes, 'minute');
    if (minutes < 1440) return format.format(-Math.round(minutes / 60), 'hour');
    if (minutes < 43200) return format.format(-Math.round(minutes / 1440), 'day');
    return new Date(time).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
}
</script>

<template>
    <article class="card-project group">
        <header class="flex items-center gap-1 pl-3 pr-1 h-11">
            <h3 class="truncate grow font-bold text-gray-200">
                <button
                    class="truncate max-w-full"
                    @click="emit('open')"
                >
                    {{ project.title }}
                </button>
            </h3>
            <template v-if="!template">
                <button
                    class="btn btn-ghost btn-sm btn-square"
                    :aria-label="project.starred ? 'Remove star' : 'Add star'"
                    :aria-pressed="project.starred"
                    @click="emit('star')"
                >
                    <Icon
                        :type="project.starred ? 'star-solid' : 'star'"
                        :primary="project.starred"
                    />
                </button>
                <div class="dropdown dropdown-end">
                    <button
                        tabindex="0"
                        class="btn btn-ghost btn-sm btn-square"
                        aria-label="Project actions"
                    >
                        <Icon type="ellipsis" />
                    </button>
                    <ul
                        tabindex="0"
                        class="dropdown-content menu menu-sm z-20 w-44 bg-base-300 rounded-md shadow-lg"
                    >
                        <li><button @click="menuAction('duplicate')">Duplicate</button></li>
                        <li><button @click="menuAction('export')">Export to file</button></li>
                        <li>
                            <button
                                class="text-error"
                                @click="menuAction('delete')"
                            >
                                Delete
                            </button>
                        </li>
                    </ul>
                </div>
            </template>
        </header>
        <div class="relative h-48 bg-black">
            <button
                class="block w-full h-full p-3"
                :aria-label="`Open ${project.title}`"
                tabindex="-1"
                @click="emit('open')"
            >
                <span class="preview-frame">
                    <img
                        v-if="screen.preview"
                        class="preview"
                        :class="{ pixelated: !platforms[project.platform]?.features.smooth }"
                        :style="{ '--ratio': project.width / project.height, borderRadius: displayRadius(project) }"
                        :src="screen.preview"
                        :alt="screen.title"
                    />
                </span>
            </button>
            <template v-if="count > 1">
                <button
                    class="on-hover btn btn-circle btn-xs absolute left-2 top-1/2 -mt-3"
                    aria-label="Previous screen"
                    @click="shift(-1)"
                >
                    ‹
                </button>
                <button
                    class="on-hover btn btn-circle btn-xs absolute right-2 top-1/2 -mt-3"
                    aria-label="Next screen"
                    @click="shift(1)"
                >
                    ›
                </button>
                <span class="on-hover absolute left-2 bottom-2 px-1.5 rounded bg-base-200/90 text-xs pointer-events-none">
                    {{ screen.title }}
                </span>
            </template>
        </div>
        <footer class="flex items-center gap-2 px-3 h-11 text-xs text-gray-400">
            <span class="chip">{{ platforms[project.platform]?.getName() ?? project.platform }}</span>
            <span class="chip">{{ project.width }}×{{ project.height }}</span>
            <span class="grow truncate text-right">
                {{ template ? '' : edited(project.updatedAt) }}
            </span>
            <span
                class="flex items-center gap-1 text-gray-200"
                :title="`${count} screen${count > 1 ? 's' : ''}`"
            >
                {{ count }}
                <Icon
                    type="stack"
                    sm
                />
            </span>
        </footer>
        <p
            v-if="description"
            class="px-3 pb-3 -mt-1 text-sm text-gray-400"
        >
            {{ description }}
        </p>
    </article>
</template>

<style
    lang="css"
    scoped
>
.card-project {
    min-width: 0;
    border: 1px solid #222;
    border-radius: 8px;
    background: oklch(var(--n));
}

.card-project:hover {
    border-color: #444;
}

.preview-frame {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    container-type: size;
}

/* Screen switching covers the drawing, so it waits for the pointer or the keyboard */
@media (hover: hover) {
    .on-hover {
        opacity: 0;
    }

    .card-project:hover .on-hover,
    .card-project:focus-within .on-hover {
        opacity: 1;
    }
}

/* The largest box with the display proportions that fits the frame */
.preview {
    width: min(100cqw, 100cqh * var(--ratio));
    aspect-ratio: var(--ratio);
}

.chip {
    padding: 1px 8px;
    border-radius: 99px;
    background: oklch(var(--b2));
    white-space: nowrap;
}
</style>
