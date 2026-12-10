import { sanitizeTemplateSettings, type CreateProjectRequest, type TemplateDefinition } from '@vgen/shared';
import { computed, type ComputedRef } from 'vue';
import { useRouter } from 'vue-router';
import { useNotify } from '@/composables/useNotify';
import { usePrompt } from '@/composables/usePrompt';
import { routeTo } from '@/lib/routes';
import { cloneJson } from '@/lib/utils';
import { useCreateProjectMutation } from '@/queries/projects';
import type { ComposeDraftState } from './useComposeDraft';
import type { SettingsValues } from './useComposeForm';

export interface SaveAsProjectDeps {
  readonly template: TemplateDefinition;
  /** Reactive form values. */
  readonly values: Readonly<SettingsValues>;
  readonly draft: Pick<ComposeDraftState, 'media' | 'quality' | 'scale' | 'presetId'>;
  /** Name of the selected preset, offered as the project's name. */
  readonly presetName: ComputedRef<string | null>;
}

export interface SaveAsProjectState {
  readonly save: () => Promise<void>;
  readonly saving: ComputedRef<boolean>;
}

/**
 * Quick flow: keeps what is on screen (settings, media, quality) as a new project and opens it.
 * The template's browser draft stays as it is.
 */
export const useSaveAsProject = (deps: SaveAsProjectDeps): SaveAsProjectState => {
  const { template, draft } = deps;
  const router = useRouter();
  const notify = useNotify();
  const prompt = usePrompt();
  const create = useCreateProjectMutation();

  const save = async (): Promise<void> => {
    const name = await prompt({
      title: 'Save as project',
      description:
        'Keeps everything on this screen: settings, texts, media and music. The project then opens.',
      label: 'Project name',
      initialValue: deps.presetName.value ?? template.name,
      confirmLabel: 'Save project',
      maxLength: 256,
    });
    if (!name) return;
    try {
      const project = await create.mutateAsync({
        templateId: template.id,
        presetId: draft.presetId.value,
        name,
        // Complete settings, the way a stored draft is opened: the server adds nothing of its own.
        settings: sanitizeTemplateSettings(template, cloneJson(deps.values)).value,
        media: cloneJson(draft.media.value) as CreateProjectRequest['media'],
        quality: draft.quality.value,
        scale: draft.scale.value,
      });
      notify.success('Project saved', project.name);
      await router.push(routeTo.project(project.id));
    } catch (error) {
      notify.error('Could not save the project', error);
    }
  };

  return { save, saving: computed(() => create.isPending.value) };
};
