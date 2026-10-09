// Document model. Coordinates are PDF points, origin at the page's top-left,
// measured on the page before any rotation is applied.

export type FontFamily = 'helvetica' | 'times' | 'courier';
export type Align = 'left' | 'center' | 'right';

export interface Source {
  id: string;
  name: string;
  bytes: Uint8Array;
}

export interface PageRef {
  id: string;
  /** Source page, or null for a blank page. */
  src: { sourceId: string; index: number } | null;
  /** Unrotated page size in points. */
  width: number;
  height: number;
  /** Clockwise rotation in degrees: 0, 90, 180 or 270. Includes the source's own /Rotate. */
  rotation: number;
}

interface Base {
  id: string;
  pageId: string;
  opacity: number;
}

export interface TextObj extends Base {
  type: 'text';
  x: number;
  y: number;
  text: string;
  font: FontFamily;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  align: Align;
  lineHeight: number;
  /** Google Fonts family. When set it is used instead of `font`, which stays as the generic fallback. */
  family?: string;
  /** Weight for `family`, 100 to 900. */
  weight?: number;
  /** Key of the original text line this replaces, set by the edit-text tool. */
  origin?: string;
  /** The original line this replaces: its box and baseline in points, its font guess, and the white-out covering it. */
  source?: {
    x: number;
    y: number;
    w: number;
    h: number;
    base: number;
    size: number;
    font: FontFamily;
    bold: boolean;
    italic: boolean;
    /** The Google Fonts match for the original font, if any. */
    family?: string;
    weight?: number;
    coverId: string;
  };
}

export interface BoxObj extends Base {
  type: 'rect' | 'ellipse' | 'highlight' | 'whiteout';
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
}

export interface LineObj extends Base {
  type: 'line' | 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
  dashed: boolean;
}

export interface InkObj extends Base {
  type: 'ink';
  /** Flat list of points [x0, y0, x1, y1, ...]. */
  points: number[];
  stroke: string;
  strokeWidth: number;
}

export interface ImageObj extends Base {
  type: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  /** PNG or JPEG data URL. */
  src: string;
  signature?: boolean;
}

export type EditObj = TextObj | BoxObj | LineObj | InkObj | ImageObj;
export type ObjType = EditObj['type'];

export interface DocState {
  pages: PageRef[];
  objects: EditObj[];
}

export type Tool =
  | 'select'
  | 'text'
  | 'edit-text'
  | 'image'
  | 'signature'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'ink'
  | 'highlight'
  | 'whiteout';
