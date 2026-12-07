<script setup lang="ts">
import type { PlayerAdapter, PlayerHandle, PlayerInput } from '@vgen/shared';
import { onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue';

/**
 * Hosts an engine's preview player (e.g. a React island for Remotion). Only manages the
 * DOM lifecycle: mount when both adapter and input exist, update on input changes,
 * destroy on unmount or adapter change.
 */
const props = defineProps<{
  adapter: PlayerAdapter<HTMLElement> | null;
  input: PlayerInput | null;
}>();

const emit = defineEmits<{
  /** The mounted player (null once destroyed), for hosts that control it (seek, pause). */
  handle: [handle: PlayerHandle | null];
}>();

const container = useTemplateRef<HTMLDivElement>('container');
const handle = shallowRef<PlayerHandle | null>(null);

const destroy = (): void => {
  if (!handle.value) return;
  handle.value.destroy();
  handle.value = null;
  emit('handle', null);
};

const mount = (adapter: PlayerAdapter<HTMLElement>, element: HTMLElement, input: PlayerInput): void => {
  handle.value = adapter.mount(element, input);
  emit('handle', handle.value);
};

watch(
  () => [props.adapter, container.value] as const,
  ([adapter, element]) => {
    destroy();
    if (adapter && element && props.input) {
      mount(adapter, element, props.input);
    }
  },
  { flush: 'post' },
);

watch(
  () => props.input,
  (input) => {
    if (!input) return;
    if (handle.value) {
      handle.value.update(input);
    } else if (props.adapter && container.value) {
      mount(props.adapter, container.value, input);
    }
  },
);

onBeforeUnmount(destroy);
</script>

<template>
  <!-- The renderer has no CSS reset: media wider than their box must not be capped here either. -->
  <div
    ref="container"
    class="w-full overflow-hidden rounded-lg bg-black [&_img]:max-w-none [&_video]:max-w-none"
  />
</template>
