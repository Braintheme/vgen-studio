<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import PixabaySettingsCard from '@/features/settings/components/PixabaySettingsCard.vue';
import { usePixabaySettings } from '@/features/settings/composables/usePixabaySettings';

const pixabay = usePixabaySettings();
</script>

<template>
  <PageHeader title="Settings" description="Connections to outside services. Keys stay on the server." />
  <ErrorState
    v-if="pixabay.error.value"
    title="Could not load the settings"
    :message="pixabay.error.value.message"
    @retry="pixabay.retry"
  />
  <PixabaySettingsCard
    v-else
    v-model:api-key="pixabay.draftKey.value"
    class="max-w-2xl"
    :settings="pixabay.settings.value"
    :loading="pixabay.isLoading.value"
    :saving="pixabay.saving.value"
    @save="pixabay.save"
    @remove="pixabay.remove"
  />
</template>
