import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Columns2,
  Rows2,
} from '@lucide/vue';
import type { Component } from 'vue';

/** Generic option icon ids (field metadata `optionIcons`) -> icons of the admin's icon set. */
export const OPTION_ICONS: Readonly<Record<string, Component>> = {
  'layout-rows': Rows2,
  'layout-columns': Columns2,
  'align-top': AlignVerticalJustifyStart,
  'align-middle': AlignVerticalJustifyCenter,
  'align-bottom': AlignVerticalJustifyEnd,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  'arrow-down': ArrowDown,
};

/** Control points of a curve icon id (`curve:x1,y1,x2,y2`, see the engine's easing presets). */
export type CurvePoints = readonly [number, number, number, number];

export const curvePoints = (id: string | null): CurvePoints | null => {
  if (!id?.startsWith('curve:')) return null;
  const values = id.slice('curve:'.length).split(',').map(Number);
  const [x1, y1, x2, y2] = values;
  if (values.length !== 4 || x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined)
    return null;
  return values.every(Number.isFinite) ? [x1, y1, x2, y2] : null;
};
