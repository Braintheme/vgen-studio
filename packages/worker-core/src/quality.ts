import type { EncodingSettings, QualityPreset, X264Preset } from '@vgen/shared';

/**
 * Delivery encoding per quality preset.
 *
 * social: platforms re-encode uploads to roughly 3-8 Mbit/s. A clean, high-bitrate
 *   source survives that best: CRF 15, x264 slow (fine skin and hair detail kept; CRF 18
 *   visibly smoothed it), capped at 40 Mbit/s like a Final Cut export of busy footage.
 * high: archival/master quality (CRF 12, slower, no cap).
 */
export const QUALITY_PRESETS: Record<QualityPreset, EncodingSettings> = {
  social: {
    crf: 15,
    x264Preset: 'slow',
    maxBitrate: '40M',
    bufferSize: '80M',
    audioBitrate: '256k',
    audioSampleRate: 48000,
  },
  high: {
    crf: 12,
    x264Preset: 'slower',
    maxBitrate: null,
    bufferSize: null,
    audioBitrate: '320k',
    audioSampleRate: 48000,
  },
};

/**
 * Encoding for a quality preset. `socialX264Preset` (the worker's `RENDER_X264_PRESET`) replaces
 * the x264 speed of `social` only: `high` stays an archival master.
 */
export const encodingFor = (preset: string, socialX264Preset?: X264Preset): EncodingSettings => {
  const settings =
    preset in QUALITY_PRESETS ? QUALITY_PRESETS[preset as QualityPreset] : QUALITY_PRESETS.social;
  return settings === QUALITY_PRESETS.social && socialX264Preset
    ? { ...settings, x264Preset: socialX264Preset }
    : settings;
};
