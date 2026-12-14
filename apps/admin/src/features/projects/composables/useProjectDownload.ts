import type { ProjectDto } from '@vgen/shared';
import { ref, type Ref } from 'vue';
import { useNotify } from '@/composables/useNotify';
import { localTimeZone } from '@/lib/days';
import { projectStatus } from '@/lib/project-status';
import { renderFile } from '@/lib/render-files';
import { triggerDownload } from '@/lib/save-files';
import { useMarkDownloadedMutation, useRenderLoader } from '@/queries/renders';

export interface ProjectDownload {
  /** Downloads the file of the project's last render (a video, or the ZIP of an image render). */
  readonly download: (project: ProjectDto) => Promise<void>;
  /** The project whose file is being looked up. */
  readonly downloadingId: Readonly<Ref<string | null>>;
}

/** Downloading a project's finished file straight from the projects table. */
export const useProjectDownload = (): ProjectDownload => {
  const notify = useNotify();
  const loadRender = useRenderLoader();
  const mark = useMarkDownloadedMutation();
  const downloadingId = ref<string | null>(null);

  const download = async (project: ProjectDto): Promise<void> => {
    if (!project.lastRender || downloadingId.value) return;
    downloadingId.value = project.id;
    try {
      const render = await loadRender(project.lastRender.id);
      const file = renderFile(render);
      if (!file) {
        notify.warning('There is no file to download', 'Render the project again.');
        return;
      }
      triggerDownload(file.url, file.name);
      mark.mutate([render.id], {
        onError: (error) => {
          notify.error('Saved, but could not mark as downloaded', error);
        },
      });
      if (projectStatus(project, localTimeZone()).editedSinceRender) {
        notify.info(
          'Downloaded the last render',
          'The project was edited after it: render again to get the changes.',
        );
      }
    } catch (error) {
      notify.error('Could not download the file', error);
    } finally {
      downloadingId.value = null;
    }
  };

  return { download, downloadingId };
};
