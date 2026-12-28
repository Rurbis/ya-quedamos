import { describe, expect, it } from "vitest";
import { describeWayBack, rememberPlace, wayBack } from "./way-back";

const PLAN = "/planes/0f8fad5b-d9cb-469f-a165-70867728950e";

describe("the way back from Avisos", () => {
  it.each([
    ["/planes", "/planes", "tus Planes"],
    ["/planes?ver=archivados", "/planes?ver=archivados", "tus Planes"],
    ["/planes/nuevo", "/planes/nuevo", "Nuevo Plan"],
    [`${PLAN}?ver=saldos`, `${PLAN}?ver=saldos`, "tu Plan"],
    [`${PLAN}/actividad`, `${PLAN}/actividad`, "tu Plan"],
    ["/amigos", "/amigos", "Amigos"],
    ["/ajustes", "/ajustes", "Ajustes"],
  ])("goes from %s to where the person was", (place, href, label) => {
    expect(describeWayBack(place)).toEqual({ href, label });
  });

  it("goes to the Plans when it was opened by itself or from a screen without a way back", () => {
    expect(describeWayBack(null).href).toBe("/planes");
    expect(describeWayBack("/notificaciones").href).toBe("/planes");
    expect(describeWayBack("//otro.example").href).toBe("/planes");
  });

  it("remembers the last screen", () => {
    expect(wayBack().href).toBe("/planes");
    rememberPlace("/amigos");
    expect(wayBack()).toEqual({ href: "/amigos", label: "Amigos" });
  });
});
