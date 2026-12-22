import { useMemo } from "react";
import { Button, Stack, TextField, Typography } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import { Link as EnlaceRuta, useSearchParams } from "react-router-dom";
import { api, type Incidencia } from "../api";
import { Campos, Cargando, Elegir, Fallo, Filtros, Panel, useDatos, vencida } from "../componentes/comunes";
import { Lista } from "../componentes/Lista";
import { duracion, sinTildes } from "../formato";
import { useT } from "../i18n";
import { useSesion } from "../sesion";

const PESO: Record<string, number> = { immediate: 5, urgent: 4, high: 3, normal: 2, low: 1, none: 0 };
export const porPrioridad = (a: Incidencia, b: Incidencia) => (PESO[b.prioridad] ?? 0) - (PESO[a.prioridad] ?? 0);
const reciente = (a: Incidencia, b: Incidencia) => b.actualizada.localeCompare(a.actualizada);
const ORDEN = {
  actualizada: reciente,
  creada: (a: Incidencia, b: Incidencia) => b.creada.localeCompare(a.creada),
  prioridad: (a: Incidencia, b: Incidencia) => porPrioridad(a, b) || reciente(a, b),
  limite: (a: Incidencia, b: Incidencia) => (a.limite || "9999").localeCompare(b.limite || "9999"),
  tiempo: (a: Incidencia, b: Incidencia) => b.minutos - a.minutos,
};
const VER = {
  abiertas: (i: Incidencia) => i.abierta,
  new: (i: Incidencia) => i.estado === "new",
  assigned: (i: Incidencia) => i.estado === "assigned",
  feedback: (i: Incidencia) => i.estado === "feedback",
  vencidas: vencida,
  cerradas: (i: Incidencia) => !i.abierta,
  todas: () => true,
};
type Ver = keyof typeof VER;
type Orden = keyof typeof ORDEN;

export function Incidencias() {
  const { t, de } = useT();
  const { catalogo } = useSesion();
  // Los filtros van en la dirección: al volver de una ficha siguen puestos.
  const [filtros, setFiltros] = useSearchParams();
  const poner = (k: string) => (v: string) =>
    setFiltros(
      (f) => {
        if (v) f.set(k, v);
        else f.delete(k);
        return f;
      },
      { replace: true },
    );
  const leer = (k: string) => filtros.get(k) ?? "";
  const ver = (leer("ver") in VER ? leer("ver") : "abiertas") as Ver;
  const orden = (leer("orden") in ORDEN ? leer("orden") : "actualizada") as Orden;
  const [q, tipo, prioridad] = [leer("q"), leer("tipo"), leer("prioridad")];
  const { datos, error, recargar } = useDatos(() => api.get<Incidencia[]>("incidencias"), []);
  const lista = useMemo(
    () =>
      (datos ?? [])
        .filter((i) => VER[ver](i) && (!tipo || i.tipo === tipo) && (!prioridad || i.prioridad === prioridad) && sinTildes(`${i.titulo} ${i.codigo} #${i.id}`).includes(sinTildes(q.trim())))
        .sort(ORDEN[orden]),
    [datos, ver, orden, q, tipo, prioridad],
  );
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!datos) return <Cargando />;
  const tiempo = duracion(lista.reduce((s, i) => s + i.minutos, 0));
  return (
    <Stack spacing={2}>
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <Typography color="text.secondary" role="status">
          {t(lista.length === 1 ? "inc.una" : "inc.varias", { n: lista.length, t: tiempo })}
        </Typography>
        <Button variant="contained" startIcon={<AddOutlined />} component={EnlaceRuta} to="/incidencias/nueva" sx={{ minHeight: 40 }}>
          {t("inc.nueva")}
        </Button>
      </Stack>
      <Filtros nombre={t("inc.filtro")} valor={ver} cambiar={poner("ver")} opciones={(Object.keys(VER) as Ver[]).map((v) => [v, t(`inc.f.${v}`)])} />
      <Panel>
        <Campos min={180}>
          <TextField type="search" label={t("buscar.titulo")} placeholder={t("inc.buscar")} value={q} onChange={(e) => poner("q")(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <Elegir nombre={t("inc.tipo")} valor={tipo} cambiar={poner("tipo")} opciones={[["", t("app.todos")], ...catalogo.tipos.map((x): [string, string] => [x, de(`tipo.${x}`, x)])]} />
          <Elegir nombre={t("inc.prioridad")} valor={prioridad} cambiar={poner("prioridad")} opciones={[["", t("app.todos")], ...catalogo.prioridades.filter((p) => p.elegible).map((p): [string, string] => [p.nombre, de(`prioridad.${p.nombre}`, p.texto)])]} />
          <Elegir nombre={t("inc.orden")} valor={orden} cambiar={poner("orden")} opciones={(Object.keys(ORDEN) as Orden[]).map((o) => [o, t(`inc.o.${o}`)])} />
        </Campos>
        {(q || tipo || prioridad || ver !== "abiertas" || orden !== "actualizada") && (
          <Button onClick={() => setFiltros({ ver: "todas" }, { replace: true })} sx={{ mt: 1 }}>
            {t("app.quitarFiltros")}
          </Button>
        )}
      </Panel>
      <Lista lista={lista} vacio={t("inc.vacio")} />
    </Stack>
  );
}
