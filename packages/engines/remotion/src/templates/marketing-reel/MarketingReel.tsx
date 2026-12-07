import type { ResolvedMediaItem } from '@vgen/shared';
import type React from 'react';
import { useMemo } from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { MusicLayer } from '../../core/audio/MusicLayer.js';
import { mediaItems, type RemotionTemplateProps } from '../../core/composition.js';
import { Grain, Vignette } from '../../core/primitives/Overlays.js';
import { SCENES_SLOT_KEY, sceneLayersOf, sceneScrimOf } from '../../core/scene-list/fields.js';
import { SceneFrame } from '../../core/scene-list/SceneFrame.js';
import { photoPushAt, textFadeAt, type SceneSpan } from '../../core/scene-list/timeline.js';
import { timelineOf, type MarketingReelProps } from './manifest.js';

interface ReelSceneProps {
  readonly props: MarketingReelProps;
  readonly index: number;
  readonly span: SceneSpan;
  readonly item: ResolvedMediaItem | null;
}

/** One scene in its own frames: it fades in over the previous one, then its text fades in. */
const ReelScene: React.FC<ReelSceneProps> = ({ props, index, span, item }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = span.fadeIn > 0 ? Math.min(1, frame / span.fadeIn) : 1;
  return (
    <AbsoluteFill style={{ opacity }}>
      <SceneFrame
        item={item}
        index={index}
        durationInFrames={span.to - span.from}
        push={props.params.photoPush ? photoPushAt(frame, fps) : 1}
        layers={sceneLayersOf(props, index)}
        scrim={sceneScrimOf(props, index)}
        textOpacity={textFadeAt(frame, fps)}
      />
    </AbsoluteFill>
  );
};

export const MarketingReel: React.FC<RemotionTemplateProps<MarketingReelProps>> = ({ props, assets }) => {
  const { fps } = useVideoConfig();
  const timeline = useMemo(() => timelineOf(props), [props]);
  const items = mediaItems(assets.media, SCENES_SLOT_KEY);
  return (
    <AbsoluteFill style={{ backgroundColor: props.style.colors.background, overflow: 'hidden' }}>
      {timeline.scenes.map((span, index) => (
        <Sequence
          key={index}
          from={span.from}
          durationInFrames={span.to - span.from}
          // The player loads the next clip ahead of its crossfade.
          premountFor={fps}
        >
          <ReelScene props={props} index={index} span={span} item={items[index] ?? null} />
        </Sequence>
      ))}
      <Vignette strength={props.style.vignette} />
      <Grain strength={props.style.grain} seed={props.seed} />
      <MusicLayer track={assets.music} settings={props.music} />
    </AbsoluteFill>
  );
};
