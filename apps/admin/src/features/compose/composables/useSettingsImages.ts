import type { TemplateDefinition } from '@vgen/shared';
import { computed, type ComputedRef, type Ref } from 'vue';
import { useMediaAssets } from '@/queries/media';
import type { DraftMedia } from '@/stores/compose-draft';
import type { SettingsImageView } from '@/features/compose/types';
import type { TemplateSettings } from './useComposeForm';

/** Library images chosen in settings (`image-asset`, see `TemplateDefinition.imageAssets`), by asset id. */
export const useSettingsImages = (
  template: TemplateDefinition,
  settings: Readonly<Ref<TemplateSettings>>,
  media: ComputedRef<DraftMedia>,
): ComputedRef<Readonly<Record<string, SettingsImageView>>> => {
  const ids = computed(() =>
    Object.values(template.imageAssets?.({ ...settings.value, media: media.value }) ?? {}),
  );
  const { assets } = useMediaAssets(ids);
  return computed(() =>
    Object.fromEntries(
      [...assets.value.values()].map((asset) => [asset.id, { name: asset.originalName, url: asset.url }]),
    ),
  );
};
