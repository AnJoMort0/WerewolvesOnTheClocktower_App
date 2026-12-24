import { useRef, useState, type SetStateAction } from "react";

const EMPTY_SELECTION: { selectedId: string | null; selectedIds: string[] } = {
  selectedId: null,
  selectedIds: [],
};

export function usePhoneSelection(sessionId: string) {
  const read = () => {
    try {
      const value: unknown = JSON.parse(sessionStorage.getItem(`wotct_phone_selection_${sessionId}`) ?? "null");
      if (value && typeof value === "object" && "version" in value && value.version === 1
        && "selectedId" in value && (value.selectedId === null || typeof value.selectedId === "string" && value.selectedId.length <= 300)
        && "selectedIds" in value && Array.isArray(value.selectedIds) && value.selectedIds.length <= 200
        && value.selectedIds.every(id => typeof id === "string" && id.length <= 300)) {
        return { sessionId, selectedId: value.selectedId, selectedIds: value.selectedIds as string[] };
      }
    } catch { /* Local drafts remain usable when storage is unavailable. */ }
    return { sessionId, ...EMPTY_SELECTION };
  };
  const [draft, setDraft] = useState(read);
  const current = draft.sessionId === sessionId ? draft : read();
  const latest = useRef(current);
  latest.current = current;
  const write = (next: typeof current) => {
    latest.current = next;
    setDraft(next);
    try { sessionStorage.setItem(`wotct_phone_selection_${sessionId}`, JSON.stringify({ version: 1, selectedId: next.selectedId, selectedIds: next.selectedIds })); }
    catch { /* The current form still retains its selection. */ }
  };

  const setSelectedId = (selectedId: string | null) => {
    write({ ...latest.current, selectedId });
  };
  const setSelectedIds = (update: SetStateAction<string[]>) => {
    const selection = latest.current;
    write({ ...selection, selectedIds: typeof update === "function" ? update(selection.selectedIds) : update });
  };

  return { selectedId: current.selectedId, selectedIds: current.selectedIds, setSelectedId, setSelectedIds };
}
