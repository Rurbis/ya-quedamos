import { describe, expect, it } from "vitest";
import { describeMember, memberActions } from "./member-actions";
import type { Member } from "./plans";

const member = (id: string, changes: Partial<Member> = {}): Member => ({
  id,
  userId: `user-${id}`,
  name: id,
  photoPath: null,
  role: "member",
  status: "active",
  position: 0,
  balanceMinor: 0,
  ...changes,
});

const ana = member("ana", { role: "admin" });
const luis = member("luis", { role: "admin" });
const sofia = member("sofia");
const juan = member("juan", { userId: null });

const planOf = (me: Member, isArchived = false) => ({
  me,
  createdBy: "user-ana",
  isArchived,
  members: [ana, luis, sofia, juan],
});

describe("memberActions", () => {
  it("lets an admin manage everybody but who created the Plan", () => {
    const plan = planOf(luis);
    expect(memberActions(plan, sofia)).toEqual(["promote", "remove"]);
    expect(memberActions(plan, juan)).toEqual(["rename", "remove"]);
    expect(memberActions(plan, ana)).toEqual([]);
  });

  it("lets who created the Plan take the role back", () => {
    expect(memberActions(planOf(ana), luis)).toEqual(["demote", "remove"]);
  });

  it("lets an admin step down only when there is another one", () => {
    expect(memberActions(planOf(luis), luis)).toEqual(["demote"]);
    expect(memberActions({ ...planOf(luis), members: [luis, sofia] }, luis)).toEqual([]);
  });

  it("offers nothing to other members, nor in an archived Plan, nor about who left", () => {
    expect(memberActions(planOf(sofia), juan)).toEqual([]);
    expect(memberActions(planOf(ana, true), sofia)).toEqual([]);
    expect(memberActions(planOf(ana), member("gone", { status: "left" }))).toEqual([]);
  });

  it("does not take somebody without an account for who created it, once that account is gone", () => {
    expect(memberActions({ ...planOf(luis), createdBy: null }, juan)).toEqual(["rename", "remove"]);
  });
});

describe("describeMember", () => {
  it("says what each one is", () => {
    const plan = planOf(luis);
    expect(describeMember(plan, ana)).toBe("Creó el Plan");
    expect(describeMember(plan, luis)).toBe("Tú · Admin");
    expect(describeMember(plan, sofia)).toBe("Miembro");
    expect(describeMember(plan, juan)).toBe("Sin cuenta");
    expect(describeMember({ ...plan, createdBy: null }, juan)).toBe("Sin cuenta");
  });
});
