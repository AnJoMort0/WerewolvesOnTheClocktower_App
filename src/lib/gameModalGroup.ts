import { createContext } from "react";

/** Related panels share one modal focus boundary and keep their own controls. */
export const GameModalGroupContext = createContext<{ actorLabel?: string; interactionId: string } | null>(null);
