import { describe, expect, it } from "vitest";
import { toLegalContact } from "./legal-contact";

describe("toLegalContact", () => {
  it("needs both the email and the address", () => {
    expect(toLegalContact(" hola@ejemplo.mx ", "Calle 1, Ciudad")).toEqual({
      email: "hola@ejemplo.mx",
      address: "Calle 1, Ciudad",
    });
    expect(toLegalContact("hola@ejemplo.mx", " ")).toBeNull();
    expect(toLegalContact(undefined, "Calle 1, Ciudad")).toBeNull();
  });

  it("does not show something that is not an email", () => {
    expect(toLegalContact("pendiente", "Calle 1, Ciudad")).toBeNull();
  });
});
