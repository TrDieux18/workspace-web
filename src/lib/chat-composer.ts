export type ComposerTriggerKind = "@" | "/";

export interface ComposerTrigger {
  kind: ComposerTriggerKind;
  query: string;
  startIndex: number;
  endIndex: number;
}

/** Lowercases text and strips Vietnamese/Latin diacritics for fuzzy matching. */
export function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

/**
 * Detects an active `@mention` or `/task` autocomplete trigger immediately before `cursorPos`.
 * Ignores `/` tokens embedded inside words or URLs such as `https://...`.
 */
export function detectComposerTrigger(
  text: string,
  cursorPos: number
): ComposerTrigger | null {
  const safeCursor = Math.max(0, Math.min(cursorPos, text.length));
  const beforeCursor = text.slice(0, safeCursor);

  const mentionMatch = beforeCursor.match(
    /(^|\s)@([a-zA-Z0-9._\u00C0-\u024F\u1E00-\u1EFF-]*)$/
  );
  if (mentionMatch) {
    const startIndex = beforeCursor.length - mentionMatch[2].length - 1;
    return {
      kind: "@",
      query: mentionMatch[2],
      startIndex,
      endIndex: safeCursor,
    };
  }

  const taskMatch = beforeCursor.match(/(^|\s)\/([^\n/]*)$/);
  if (taskMatch) {
    const startIndex = beforeCursor.length - taskMatch[2].length - 1;
    return {
      kind: "/",
      query: taskMatch[2],
      startIndex,
      endIndex: safeCursor,
    };
  }

  return null;
}

/** Replaces the active `@...` or `/...` range with `insertion` and computes the next cursor offset. */
export function replaceComposerTrigger(
  text: string,
  trigger: Pick<ComposerTrigger, "startIndex" | "endIndex">,
  insertion: string
): { nextText: string; nextCursor: number } {
  const before = text.slice(0, trigger.startIndex);
  const after = text.slice(trigger.endIndex);
  const nextText = `${before}${insertion}${after}`;
  return {
    nextText,
    nextCursor: before.length + insertion.length,
  };
}
