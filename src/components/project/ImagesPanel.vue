<script
    lang="ts"
    setup
>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import ImportImageWizard from '/src/components/fui/importImage/ImportImageWizard.vue';
import Icon from '/src/components/layout/Icon.vue';
import { addCustomImage, useSession } from '/src/core/session';
import { iconCategories, iconCategory, iconPacks } from '/src/icons/icon-packs';
import { addImagePack, deleteImagePack, projectState, renameImagePack } from '/src/projects/project-store';
import { showToast } from '/src/projects/toast';
import InlineEdit from './InlineEdit.vue';

type Item = { name: string; width: number; height: number; image: any; colorMode?: string; pack?: string };
type Section = { id: string; title: string; items: Item[]; isCustom: boolean };

const emit = defineEmits(['insert']);
const session = useSession();

// Icons shown before a section is opened completely
const PREVIEW_COUNT = 21;
const DEFAULT_PACK = '';

const search = ref('');
const collapsed = reactive<Record<string, boolean>>({});
const category = reactive<Record<string, string>>({});

// Built-in pack shown on its own page, like a folder
const openedPack = ref<string | null>(null);
const list = ref<HTMLElement>();
let listScroll = 0;

async function openPack(id: string) {
    listScroll = list.value.scrollTop;
    openedPack.value = id;
    await nextTick();
    list.value.scrollTop = 0;
}

async function closePack() {
    openedPack.value = null;
    await nextTick();
    list.value.scrollTop = listScroll;
}

function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && openedPack.value && !document.querySelector('[data-modal]')) closePack();
}

onMounted(() => document.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));

const sections = computed<Section[]>(() => {
    const images = session.state.customImages as Item[];
    const packs = projectState.project.imagePacks ?? [];
    const inPack = (id: string) => images.filter((i) => (packs.some((p) => p.id === i.pack) ? i.pack : DEFAULT_PACK) === id);
    const custom = [{ id: DEFAULT_PACK, title: 'My images' }, ...packs].map((pack) => ({
        ...pack,
        items: inPack(pack.id),
        isCustom: true,
    }));
    const builtIn = iconPacks.map(({ id, title, icons }) => ({ id, title, items: icons as Item[], isCustom: false }));
    const query = search.value.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const all = openedPack.value ? builtIn.filter((s) => s.id === openedPack.value) : [...custom, ...builtIn];
    if (!query) return all;
    return all
        .map((section) => ({ ...section, items: section.items.filter((i) => i.name.toLowerCase().includes(query)) }))
        .filter((section) => section.items.length);
});

function visibleItems(section: Section) {
    const selected = !search.value && category[section.id];
    const items = selected ? section.items.filter((i) => iconCategory(i.name) === selected) : section.items;
    return section.isCustom || openedPack.value || selected ? items : items.slice(0, PREVIEW_COUNT);
}

const openedTitle = computed(() => iconPacks.find((p) => p.id === openedPack.value)?.title);

/* Naming custom packs */

const nameEditors: Record<string, InstanceType<typeof InlineEdit>> = {};

function renamePack(id: string) {
    collapsed[id] = false;
    nameEditors[id]?.edit();
}

async function newPack() {
    search.value = '';
    openedPack.value = null;
    const id = addImagePack();
    await nextTick();
    list.value.scrollTop = 0;
    renamePack(id);
}

const source = (item: Item): string => (typeof item.image === 'string' ? item.image : item.image.src);

// Whole multiples keep pixels sharp, larger pictures are scaled down
function thumbnailStyle({ width, height }: Item) {
    const scale = Math.min(48 / width, 48 / height);
    const factor = scale >= 1 ? Math.min(4, Math.floor(scale)) : scale;
    return { width: `${width * factor}px`, height: `${height * factor}px` };
}

function insert(item: Item, event: MouseEvent) {
    const icon = (event.currentTarget as HTMLElement).querySelector('img');
    const { name, width, height, colorMode } = item;
    emit('insert', { name, width, height, colorMode: colorMode ?? 'monochrome', icon });
}

/* Drag: onto a screen to place an image, onto a pack to move it there */

const dragged = ref<Item | null>(null);
const dropPack = ref<string | null>(null);

function onDragStart(item: Item, isCustom: boolean, event: DragEvent) {
    dragged.value = isCustom ? item : null;
    event.dataTransfer.setData('text/plain', item.name);
    event.dataTransfer.setData('text/uri', source(item));
    event.dataTransfer.setData('text/x-color-mode', item.colorMode ?? 'monochrome');
}

function onDragOver(section: Section, event: DragEvent) {
    if (!section.isCustom || !dragged.value) return;
    event.preventDefault();
    dropPack.value = section.id;
}

function onDrop(section: Section) {
    if (dragged.value) dragged.value.pack = section.id;
    endDrag();
}

function endDrag() {
    dragged.value = null;
    dropPack.value = null;
}

function removeImage(item: Item) {
    session.state.customImages = session.state.customImages.filter((i) => (i as Item) !== item);
}

/* Upload */

const fileInput = ref<HTMLInputElement>();
const targetPack = ref(DEFAULT_PACK);
const wizard = ref<{ files?: File[] } | null>(null);

function upload(pack = DEFAULT_PACK) {
    targetPack.value = pack;
    fileInput.value.click();
}

function onFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files);
    input.value = '';
    if (files.length) wizard.value = { files };
}

async function saveImages(images: any[]) {
    for (const [name, width, height, image, colorMode] of images) {
        await addCustomImage(name, width, height, image, false, undefined, colorMode);
        (session.state.customImages.at(-1) as Item).pack = targetPack.value;
    }
    collapsed[targetPack.value] = false;
    wizard.value = null;
    showToast(`Added ${images.length} image${images.length > 1 ? 's' : ''}. Click one to place it.`);
}
</script>

<template>
    <div
        v-if="wizard"
        data-modal
        hidden
    ></div>
    <ImportImageWizard
        v-if="wizard"
        :type="wizard.files ? 'file' : 'bitmap'"
        :files="wizard.files"
        @onClose="wizard = null"
        @onSave="saveImages"
    />
    <input
        ref="fileInput"
        type="file"
        accept="image/*,.gif"
        multiple
        class="hidden"
        @change="onFiles"
    />
    <div class="flex items-center h-10 px-3 shrink-0">
        <span class="text-sm text-gray-400 mr-auto">Images</span>
        <button
            class="btn btn-ghost btn-xs"
            title="Create an image from a C byte array"
            @click="targetPack = DEFAULT_PACK; wizard = {}"
        >
            Byte array
        </button>
        <button
            class="btn btn-ghost btn-xs"
            @click="newPack"
        >
            New pack
        </button>
        <button
            class="btn btn-ghost btn-xs text-primary"
            @click="upload()"
        >
            <Icon
                type="plus"
                sm
            />
            Upload
        </button>
    </div>
    <div class="px-3 pb-3 shrink-0">
        <input
            v-model="search"
            type="search"
            :placeholder="openedTitle ? `Search in ${openedTitle}` : 'Search all packs'"
            aria-label="Search images"
            class="input input-sm input-bordered w-full"
        />
    </div>
    <div
        ref="list"
        class="grow min-h-0 overflow-y-auto px-3 pb-4"
    >
        <header
            v-if="openedPack"
            class="pack-page-header"
        >
            <button
                class="btn btn-ghost btn-sm btn-square"
                aria-label="Back to all packs"
                title="Back (Esc)"
                @click="closePack"
            >
                <span
                    aria-hidden="true"
                    class="text-lg"
                    >←</span
                >
            </button>
            <b class="text-white">{{ openedTitle }}</b>
            <span class="text-xs text-gray-500">{{ iconPacks.find((p) => p.id === openedPack).icons.length }}</span>
        </header>
        <p
            v-if="!sections.length"
            class="py-8 text-center text-sm text-gray-400"
        >
            No image is called "{{ search }}".
        </p>
        <section
            v-for="section in sections"
            :key="section.id"
            class="mb-4"
            @dragover="onDragOver(section, $event)"
            @drop.prevent="onDrop(section)"
        >
            <header
                v-if="!openedPack"
                class="pack-header group"
            >
                <button
                    class="p-1 text-gray-500"
                    :aria-label="`Toggle ${section.title}`"
                    :aria-expanded="!collapsed[section.id]"
                    @click="collapsed[section.id] = !collapsed[section.id]"
                >
                    <Icon
                        :type="collapsed[section.id] ? 'expand' : 'collapse'"
                        xs
                    />
                </button>
                <b class="flex min-w-0 text-white">
                    <InlineEdit
                        v-if="section.isCustom && section.id"
                        :ref="(editor: any) => editor && (nameEditors[section.id] = editor)"
                        :text="section.title"
                        label="Pack name"
                        @update="renameImagePack(section.id, $event)"
                    />
                    <button
                        v-else-if="!section.isCustom"
                        class="truncate hover:underline"
                        :title="`Open ${section.title}`"
                        @click="openPack(section.id)"
                    >
                        {{ section.title }}
                    </button>
                    <template v-else>{{ section.title }}</template>
                </b>
                <span class="text-xs text-gray-500">{{ section.items.length }}</span>
                <span
                    v-if="section.isCustom"
                    class="ml-auto flex"
                >
                    <button
                        class="btn btn-ghost btn-xs"
                        @click="upload(section.id)"
                    >
                        Add
                    </button>
                    <button
                        v-if="section.id"
                        class="btn btn-ghost btn-xs"
                        @click="renamePack(section.id)"
                    >
                        Rename
                    </button>
                    <button
                        v-if="section.id"
                        class="btn btn-ghost btn-xs text-error"
                        @click="deleteImagePack(section.id)"
                    >
                        Delete
                    </button>
                </span>
            </header>
            <template v-if="openedPack || !collapsed[section.id]">
                <div
                    v-if="!search && !section.isCustom && iconCategories(section.items).length"
                    class="flex flex-wrap gap-1 mb-2"
                >
                    <button
                        v-for="title in ['', ...iconCategories(section.items)]"
                        :key="title"
                        class="category"
                        :class="{ category_active: (category[section.id] ?? '') === title }"
                        @click="category[section.id] = title"
                    >
                        {{ title || 'All' }}
                    </button>
                </div>
                <div
                    class="pack"
                    :class="{ pack_drop: section.isCustom && dropPack === section.id }"
                >
                    <div
                        v-for="item in visibleItems(section)"
                        :key="`${item.name}-${item.width}x${item.height}`"
                        class="relative group"
                    >
                        <button
                            class="pack-item"
                            :title="`${item.name} · ${item.width}×${item.height}`"
                            draggable="true"
                            @click="insert(item, $event)"
                            @dragstart="onDragStart(item, section.isCustom, $event)"
                            @dragend="endDrag"
                        >
                            <img
                                :src="source(item)"
                                :alt="item.name"
                                :style="thumbnailStyle(item)"
                                draggable="false"
                                class="pixelated max-w-none"
                                :class="{ invert: !section.isCustom }"
                            />
                        </button>
                        <button
                            v-if="section.isCustom"
                            class="btn btn-xs btn-circle absolute top-0 right-0 hidden group-hover:flex group-focus-within:flex"
                            :aria-label="`Remove ${item.name}`"
                            @click="removeImage(item)"
                        >
                            ×
                        </button>
                    </div>
                    <p
                        v-if="!section.items.length"
                        class="col-span-full py-3 text-center text-sm text-gray-500"
                    >
                        {{ section.id ? 'Drag your images here or press Add.' : 'Upload images to use them here.' }}
                    </p>
                </div>
                <button
                    v-if="!openedPack && !section.isCustom && visibleItems(section).length < section.items.length"
                    class="btn btn-ghost btn-xs w-full mt-1 text-gray-400"
                    @click="openPack(section.id)"
                >
                    Show all {{ section.items.length }} →
                </button>
            </template>
        </section>
    </div>
</template>

<style
    lang="css"
    scoped
>
.pack-header {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    font-size: 14px;
}

.pack-page-header {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 40px;
    margin-bottom: 4px;
    background: oklch(var(--b1));
    font-size: 15px;
}

.category {
    padding: 1px 8px;
    border-radius: 99px;
    font-size: 12px;
    color: #9ca3af;
    background: oklch(var(--n));
}

.category:hover,
.category_active {
    color: #fff;
    background: oklch(var(--b3));
}

.pack {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
    padding: 6px;
    border: 1px solid transparent;
    border-radius: 6px;
    background: oklch(var(--n));
}

.pack_drop {
    border-color: var(--primary-color);
}

.pack-item {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 56px;
    border-radius: 4px;
    overflow: hidden;
}

.pack-item:hover,
.pack-item:focus-visible {
    background: oklch(var(--b3));
}
</style>
