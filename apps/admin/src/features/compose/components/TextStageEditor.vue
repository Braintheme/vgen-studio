<script setup lang="ts">
import { onMounted, useTemplateRef, type CSSProperties } from 'vue';

/** The textarea laid over a text layer while its words are typed on the frame. */
const props = defineProps<{
  value: string;
  maxLength: number;
  /** Placement over the layer and the drawn text's look. */
  styles: CSSProperties;
}>();

const emit = defineEmits<{
  text: [value: string];
  done: [];
}>();

const editor = useTemplateRef<HTMLTextAreaElement>('editor');

const fit = (): void => {
  const element = editor.value;
  if (!element) return;
  element.style.height = 'auto';
  element.style.height = `${String(element.scrollHeight)}px`;
};

onMounted(() => {
  const element = editor.value;
  if (!element) return;
  element.focus();
  // A new block's placeholder is replaced by the first keystroke.
  if (props.value === 'New text') element.select();
  else element.setSelectionRange(props.value.length, props.value.length);
  fit();
});

const onInput = (event: Event): void => {
  if (!(event.target instanceof HTMLTextAreaElement)) return;
  emit('text', event.target.value);
  fit();
};
</script>

<template>
  <textarea
    ref="editor"
    class="pointer-events-auto absolute resize-none overflow-hidden rounded-[2px] p-0 whitespace-pre-wrap outline outline-2 outline-primary"
    :style="{ ...styles, height: 'auto' }"
    :value="value"
    :maxlength="maxLength"
    aria-label="Text on the frame"
    @input="onInput"
    @keydown.stop="$event.key === 'Escape' && emit('done')"
    @blur="emit('done')"
  />
</template>
