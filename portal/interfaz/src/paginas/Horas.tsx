import { useEffect, useState } from "react";
import { Box, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import PaidOutlined from "@mui/icons-material/PaidOutlined";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, type Cliente, type Config, type Resumen, type Trabajo } from "../api";
import { CampoFecha, Campos, Cargando, Dato, Elegir, Fallo, Filtros, Panel, useAccion, useAvisos, useDatos, Vacio } from "../componentes/comunes";
import { Cobro, Gasto, Sesion } from "../componentes/Dialogos";
import { editable, libre, TablaSesiones, type Accion } from "../componentes/Sesiones";
import { dia, dinero, mes, numero } from "../formato";
import { useT } from "../i18n";

const VER = ["", "PENDIENTE", "SINDRI", "NO_COBRAR", "COBRADO", "RESUMEN"] as const;
type Ver = (typeof VER)[number];

export function Horas() {
  const { t, idioma } = useT();
  const ir = useNavigate();
  const { confirmar } = useAvisos();
  const { hacer } = useAccion();
  const [filtros, setFiltros] = useSearchParams();
  const leer = (k: string) => filtros.get(k) ?? "";
  const poner = (k: string) => (v: string) =>
    setFiltros(
      (f) => {
        if (v) f.set(k, v);
        else f.delete(k);
        return f;
      },
      { replace: true },
    );
  const ver = VER.find((v) => v === leer("cobro")) ?? "";
  const [q, setQ] = useState(leer("q"));
  // La búsqueda la hace el servidor: se pide al dejar de escribir.
  useEffect(() => {
    if (q === leer("q")) return;
    const espera = setTimeout(() => poner("q")(q.trim()), 350);
    return () => clearTimeout(espera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const base = useDatos(() => Promise.all([api.get<Config>("config"), api.get<Cliente[]>("clientes")]), []);
  const consulta = new URLSearchParams([...filtros].filter(([k, v]) => v && !(k === "cobro" && v === "RESUMEN"))).toString();
  const { datos, error, recargar } = useDatos(
    async () => (ver === "RESUMEN" ? { ver, resumen: await api.get<Resumen>("resumen?" + consulta) } : { ver, lista: await api.get<Trabajo[]>("trabajos?" + consulta) }),
    [ver, consulta],
  );
  const [ventana, setVentana] = useState<Trabajo | "cobro" | "gasto" | null>(null);
  const moneda = base.datos?.[0].MONEDA || "€";
  const euros = (n: number) => dinero(n, moneda, idioma);
  const lista = datos?.lista ?? [];
  const cobrables = lista.filter((x) => !x.deOtro && !x.pagoId && x.estado !== "NO_COBRAR");
  const suma = (f: (x: Trabajo) => number) => lista.reduce((s, x) => s + Number(f(x)), 0);

  const acciones = (x: Trabajo): Accion[] => {
    const a: Accion[] = [];
    if (x.incidenciaId) a.push({ nombre: t("horas.ver"), hacer: () => ir(`/incidencias/${x.incidenciaId}/sesiones`) });
    if (editable(x)) a.push({ nombre: t("horas.corregir"), hacer: () => setVentana(x) });
    if (libre(x))
      a.push({
        nombre: t(x.estado === "NO_COBRAR" ? "horas.siFacturar" : "horas.noFacturar"),
        hacer: () =>
          void hacer(async () => {
            await api.post(`trabajos/${x.id}/estado`, { estado: x.estado === "NO_COBRAR" ? "CERRADA" : "NO_COBRAR" });
            await recargar();
          }),
      });
    if (x.cobroDeshacible && !x.deOtro)
      a.push({
        nombre: t("horas.deshacer"),
        hacer: async () => {
          if (!(await confirmar({ titulo: t("horas.deshacer"), texto: t("horas.deshacerTexto", { x: x.pagoCodigo ?? "" }), si: t("horas.deshacerSi") }))) return;
          await hacer(async () => {
            await api.post(`cobros/${x.pagoId}/deshacer`);
            await recargar();
          });
        },
      });
    return a;
  };
  const listo = () => {
    setVentana(null);
    void recargar();
  };

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}>
        <Typography color="text.secondary">{t("horas.intro")}</Typography>
        <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setVentana("gasto")} sx={{ flex: "none", minHeight: 40 }}>
          {t("horas.gasto")}
        </Button>
      </Stack>
      <Filtros<Ver> nombre={t("horas.filtro")} valor={ver} cambiar={poner("cobro")} opciones={VER.map((v) => [v, t(`horas.f.${v}`)])} />
      <Panel>
        <Campos min={180}>
          <Elegir nombre={t("horas.cliente")} valor={leer("clienteId")} cambiar={poner("clienteId")} opciones={[["", t("app.todos")], ...(base.datos?.[1] ?? []).map((c): [string, string] => [String(c.id), c.nombre])]} />
          <TextField type="search" label={t("buscar.titulo")} placeholder={t("horas.buscar")} value={q} onChange={(e) => setQ(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <CampoFecha nombre={t("horas.desde")} valor={leer("desde")} cambiar={poner("desde")} />
          <CampoFecha nombre={t("horas.hasta")} valor={leer("hasta")} cambiar={poner("hasta")} />
        </Campos>
        {[...filtros].length > 0 && (
          <Button
            sx={{ mt: 1 }}
            onClick={() => {
              setQ("");
              setFiltros({}, { replace: true });
            }}
          >
            {t("app.quitarFiltros")}
          </Button>
        )}
      </Panel>

      {error ? (
        <Fallo texto={error} reintentar={recargar} />
      ) : !datos || datos.ver !== ver ? (
        <Cargando />
      ) : datos.resumen ? (
        <PorMes r={datos.resumen} euros={euros} />
      ) : (
        <>
          <Totales
            datos={[
              [t("horas.registros"), lista.length],
              [t("horas.tiempos"), `${numero(Math.round(suma((x) => x.minutos) / 6) / 10, idioma)} / ${numero(suma((x) => x.horas), idioma)} h`],
              [t("sesion.importe"), euros(suma((x) => (x.estado === "NO_COBRAR" ? 0 : x.importe)))],
            ]}
          />
          {cobrables.length > 0 && (
            <Box>
              <Button variant="outlined" startIcon={<PaidOutlined />} onClick={() => setVentana("cobro")}>
                {t("horas.marcar", { n: cobrables.length })}
              </Button>
            </Box>
          )}
          {lista.length ? (
            <TablaSesiones lista={lista} moneda={moneda} acciones={acciones} />
          ) : (
            <Paper variant="outlined">
              <Vacio texto={t("horas.vacio")} />
            </Paper>
          )}
        </>
      )}
      {ventana === "gasto" && <Gasto cerrar={() => setVentana(null)} alGuardar={listo} />}
      {ventana === "cobro" && <Cobro lista={cobrables} moneda={moneda} cerrar={() => setVentana(null)} alGuardar={listo} />}
      {ventana && typeof ventana === "object" && <Sesion sesion={ventana} cerrar={() => setVentana(null)} alGuardar={listo} />}
    </Stack>
  );
}

const Totales = ({ datos }: { datos: [string, string | number][] }) => (
  <Box sx={{ display: "grid", gap: { xs: 1, sm: 2 }, gridTemplateColumns: { sm: "repeat(3, minmax(0, 1fr))" } }}>
    {datos.map(([nombre, valor]) => (
      <Paper key={nombre} variant="outlined" sx={{ px: 2, py: { xs: 1, sm: 2 } }}>
        <Dato nombre={nombre} valor={valor} />
      </Paper>
    ))}
  </Box>
);

function Tabla({ titulo, columnas, filas }: { titulo: string; columnas: string[]; filas: (string | number)[][] }) {
  return (
    <Panel titulo={titulo}>
      <TableContainer tabIndex={0} role="region" aria-label={titulo}>
        <Table size="small" sx={{ "& tr:last-child td": { border: 0 }, whiteSpace: "nowrap" }}>
          <TableHead>
            <TableRow>
              {columnas.map((c) => (
                <TableCell key={c}>{c}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filas.map((f, n) => (
              <TableRow key={n}>
                {f.map((v, m) => (
                  <TableCell key={m}>{v}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Panel>
  );
}

function PorMes({ r, euros }: { r: Resumen; euros: (n: number) => string }) {
  const { t, idioma } = useT();
  const cabeza = [t("resumen.cobrado"), t("resumen.enSindri"), t("resumen.pendiente")] as const;
  return (
    <>
      <Totales
        datos={[
          [cabeza[0], euros(r.totales.cobrado)],
          [cabeza[1], euros(r.totales.enSindri)],
          [cabeza[2], euros(r.totales.pendiente)],
        ]}
      />
      <Typography variant="body2" color="text.secondary">
        {t("resumen.ayuda")}
      </Typography>
      {!r.meses.length ? (
        <Paper variant="outlined">
          <Vacio texto={t("resumen.vacio")} />
        </Paper>
      ) : (
        <>
          <Tabla
            titulo={t("resumen.meses")}
            columnas={[t("resumen.mes"), ...cabeza, t("resumen.horas")]}
            filas={r.meses.map((m) => [mes(m.mes, idioma), euros(m.cobrado) + (m.cobros ? ` (${m.cobros})` : ""), euros(m.enSindri), euros(m.pendiente), `${numero(m.horas, idioma)} h`])}
          />
          {r.cobros.length ? (
            <Tabla
              titulo={t("resumen.cobros")}
              columnas={[t("sesion.fecha"), t("horas.cliente"), t("horas.concepto"), t("ficha.sesiones"), t("sesion.importe")]}
              filas={r.cobros.map((c) => [dia(c.fecha), c.cliente, `${c.concepto} ${c.codigo}`, `${c.sesiones} · ${numero(c.horas, idioma)} h`, euros(c.importe)])}
            />
          ) : (
            <Typography color="text.secondary">{t("resumen.sinCobros")}</Typography>
          )}
        </>
      )}
    </>
  );
}
