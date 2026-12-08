<script
    lang="ts"
    setup
>
import { computed, ref } from 'vue';
import FuiCode from '/src/components/fui/FuiCode.vue';
import FuiCodeSettings from '/src/components/fui/FuiCodeSettings.vue';
import ImportFile from '/src/components/fui/ImportFile.vue';
import Icon from '/src/components/layout/Icon.vue';
import { useSession } from '/src/core/session';
import { Uint32RawPlatform } from '/src/platforms/uint32-raw';
import { activateScreen, canCombineCode, generateProjectCode, projectState } from '/src/projects/project-store';
import { showToast } from '/src/projects/toast';

const HEIGHT_KEY = 'lopaka_code_height';
const MIN_HEIGHT = 120;

const session = useSession();
const isOpen = ref(localStorage.getItem('lopaka_code_open') !== 'false');
const height = ref(Number(localStorage.getItem(HEIGHT_KEY)) || 220);
const platform = computed(() => projectState.project.platform);
const hasParser = computed(() => session.platforms[platform.value].hasParser());

function toggle() {
    isOpen.value = !isOpen.value;
    localStorage.setItem('lopaka_code_open', `${isOpen.value}`);
}

function startResize(event: PointerEvent) {
    const handle = event.currentTarget as HTMLElement;
    const start = height.value;
    handle.setPointerCapture(event.pointerId);
    handle.onpointermove = (e) => {
        const limit = window.innerHeight - 320;
        height.value = Math.max(MIN_HEIGHT, Math.min(limit, start + event.clientY - e.clientY));
    };
    handle.onpointerup = handle.onpointercancel = () => {
        handle.onpointermove = handle.onpointerup = handle.onpointercancel = null;
        localStorage.setItem(HEIGHT_KEY, `${height.value}`);
    };
}

async function copy(code: string, message: string) {
    try {
        await navigator.clipboard.writeText(code);
        showToast(message);
    } catch {
        showToast('The browser blocked copying. Select the code and press Ctrl+C.', { error: true });
    }
}
</script>

<template>
    <section class="border-t border-base-300 min-w-0 bg-base-100 relative">
        <div
            v-if="isOpen"
            class="absolute -top-1 inset-x-0 h-2 z-10 cursor-row-resize touch-none hover:bg-primary/40"
            @pointerdown.prevent="startResize"
        ></div>
        <header class="flex items-center gap-1 h-10 px-2">
            <button
                class="btn btn-ghost btn-xs"
                :aria-expanded="isOpen"
                @click="toggle"
            >
                <Icon
                    :type="isOpen ? 'collapse' : 'expand'"
                    xs
                />
                Code
            </button>
            <nav class="flex gap-1 grow min-w-0 overflow-x-auto h-full">
                <button
                    v-for="screen in projectState.project.screens"
                    :key="screen.id"
                    class="code-tab"
                    :class="{ 'code-tab_active': screen.id === projectState.activeId }"
                    @click="activateScreen(screen.id)"
                >
                    {{ screen.title }}
                </button>
            </nav>
            <ImportFile
                v-if="hasParser"
                type="code"
                title=""
            >
                <span
                    class="btn btn-ghost btn-xs"
                    title="Add layers from existing code. Works best with code generated here."
                >
                    Import code
                </span>
            </ImportFile>
            <button
                v-if="projectState.project.screens.length > 1 && canCombineCode(platform)"
                class="btn btn-xs"
                @click="copy(generateProjectCode(), 'Code of all screens copied')"
            >
                Copy all
            </button>
            <button
                class="btn btn-xs btn-success"
                @click="copy(session.generateCode().code, 'Code copied')"
            >
                Copy
            </button>
        </header>
        <div
            v-if="isOpen"
            class="code-panel flex gap-3 px-2 pb-2"
            :style="{ height: `${height}px` }"
        >
            <FuiCode
                :key="platform"
                readonly
                class="grow min-w-0"
            />
            <div
                v-if="platform !== Uint32RawPlatform.id"
                class="w-52 shrink-0 overflow-y-auto"
            >
                <FuiCodeSettings
                    :key="platform"
                    :updates="session.state.immidiateUpdates"
                />
            </div>
        </div>
    </section>
</template>

<style lang="css">
.code-panel .fui-code {
    height: 100%;
    min-height: 0;
}

.code-tab {
    padding: 0 10px;
    border-bottom: 2px solid transparent;
    font-size: 13px;
    color: #9ca3af;
    white-space: nowrap;
}

.code-tab:hover {
    color: #fff;
}

.code-tab_active {
    border-color: var(--primary-color);
    color: #fff;
}
</style>
