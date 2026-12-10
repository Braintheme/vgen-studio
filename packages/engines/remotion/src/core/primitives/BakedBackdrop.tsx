import type React from 'react';
import { AbsoluteFill, Img } from 'remotion';
import { useBlurredPhoto } from '../blurred-photo/useBlurredPhoto.js';
import { BlurredBackdrop, type BlurredBackdropProps } from './BlurredBackdrop.js';

/**
 * `BlurredBackdrop` for photos that stay on screen for many frames: the blur is computed once per
 * photo instead of in every frame (several times faster to render, the same look).
 */
export const BakedBackdrop: React.FC<BlurredBackdropProps> = (props) => {
  const { src, blur = 60, zoom = 1, brightness = 0.75, saturation = 1.1 } = props;
  const baked = useBlurredPhoto(src, { blur, brightness, saturation });
  // Preview: the live filter until the picture is ready (renders wait for it).
  if (baked === null) return <BlurredBackdrop {...props} />;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img
        src={baked}
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          // The same extra scale as the live version: it hides the blur's transparent fringe.
          transform: `scale(${(1.12 * zoom).toFixed(4)})`,
          transformOrigin: '50% 50%',
        }}
      />
    </AbsoluteFill>
  );
};
