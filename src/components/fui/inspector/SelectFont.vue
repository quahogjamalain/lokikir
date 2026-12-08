<!--
    Modified by quahogjamalain (2026) - New font menu with search and custom fonts.
    Original work: Lopaka, licensed under the Apache License, Version 2.0.
-->
<script
    setup
    lang="ts"
>
import { computed, nextTick, onBeforeUnmount, reactive, ref, toRefs } from 'vue';
import { logEvent } from '/src/utils';
import { useSession } from '/src/core/session';
import Icon from '/src/components/layout/Icon.vue';
import bdf2gfx from '/src/draw/fonts/bdf2gfx';
import { importableFonts } from '/src/projects/custom-fonts';
import { addProjectFont, removeProjectFont } from '/src/projects/project-store';
import { showToast } from '/src/projects/toast';
import SelectFontWizard from './SelectFontWizard.vue';

const props = defineProps<{
    fonts: TPlatformFont[];
    fontsUsed: string[];
    disabled: boolean;
    fontValue: string;
    project_id: number;
}>();
const emit = defineEmits(['change']);

const { platform, customFonts } = toRefs(useSession().state);

const button = ref<HTMLButtonElement>();
const menu = ref<HTMLElement>();
const searchInput = ref<HTMLInputElement>();
const fileInput = ref<HTMLInputElement>();
const isOpen = ref(false);
const search = ref('');
const position = reactive({ right: 0, top: 0, maxHeight: 0 });
// TrueType file waiting for a size in the wizard
const wizardFile = ref<File | null>(null);

const accept = computed(() => importableFonts(platform.value));
const current = computed(() => [...props.fonts, ...customFonts.value].find((font) => font.name === props.fontValue));
const matches = (font: TPlatformFont) => font.title.toLowerCase().includes(search.value.trim().toLowerCase());
const visibleCustom = computed(() => customFonts.value.filter(matches));
const visibleFonts = computed(() => props.fonts.filter(matches));

// The menu lives in body next to the button, so the inspector can not clip it
async function open() {
    const MARGIN = 8;
    const HEIGHT = Math.min(640, window.innerHeight - MARGIN * 2);
    const rect = button.value.getBoundingClientRect();
    position.right = window.innerWidth - rect.left + MARGIN;
    position.top = Math.max(MARGIN, Math.min(rect.top, window.innerHeight - HEIGHT - MARGIN));
    position.maxHeight = HEIGHT;
    search.value = '';
    isOpen.value = true;
    document.addEventListener('mousedown', onOutside, true);
    window.addEventListener('resize', close);
    await nextTick();
    searchInput.value?.focus();
    menu.value?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'center' });
}

function close() {
    isOpen.value = false;
    document.removeEventListener('mousedown', onOutside, true);
    window.removeEventListener('resize', close);
}

function onOutside(event: MouseEvent) {
    const target = event.target as Node;
    if (!menu.value?.contains(target) && !button.value?.contains(target)) close();
}

function select(name: string) {
    close();
    logEvent('select_font', name);
    emit('change', { target: { value: name } });
}

function selectFirst() {
    const first = visibleCustom.value[0] ?? visibleFonts.value[0];
    if (first) select(first.name);
}

async function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    close();
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (extension === '.h') {
        importFont(file);
    } else if (extension === '.bdf') {
        importFont(file, platform.value !== 'u8g2');
    } else {
        wizardFile.value = file;
    }
}

async function importFont(file: File, convertBdf = false) {
    wizardFile.value = null;
    try {
        const font = convertBdf ? await bdf2gfx(file) : file;
        const name = addProjectFont(await font.text(), font.name);
        select(name);
        showToast(
            platform.value === 'u8g2'
                ? `Added ${name}. Convert the .bdf with bdfconv before you compile.`
                : `Added ${name}. Download ${name}.h next to the code and put it in your sketch folder.`,
            { action: { label: 'OK', run: () => undefined } }
        );
    } catch (error) {
        console.error(error);
        showToast(`"${file.name}" could not be read as a font.`, { error: true });
    }
}

function onWizardError() {
    showToast(`"${wizardFile.value?.name}" could not be read as a font.`, { error: true });
    wizardFile.value = null;
}

onBeforeUnmount(close);
</script>

<template>
    <template v-if="wizardFile">
        <div
            data-modal
            hidden
        ></div>
        <SelectFontWizard
            :font_src="wizardFile"
            @cancel="wizardFile = null"
            @error="onWizardError"
            @import="importFont"
        />
    </template>
    <button
        ref="button"
        type="button"
        :disabled="disabled"
        class="select select-sm select-bordered w-full items-center"
        aria-haspopup="listbox"
        :aria-expanded="isOpen"
        @click.prevent="isOpen ? close() : open()"
    >
        <span class="truncate w-[128px] text-left">{{ current?.title ?? fontValue }}</span>
    </button>
    <Teleport to="body">
        <!-- Stays mounted while the file dialog is open -->
        <input
            ref="fileInput"
            type="file"
            class="hidden"
            :accept="accept"
            @change="onFileChange"
        />
        <div
            v-if="isOpen"
            ref="menu"
            class="font-menu"
            data-own-keys
            :style="{
                right: `${position.right}px`,
                top: `${position.top}px`,
                maxHeight: `${position.maxHeight}px`,
            }"
            @keydown.esc.stop="close"
        >
            <button
                v-if="accept"
                type="button"
                class="font-item text-primary"
                @click="fileInput.click()"
            >
                <Icon
                    type="plus"
                    sm
                />
                Import font...
                <span class="ml-auto text-gray-500">{{ accept === '.bdf' ? 'BDF' : 'TTF, OTF, BDF, H' }}</span>
            </button>
            <input
                ref="searchInput"
                v-model="search"
                type="search"
                placeholder="Search fonts"
                aria-label="Search fonts"
                class="input input-xs input-bordered my-1 shrink-0"
                @keydown.enter.prevent="selectFirst"
            />
            <div
                class="overflow-y-auto min-h-0"
                role="listbox"
            >
                <template v-if="visibleCustom.length">
                    <div class="font-heading">Your fonts</div>
                    <div
                        v-for="font in visibleCustom"
                        :key="font.name"
                        class="flex"
                    >
                        <button
                            type="button"
                            role="option"
                            class="font-item"
                            :class="{ 'font-item_active': font.name === fontValue }"
                            :aria-selected="font.name === fontValue"
                            :title="font.title"
                            @click="select(font.name)"
                        >
                            <span class="truncate">{{ font.title }}</span>
                        </button>
                        <button
                            type="button"
                            class="px-2 text-error disabled:text-gray-600"
                            :disabled="fontsUsed.includes(font.name)"
                            :title="fontsUsed.includes(font.name) ? 'Used in this project' : 'Delete font'"
                            :aria-label="`Delete ${font.title}`"
                            @click="removeProjectFont(font.name)"
                        >
                            <Icon
                                type="trash"
                                xs
                            />
                        </button>
                    </div>
                    <div class="font-heading">Built-in</div>
                </template>
                <button
                    v-for="font in visibleFonts"
                    :key="font.name"
                    type="button"
                    role="option"
                    class="font-item"
                    :class="{ 'font-item_active': font.name === fontValue }"
                    :aria-selected="font.name === fontValue"
                    @click="select(font.name)"
                >
                    <span class="truncate">{{ font.title }}</span>
                </button>
                <p
                    v-if="!visibleCustom.length && !visibleFonts.length"
                    class="p-2 text-gray-400"
                >
                    No font found.
                </p>
            </div>
        </div>
    </Teleport>
</template>

<style
    lang="css"
    scoped
>
.font-menu {
    position: fixed;
    z-index: 40;
    display: flex;
    flex-direction: column;
    width: 250px;
    padding: 6px;
    border: 1px solid oklch(var(--b3));
    border-radius: 8px;
    background: oklch(var(--s));
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.5);
    font-family: 'PT Sans', 'Segoe UI', sans-serif;
    font-size: 12px;
}

.font-item {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    min-width: 0;
    min-height: 24px;
    padding: 2px 8px;
    border-radius: 4px;
    text-align: left;
}

.font-item:hover,
.font-item:focus-visible {
    background: oklch(var(--b3));
}

.font-item_active {
    color: var(--primary-color);
    background: oklch(var(--n));
}

.font-heading {
    padding: 6px 8px 2px;
    color: #9ca3af;
}
</style>
