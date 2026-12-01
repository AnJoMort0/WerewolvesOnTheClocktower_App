import { useState, type SetStateAction } from "react";

const EMPTY_SELECTION: { selectedId: string | null; selectedIds: string[] } = {
  selectedId: null,
  selectedIds: [],
};

export function usePhoneSelection(sessionId: string) {
  const [draft, setDraft] = useState({ sessionId, ...EMPTY_SELECTION });
  const current = draft.sessionId === sessionId ? draft : EMPTY_SELECTION;

  const setSelectedId = (selectedId: string | null) => {
    setDraft((previous) => ({ ...(previous.sessionId === sessionId ? previous : EMPTY_SELECTION), sessionId, selectedId }));
  };
  const setSelectedIds = (update: SetStateAction<string[]>) => {
    setDraft((previous) => {
      const selection = previous.sessionId === sessionId ? previous : EMPTY_SELECTION;
      return { ...selection, sessionId, selectedIds: typeof update === "function" ? update(selection.selectedIds) : update };
    });
  };

  return { selectedId: current.selectedId, selectedIds: current.selectedIds, setSelectedId, setSelectedIds };
}
