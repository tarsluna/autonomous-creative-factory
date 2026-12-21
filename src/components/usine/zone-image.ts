import type { Masque } from "@/lib/usine/edition-types";

export type Point = [number, number];
export type Dessin = { outil: "rectangle" | "pinceau"; points: Point[]; rayon: number };
export const VIDE: Masque = { type: "masque", rectangles: [], traits: [] };

const borne = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100000) / 100000;
export function relatif(x: number, y: number, cadre: Pick<DOMRect, "left" | "top" | "width" | "height">): Point {
  return [borne((x - cadre.left) / cadre.width), borne((y - cadre.top) / cadre.height)];
}

export function tracer(masque: Masque, dessin: Dessin): Masque {
  const { points, rayon, outil } = dessin;
  const [x, y] = points[0];
  const [u, v] = points[points.length - 1];
  if (outil === "rectangle") {
    const rect = { x: Math.min(x, u), y: Math.min(y, v), l: Math.abs(x - u), h: Math.abs(y - v) };
    return rect.l && rect.h ? { ...masque, rectangles: [...masque.rectangles, rect] } : masque;
  }
  return { ...masque, traits: [...masque.traits, { points, rayon }] };
}
