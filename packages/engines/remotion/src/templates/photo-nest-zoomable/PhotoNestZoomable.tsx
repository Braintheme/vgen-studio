import type React from 'react';
import { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { MusicLayer } from '../../core/audio/MusicLayer.js';
import { imageAssets, placeholderImage, type RemotionTemplateProps } from '../../core/composition.js';
import { useLayout } from '../../core/hooks.js';
import type { Layout } from '../../core/layout.js';
import { Grain, Vignette } from '../../core/primitives/Overlays.js';
import { PhotoPlane } from '../../core/primitives/PhotoPlane.js';
import type { FrameRect } from '../../core/regions/detail.js';
import { useDetailGrids } from '../../core/regions/useDetailGrids.js';
import { easingOf } from '../../core/easing/presets.js';
import { FULL_VIEW, viewAt, viewInParent, type Spot } from './geometry.js';
import { clampToPhoto, handOffset, handView, handWarp, insidePhoto, turnCover } from './handheld.js';
import { timelineOf, type PhotoNestZoomableProps } from './manifest.js';
import { defocusAt, MAX_DEFOCUS } from './focus.js';
import { nestSpots } from './spots.js';
import { linkAt, nestPhotoCount, nestStateAt, positionAt, slowGlide } from './timeline.js';

const PLACEHOLDER_COLORS: readonly (readonly [string, string])[] = [
  ['#5b6b7a', '#1d242b'],
  ['#7a6a55', '#2a2219'],
  ['#56705c', '#1a241c'],
];
/** Margin kept between the spots and the safe area's edges (frame fractions). */
const SPOT_MARGIN = 0.03;
/** Nested copies smaller than this (px) are not drawn. */
const MIN_NEST_PX = 6;

interface NestContext {
  readonly photos: readonly string[];
  readonly spots: readonly Spot[];
  readonly layout: Layout;
  readonly shadow: boolean;
  /** Focus pull at full strength (px of the frame); 0 = always sharp. */
  readonly defocusPx: number;
  readonly zoomIn: boolean;
}

/** A frame-sized layer drawn into `rect` by a transform (never by layout: no pixel snapping). */
const Inset: React.FC<{
  readonly rect: Spot;
  readonly layout: Layout;
  readonly shadow: boolean;
  readonly children: React.ReactNode;
}> = ({ rect, layout, shadow, children }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      top: 0,
      width: layout.width,
      height: layout.height,
      overflow: 'hidden',
      transformOrigin: '0 0',
      // No `will-change`: the scale changes (see CLAUDE.md gotchas).
      transform: `translate(${(rect.x * layout.width).toFixed(3)}px, ${(rect.y * layout.height).toFixed(3)}px) scale(${rect.size.toFixed(5)})`,
      boxShadow: shadow
        ? `0 ${(14 * layout.unit) / rect.size}px ${(44 * layout.unit) / rect.size}px rgba(0, 0, 0, 0.45)`
        : undefined,
    }}
  >
    {children}
  </div>
);

/** Photo `index` with every earlier photo nested in it, down to a few pixels. */
const Nest: React.FC<{
  readonly index: number;
  readonly scale: number;
  readonly context: NestContext;
  /** The photo that is out of focus and its blur on screen (px). */
  readonly blur: { readonly index: number; readonly px: number };
}> = ({ index, scale, context, blur }) => {
  const spot = context.spots[index];
  const inner = spot ? scale * spot.size : 0;
  // The layer is scaled by `scale` on screen: its own blur radius is the screen's divided by it.
  const radius = blur.index === index && blur.px > 0 ? blur.px / scale : 0;
  return (
    <AbsoluteFill>
      {radius > 0.01 ? (
        <AbsoluteFill style={{ filter: `blur(${radius.toFixed(3)}px)` }}>
          <PhotoPlane src={context.photos[index] ?? ''} />
        </AbsoluteFill>
      ) : (
        <PhotoPlane src={context.photos[index] ?? ''} />
      )}
      {index > 0 && spot && inner * context.layout.width >= MIN_NEST_PX ? (
        <Inset rect={spot} layout={context.layout} shadow={context.shadow}>
          <Nest index={index - 1} scale={inner} context={context} blur={blur} />
        </Inset>
      ) : null}
    </AbsoluteFill>
  );
};

interface HandSettings {
  readonly amount: number;
  readonly seed: number;
}

/**
 * One pose of the camera at `position` in the chain (see timeline.ts): the zoom out of photo
 * `to - 1` into photo `to`, moved by the hand (`pose`: the stop-motion pose, else `null`).
 * A view past photo `to`'s edge (an overshooting curve, a drift, a turn) shows the photo it sits
 * in next, so the edges never open.
 */
const Pose: React.FC<{
  readonly position: number;
  readonly pose: number | null;
  readonly hand: HandSettings;
  readonly context: NestContext;
}> = ({ position, pose, hand, context }) => {
  const { width, height } = context.layout;
  const { to, local } = linkAt(position, context.photos.length);
  const offset = handOffset(position, hand.seed, hand.amount, pose);
  const spot = context.spots[to] ?? FULL_VIEW;
  const moved = handView(viewAt(local, spot), offset, width / height);
  let outer = to;
  let view = moved.view;
  if (!insidePhoto(moved.bounds)) {
    const parent = context.spots[to + 1];
    if (parent && to + 1 < context.photos.length) {
      // Past the photo's edge: the photo it sits in is right there.
      outer = to + 1;
      view = viewInParent(view, parent);
    } else if (moved.bounds.size > 1) {
      // The last photo has nothing around it: show all of it (still covering a turn).
      const size = 1 / turnCover(offset.rotate, width / height);
      view = { x: (1 - size) / 2, y: (1 - size) / 2, size };
    } else {
      view = clampToPhoto(view, moved.bounds);
    }
  }
  const scale = 1 / view.size;
  const defocus = defocusAt(position, context.photos.length, context.zoomIn);
  const blur = { index: defocus.index, px: defocus.amount * context.defocusPx };
  return (
    <AbsoluteFill
      style={offset.rotate === 0 ? undefined : { transform: `rotate(${offset.rotate.toFixed(4)}deg)` }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width,
          height,
          transformOrigin: '0 0',
          // No `will-change`: the scale changes (see CLAUDE.md gotchas).
          transform: `translate(${(-view.x * width * scale).toFixed(3)}px, ${(-view.y * height * scale).toFixed(3)}px) scale(${scale.toFixed(6)})`,
        }}
      >
        <Nest index={outer} scale={scale} context={context} blur={blur} />
      </div>
    </AbsoluteFill>
  );
};

const safeArea = (layout: Layout): FrameRect => {
  const left = layout.safe.left / layout.width + SPOT_MARGIN;
  const top = layout.safe.top / layout.height + SPOT_MARGIN;
  const right = layout.safe.right / layout.width + SPOT_MARGIN;
  const bottom = layout.safe.bottom / layout.height + SPOT_MARGIN;
  return { x: left, y: top, width: 1 - left - right, height: 1 - top - bottom };
};

export const PhotoNestZoomable: React.FC<RemotionTemplateProps<PhotoNestZoomableProps>> = ({
  props,
  assets,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const { params, style } = props;

  const uploaded = imageAssets(assets.media, 'photos');
  const count = nestPhotoCount(uploaded.length);
  const zoomIn = params.direction === 'in';
  // Nest order: each photo sits inside the next one. Zooming in, the first photo is the outermost.
  const photos = useMemo(
    () => {
      const sources = Array.from({ length: count }, (_, index) => {
        const photo = uploaded[index];
        if (photo) return photo.src;
        const [from, to] = PLACEHOLDER_COLORS[index % PLACEHOLDER_COLORS.length] ?? ['#444', '#111'];
        return placeholderImage(`PHOTO ${index + 1}`, from, to);
      });
      return zoomIn ? sources.reverse() : sources;
    },
    // `uploaded` is a fresh array each render; its sources are what matter.
    [count, zoomIn, uploaded.map((photo) => photo.src).join('\n')],
  );

  const grids = useDetailGrids(params.placement === 'auto' ? photos : null, layout.width / layout.height);
  const spots = useMemo(
    () =>
      nestSpots({
        count,
        placement: params.placement,
        size: params.spotSize / 100,
        shrinkAlongChain: params.shrinkAlongChain,
        seed: params.placementSeed,
        area: safeArea(layout),
        grids,
      }),
    [count, params.placement, params.spotSize, params.shrinkAlongChain, params.placementSeed, layout, grids],
  );

  const timeline = useMemo(() => timelineOf(props), [props]);
  const state = nestStateAt(frame, timeline, params.frameBlend, fps);
  const zoomEase = useMemo(() => easingOf(params.zoomCurve), [params.zoomCurve]);
  const hand: HandSettings = { amount: params.handFeel / 100, seed: props.seed };
  // Each link's speed curve, with the hand's speed waver.
  const progressOf = (share: number, link: number): number => {
    const warped = handWarp(share, link + 1, hand.seed, hand.amount);
    const eased = zoomEase(warped);
    return link === timeline.slowLink ? slowGlide(eased, warped, params.slowEnding / 100) : eased;
  };
  // Zooming in runs the same path backwards: from the outermost photo down to the innermost.
  const placeAt = (time: number): number => {
    const travelled = positionAt(time, timeline, progressOf);
    return zoomIn ? count - 1 - travelled : travelled;
  };
  const position = placeAt(state.time);
  const blendPosition = state.blendTime === null ? null : placeAt(state.blendTime);
  const pose = timeline.poses ? state.pose : null;
  const context: NestContext = {
    photos,
    spots,
    layout,
    shadow: params.spotShadow,
    defocusPx: (params.defocus / 100) * MAX_DEFOCUS * layout.width,
    zoomIn,
  };

  return (
    <AbsoluteFill style={{ backgroundColor: style.colors.background }}>
      {blendPosition === null || blendPosition === position || pose === null ? (
        <Pose position={position} pose={pose} hand={hand} context={context} />
      ) : (
        <>
          <Pose position={blendPosition} pose={pose - 1} hand={hand} context={context} />
          <AbsoluteFill style={{ opacity: 0.5 }}>
            <Pose position={position} pose={pose} hand={hand} context={context} />
          </AbsoluteFill>
        </>
      )}
      <Vignette strength={style.vignette} />
      <Grain strength={style.grain} seed={props.seed} />
      <MusicLayer track={assets.music} settings={props.music} />
    </AbsoluteFill>
  );
};
