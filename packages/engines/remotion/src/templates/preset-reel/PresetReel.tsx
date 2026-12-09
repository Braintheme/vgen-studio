import type React from 'react';
import { EditTarget } from '../../core/edit-target/EditTarget.js';
import { useMemo } from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { MusicLayer } from '../../core/audio/MusicLayer.js';
import { SoundCue } from '../../core/audio/SoundCue.js';
import {
  imageAsset,
  imageAssets,
  placeholderImage,
  videoAsset,
  type RemotionTemplateProps,
} from '../../core/composition.js';
import { fontFamily, useFonts } from '../../core/fonts.js';
import { titleFonts } from '../../core/styled-title/fields.js';
import { useLayout } from '../../core/hooks.js';
import { Grain, Vignette } from '../../core/primitives/Overlays.js';
import { SeamedSection, type Seam } from '../../core/transitions/SeamedSection.js';
import { PaletteGradeScene } from '../../core/palette-grade/PaletteGradeScene.js';
import { useAdjustedPhoto } from '../../core/photo-adjust/useAdjustedPhoto.js';
import { CardSection, type CardPhotos } from './CardSection.js';
import { ClipSection } from './ClipSection.js';
import { paletteTimelineOf, timelineOf, type PresetReelProps } from './manifest.js';
import { SettingsSection } from './SettingsSection.js';

const BEFORE_PLACEHOLDER = placeholderImage('BEFORE');
const AFTER_PLACEHOLDER = placeholderImage('AFTER', '#3a3328', '#191510');

export const PresetReel: React.FC<RemotionTemplateProps<PresetReelProps>> = ({ props, assets }) => {
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const { params, style } = props;
  const fontsLoaded = useFonts([
    style.fonts.heading,
    style.fonts.body,
    params.titleAccentFont,
    ...titleFonts(params.titleStyle),
    // The call to action's font, only when it shows.
    ...(params.cta && params.finale === 'card' ? (['league-gothic'] as const) : []),
  ]);
  const timeline = useMemo(() => timelineOf(props), [props]);
  const palette = useMemo(() => paletteTimelineOf(props), [props]);

  const toSettings: Seam = {
    at: timeline.settings.from,
    frames: timeline.seamFrames,
    transition: params.toSettings,
  };
  const toCard: Seam = { at: timeline.card.from, frames: timeline.seamFrames, transition: params.toCard };
  const hasSettings = timeline.settings.to > timeline.settings.from;
  // Pairs from a list / photos only (references/7) read `photos`; the palette finale then uses
  // the first pair.
  const listed =
    params.photoSet === 'pair' ? [] : imageAssets(assets.media, 'photos').map((image) => image.src);
  const firstPair =
    params.photoSet === 'pair'
      ? null
      : params.photoSet === 'pairs'
        ? { before: listed[0], after: listed[1] }
        : { before: listed[0], after: listed[0] };
  const before = useAdjustedPhoto(
    (firstPair ? firstPair.before : imageAsset(assets.media, 'before')?.src) ?? BEFORE_PLACEHOLDER,
    props.params.adjust.before,
  );
  const after = useAdjustedPhoto(
    (firstPair ? firstPair.after : imageAsset(assets.media, 'after')?.src) ?? AFTER_PLACEHOLDER,
    props.params.adjust.after,
  );
  const cardPhotos: readonly CardPhotos[] =
    params.photoSet === 'pair'
      ? [{ before, after }]
      : params.photoSet === 'pairs'
        ? Array.from({ length: Math.max(1, Math.floor(listed.length / 2)) }, (_, index) => ({
            before: listed[2 * index] ?? BEFORE_PLACEHOLDER,
            after: listed[2 * index + 1] ?? AFTER_PLACEHOLDER,
          }))
        : (listed.length > 0 ? listed : [AFTER_PLACEHOLDER]).map((src) => ({ before: src, after: src }));

  return (
    <AbsoluteFill style={{ backgroundColor: style.colors.background, overflow: 'hidden' }}>
      <SeamedSection
        from={timeline.clip.from}
        to={timeline.clip.to}
        exit={hasSettings ? toSettings : toCard}
        layout={layout}
      >
        {(local) => (
          <ClipSection
            frame={local}
            fps={fps}
            layout={layout}
            props={props}
            video={videoAsset(assets.media, 'clip')}
            titleImage={assets.images?.['title'] ?? null}
            timeline={timeline}
          />
        )}
      </SeamedSection>
      {hasSettings ? (
        <SeamedSection
          from={timeline.settings.from}
          to={timeline.settings.to}
          enter={toSettings}
          exit={toCard}
          layout={layout}
        >
          {(local) => (
            <SettingsSection
              frame={local}
              fps={fps}
              layout={layout}
              props={props}
              screens={imageAssets(assets.media, 'settings')}
              backdrop={after}
              timeline={timeline}
            />
          )}
        </SeamedSection>
      ) : null}
      <SeamedSection from={timeline.card.from} to={timeline.card.to} enter={toCard} layout={layout}>
        {(local) =>
          palette ? (
            // palette-grade's process, full screen, instead of the card.
            <AbsoluteFill style={{ backgroundColor: '#000000' }}>
              <EditTarget section="palette-process">
                <PaletteGradeScene
                  frame={local}
                  fps={fps}
                  layout={layout}
                  timeline={palette}
                  before={before}
                  after={after}
                  params={params.palette}
                  texts={{ beforeLabel: props.texts.beforeLabel, afterLabel: props.texts.afterLabel }}
                  fontFamily={fontFamily(style.fonts.heading)}
                  textColor={style.colors.text}
                  seed={props.seed}
                  fontsLoaded={fontsLoaded}
                  editPrefix="palette-"
                />
              </EditTarget>
            </AbsoluteFill>
          ) : (
            <CardSection
              frame={local}
              fps={fps}
              layout={layout}
              props={props}
              photos={cardPhotos}
              // One pair comes adjusted above; pairs from a list are adjusted per pair; photos are finished.
              adjust={params.photoSet === 'pairs' ? params.adjust : null}
              timeline={timeline}
            />
          )
        }
      </SeamedSection>
      <Vignette strength={style.vignette} />
      <Grain strength={style.grain} seed={props.seed} />
      <MusicLayer track={assets.music} settings={props.music} />
      <SoundCue
        at={timeline.shutterAt}
        cue={params.shutterSound}
        track={assets.sounds?.['shutter']}
        builtIn="shutter"
        fps={fps}
      />
      {(palette ? [timeline.card.from + palette.burst.from] : timeline.swooshAts).map((at) => (
        <SoundCue
          key={at}
          // With the palette finale: on the burst of the dot; with pairs: on each reveal.
          at={at}
          cue={params.swooshSound}
          track={assets.sounds?.['swoosh']}
          builtIn="swoosh"
          fps={fps}
        />
      ))}
    </AbsoluteFill>
  );
};
