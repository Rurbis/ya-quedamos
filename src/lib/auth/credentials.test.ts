import { describe, expect, it } from "vitest";
import { MIN_PASSWORD_LENGTH, cleanCode, findPasswordProblem, parseEmail } from "./credentials";

describe("parseEmail", () => {
  it("trims and lowercases, as Supabase stores it", () => {
    expect(parseEmail("  Ana.Garcia@Example.COM ")).toBe("ana.garcia@example.com");
  });

  it("accepts tags and subdomains", () => {
    expect(parseEmail("ana+gastos@correo.example.mx")).toBe("ana+gastos@correo.example.mx");
  });

  it.each([
    "",
    "ana",
    "ana@",
    "@example.com",
    "ana@example",
    "ana @example.com",
    "a@b.com, c@d.com",
  ])("rejects %j", (text) => {
    expect(parseEmail(text)).toBeNull();
  });
});

describe("cleanCode", () => {
  it("keeps the digits of a code pasted with spaces or text", () => {
    expect(cleanCode(" 123 456 ")).toBe("123456");
    expect(cleanCode("Código: 123-456")).toBe("123456");
  });

  it("never goes past six digits", () => {
    expect(cleanCode("1234567")).toBe("123456");
  });

  it("is empty without digits", () => {
    expect(cleanCode("hola")).toBe("");
  });
});

describe("findPasswordProblem", () => {
  it("accepts long phrases without symbols or capitals", () => {
    expect(findPasswordProblem("tacos de canasta")).toBeNull();
    expect(findPasswordProblem("mi perro se llama ñoño")).toBeNull();
  });

  it(`asks for at least ${MIN_PASSWORD_LENGTH} characters`, () => {
    expect(findPasswordProblem("tacos de")).toBe("short");
    expect(findPasswordProblem("")).toBe("short");
    expect(findPasswordProblem("abcdxyzwqp")).toBeNull();
  });

  it("stops at 72 bytes, the most the server can check", () => {
    expect(findPasswordProblem("tacos de canasta ".repeat(4) + "1234")).toBeNull();
    expect(findPasswordProblem("tacos de canasta ".repeat(4) + "12345")).toBe("long");
    // "ñ" takes two bytes.
    expect(findPasswordProblem("ñandú y ".repeat(8))).toBe("long");
  });

  it.each([
    "1234567890",
    "0987654321",
    "qwertyuiop",
    "Password123",
    "contraseña1",
    "contrasena123",
    "aaaaaaaaaaaa",
    "abcabcabcabc",
    "1212121212",
    "teamo12345",
    "yaquedamos1",
    "Ya Quedamos",
    "abcdefghij",
  ])("rejects the common %j", (password) => {
    expect(findPasswordProblem(password)).toBe("common");
  });

  it("rejects the person's own email", () => {
    expect(findPasswordProblem("ana.garcia.lopez", "ana.garcia.lopez@example.com")).toBe("common");
    expect(findPasswordProblem("ana@example.com", "ana@example.com")).toBe("common");
    expect(findPasswordProblem("tacos de canasta", "ana@example.com")).toBeNull();
  });
});
