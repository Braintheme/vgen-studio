<script setup lang="ts">
import type { PixabaySettingsDto } from '@vgen/shared';
import { CheckCircle2, ExternalLink, KeyRound } from '@lucide/vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime } from '@/lib/format';

/** The Pixabay integration: whether a key is set (only its ending is shown) and a field for a new one. */
defineProps<{
  settings: PixabaySettingsDto | null;
  loading: boolean;
  saving: boolean;
}>();

const emit = defineEmits<{
  /** Check and save the typed key. */
  save: [];
  remove: [];
}>();

/** The key being typed. */
const apiKey = defineModel<string>('apiKey', { required: true });
</script>

<template>
  <Card>
    <CardHeader>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <CardTitle class="flex items-center gap-2"><KeyRound class="size-4" /> Pixabay</CardTitle>
        <Skeleton v-if="loading" class="h-5 w-24" />
        <Badge v-else-if="settings?.configured" variant="secondary" class="gap-1">
          <CheckCircle2 class="size-3.5 text-emerald-600" /> Connected
        </Badge>
        <Badge v-else variant="outline">Not set up</Badge>
      </div>
      <CardDescription>
        Free stock photos and videos: search them in the media dialog of any slot and on the Media page, and
        import them into the library. Results are cached for a day; the app sends at most 100 requests a
        minute, Pixabay's limit.
      </CardDescription>
    </CardHeader>
    <CardContent class="grid gap-4">
      <p v-if="settings?.configured" class="text-sm text-muted-foreground">
        Key ending in <span class="font-mono text-foreground">••••{{ settings.apiKeyHint }}</span
        ><template v-if="settings.updatedAt">, saved {{ formatDateTime(settings.updatedAt) }}</template
        >.
      </p>
      <form class="grid gap-2" @submit.prevent="emit('save')">
        <Label for="pixabay-api-key">{{ settings?.configured ? 'Replace the API key' : 'API key' }}</Label>
        <div class="flex flex-wrap gap-2">
          <Input
            id="pixabay-api-key"
            v-model="apiKey"
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="Paste the key"
            class="min-w-64 flex-1 font-mono"
          />
          <Button type="submit" :disabled="saving || apiKey.trim().length === 0">
            {{ saving ? 'Checking…' : 'Save' }}
          </Button>
        </div>
        <p class="text-xs text-muted-foreground">
          The key is checked with Pixabay before it is saved, and never shown again.
          <a
            href="https://pixabay.com/api/docs/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 underline underline-offset-2"
            >Get a free key <ExternalLink class="size-3"
          /></a>
        </p>
      </form>
      <div v-if="settings?.configured">
        <Button variant="outline" size="sm" :disabled="saving" @click="emit('remove')">Remove the key</Button>
      </div>
    </CardContent>
  </Card>
</template>
