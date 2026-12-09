import { describe, expect, it } from "vitest";
import {
  detectComposerTrigger,
  normalizeSearchText,
  replaceComposerTrigger,
} from "./chat-composer";

describe("chat-composer utilities", () => {
  it("normalizes Vietnamese diacritics for fuzzy @ and / search", () => {
    expect(normalizeSearchText("Nguyễn Văn Ân")).toBe("nguyen van an");
    expect(normalizeSearchText("Đề thi giữa kỳ")).toBe("de thi giua ky");
  });

  it("detects @ mention triggers at start and mid-sentence", () => {
    expect(detectComposerTrigger("@minh", 5)).toEqual({
      kind: "@",
      query: "minh",
      startIndex: 0,
      endIndex: 5,
    });

    const msg = "Nhờ @nguyenvana kiểm tra";
    expect(detectComposerTrigger(msg, 15)).toEqual({
      kind: "@",
      query: "nguyenvana",
      startIndex: 4,
      endIndex: 15,
    });

    // Email-like token without whitespace before @ is NOT a trigger
    expect(detectComposerTrigger("user@ptit.edu.vn", 16)).toBeNull();
  });

  it("detects / task triggers including spaces while ignoring URLs", () => {
    expect(detectComposerTrigger("/", 1)).toEqual({
      kind: "/",
      query: "",
      startIndex: 0,
      endIndex: 1,
    });

    expect(detectComposerTrigger("Xem giúp /de thi", 16)).toEqual({
      kind: "/",
      query: "de thi",
      startIndex: 9,
      endIndex: 16,
    });

    expect(detectComposerTrigger("https://ptit.edu.vn/docs", 24)).toBeNull();
  });

  it("replaces active trigger cleanly and returns exact cursor offset", () => {
    const text = "Chào @an nhé";
    const trigger = detectComposerTrigger(text, 8)!;
    const res = replaceComposerTrigger(text, trigger, "@an.nguyen ");
    expect(res).toEqual({
      nextText: "Chào @an.nguyen  nhé",
      nextCursor: 16,
    });
  });
});
