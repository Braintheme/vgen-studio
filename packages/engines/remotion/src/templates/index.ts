// React-side registry of this engine's templates: definition + composition component.
// Used by the Studio/bundle root and by the browser player adapter.
import type { BaseProps, TemplateDefinition } from '@vgen/shared';
import type React from 'react';
import type { RemotionTemplateProps } from '../core/composition.js';
import { BeforeAfterCard } from './before-after-card/BeforeAfterCard.js';
import { beforeAfterCardTemplate } from './before-after-card/manifest.js';
import { BeforeAfterCarousel } from './before-after-carousel/BeforeAfterCarousel.js';
import { beforeAfterCarouselTemplate } from './before-after-carousel/manifest.js';
import { BeforeAfter } from './before-after/BeforeAfter.js';
import { MarketingReel } from './marketing-reel/MarketingReel.js';
import { marketingReelTemplate } from './marketing-reel/manifest.js';
import { MarketingSlides } from './marketing-slides/MarketingSlides.js';
import { marketingSlidesTemplate } from './marketing-slides/manifest.js';
import { PaletteGrade } from './palette-grade/PaletteGrade.js';
import { photoNestZoomableTemplate } from './photo-nest-zoomable/manifest.js';
import { PhotoNestZoomable } from './photo-nest-zoomable/PhotoNestZoomable.js';
import { photoPairCrossTemplate } from './photo-pair-cross/manifest.js';
import { PhotoPairCross } from './photo-pair-cross/PhotoPairCross.js';
import { paletteGradeTemplate } from './palette-grade/manifest.js';
import { beforeAfterTemplate } from './before-after/manifest.js';
import { presetFlipTemplate } from './preset-flip/manifest.js';
import { PresetFlip } from './preset-flip/PresetFlip.js';
import { PresetReel } from './preset-reel/PresetReel.js';
import { presetReelTemplate } from './preset-reel/manifest.js';

export interface RemotionTemplateEntry {
  readonly template: TemplateDefinition;
  readonly component: React.FC<RemotionTemplateProps>;
}

/**
 * Pairs a template with its composition. The component receives props that its own
 * template schema validated, so widening its props type to BaseProps here is safe.
 */
const entry = <P extends BaseProps>(
  template: TemplateDefinition<P>,
  component: React.FC<RemotionTemplateProps<P>>,
): RemotionTemplateEntry => ({
  template: template,
  component: component as unknown as React.FC<RemotionTemplateProps>,
});

export const REMOTION_TEMPLATES: readonly RemotionTemplateEntry[] = [
  entry(beforeAfterTemplate, BeforeAfter),
  entry(beforeAfterCardTemplate, BeforeAfterCard),
  entry(presetReelTemplate, PresetReel),
  entry(paletteGradeTemplate, PaletteGrade),
  entry(presetFlipTemplate, PresetFlip),
  entry(beforeAfterCarouselTemplate, BeforeAfterCarousel),
  entry(photoPairCrossTemplate, PhotoPairCross),
  entry(photoNestZoomableTemplate, PhotoNestZoomable),
  entry(marketingReelTemplate, MarketingReel),
  entry(marketingSlidesTemplate, MarketingSlides),
];

export const findRemotionTemplate = (templateId: string): RemotionTemplateEntry | undefined =>
  REMOTION_TEMPLATES.find((candidate) => candidate.template.id === templateId);
