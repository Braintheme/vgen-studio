import type { ResolvedImage, Size } from '@vgen/shared';
import type React from 'react';
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from 'remotion';
import { imageAssets, placeholderImage, type RemotionTemplateProps } from '../../core/composition.js';
import { placePhoto, unitOf, type Rect } from '../../core/slides/geometry.js';
import type { PhotoPairCrossProps } from './manifest.js';
import { backgroundRect, CARDS_KEY, slideLayout } from './prepare.js';

/** Stand-in for a photo that is not uploaded yet (the SVG is 1080×1920). */
const placeholder = (label: string): ResolvedImage => ({
  kind: 'image',
  src: placeholderImage(label),
  width: 1080,
  height: 1920,
});

/** A photo drawn at `rect` inside a clipping box at `box` (frame coordinates). */
const ClippedPhoto: React.FC<{ readonly box: Rect; readonly rect: Rect; readonly src: string }> = ({
  box,
  rect,
  src,
}) => (
  <div
    style={{
      position: 'absolute',
      left: box.x,
      top: box.y,
      width: box.width,
      height: box.height,
      overflow: 'hidden',
    }}
  >
    {/* Prepared photos are exactly `rect` large (times the scale): drawn 1:1, no resampling. */}
    <Img
      src={src}
      style={{
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        // A host page's CSS reset (`img { max-width: 100% }` in the admin) must not shrink it.
        maxWidth: 'none',
        maxHeight: 'none',
        objectFit: 'cover',
      }}
    />
  </div>
);

/**
 * One slide per frame: frame `i` shows pair `i` (photos `2i`, `2i + 1`). Each background part
 * shows its photo covering the whole frame, clipped to the part; the cards on top show the
 * photos cropped to the card. The frame (when on) is drawn over everything.
 */
export const PhotoPairCross: React.FC<RemotionTemplateProps<PhotoPairCrossProps>> = ({ props, assets }) => {
  const slide = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const frame: Size = { width, height };
  const { params } = props;
  const photos = imageAssets(assets.media, 'photos');
  // Card-sized copies from the asset hook; the browser preview has none and crops the originals.
  const prepared = imageAssets(assets.media, CARDS_KEY);
  const pair = [
    photos[slide * 2] ?? placeholder('FIRST'),
    photos[slide * 2 + 1] ?? placeholder('SECOND'),
  ] as const;
  const cardSources = [prepared[slide * 2] ?? pair[0], prepared[slide * 2 + 1] ?? pair[1]] as const;
  const layout = slideLayout(frame, pair, params);
  const unit = unitOf(frame);
  const framed = params.frame.mode === 'all' || (params.frame.mode === 'first' && slide === 0);
  return (
    <AbsoluteFill style={{ backgroundColor: props.style.colors.background }}>
      {layout.backgrounds.map(({ photo, clip }) => {
        const cover = backgroundRect(pair[photo], frame);
        return (
          <ClippedPhoto
            key={`bg-${String(clip.x)}-${String(clip.y)}`}
            box={clip}
            rect={{ ...cover, x: cover.x - clip.x, y: cover.y - clip.y }}
            src={pair[photo].src}
          />
        );
      })}
      {layout.cards.map(({ photo, rect }) => (
        <ClippedPhoto
          key={`card-${String(rect.x)}-${String(rect.y)}`}
          box={rect}
          rect={placePhoto(cardSources[photo], rect, 'fill', 'center')}
          src={cardSources[photo].src}
        />
      ))}
      {framed ? (
        // Over the photos, so their framing and pixel-exact sizes stay as they are.
        <AbsoluteFill
          style={{
            boxSizing: 'border-box',
            border: `${(params.frame.width * unit).toFixed(1)}px solid ${params.frame.color}`,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
