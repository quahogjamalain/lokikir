<script
    lang="ts"
    setup
>
import { computed, onMounted, ref, shallowRef } from 'vue';
import Icon from '/src/components/layout/Icon.vue';
import ProjectCard from './ProjectCard.vue';
import ProjectDialog from '/src/components/project/ProjectDialog.vue';
import platforms from '/src/core/platforms';
import { projectsDb } from '/src/projects/db';
import { downloadProject } from '/src/projects/download';
import { createProjectRecord, newProjectId, parseProject } from '/src/projects/project-record';
import { renderProjectPreviews } from '/src/projects/project-store';
import { markSandboxMigrated, readSandboxDrawings } from '/src/projects/sandbox-migration';
import { createTemplateProjects } from '/src/projects/templates';
import { showToast } from '/src/projects/toast';
import { ProjectRecord, ProjectSettings } from '/src/projects/types';

const projects = ref<ProjectRecord[]>([]);
const templates = shallowRef<{ project: ProjectRecord; description: string }[]>([]);
const isLoaded = ref(false);
const isDialogOpen = ref(false);
const fileInput = ref<HTMLInputElement>();

const search = ref('');
const width = ref<number | ''>('');
const height = ref<number | ''>('');
const platform = ref('');
const onlyStarred = ref(false);

const usedPlatforms = computed(() => [...new Set(projects.value.map((p) => p.platform))]);
const filtered = computed(() =>
    projects.value.filter(
        (p) =>
            p.title.toLowerCase().includes(search.value.trim().toLowerCase()) &&
            (!width.value || p.width === width.value) &&
            (!height.value || p.height === height.value) &&
            (!platform.value || p.platform === platform.value) &&
            (!onlyStarred.value || p.starred)
    )
);

function resetFilters() {
    search.value = platform.value = '';
    width.value = height.value = '';
    onlyStarred.value = false;
}

async function refresh() {
    projects.value = (await projectsDb.list()).sort((a, b) => b.updatedAt - a.updatedAt);
}

onMounted(async () => {
    try {
        for (const drawing of readSandboxDrawings()) {
            await renderProjectPreviews(drawing);
            await projectsDb.put(drawing);
        }
        markSandboxMigrated();
        await refresh();
    } catch (error) {
        console.error(error);
        showToast('Saved projects are not available in this browser window.', { error: true });
    }
    isLoaded.value = true;
    const list = createTemplateProjects();
    for (const { project } of list) {
        await renderProjectPreviews(project);
    }
    templates.value = list;
});

// Every action that stores something reports a failure the same way.
async function attempt(action: () => Promise<unknown>) {
    try {
        await action();
    } catch (error) {
        console.error(error);
        showToast(error?.message || 'Something went wrong.', { error: true });
    }
}

function open(id: number) {
    location.hash = `#/project/${id}`;
}

async function saveAndOpen(project: ProjectRecord) {
    await projectsDb.put(project);
    // Ask the browser not to evict projects when the disk is full
    navigator.storage?.persist?.();
    open(project.id);
}

const create = (settings: ProjectSettings) => attempt(() => saveAndOpen(createProjectRecord(settings)));

const applyTemplate = (template: ProjectRecord) =>
    attempt(() => saveAndOpen({ ...template, id: newProjectId(), createdAt: Date.now(), updatedAt: Date.now() }));

const toggleStar = (project: ProjectRecord) =>
    attempt(async () => {
        project.starred = !project.starred;
        await projectsDb.put(project);
    });

const duplicate = (project: ProjectRecord) =>
    attempt(async () => {
        const now = Date.now();
        await projectsDb.put({
            ...project,
            id: newProjectId(),
            title: `${project.title} copy`,
            starred: false,
            createdAt: now,
            updatedAt: now,
        });
        await refresh();
    });

const remove = (project: ProjectRecord) =>
    attempt(async () => {
        await projectsDb.remove(project.id);
        await refresh();
        showToast(`Deleted "${project.title}"`, {
            action: {
                label: 'Undo',
                run: () =>
                    attempt(async () => {
                        await projectsDb.put(project);
                        await refresh();
                    }),
            },
        });
    });

const importFile = (event: Event) =>
    attempt(async () => {
        const input = event.target as HTMLInputElement;
        const file = input.files[0];
        input.value = '';
        if (!file) return;
        const project = parseProject(await file.text(), Object.keys(platforms));
        await renderProjectPreviews(project);
        await saveAndOpen(project);
    });
</script>

<template>
    <div class="min-h-screen px-4 sm:px-6 pb-12">
        <header class="flex items-center gap-3 h-16">
            <img
                src="/assets/lokikir-logo.png"
                alt=""
                class="w-10 h-10"
            />
            <span class="text-xl font-bold text-white">Lokikir</span>
            <span class="text-xs text-gray-400 border border-base-300 rounded-full px-2">local</span>
            <p class="ml-auto text-sm text-gray-400">
                Edited by quahogjamalain, based on
                <a
                    class="underline hover:text-white"
                    href="https://github.com/sbrin/lopaka"
                    target="_blank"
                    rel="noopener"
                >
                    sbrin/lopaka
                </a>
            </p>
        </header>

        <main v-if="isLoaded">
            <section>
                <div class="flex flex-wrap items-center gap-3 mb-4">
                    <h1 class="text-xl font-bold text-white mr-1">My projects</h1>
                    <button
                        class="btn btn-primary btn-sm"
                        @click="isDialogOpen = true"
                    >
                        <Icon
                            type="plus"
                            sm
                        />
                        New project
                    </button>
                    <button
                        class="btn btn-sm"
                        @click="fileInput.click()"
                    >
                        Import file
                    </button>
                    <input
                        ref="fileInput"
                        type="file"
                        accept=".json"
                        class="hidden"
                        @change="importFile"
                    />
                    <div
                        v-if="projects.length"
                        class="flex flex-wrap items-center gap-2 lg:ml-auto"
                    >
                        <button
                            class="btn btn-sm btn-square btn-ghost"
                            aria-label="Only starred"
                            title="Only starred"
                            :aria-pressed="onlyStarred"
                            @click="onlyStarred = !onlyStarred"
                        >
                            <Icon
                                :type="onlyStarred ? 'star-solid' : 'star'"
                                :primary="onlyStarred"
                            />
                        </button>
                        <input
                            v-model="search"
                            type="search"
                            placeholder="Search"
                            aria-label="Search projects"
                            class="input input-sm input-bordered w-44"
                        />
                        <input
                            v-model.number="width"
                            type="number"
                            min="1"
                            placeholder="Width"
                            aria-label="Width"
                            class="input input-sm input-bordered w-24"
                        />
                        <span class="text-gray-500 text-sm">×</span>
                        <input
                            v-model.number="height"
                            type="number"
                            min="1"
                            placeholder="Height"
                            aria-label="Height"
                            class="input input-sm input-bordered w-24"
                        />
                        <select
                            v-model="platform"
                            aria-label="Library"
                            class="select select-sm select-bordered"
                        >
                            <option value="">All libraries</option>
                            <option
                                v-for="id in usedPlatforms"
                                :key="id"
                                :value="id"
                            >
                                {{ platforms[id]?.getName() ?? id }}
                            </option>
                        </select>
                    </div>
                </div>
                <div
                    v-if="filtered.length"
                    class="projects-grid"
                >
                    <ProjectCard
                        v-for="project in filtered"
                        :key="project.id"
                        :project="project"
                        @open="open(project.id)"
                        @star="toggleStar(project)"
                        @duplicate="duplicate(project)"
                        @export="downloadProject(project)"
                        @delete="remove(project)"
                    />
                </div>
                <p
                    v-else-if="projects.length"
                    class="py-12 text-center text-gray-400"
                >
                    No project matches these filters.
                    <button
                        class="link link-primary"
                        @click="resetFilters"
                    >
                        Clear filters
                    </button>
                </p>
                <button
                    v-else
                    class="empty-state"
                    @click="isDialogOpen = true"
                >
                    <span class="text-lg font-bold text-white">Create your first project</span>
                    <span class="text-gray-400 text-sm">
                        Pick a library and a display size, draw your screens, copy the code. Everything is saved in this
                        browser.
                    </span>
                </button>
            </section>

            <section
                v-if="templates.length"
                class="mt-12"
            >
                <h2 class="text-xl font-bold text-white mb-4">Start from a template</h2>
                <div class="projects-grid">
                    <ProjectCard
                        v-for="{ project, description } in templates"
                        :key="project.id"
                        :project="project"
                        :description="description"
                        template
                        @open="applyTemplate(project)"
                    />
                </div>
            </section>
        </main>
    </div>
    <ProjectDialog
        v-if="isDialogOpen"
        @close="isDialogOpen = false"
        @save="create"
    />
</template>

<style
    lang="css"
    scoped
>
.projects-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
    gap: 16px;
}

.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 100%;
    min-height: 180px;
    padding: 24px;
    border: 1px dashed #444;
    border-radius: 8px;
}

.empty-state:hover {
    border-color: var(--primary-color);
}
</style>
