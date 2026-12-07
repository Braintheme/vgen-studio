import {
  Clapperboard,
  Film,
  FolderKanban,
  Images,
  LayoutTemplate,
  Music,
  Palette,
  Settings,
} from '@lucide/vue';
import { ROUTE_PATHS } from '@/lib/routes';
import type { NavItem } from '@/lib/ui-types';

export const NAV_ITEMS: readonly NavItem[] = [
  { title: 'Templates', to: ROUTE_PATHS.templates, icon: LayoutTemplate },
  { title: 'Projects', to: ROUTE_PATHS.projects, icon: FolderKanban },
  { title: 'Renders', to: ROUTE_PATHS.renders, icon: Film },
  { title: 'Media', to: ROUTE_PATHS.media, icon: Images },
  { title: 'Music', to: ROUTE_PATHS.music, icon: Music },
  { title: 'Style presets', to: ROUTE_PATHS.presets, icon: Palette },
  { title: 'Settings', to: ROUTE_PATHS.settings, icon: Settings },
];

/** Shown in the header when a route defines no title. */
export const APP_TITLE = 'vgen';
export const APP_ICON = Clapperboard;
