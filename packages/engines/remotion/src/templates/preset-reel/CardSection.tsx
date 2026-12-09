import type React from 'react';
import { EditTarget } from '../../core/edit-target/EditTarget.js';
import { CtaTitle, ctaBlockHeight } from '../../core/cta/CtaTitle.js';
import { fontFamily, fontWidthFactor } from '../../core/fonts.js';
import type { FontId } from '@vgen/shared';
import { computeLayout, type Layout } from '../../core/layout.js';
import { clamp01, ease, mix, progress } from '../../core/motion.js';
import type { PhotoAdjustments } from '../../core/photo-adjust/schema.js';
import { useAdjustedPhoto } from '../../core/photo-adjust/useAdjustedPhoto.js';
import { placeAt } from '../../core/placement.js';
import { BlurredBackdrop } from '../../core/primitives/BlurredBackdrop.js';
import { InstantCard, instantCardGeometry } from '../../core/primitives/InstantCard.js';
import type { Camera } from '../../core/primitives/camera.js';
import { PhotoPlane } from '../../core/primitives/PhotoPlane.js';
import { REVEAL_EFFECTS, type RevealEffectId } from '../../core/reveals/registry.js';
import { SceneRenderer } from '../../core/scene/SceneRenderer.js';
import { CardCaption, captionDepth } from './CardCaption.js';
import type { PresetReelProps } from './manifest.js';
import { cardItemAt, TIMING, type ReelTimeline } from './timeline.js';

/** Card width relative to the frame width at most (references/2: 880 px of 1080). */
const CARD_MAX_WIDTH = 0.815;
const CARD_COLOR = '#f7f7f5';
/** Call to action (references/7): gap under the card, question size, gap under the question (1080 px). */
const CTA_GAP_PX = 44;
const QUESTION_PX = 34;
const QUESTION_GAP_PX = 18;
/** Space between the question's lines, as a share of its font size. */
const QUESTION_LINE_GAP = 0.2;

/** The question's lines as typed, spaces collapsed, blank lines dropped. */
export const questionLines = (question: string | null): string[] =>
  (question ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
/** Letter spacing of the question, em. */
const QUESTION_TRACKING = 0.08;
/** Capitals in a heavy weight run wider than the mixed-case estimate of `fontWidthFactor`. */
const QUESTION_CAPS_WIDTH = 1.25;
/** The plate's side padding (both sides), as a share of the font size. */
const QUESTION_PAD_X = 1.5;
/** The smallest card, share of the frame width: with no room left the call to action overlaps it. */
const CARD_MIN_WIDTH = 0.25;

/**
 * The question's font size: `max`, or smaller so the longest line and the plate fit into
 * `maxWidth` (an estimate from the font's average glyph width; no DOM measuring).
 */
export const questionFontSize = (
  lines: readonly string[],
  font: FontId,
  maxWidth: number,
  max: number,
): number => {
  const longest = lines.reduce((length, line) => Math.max(length, line.length), 1);
  const perEm = longest * (fontWidthFactor(font) * QUESTION_CAPS_WIDTH + QUESTION_TRACKING) + QUESTION_PAD_X;
  return Math.min(max, maxWidth / perEm);
};

/** The call to action comes in over this long, seconds. */
const CTA_IN_SEC = 0.3;

/** What the card shows: a before/after pair, or one edited photo (`before` = `after`). */
export interface CardPhotos {
  readonly before: string;
  readonly after: string;
}

export interface CardSectionProps {
  readonly frame: number;
  readonly fps: number;
  readonly layout: Layout;
  readonly props: PresetReelProps;
  /** One entry per card item (`timeline.items`), in order. */
  readonly photos: readonly CardPhotos[];
  /** Adjust the photos here (pairs from a list); `null`: they come adjusted (one pair) or finished. */
  readonly adjust: PresetReelProps['params']['adjust'] | null;
  readonly timeline: ReelTimeline;
}

/**
 * The before/after inside an instant-photo card, over a blurred, dimmed copy of the photo; or
 * several pairs / edited photos in turn. An optional call to action sits under the card.
 */
export const CardSection: React.FC<CardSectionProps> = ({
  frame,
  fps,
  layout,
  props,
  photos,
  adjust,
  timeline,
}) => {
  const { params, texts, style } = props;
  const text = (field: { enabled: boolean; value: string }): string | null =>
    field.enabled && field.value.trim() ? field.value : null;
  const caption = {
    title: text(texts.cardTitle),
    lens: text(texts.cardLens),
    exposure: text(texts.cardExposure),
    footer: text(texts.cardFooter),
  };

  // The call to action under the card (off by default: the card keeps its place).
  const cta = params.cta
    ? { question: text(texts.ctaQuestion), lead: text(texts.ctaLead), word: text(texts.ctaWord) }
    : null;
  const question = questionLines(cta?.question ?? null);
  const questionSize = questionFontSize(
    question,
    style.fonts.heading,
    layout.width - layout.safe.left - layout.safe.right,
    QUESTION_PX * layout.unit * params.ctaSize,
  );
  // Lines at line height 1 with a small gap between them, plus the plate's padding.
  const questionHeight =
    question.length > 0
      ? questionSize * (question.length * (1 + QUESTION_LINE_GAP) - QUESTION_LINE_GAP + 0.9)
      : 0;
  const wordsHeight = cta ? ctaBlockHeight(layout, cta.lead, cta.word, params.ctaSize) : 0;
  const ctaHeight =
    questionHeight +
    (questionHeight > 0 && wordsHeight > 0 ? QUESTION_GAP_PX * layout.unit : 0) +
    wordsHeight;
  const ctaGap = ctaHeight > 0 ? CTA_GAP_PX * layout.unit : 0;

  // The card fits between the top safe area and most of the bottom one (as in the reference);
  // a call to action takes its room under it.
  const depth = captionDepth(
    {
      title: caption.title !== null,
      specs: caption.lens !== null || caption.exposure !== null,
      footer: caption.footer !== null,
    },
    params.cardBorder,
  );
  const ratio = instantCardGeometry(1, depth, params.cardBorder).height;
  const top = layout.safe.top;
  const bottom = layout.height - layout.safe.bottom * (ctaHeight > 0 ? 1 : 0.6);
  const width = Math.max(
    layout.width * CARD_MIN_WIDTH,
    Math.min(layout.width * CARD_MAX_WIDTH * params.cardSize, (bottom - top - ctaGap - ctaHeight) / ratio),
  );
  const card = instantCardGeometry(width, depth, params.cardBorder);
  const x = (layout.width - card.width) / 2;
  const y = (top + bottom) / 2 - (card.height + ctaGap + ctaHeight) / 2;

  const local = (absolute: number): number => absolute - timeline.card.from;
  const index = cardItemAt(timeline.card.from + frame, timeline);
  const item = timeline.items[index];
  const itemFrom = item ? local(item.from) : 0;
  const revealFrom = item?.reveal === null || item === undefined ? null : local(item.reveal);
  // Photos change by the chosen transition (all but the first); pairs cut.
  const change =
    revealFrom === null && index > 0 && timeline.photoFadeFrames > 0
      ? clamp01((frame - itemFrom) / timeline.photoFadeFrames)
      : 1;
  const outgoing = change < 1 ? photos[index - 1] : undefined;
  // A crossfade dissolves the whole item over the previous one; a wipe reveals it inside the card.
  const crossfading = params.photoTransition === 'crossfade';
  const fadeIn = crossfading ? change : 1;
  const previous = crossfading ? outgoing : undefined;
  const wiped = crossfading ? undefined : outgoing;
  const shown = photos[index] ?? photos[0];
  const current = shown && wiped ? { before: wiped.after, after: shown.after } : shown;
  const revealProgress =
    revealFrom === null
      ? change
      : timeline.reveal.duration > 0
        ? progress(frame, revealFrom, timeline.reveal.duration)
        : Number(frame >= revealFrom);

  // Each photo settles from its own start: the one fading out keeps its own motion (no jump).
  const settleCamera = (from: number): Camera => ({
    scale: mix(
      1 + params.cardZoom / 100,
      1,
      progress(frame - from, 0, Math.round(TIMING.cardSettle * fps), ease.outCubic),
    ),
    x: 0,
    y: 0,
    rotate: 0,
  });
  const camera = settleCamera(itemFrom);
  const previousItem = timeline.items[index - 1];
  const previousCamera = settleCamera(previousItem ? local(previousItem.from) : itemFrom);
  // In with the finale, held to the end (references/7).
  const ctaEnter = frame / Math.max(1, Math.round(CTA_IN_SEC * fps));

  return (
    <>
      {current ? (
        <EditTarget section="card">
          <CardItem
            key={index}
            photos={current}
            adjust={adjust}
            props={props}
            layout={layout}
            revealProgress={revealProgress}
            card={card}
            x={x}
            y={y}
            effect={revealFrom === null ? params.photoTransition : params.revealEffect}
            camera={camera}
            beforeCamera={wiped ? previousCamera : camera}
            previousCamera={previousCamera}
            caption={caption}
            previous={previous}
            fadeIn={fadeIn}
          />
        </EditTarget>
      ) : null}
      {cta ? (
        <EditTarget section="cta">
          {question.length > 0 ? (
            <div
              style={{
                ...placeAt(layout.width / 2, y + card.height + ctaGap, { transform: 'translateX(-50%)' }),
                opacity: clamp01(ctaEnter),
                fontFamily: fontFamily(style.fonts.heading),
                fontWeight: 800,
                fontSize: questionSize,
                lineHeight: 1,
                letterSpacing: `${String(QUESTION_TRACKING)}em`,
                whiteSpace: 'nowrap',
                color: style.colors.text,
                backgroundColor: params.ctaPlate,
                padding: `${String(0.45 * questionSize)}px ${String((QUESTION_PAD_X / 2) * questionSize)}px`,
                borderRadius: 0.2 * questionSize,
                ...(question.length > 1
                  ? {
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: QUESTION_LINE_GAP * questionSize,
                    }
                  : {}),
              }}
            >
              {question.length > 1
                ? question.map((line, index) => <div key={index}>{line}</div>)
                : question[0]}
            </div>
          ) : null}
          <CtaTitle
            layout={layout}
            lead={cta.lead}
            word={cta.word}
            enter={ctaEnter}
            params={params}
            top={
              y +
              card.height +
              ctaGap +
              questionHeight +
              (questionHeight > 0 ? QUESTION_GAP_PX * layout.unit : 0)
            }
          />
        </EditTarget>
      ) : null}
    </>
  );
};

interface CardItemProps {
  readonly photos: CardPhotos;
  readonly adjust: PresetReelProps['params']['adjust'] | null;
  readonly props: PresetReelProps;
  readonly layout: Layout;
  readonly revealProgress: number;
  readonly card: ReturnType<typeof instantCardGeometry>;
  readonly x: number;
  readonly y: number;
  /** The change from `photos.before` to `photos.after`. */
  readonly effect: RevealEffectId;
  readonly camera: Camera;
  /** The before photo's camera: its own when it is the previous photo being wiped away. */
  readonly beforeCamera: Camera;
  /** The camera of `previous` (it settles from its own start). */
  readonly previousCamera: Camera;
  readonly caption: {
    readonly title: string | null;
    readonly lens: string | null;
    readonly exposure: string | null;
    readonly footer: string | null;
  };
  /** The photo fading out under this one (photos only). */
  readonly previous: CardPhotos | undefined;
  /** 0..1 opacity of this item over `previous`. */
  readonly fadeIn: number;
}

/** One item of the card: its backdrop, the card and the photo (a reveal for a pair). */
const CardItem: React.FC<CardItemProps> = ({
  photos,
  adjust,
  props,
  layout,
  revealProgress,
  card,
  x,
  y,
  effect,
  camera,
  beforeCamera,
  previousCamera,
  caption,
  previous,
  fadeIn,
}) => {
  const { params, style } = props;
  const before = useAdjusted(photos.before, adjust?.before ?? null);
  const after = useAdjusted(photos.after, adjust?.after ?? null);
  // The photo fading out keeps its adjustments (photos are edited photos: the after ones).
  const previousAfter = useAdjusted(previous?.after ?? photos.after, adjust?.after ?? null);
  const single = photos.before === photos.after;
  const windowLayout = computeLayout(card.window.width, card.window.height);
  const nodes = REVEAL_EFFECTS.get(effect).render({
    progress: single ? 1 : revealProgress,
    layout: windowLayout,
    accent: style.colors.accent,
    beforeLabel: null,
    afterLabel: null,
    seed: props.seed,
    direction: params.slideDirection,
  });
  const afterBackdrop = single ? 1 : ease.inOutSine(revealProgress);
  const brightness = 1 - params.backdropDim;
  const photo = (src: string, at: Camera = camera): React.ReactNode => <PhotoPlane src={src} camera={at} />;

  return (
    <>
      {previous ? (
        <BlurredBackdrop src={previousAfter} brightness={brightness} saturation={0.9} zoom={1.05} />
      ) : null}
      <div style={{ position: 'absolute', inset: 0, opacity: fadeIn }}>
        <BlurredBackdrop src={before} brightness={brightness} saturation={0.9} zoom={1.05} />
        {afterBackdrop > 0 ? (
          <div style={{ position: 'absolute', inset: 0, opacity: afterBackdrop }}>
            <BlurredBackdrop src={after} brightness={brightness} saturation={0.9} zoom={1.05} />
          </div>
        ) : null}
      </div>
      <EditTarget section="card" field="params.cardSize">
        <div style={{ ...placeAt(x, y), width: card.width, height: card.height }}>
          <InstantCard
            geometry={card}
            color={CARD_COLOR}
            radius={style.radius * layout.unit * params.cardCorners}
            border={params.cardBorder}
            shadow={70 * layout.unit}
            caption={
              <CardCaption
                cardWidth={card.width}
                fontFamily={fontFamily(style.fonts.body)}
                title={caption.title}
                lens={caption.lens}
                exposure={caption.exposure}
                footer={caption.footer}
              />
            }
          >
            {previous ? photo(previousAfter, previousCamera) : null}
            <div style={{ position: 'absolute', inset: 0, opacity: fadeIn }}>
              <SceneRenderer
                nodes={nodes}
                renderBefore={() => photo(before, beforeCamera)}
                renderAfter={() => photo(after)}
                layout={windowLayout}
                labelFont={fontFamily(style.fonts.heading)}
                accent={style.colors.accent}
                textColor={style.colors.text}
                radius={style.radius}
              />
            </div>
          </InstantCard>
        </div>
      </EditTarget>
    </>
  );
};

/** A photo with the template's adjustments, or as it is (`null`). Always calls the hook. */
const useAdjusted = (src: string, value: PhotoAdjustments | null): string => {
  const adjusted = useAdjustedPhoto(src, value ?? NEUTRAL);
  return value === null ? src : adjusted;
};

const NEUTRAL = {
  look: 'none',
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  clarity: 0,
  temperature: 0,
  tint: 0,
  saturation: 0,
  vibrance: 0,
} as const satisfies PhotoAdjustments;
