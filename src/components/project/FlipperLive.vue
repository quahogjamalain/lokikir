<script
    lang="ts"
    setup
>
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue';
import { useSession } from '/src/core/session';
import { FlipperRPC } from '/src/flipper-rpc';
import { debounce } from '/src/utils';

const session = useSession();
const isSupported = window.navigator.serial !== undefined;
const flipper = shallowRef<FlipperRPC | null>(null);

function send() {
    flipper.value?.sendImage(session.virtualScreen.canvasContext.getImageData(0, 0, 128, 64));
}

function disconnect() {
    flipper.value?.disconnect();
    flipper.value = null;
}

async function toggle() {
    if (flipper.value) {
        disconnect();
        return;
    }
    const rpc = new FlipperRPC();
    if (await rpc.connect()) {
        flipper.value = rpc;
        send();
    }
}

watch(() => session.state.immidiateUpdates, debounce(send, 1000));
onMounted(() => navigator.serial?.addEventListener('disconnect', disconnect));
onBeforeUnmount(() => {
    navigator.serial?.removeEventListener('disconnect', disconnect);
    disconnect();
});
</script>

<template>
    <button
        v-if="isSupported"
        class="btn btn-sm"
        title="Show the active screen on a Flipper connected over USB"
        @click="toggle"
    >
        {{ flipper ? 'Disconnect' : 'Live view' }}
    </button>
</template>
