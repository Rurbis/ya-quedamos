import { afterEach, describe, expect, it, vi } from "vitest";
import {
  findLatest,
  PLAN_ORDERS,
  readPlanOrder,
  rememberPlanOrder,
  sortPlans,
  type PlanOrder,
} from "./plan-order";

const plan = (name: string, createdAt: string, lastActivityAt: string) => ({
  id: name,
  name,
  createdAt,
  lastActivityAt,
});

const plans = [
  plan("Ñoquis", "2026-12-03T10:00:00Z", "2026-12-20T10:00:00Z"),
  plan("árbol", "2026-12-01T10:00:00Z", "2026-12-21T10:00:00Z"),
  plan("Nochebuena", "2026-12-04T10:00:00+00:00", "2026-12-04T10:00:00.5+00:00"),
  plan("Zumba", "2026-12-02T10:00:00Z", "2026-12-19T10:00:00Z"),
];
const names = (order: PlanOrder) => sortPlans(plans, order).map(({ name }) => name);

describe("sortPlans", () => {
  it("puts them in each order", () => {
    expect(names("updated")).toEqual(["árbol", "Ñoquis", "Zumba", "Nochebuena"]);
    expect(names("newest")).toEqual(["Nochebuena", "Ñoquis", "Zumba", "árbol"]);
    expect(names("oldest")).toEqual(["árbol", "Zumba", "Ñoquis", "Nochebuena"]);
    expect(names("name")).toEqual(["árbol", "Nochebuena", "Ñoquis", "Zumba"]);
  });

  it("leaves the list that it got as it was, and keeps ties in their place", () => {
    const twins = [
      plan("Depa", "2026-12-01", "2026-12-01"),
      plan("depa", "2026-12-01", "2026-12-01"),
    ];
    for (const { id } of PLAN_ORDERS) expect(sortPlans(twins, id)).toEqual(twins);
    expect(plans[0]?.name).toBe("Ñoquis");
  });
});

describe("findLatest", () => {
  it("is the one with the latest news", () => {
    expect(findLatest(plans)).toBe("árbol");
    expect(findLatest([])).toBeUndefined();
  });
});

describe("the order that was chosen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is remembered on the device", () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
    expect(readPlanOrder()).toBe("updated");
    rememberPlanOrder("name");
    expect(readPlanOrder()).toBe("name");
    saved.set("yq-plan-order", "by color");
    expect(readPlanOrder()).toBe("updated");
  });

  it("is the first one when the storage is blocked", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => rememberPlanOrder("name")).not.toThrow();
    expect(readPlanOrder()).toBe("updated");
  });
});
