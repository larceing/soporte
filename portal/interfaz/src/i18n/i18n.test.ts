import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { en } from "./en";
import { errores } from "./errores";
import { es } from "./es";

const variables = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort().join();

test("los dos idiomas tienen las mismas claves y las mismas variables", () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  for (const [k, v] of Object.entries(es)) expect(variables(en[k as keyof typeof es]), k).toBe(variables(v));
});

test("cada error del servidor tiene su texto en inglés", () => {
  const servidor = join(__dirname, "../../../src");
  const claves = new Set<string>();
  for (const f of readdirSync(servidor, { recursive: true, encoding: "utf8" })) {
    if (!f.endsWith(".js") || f.endsWith(".test.js")) continue;
    const texto = readFileSync(join(servidor, f), "utf8");
    // La clave es lo último de cada `new ErrorUsuario(…)` y de cada `responder(…)`.
    for (const m of texto.matchAll(/(?:new ErrorUsuario|return responder)\([\s\S]*?'([a-z0-9]+(?:_[a-z0-9]+)+)'\)/g)) claves.add(m[1]!);
    for (const m of texto.matchAll(/clave: '([a-z0-9_]+)'/g)) claves.add(m[1]!);
  }
  expect(claves.size).toBeGreaterThan(80);
  expect([...claves].filter((c) => !errores[c])).toEqual([]);
});
