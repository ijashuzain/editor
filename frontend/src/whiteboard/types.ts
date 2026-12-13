// The whiteboard's data model. A board is a flat list of elements drawn in order
// (later elements on top) plus the images they use. Everything is plain JSON so a
// board can be saved on the device, undone, copied and exported as a file.

/** 'ink' is the theme's text colour: dark on a light board, light on a dark one. */
export type Color = string;
export const INK = 'ink';

interface Common {
  id: string;
  color: Color;
}

export interface ShapeEl extends Common {
  type: 'rect' | 'ellipse';
  x: number;
  y: number;
  w: number;
  h: number;
  /** 'none' or a colour. */
  fill: Color;
  size: number;
  dash?: boolean;
}

export interface LineEl extends Common {
  type: 'line' | 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  size: number;
  dash?: boolean;
  /** Elements the ends are attached to; attached ends follow them when they move. */
  from?: string;
  to?: string;
}

export interface PenEl extends Common {
  type: 'pen';
  /** x, y, pressure triples in board coordinates. */
  points: number[];
  size: number;
  /** Drawn with a real pen that reports pressure. */
  pressure?: boolean;
  /** Highlighter: flat and see-through. */
  highlight?: boolean;
}

export interface TextEl extends Common {
  type: 'text';
  x: number;
  y: number;
  /** Measured size of the text, kept so the board can be laid out without measuring. */
  w: number;
  h: number;
  text: string;
  fontSize: number;
}

export interface StickyEl extends Common {
  type: 'sticky';
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  fill: Color;
}

export interface ImageEl extends Common {
  type: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Key into the board's files. */
  file: string;
}

export type El = ShapeEl | LineEl | PenEl | TextEl | StickyEl | ImageEl;
export type ElType = El['type'];

export interface View {
  /** Screen position of the board's origin, in CSS pixels. */
  x: number;
  y: number;
  zoom: number;
}

export interface Board {
  id: string;
  name: string;
  elements: El[];
  /** Image data URLs by key. */
  files: Record<string, string>;
  view: View;
  createdAt: number;
  updatedAt: number;
}

export interface BoardMeta {
  id: string;
  name: string;
  updatedAt: number;
  /** Small SVG preview, images left out. */
  thumb?: string;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ---------- styles offered in the toolbar ---------- */

export const PALETTE: Color[] = [INK, '#e03e3e', '#d9730d', '#dfab01', '#0f7b6c', '#2383e2', '#9065b0', '#ad1a72', '#9b9a97'];
export const FILLS: Color[] = ['none', '#ffffff', '#fbe4e4', '#fbecdd', '#fbf3db', '#ddedea', '#ddebf1', '#eae4f2', '#ebeced'];
export const STICKY_FILLS: Color[] = ['#fff3a3', '#ffd8a8', '#c3f0c8', '#c5e3ff', '#f3d1f4', '#e9ecef'];
export const MARKERS: Color[] = ['#ffe066', '#8ce99a', '#74c0fc', '#faa2c1', '#ffa94d'];
export const STROKE_SIZES = [2, 4, 8];
export const PEN_SIZES = [3, 6, 12];
export const MARKER_SIZES = [12, 20, 32];
export const FONT_SIZES = [16, 24, 36, 56];
export const FONT = "ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
export const LINE_HEIGHT = 1.25;
export const STICKY_PAD = 14;
export const STICKY_TEXT = '#1f1f1f';
