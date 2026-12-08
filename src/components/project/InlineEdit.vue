<script
    lang="ts"
    setup
>
import { nextTick, ref } from 'vue';

const props = defineProps<{ text: string; label: string }>();
const emit = defineEmits<{ update: [text: string] }>();

const isEditing = ref(false);
const value = ref('');
const input = ref<HTMLInputElement>();

async function edit() {
    value.value = props.text;
    isEditing.value = true;
    await nextTick();
    input.value.focus();
    input.value.select();
}

function finish(save: boolean) {
    // Removing a focused input fires blur again
    if (!isEditing.value) return;
    isEditing.value = false;
    if (save && value.value.trim()) emit('update', value.value.trim());
}

defineExpose({ edit });
</script>

<template>
    <input
        v-if="isEditing"
        ref="input"
        v-model="value"
        data-own-keys
        maxlength="80"
        class="bg-base-300 text-white rounded px-1 min-w-0 outline-none"
        :style="{ width: `${Math.max(value.length, 4) + 3}ch` }"
        :aria-label="label"
        @blur="finish(true)"
        @keydown.enter="finish(true)"
        @keydown.esc="finish(false)"
        @mousedown.stop
        @pointerdown.stop
        @click.stop
        @dblclick.stop
    />
    <span
        v-else
        class="truncate"
        :title="`${text} (double-click to rename)`"
        @dblclick.stop="edit"
    >
        {{ text }}
    </span>
</template>
