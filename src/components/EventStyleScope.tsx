"use client";

import { createContext, useContext, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

// True inside an event page's [data-event-style] wrapper: the host's
// "Schriften & Farben" (lib/event-style.ts) apply to the page itself only,
// so Modal portals its dialogs out of it (to [data-theme-root], which keeps
// the design's own fonts, sizes and colors).
const InsideEventStyleContext = createContext(false);

type EventStyleScopeProps = {
  className: string;
  style: CSSProperties;
  /** data-heading-bold etc. (styleToDataAttrs) */
  dataAttrs?: Record<string, string>;
  children: ReactNode;
};

export function EventStyleScope({ className, style, dataAttrs, children }: EventStyleScopeProps) {
  return (
    <InsideEventStyleContext.Provider value={true}>
      <div data-event-style {...dataAttrs} className={className} style={style}>
        {children}
      </div>
    </InsideEventStyleContext.Provider>
  );
}

const subscribeNever = () => () => {};

// Whether a dialog should leave the page's style: inside the wrapper and on
// the client (during server rendering and hydration it stays in place).
export function useEscapesEventStyle(): boolean {
  const inside = useContext(InsideEventStyleContext);
  const onClient = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  return inside && onClient;
}
