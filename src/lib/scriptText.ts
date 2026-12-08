/** Render script text with character names wrapped in blue spans. */
export function parseScriptText(text: string): { segments: Array<{ text: string; isRole: boolean }> } {
  const segments: Array<{ text: string; isRole: boolean }> = [];
  const regex = /\{([^}]+)\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), isRole: false });
    }
    segments.push({ text: match[1], isRole: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), isRole: false });
  }

  return { segments };
}

