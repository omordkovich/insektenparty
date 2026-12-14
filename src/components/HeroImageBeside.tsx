"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// How far the picture reaches up into the header area (px, md and up).
const OVERLAP = 170;
// How far it reaches down: the gap to the next section (space-y-8 in
// LandingContent) - it ends at that card's top edge, never over it.
const OVERLAP_BELOW = 32;

type HeroImageBesideProps = {
  src: string;
  /** Intrinsic size of the picture (for its aspect ratio). */
  width: number;
  height: number;
  children: ReactNode;
};

// A picture to the right of the start page's intro. From md the text has a
// fixed share of the row (so its height doesn't depend on the picture), the
// picture fills the rest: bottom-aligned with the buttons, as tall as the
// text plus both overlaps - it reaches up into the header area (the header
// is positioned, so logo and buttons stay above it and clickable) and down
// to the next section. CSS can't derive the picture's size from the text's
// height, so the text block is measured.
// Phones: below the buttons instead, as wide as the column.
export function HeroImageBeside({ src, width, height, children }: HeroImageBesideProps) {
  const textRef = useRef<HTMLDivElement>(null);
  const [textHeight, setTextHeight] = useState(0);

  // Layout effect: measured once before the first paint (no pop-in), then
  // kept up to date by the observer.
  useLayoutEffect(() => {
    const element = textRef.current;
    if (!element) return;
    setTextHeight(element.getBoundingClientRect().height);
    const observer = new ResizeObserver(([entry]) => setTextHeight(entry.contentRect.height));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const style = {
    "--hero-height": `${textHeight + OVERLAP + OVERLAP_BELOW}px`,
    "--hero-overlap": `-${OVERLAP}px`,
    "--hero-overlap-below": `-${OVERLAP_BELOW}px`,
  } as CSSProperties;

  return (
    <div className="md:flex md:items-end md:gap-3 lg:-mx-24 xl:-mr-56 xl:-ml-32">
      <div ref={textRef} className="min-w-0 md:w-[58%] md:shrink-0">
        {children}
      </div>
      <Image
        src={src}
        alt=""
        width={width}
        height={height}
        preload
        sizes="(min-width: 768px) 460px, 100vw"
        style={style}
        className={`pointer-events-none mx-auto mt-6 block h-auto w-full select-none md:mx-0 md:mt-(--hero-overlap) md:mb-(--hero-overlap-below) md:h-(--hero-height) md:w-full md:max-w-none md:min-w-0 md:flex-1 md:object-contain md:object-left-bottom ${textHeight ? "" : "md:hidden"}`}
      />
    </div>
  );
}
