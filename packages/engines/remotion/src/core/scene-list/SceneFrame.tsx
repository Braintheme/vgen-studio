import type { ResolvedMediaItem, ResolvedTextLayer } from '@vgen/shared';
import type React from 'react';
import { AbsoluteFill } from 'remotion';
import { placeholderImage } from '../composition.js';
import { PhotoPlane } from '../primitives/PhotoPlane.js';
import { VideoPlane } from '../primitives/VideoPlane.js';
import { TextLayers } from '../text-layers/TextLayers.js';

const NO_FRAMING = { zoom: 1, x: 0, y: 0 } as const;

export interface SceneFrameProps {
  /** The scene's photo or video (a stand-in while none is picked). */
  readonly item: ResolvedMediaItem | null;
  /** The scene's index (its stand-in shows it 1-based). */
  readonly index: number;
  /** Frames of the scene (a video holds its last frame past its fragment). */
  readonly durationInFrames: number;
  /** A photo's push-in (1: none). */
  readonly push: number;
  readonly layers: readonly ResolvedTextLayer[];
  readonly scrim: number;
  /** 0..1: the darkening and the text fade in together. */
  readonly textOpacity: number;
}

/**
 * One scene: its photo or video filling the frame (cover crop), the darkening and the text layers
 * on top. Frames are the scene's own (wrap it in a `Sequence`).
 */
export const SceneFrame: React.FC<SceneFrameProps> = ({
  item,
  index,
  durationInFrames,
  push,
  layers,
  scrim,
  textOpacity,
}) => (
  <AbsoluteFill style={{ backgroundColor: '#000000', overflow: 'hidden' }}>
    {item?.kind === 'video' ? (
      <VideoPlane
        video={item}
        placeholder={placeholderImage(`SCENE ${String(index + 1)}`)}
        framing={NO_FRAMING}
        durationInFrames={durationInFrames}
        volume={0}
      />
    ) : (
      <PhotoPlane
        src={item?.src ?? placeholderImage(`SCENE ${String(index + 1)}`)}
        camera={{ scale: push, x: 0, y: 0, rotate: 0 }}
      />
    )}
    {/* Mounted from the first frame, so the fonts load before the text shows. */}
    <AbsoluteFill style={{ opacity: textOpacity }}>
      <TextLayers layers={layers} scrim={scrim} group={index} />
    </AbsoluteFill>
  </AbsoluteFill>
);
