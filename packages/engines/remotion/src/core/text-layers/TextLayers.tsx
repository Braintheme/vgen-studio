import {
  TEXT_BOX_ATTRIBUTE,
  TEXT_GROUP_ATTRIBUTE,
  TEXT_LAYER_ATTRIBUTE,
  type ResolvedTextLayer,
} from '@vgen/shared';
import type React from 'react';
import { AbsoluteFill } from 'remotion';
import { fontFamily, useFonts } from '../fonts.js';
import { useLayout } from '../hooks.js';
import { placeAt } from '../placement.js';
import { parseAccentText } from '../typography/accent-text.js';
import { scrimBackground, textBoxPlacement, textLayerStyles } from './markup.js';

const TextLayerView: React.FC<{ readonly layer: ResolvedTextLayer; readonly group: number }> = ({
  layer,
  group,
}) => {
  const { width, height, unit } = useLayout();
  const styles = textLayerStyles(layer.look, unit, fontFamily(layer.look.font));
  const place = textBoxPlacement(layer.position, width, height);
  return (
    <div
      {...{ [TEXT_LAYER_ATTRIBUTE]: layer.id }}
      style={{
        // Static: text never moves (it fades), so its width can be a layout value.
        ...placeAt(place.x, place.y, place.hangsAbove ? { transform: 'translateY(-100%)' } : {}),
        width: place.width,
      }}
    >
      <div style={styles.row}>
        {/* Marks for the admin's on-frame editor (`@vgen/shared` text-layers dom). */}
        <div {...{ [TEXT_BOX_ATTRIBUTE]: layer.id, [TEXT_GROUP_ATTRIBUTE]: group }} style={styles.box}>
          <span style={styles.text}>
            {parseAccentText(layer.text).map((run, index) =>
              run.accent ? (
                <span key={index} style={styles.accent}>
                  {run.text}
                </span>
              ) : (
                run.text
              ),
            )}
          </span>
        </div>
      </div>
    </div>
  );
};

export interface TextLayersProps {
  readonly layers: readonly ResolvedTextLayer[];
  /** Darkening under the text, 0..100. */
  readonly scrim: number;
  /** The scene the layers belong to, marked for the admin's on-frame editor. */
  readonly group?: number;
}

/** A scene's darkening and its text layers (layers without text are left out). */
export const TextLayers: React.FC<TextLayersProps> = ({ layers, scrim, group = 0 }) => {
  const visible = layers.filter((layer) => layer.text.trim().length > 0);
  const loaded = useFonts(visible.map((layer) => layer.look.font));
  const background = scrimBackground(scrim);
  return (
    <AbsoluteFill>
      {background ? <AbsoluteFill style={{ background }} /> : null}
      {/* Measured by the editor only once the faces are in (sizes depend on them). */}
      <AbsoluteFill style={{ visibility: loaded ? 'visible' : 'hidden' }}>
        {visible.map((layer) => (
          <TextLayerView key={layer.id} layer={layer} group={group} />
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
