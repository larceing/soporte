import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ErrorApi } from "../api";
import { es, type Clave } from "./es";
import { en } from "./en";
import { errores } from "./errores";

export const IDIOMAS = { es: "Español", en: "English" } as const;
export type Idioma = keyof typeof IDIOMAS;
export type { Clave };
const TEXTOS = { es, en };

type Ctx = {
  idioma: Idioma;
  cambiar: (i: Idioma) => void;
  t: (c: Clave, v?: Record<string, string | number>) => string;
  /** El texto de una clave que llega de la API o, si no se conoce, el que ella manda. */
  de: (clave: string, texto: string) => string;
  fallo: (e: unknown) => string;
};
const Contexto = createContext<Ctx | null>(null);

function inicial(): Idioma {
  const guardado = localStorage.getItem("odin.idioma");
  if (guardado === "es" || guardado === "en") return guardado;
  return navigator.language.startsWith("en") ? "en" : "es";
}

export function ProveedorIdioma({ children }: { children: (i: Idioma) => ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(inicial);
  useEffect(() => {
    document.documentElement.lang = idioma;
  }, [idioma]);
  const cambiar = useCallback((i: Idioma) => {
    localStorage.setItem("odin.idioma", i);
    setIdioma(i);
  }, []);
  const valor = useMemo<Ctx>(() => {
    const t: Ctx["t"] = (c, v) => {
      let texto: string = TEXTOS[idioma][c];
      for (const [k, x] of Object.entries(v ?? {})) texto = texto.replaceAll(`{${k}}`, String(x));
      return texto;
    };
    return {
      idioma,
      cambiar,
      t,
      de: (clave, texto) => (clave in es ? t(clave as Clave) : texto),
      // Los mensajes llegan del servidor en español; en inglés se busca su clave.
      fallo: (e) => {
        if (!(e instanceof Error)) return String(e);
        const clave = e instanceof ErrorApi ? e.clave : "";
        return (idioma === "en" && errores[clave]) || e.message;
      },
    };
  }, [idioma, cambiar]);
  return <Contexto.Provider value={valor}>{children(idioma)}</Contexto.Provider>;
}

export function useT() {
  const c = useContext(Contexto);
  if (!c) throw new Error("Falta ProveedorIdioma");
  return c;
}
