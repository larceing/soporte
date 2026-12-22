import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, siCaduca, type Catalogo, type Sesion } from "./api";
import { Cargando, Fallo } from "./componentes/comunes";
import { useT } from "./i18n";
import { Entrar } from "./paginas/Entrar";

type Dentro = Sesion & { usuario: NonNullable<Sesion["usuario"]>; catalogo: Catalogo };
const Contexto = createContext<Dentro | null>(null);
const VUELTA = "odin.vuelta";

/** Quién ha entrado. Sin sesión lleva a la entrada y, al volver, a la pantalla que se había pedido. */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const { fallo } = useT();
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    setError("");
    try {
      const s = await api.get<Sesion>("sesion");
      if (!s.usuario) {
        if (location.hash.length > 2) sessionStorage.setItem(VUELTA, location.hash);
        if (s.auth === "sso") {
          location.replace("login");
          return;
        }
        setSesion(s);
        return;
      }
      const c = await api.get<Catalogo>("catalogo");
      const vuelta = sessionStorage.getItem(VUELTA);
      sessionStorage.removeItem(VUELTA);
      // De /login se vuelve a la raíz, con la pantalla que se había pedido.
      if (/\/login$/.test(location.pathname)) {
        location.replace("./" + (vuelta ?? ""));
        return;
      }
      if (vuelta && location.hash.length <= 2) location.hash = vuelta;
      setCatalogo(c);
      setSesion(s);
    } catch (e) {
      setError(fallo(e));
    }
  }, [fallo]);

  useEffect(() => {
    void cargar();
    siCaduca(() => {
      sessionStorage.setItem(VUELTA, location.hash);
      location.replace("login");
    });
    // Solo al abrir la app: cambiar de idioma no vuelve a pedir la sesión.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const valor = useMemo(
    () => (sesion?.usuario && catalogo ? { ...sesion, usuario: sesion.usuario, catalogo } : null),
    [sesion, catalogo],
  );
  if (error) return <Fallo texto={error} reintentar={() => void cargar()} />;
  if (sesion && !sesion.usuario) return <Entrar alEntrar={() => void cargar()} />;
  if (!valor) return <Cargando />;
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const c = useContext(Contexto);
  if (!c) throw new Error("Falta ProveedorSesion");
  return c;
}
