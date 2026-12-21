"use client";
import { useEffect, useState, type RefObject } from "react";

/** Vrai tant que l'élément est à l'écran : un volet replié ne demande rien au serveur. */
export function useVisible(ref: RefObject<Element | null>) {
  const [visible, set] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver((x) => set(Boolean(x[0]?.isIntersecting)));
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [ref]);
  return visible;
}
