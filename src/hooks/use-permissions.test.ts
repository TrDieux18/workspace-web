import { describe, expect, it } from "vitest";
import {
  canManageUser,
  getCreatableRoles,
  getEditableRoles,
} from "./use-permissions";

describe("use-permissions role helpers", () => {
  it("prevents CNBM from managing SUPERADMIN or peer CNBM, and restricts promotion", () => {
    expect(canManageUser("CNBM", "GV", "c1", "g1", "edit")).toBe(true);
    expect(canManageUser("CNBM", "TM", "c1", "t1", "delete")).toBe(true);
    expect(canManageUser("CNBM", "CNBM", "c1", "c2", "edit")).toBe(false);
    expect(canManageUser("CNBM", "SUPERADMIN", "c1", "s1", "view")).toBe(false);

    expect(getCreatableRoles("CNBM")).toEqual(["TM", "GV"]);
    expect(getEditableRoles("CNBM", "GV", false)).toEqual(["TM", "GV"]);
    expect(getEditableRoles("CNBM", "CNBM", false)).toEqual([]);
  });

  it("restricts TM and GV to self-view/edit only", () => {
    expect(canManageUser("GV", "GV", "g1", "g1", "edit")).toBe(true);
    expect(canManageUser("GV", "GV", "g1", "g2", "view")).toBe(false);
    expect(getCreatableRoles("GV")).toEqual([]);
    expect(getCreatableRoles("TM")).toEqual([]);
  });
});
