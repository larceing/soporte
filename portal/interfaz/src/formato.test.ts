import { expect, test } from "vitest";
import { aCampo, bytes, deCampo, dia, dinero, duracion, horasAuto, reloj, sinTildes } from "./formato";

test("duraciones y horas a cobrar", () => {
  expect(duracion(0)).toBe("—");
  expect(duracion(45)).toBe("45 min");
  expect(duracion(135)).toBe("2 h 15 min");
  expect(reloj(3725)).toBe("01:02:05");
  expect([1, 59, 60, 119, 120].map((m) => horasAuto(m, 1))).toEqual([1, 1, 2, 2, 3]);
  expect(horasAuto(30, 2)).toBe(2);
});
test("fechas e importes", () => {
  expect(dia("2026-10-05")).toBe("05/10/2026");
  expect(dia("")).toBe("");
  expect(dinero(1234.5, "€", "es")).toBe("1234,50 €");
  expect(bytes(2097152, "es")).toBe("2 MB");
  const iso = "2026-10-05T08:30:00.000Z";
  expect(deCampo(aCampo(iso))).toBe(iso);
  expect(sinTildes("Petición Ñu")).toBe("peticion nu");
});
