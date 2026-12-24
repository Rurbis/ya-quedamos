import { afterEach, describe, expect, it, vi } from "vitest";
import { canInvite, closeHint, isHintClosed, nextHint } from "./plan-hint";
import type { JoinRequest, Member, Plan } from "./plans";

const member = (id: string, changes: Partial<Member> = {}): Member => ({
  id,
  name: id,
  position: 0,
  role: "member",
  status: "active",
  userId: id,
  photoPath: null,
  balanceMinor: 0,
  ...changes,
});
const ana = member("ana", { role: "admin" });
const luis = member("luis");

const plan = (changes: Partial<Plan> = {}) => ({
  me: ana,
  isReadOnly: false,
  members: [ana],
  joinRequests: [] as JoinRequest[],
  hasMovements: false,
  ...changes,
});

describe("nextHint", () => {
  it("first says where to invite, and then where to add an expense", () => {
    expect(nextHint(plan())).toBe("invite");
    expect(nextHint(plan({ members: [ana, luis] }))).toBe("expense");
    expect(nextHint(plan({ members: [ana, luis], hasMovements: true }))).toBeNull();
  });

  it("still misses the others in a Plan with expenses of one person", () => {
    expect(nextHint(plan({ hasMovements: true }))).toBe("invite");
    expect(nextHint(plan({ members: [ana, member("luis", { status: "left" })] }))).toBe("invite");
  });

  it("says nothing that this person cannot do, or that is already on its way", () => {
    expect(nextHint(plan({ isReadOnly: true }))).toBeNull();
    expect(nextHint(plan({ me: luis, members: [luis] }))).toBeNull();
    const joinRequests = [{ id: "1" } as JoinRequest];
    expect(nextHint(plan({ joinRequests }))).toBeNull();
    expect(nextHint(plan({ joinRequests, members: [ana, luis] }))).toBeNull();
  });
});

describe("canInvite", () => {
  it("is up to an admin, while there is room", () => {
    const crowd = Array.from({ length: 50 }, (_, index) => member(String(index)));
    expect(canInvite(plan())).toBe(true);
    expect(canInvite(plan({ me: luis }))).toBe(false);
    expect(canInvite(plan({ isReadOnly: true }))).toBe(false);
    expect(canInvite(plan({ members: crowd }))).toBe(false);
  });
});

describe("a hint that was closed", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubStorage() {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
    return saved;
  }

  it("does not come back in that Plan", () => {
    stubStorage();
    closeHint("depa", "invite");
    closeHint("depa", "invite");
    expect(isHintClosed("depa", "invite")).toBe(true);
    expect(isHintClosed("depa", "expense")).toBe(false);
    expect(isHintClosed("viaje", "invite")).toBe(false);
  });

  it("forgets the oldest ones", () => {
    const saved = stubStorage();
    for (let index = 0; index < 70; index += 1) closeHint(String(index), "expense");
    expect(isHintClosed("0", "expense")).toBe(false);
    expect(isHintClosed("69", "expense")).toBe(true);
    expect(JSON.parse(saved.get("yq-hints") ?? "")).toHaveLength(60);
  });

  it("does not need the storage", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => closeHint("depa", "invite")).not.toThrow();
    expect(isHintClosed("depa", "invite")).toBe(false);
    const saved = stubStorage();
    for (const wrong of ["{", '{"a":1}', "[1]"]) {
      saved.set("yq-hints", wrong);
      expect(isHintClosed("depa", "invite")).toBe(false);
    }
  });
});
