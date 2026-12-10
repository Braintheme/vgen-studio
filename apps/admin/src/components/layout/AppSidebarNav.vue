<script setup lang="ts">
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/lib/ui-types';

defineProps<{
  label: string;
  items: readonly NavItem[];
}>();

const { setOpenMobile } = useSidebar();

/** On a phone the menu covers the page: it closes once an item is chosen. */
const onSelect = (event: MouseEvent, navigate: (event: MouseEvent) => unknown): void => {
  navigate(event);
  setOpenMobile(false);
};
</script>

<template>
  <SidebarGroup>
    <SidebarGroupLabel>{{ label }}</SidebarGroupLabel>
    <SidebarMenu>
      <SidebarMenuItem v-for="item in items" :key="item.to">
        <RouterLink v-slot="{ href, navigate, isActive }" :to="item.to" custom>
          <SidebarMenuButton as-child :is-active="isActive" :tooltip="item.title">
            <a :href="href" @click="onSelect($event, navigate)">
              <component :is="item.icon" />
              <span>{{ item.title }}</span>
            </a>
          </SidebarMenuButton>
        </RouterLink>
      </SidebarMenuItem>
    </SidebarMenu>
  </SidebarGroup>
</template>
