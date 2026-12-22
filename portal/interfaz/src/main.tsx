import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { createHashRouter, RouterProvider } from "react-router-dom";
import { App } from "./App";
import { ProveedorAvisos } from "./componentes/comunes";
import { ProveedorIdioma } from "./i18n";
import { Restablecer } from "./paginas/Entrar";
import { ProveedorSesion } from "./sesion";
import { crearTema, type Modo } from "./tema";

// Los enlaces que llevan las tareas y los correos: /soporte/#incidencia-12.
const enlaceDirecto = () => {
  const m = /^#incidencia-(\d+)$/.exec(location.hash);
  if (m) history.replaceState(null, "", `#/incidencias/${m[1]}`);
};
enlaceDirecto();
window.addEventListener("hashchange", enlaceDirecto);

const restablece = /\/restablecer$/.test(location.pathname);

function Raiz() {
  const [modo, setModo] = useState<Modo>(
    () => (localStorage.getItem("odin.tema") as Modo) || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
  );
  const rutas = useMemo(
    () =>
      createHashRouter([
        {
          path: "*",
          element: (
            <ProveedorAvisos>
              <ProveedorSesion>
                <App
                  alternarTema={() =>
                    setModo((m) => {
                      const nuevo = m === "light" ? "dark" : "light";
                      localStorage.setItem("odin.tema", nuevo);
                      return nuevo;
                    })
                  }
                />
              </ProveedorSesion>
            </ProveedorAvisos>
          ),
        },
      ]),
    [],
  );
  const temas = useMemo(() => ({ es: crearTema(modo, "es"), en: crearTema(modo, "en") }), [modo]);
  return (
    <ProveedorIdioma>
      {(idioma) => (
        <ThemeProvider theme={temas[idioma]}>
          <CssBaseline enableColorScheme />
          {restablece ? <Restablecer /> : <RouterProvider router={rutas} />}
        </ThemeProvider>
      )}
    </ProveedorIdioma>
  );
}

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);
