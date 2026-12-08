<script
    lang="ts"
    setup
>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

/**
 * Grid of all screens on one canvas over the board.
 * Every line is aligned to a physical pixel, so it has the same width at any zoom.
 */
const props = defineProps<{
    // Distance between lines in display pixels, 0 hides the grid
    step: number;
    scale: number;
    pan: { x: number; y: number };
    width: number;
    height: number;
    rounded: boolean;
    screens: { x: number; y: number }[];
}>();

// Closer lines would merge into a solid fill
const MIN_DISTANCE = 4;

const canvas = ref<HTMLCanvasElement>();
let observer: ResizeObserver;
let frame = 0;

function draw() {
    frame = 0;
    const element = canvas.value;
    if (!element) return;
    const ratio = window.devicePixelRatio;
    const width = Math.round(element.clientWidth * ratio);
    const height = Math.round(element.clientHeight * ratio);
    if (element.width !== width || element.height !== height) {
        element.width = width;
        element.height = height;
    }
    const ctx = element.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    const scale = props.scale * ratio;
    if (!props.step || props.step * props.scale < MIN_DISTANCE) return;
    // Faint on black and on white displays
    ctx.fillStyle = 'rgba(168, 168, 168, 0.15)';
    props.screens.forEach((screen) => {
        const left = props.pan.x * ratio + screen.x * scale;
        const top = props.pan.y * ratio + screen.y * scale;
        const right = left + props.width * scale;
        const bottom = top + props.height * scale;
        if (right < 0 || bottom < 0 || left > width || top > height) return;
        ctx.save();
        if (props.rounded) {
            const radius = Math.min(props.width, props.height) * scale * (props.width === props.height ? 0.5 : 0.14);
            ctx.beginPath();
            ctx.roundRect(left, top, right - left, bottom - top, radius);
            ctx.clip();
        }
        const step = props.step * scale;
        // One path, so crossings are not brighter than the lines
        ctx.beginPath();
        const y = Math.max(0, Math.round(top));
        const x = Math.max(0, Math.round(left));
        const lineHeight = Math.min(height, Math.round(bottom)) - y;
        const lineWidth = Math.min(width, Math.round(right)) - x;
        for (let i = Math.max(1, Math.ceil(-left / step)); left + i * step < Math.min(right - 1, width); i++) {
            ctx.rect(Math.round(left + i * step), y, 1, lineHeight);
        }
        for (let i = Math.max(1, Math.ceil(-top / step)); top + i * step < Math.min(bottom - 1, height); i++) {
            ctx.rect(x, Math.round(top + i * step), lineWidth, 1);
        }
        ctx.fill();
        ctx.restore();
    });
}

// Drawn together with the Vue update, so the grid never lags behind the screens
watch(
    () => [
        props.step,
        props.scale,
        props.pan.x,
        props.pan.y,
        props.width,
        props.height,
        props.rounded,
        ...props.screens.flatMap((s) => [s.x, s.y]),
    ],
    draw,
    { flush: 'post' }
);

onMounted(() => {
    observer = new ResizeObserver(() => {
        frame ||= requestAnimationFrame(draw);
    });
    observer.observe(canvas.value);
    draw();
});
onBeforeUnmount(() => {
    observer.disconnect();
    cancelAnimationFrame(frame);
});
</script>

<template>
    <canvas
        ref="canvas"
        class="absolute inset-0 w-full h-full pointer-events-none z-[2]"
    ></canvas>
</template>
