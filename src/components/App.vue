<!--
    Modified by quahogjamalain (2026) - Home page, project routing and notifications.
    Original work: Lopaka, licensed under the Apache License, Version 2.0.
-->
<script
    lang="ts"
    setup
>
import { onMounted, onUnmounted, ref } from 'vue';
import HomePage from './home/HomePage.vue';
import ProjectEditor from './project/ProjectEditor.vue';
import { closeProject, openProject, projectState } from '/src/projects/project-store';
import { dismissToast, showToast, toasts } from '/src/projects/toast';

// "#/project/<id>" opens a project, everything else is the home page.
const page = ref<'loading' | 'home' | 'project'>('loading');
// Navigations run one after another, so a project is always saved before the next one opens.
let navigation = Promise.resolve();

async function navigate() {
    const id = Number(location.hash.match(/^#\/project\/(\d+)$/)?.[1]);
    if (id && projectState.project?.id === id) return;
    page.value = 'loading';
    await closeProject();
    if (!id) {
        page.value = 'home';
        return;
    }
    try {
        if (await openProject(id)) {
            page.value = 'project';
            return;
        }
        showToast('This project does not exist in this browser.', { error: true });
    } catch (error) {
        console.error(error);
        showToast('This project could not be opened.', { error: true });
    }
    location.replace('#/');
}

function onHashChange() {
    navigation = navigation.then(navigate).catch((error) => console.error(error));
}

onMounted(() => {
    window.addEventListener('hashchange', onHashChange);
    onHashChange();
});
onUnmounted(() => window.removeEventListener('hashchange', onHashChange));
</script>

<template>
    <HomePage v-if="page === 'home'" />
    <ProjectEditor
        v-else-if="page === 'project' && projectState.project"
        :key="projectState.project.id"
    />
    <div
        v-else
        class="h-screen flex items-center justify-center"
    >
        <span class="loading loading-spinner text-primary loading-lg"></span>
    </div>
    <div
        class="toast toast-center z-[60] items-center pointer-events-none"
        aria-live="polite"
    >
        <div
            v-for="toast in toasts"
            :key="toast.id"
            class="pointer-events-auto alert w-max py-2 text-sm bg-base-300 border-base-300 flex"
            :class="{ 'alert-error': toast.error }"
        >
            <span class="whitespace-normal w-max max-w-md">{{ toast.text }}</span>
            <button
                v-if="toast.action"
                class="btn btn-xs btn-primary"
                @click="toast.action.run(); dismissToast(toast.id)"
            >
                {{ toast.action.label }}
            </button>
        </div>
    </div>
    <datalist id="presetColors">
        <!-- 32 colors -->
        <!-- Grayscale -->
        <option>#FFFFFF</option>
        <option>#EEEEEE</option>
        <option>#BDBDBD</option>
        <option>#757575</option>
        <option>#424242</option>
        <option>#000000</option>

        <!-- Material UI Colors -->
        <option label="Red">#F44336</option>
        <option label="Pink">#E91E63</option>
        <option label="Purple">#9C27B0</option>
        <option label="Deep Purple">#673AB7</option>
        <option label="Indigo">#3F51B5</option>
        <option label="Blue">#2196F3</option>
        <option label="Light Blue">#03A9F4</option>
        <option label="Cyan">#00BCD4</option>
        <option label="Teal">#009688</option>
        <option label="Green">#4CAF50</option>
        <option label="Light Green">#8BC34A</option>
        <option label="Lime">#CDDC39</option>
        <option label="Yellow">#FFEB3B</option>
        <option label="Amber">#FFC107</option>
        <option label="Orange">#FF8200</option>
        <option label="Deep Orange">#FF5722</option>
        <option label="Brown">#795548</option>
        <option label="Blue Grey">#607D8B</option>
    </datalist>
</template>
<style lang="css">
body {
    visibility: visible !important;
}

/* Values are typed or changed with the arrow keys, the browser spin buttons only take room */
input[type='number']::-webkit-inner-spin-button,
input[type='number']::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

input[type='number'] {
    -moz-appearance: textfield;
    appearance: textfield;
}

.pixelated {
    image-rendering: pixelated;
}
</style>
