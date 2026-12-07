import type React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { mediaItems, type RemotionTemplateProps } from '../../core/composition.js';
import { Grain, Vignette } from '../../core/primitives/Overlays.js';
import { SCENES_SLOT_KEY, sceneCount, sceneLayersOf, sceneScrimOf } from '../../core/scene-list/fields.js';
import { SceneFrame } from '../../core/scene-list/SceneFrame.js';
import type { MarketingSlidesProps } from './manifest.js';

/** One frame per slide: its photo (or its clip's frame) with its text in full. */
export const MarketingSlides: React.FC<RemotionTemplateProps<MarketingSlidesProps>> = ({ props, assets }) => {
  const items = mediaItems(assets.media, SCENES_SLOT_KEY);
  return (
    <AbsoluteFill style={{ backgroundColor: props.style.colors.background, overflow: 'hidden' }}>
      {Array.from({ length: sceneCount(props.media) }, (_, index) => (
        <Sequence key={index} from={index} durationInFrames={1}>
          <SceneFrame
            item={items[index] ?? null}
            index={index}
            durationInFrames={1}
            push={1}
            layers={sceneLayersOf(props, index)}
            scrim={sceneScrimOf(props, index)}
            textOpacity={1}
          />
        </Sequence>
      ))}
      <Vignette strength={props.style.vignette} />
      <Grain strength={props.style.grain} seed={props.seed} />
    </AbsoluteFill>
  );
};
