import { useMemo, useRef, useState, type ReactNode } from "react";
import { Autocomplete, Box, Button, Divider, Link, Paper, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import MailOutlined from "@mui/icons-material/MailOutlined";
import PlayArrowOutlined from "@mui/icons-material/PlayArrowOutlined";
import ReplayOutlined from "@mui/icons-material/ReplayOutlined";
import StopOutlined from "@mui/icons-material/StopOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Link as EnlaceRuta, useNavigate, useParams } from "react-router-dom";
import { api, type Cliente, type Config, type Cronometro, type Ficha as Datos, type Servicio, type Trabajo } from "../api";
import { opcionesCliente } from "../componentes/clientes";
import { Acciones, CampoFecha, Campos, Cargando, ChipEstado, ChipLimite, ChipPrioridad, Dato, Elegir, Fallo, Panel, TODO, useAccion, useAvisos, useDatos, useSinGuardar, Vacio } from "../componentes/comunes";
import { Parar, Sesion } from "../componentes/Dialogos";
import { TablaSesiones } from "../componentes/Sesiones";
import { bytes, dinero, duracion, fecha, fechaHora, numero, sinTildes } from "../formato";
import { useT } from "../i18n";
import { useSesion } from "../sesion";

const PESTANAS = ["seguimiento", "notas", "sesiones", "ficheros", "historial"] as const;
type Pestana = (typeof PESTANAS)[number];
type Parte = { ficha: Datos; poner: (f: Datos) => void };

/** Reabrir no toca lo ya cobrado o en un pedido: se avisa antes. */
function useReabrir() {
  const { t } = useT();
  const { confirmar } = useAvisos();
  return async (f: Datos) => {
    const n = f.sesiones.filter((s) => ["COBRADO", "FACTURADO", "SINDRI"].includes(s.situacion.clave)).length;
    return !n || confirmar({ titulo: t("ficha.reabrirTitulo"), texto: t("ficha.reabrirTexto", { n }), si: t("ficha.reabrir") });
  };
}

export function Ficha() {
  const { id = "", pestana } = useParams();
  const { t, de, idioma } = useT();
  const ir = useNavigate();
  const { ocupado, hacer } = useAccion();
  const puedeReabrir = useReabrir();
  const [parando, setParando] = useState(false);
  const { datos: ficha, error, recargar, poner } = useDatos(() => api.get<Datos>(`incidencias/${id}`), [id]);
  const crono = useDatos(() => api.get<Cronometro>("cronometro"), [id]);
  const abierta: Pestana = PESTANAS.find((p) => p === pestana) ?? "seguimiento";
  if (error && !ficha)
    return (
      <>
        <Fallo texto={error} reintentar={recargar} />
        <Button component={EnlaceRuta} to="/incidencias" startIcon={<ArrowBackOutlined />}>
          {t("ficha.volver")}
        </Button>
      </>
    );
  if (!ficha || crono.datos === undefined) return <Cargando />;
  const enCurso = crono.datos?.incidenciaId === ficha.id;
  const cuantos = { seguimiento: 0, notas: ficha.notas.length, sesiones: ficha.sesiones.length, ficheros: ficha.adjuntos.length, historial: 0 };

  let accion: ReactNode;
  if (enCurso)
    accion = (
      <Button variant="contained" startIcon={<StopOutlined />} onClick={() => setParando(true)}>
        {t("ficha.parar")}
      </Button>
    );
  else if (!ficha.abierta)
    accion = (
      <Button
        variant="contained"
        startIcon={<ReplayOutlined />}
        disabled={ocupado}
        onClick={async () => {
          if (await puedeReabrir(ficha)) await hacer(async () => poner(await api.patch<Datos>(`incidencias/${ficha.id}`, { estado: "assigned" })));
        }}
      >
        {t("ficha.reabrir")}
      </Button>
    );
  else
    accion = (
      <Button
        variant="contained"
        startIcon={<PlayArrowOutlined />}
        disabled={ocupado || !!crono.datos}
        onClick={() =>
          hacer(async () => {
            await api.post("cronometro/iniciar", { incidenciaId: ficha.id });
            ir("/");
          })
        }
      >
        {t(crono.datos ? "ficha.ocupado" : "ficha.empezar")}
      </Button>
    );

  const parte = { ficha, poner };
  return (
    <Stack spacing={2}>
      <Box>
        <Button component={EnlaceRuta} to="/incidencias" startIcon={<ArrowBackOutlined />} sx={{ ml: -1, mb: 0.5 }}>
          {t("ficha.volver")}
        </Button>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { md: "flex-start" } }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h2" sx={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3, overflowWrap: "anywhere" }}>
              {ficha.titulo}
            </Typography>
            <Stack direction="row" useFlexGap spacing={0.75} sx={{ my: 1, flexWrap: "wrap", alignItems: "center" }}>
              <ChipEstado i={ficha} />
              <ChipPrioridad i={ficha} />
              {ficha.abierta && <ChipLimite i={ficha} />}
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                {de(`tipo.${ficha.tipo}`, ficha.tipo)} · {ficha.codigo} · #{ficha.id}
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t("ficha.datos", { a: fecha(ficha.creada, idioma), b: fechaHora(ficha.actualizada, idioma), c: duracion(ficha.minutos) })}
            </Typography>
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ flex: "none", "& .MuiButton-root": { minHeight: 40 } }}>
            {accion}
            <Button variant="outlined" startIcon={<MailOutlined />} onClick={() => ir(`/correo?incidencia=${ficha.id}`)}>
              {t("ficha.correo")}
            </Button>
          </Stack>
        </Stack>
      </Box>

      <Tabs value={abierta} onChange={(_, p: Pestana) => ir(`/incidencias/${ficha.id}${p === "seguimiento" ? "" : "/" + p}`, { replace: true })} variant="scrollable" allowScrollButtonsMobile sx={{ borderBottom: 1, borderColor: "divider" }}>
        {PESTANAS.map((p) => (
          <Tab key={p} value={p} id={`t-${p}`} aria-controls="panel-ficha" label={t(`ficha.${p}`) + (cuantos[p] ? ` (${cuantos[p]})` : "")} />
        ))}
      </Tabs>
      <Box role="tabpanel" id="panel-ficha" aria-labelledby={`t-${abierta}`}>
        {abierta === "seguimiento" && <Seguimiento key={ficha.id + ficha.actualizada} {...parte} />}
        {abierta === "notas" && <Notas {...parte} />}
        {abierta === "sesiones" && <Sesiones {...parte} />}
        {abierta === "ficheros" && <Ficheros {...parte} />}
        {abierta === "historial" && <Historial ficha={ficha} />}
      </Box>
      {parando && (
        <Parar
          cerrar={() => setParando(false)}
          alParar={(f) => {
            setParando(false);
            crono.poner(null);
            if (f) {
              poner(f);
              ir(`/incidencias/${f.id}/sesiones`, { replace: true });
            } else void recargar();
          }}
        />
      )}
    </Stack>
  );
}

function Seguimiento({ ficha, poner }: Parte) {
  const { t, de } = useT();
  const { catalogo } = useSesion();
  const { ocupado, hacer } = useAccion();
  const { marcar } = useAvisos();
  const puedeReabrir = useReabrir();
  const clientes = useDatos(() => api.get<Cliente[]>("clientes"), []).datos ?? [];
  const servicios = useDatos(() => api.get<{ servicios: Servicio[] }>("sindri/servicios"), []).datos?.servicios ?? [];
  const inicial = useMemo(
    () => ({ estado: ficha.estado, prioridad: ficha.prioridad, limite: ficha.limite, tipo: ficha.tipo, servicio: ficha.servicio, clienteId: ficha.clienteId ? String(ficha.clienteId) : "", titulo: ficha.titulo, descripcion: ficha.descripcion }),
    [ficha],
  );
  const [d, setD] = useState(inicial);
  const cambiar = (k: keyof typeof d) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const sucio = JSON.stringify(d) !== JSON.stringify(inicial);
  useSinGuardar("seguimiento", sucio);

  const nombre = (sku: string) => servicios.find((s) => s.sku === sku)?.name ?? sku;
  const automatico: Servicio = { sku: "", name: t("ficha.servicioAuto", { x: nombre(ficha.servicioAuto) }) };
  const opciones = [automatico, ...(d.servicio && !servicios.some((s) => s.sku === d.servicio) ? [{ sku: d.servicio, name: d.servicio }] : []), ...servicios];

  const guardar = async () => {
    const abre = !ficha.abierta && !["resolved", "closed"].includes(d.estado);
    if (abre && !(await puedeReabrir(ficha))) return;
    const { clienteId, ...resto } = d;
    await hacer(async () => {
      const f = await api.patch<Datos>(`incidencias/${ficha.id}`, { ...resto, ...(clienteId !== inicial.clienteId ? { clienteId: clienteId || null } : {}) });
      marcar("seguimiento", false);
      poner(f);
    }, "ficha.guardado");
  };
  return (
    <Panel>
      <Campos>
        <Elegir nombre={t("inc.estado")} valor={d.estado} cambiar={cambiar("estado")} opciones={catalogo.estados.filter((o) => o.elegible || o.nombre === ficha.estado).map((o) => [o.nombre, de(`estado.${o.nombre}`, o.texto)])} />
        <Elegir nombre={t("inc.prioridad")} valor={d.prioridad} cambiar={cambiar("prioridad")} opciones={catalogo.prioridades.filter((o) => o.elegible || o.nombre === ficha.prioridad).map((o) => [o.nombre, de(`prioridad.${o.nombre}`, o.texto)])} />
        <CampoFecha nombre={t("inc.limite")} valor={d.limite} cambiar={cambiar("limite")} />
        <Elegir nombre={t("inc.tipo")} valor={d.tipo} cambiar={cambiar("tipo")} opciones={catalogo.tipos.map((x) => [x, de(`tipo.${x}`, x)])} />
        <Elegir nombre={t("inc.cliente")} valor={d.clienteId} cambiar={cambiar("clienteId")} opciones={opcionesCliente(t, clientes, d.clienteId)} />
        <Autocomplete
          sx={TODO}
          options={opciones}
          value={opciones.find((s) => s.sku === d.servicio) ?? automatico}
          onChange={(_, s) => cambiar("servicio")(s?.sku ?? "")}
          getOptionLabel={(s) => s.name}
          getOptionKey={(s) => s.sku}
          groupBy={(s) => s.area ?? ""}
          isOptionEqualToValue={(a, b) => a.sku === b.sku}
          noOptionsText={t("ficha.servicioNada")}
          // Todas las palabras, en el nombre, la referencia, el área u otras formas de llamarlo.
          filterOptions={(lista, { inputValue }) => {
            const actual = opciones.find((s) => s.sku === d.servicio)?.name;
            const palabras = inputValue === actual ? [] : sinTildes(inputValue).split(/\s+/).filter(Boolean);
            return lista.filter((s) => palabras.every((p) => sinTildes(`${s.name} ${s.sku} ${s.area ?? ""} ${s.alias ?? ""}`).includes(p)));
          }}
          renderInput={(p) => <TextField {...p} label={t("ficha.servicio")} helperText={servicios.length ? t("ficha.servicioAyuda", { n: servicios.length }) : " "} />}
        />
        <TextField label={t("inc.titulo")} value={d.titulo} onChange={(e) => cambiar("titulo")(e.target.value)} slotProps={{ htmlInput: { maxLength: 120 } }} sx={TODO} />
        <TextField multiline minRows={6} label={t("inc.descripcion")} value={d.descripcion} onChange={(e) => cambiar("descripcion")(e.target.value)} sx={TODO} />
      </Campos>
      <Acciones>
        <Button variant="contained" disabled={ocupado || !sucio} onClick={guardar}>
          {t("ficha.guardar")}
        </Button>
      </Acciones>
    </Panel>
  );
}

const Apunte = ({ cabeza, children }: { cabeza: ReactNode; children?: ReactNode }) => (
  <Box sx={{ py: 1.5 }}>
    <Typography component="div" variant="body2" color="text.secondary" sx={{ "& strong": { color: "text.primary" } }}>
      {cabeza}
    </Typography>
    {children && <Typography sx={{ mt: 0.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{children}</Typography>}
  </Box>
);

function Notas({ ficha, poner }: Parte) {
  const { t, idioma } = useT();
  const { ocupado, hacer } = useAccion();
  const [texto, setTexto] = useState("");
  const [minutos, setMinutos] = useState("");
  useSinGuardar("nota", !!(texto || minutos));
  const guardar = () =>
    hacer(async () => {
      poner(await api.post<Datos>(`incidencias/${ficha.id}/notas`, { texto, minutos }));
      setTexto("");
      setMinutos("");
    }, "ficha.notaGuardada");
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { lg: "minmax(0, 2fr) minmax(0, 3fr)" }, alignItems: "start" }}>
      <Panel>
        <Stack spacing={2}>
          <TextField multiline minRows={5} label={t("ficha.nota")} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <TextField type="number" label={t("ficha.minutos")} value={minutos} disabled={!ficha.abierta} helperText={ficha.abierta ? undefined : t("ficha.minutosCerrada")} onChange={(e) => setMinutos(e.target.value)} slotProps={{ htmlInput: { min: 0, max: 1440, step: 1, inputMode: "numeric" } }} />
        </Stack>
        <Acciones>
          <Button variant="contained" disabled={ocupado} onClick={guardar}>
            {t("ficha.guardarNota")}
          </Button>
        </Acciones>
      </Panel>
      <Panel titulo={t("ficha.notas")}>
        {!ficha.notas.length && <Vacio texto={t("ficha.sinNotas")} />}
        <Stack divider={<Divider />}>
          {[...ficha.notas].reverse().map((n) => (
            <Apunte
              key={n.id}
              cabeza={
                <>
                  {n.minutos > 0 && <strong>{duracion(n.minutos)} · </strong>}
                  {fechaHora(n.fecha, idioma)} · {n.autor}
                </>
              }
            >
              {n.texto}
            </Apunte>
          ))}
        </Stack>
      </Panel>
    </Box>
  );
}

function Sesiones({ ficha, poner }: Parte) {
  const { t, idioma } = useT();
  const [editando, setEditando] = useState<Trabajo | "nueva" | null>(null);
  const moneda = useDatos(() => api.get<Config>("config"), []).datos?.MONEDA || "€";
  const suma = (k: "importe" | "horas") => ficha.sesiones.reduce((s, x) => s + Number(x[k]), 0);
  const nueva = ficha.abierta && (
    <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => setEditando("nueva")}>
      {t("sesion.nueva")}
    </Button>
  );
  return (
    <>
      {ficha.sesiones.length ? (
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" useFlexGap spacing={4} sx={{ flexWrap: "wrap", alignItems: "center" }}>
              <Dato nombre={t("sesion.horasFacturables")} valor={`${numero(suma("horas"), idioma)} h`} />
              <Dato nombre={t("sesion.importe")} valor={dinero(suma("importe"), moneda, idioma)} />
              <Box sx={{ ml: { sm: "auto" } }}>{nueva}</Box>
            </Stack>
          </Paper>
          <TablaSesiones lista={ficha.sesiones} moneda={moneda} corregir={setEditando} />
        </Stack>
      ) : (
        <Panel>
          <Vacio texto={t("ficha.sinSesiones")} accion={nueva} />
        </Panel>
      )}
      {editando && (
        <Sesion
          {...(editando === "nueva" ? { incidenciaId: ficha.id } : { sesion: editando })}
          cerrar={() => setEditando(null)}
          alGuardar={(f) => {
            setEditando(null);
            if (f) poner(f);
          }}
        />
      )}
    </>
  );
}

const MAXIMO = 10 * 1024 * 1024;
const enBase64 = (f: File) =>
  new Promise<string>((bien, mal) => {
    const lector = new FileReader();
    lector.onload = () => bien(String(lector.result).split(",")[1] ?? "");
    lector.onerror = () => mal(lector.error);
    lector.readAsDataURL(f);
  });

function Ficheros({ ficha, poner }: Parte) {
  const { t, idioma } = useT();
  const { ocupado, hacer } = useAccion();
  const campo = useRef<HTMLInputElement>(null);
  const subir = (f?: File) =>
    f &&
    hacer(async () => {
      if (!f.size) throw new Error(t("ficha.ficheroVacio"));
      if (f.size > MAXIMO) throw new Error(t("ficha.ficheroGrande"));
      const contenido = await enBase64(f).catch(() => {
        throw new Error(t("ficha.ficheroMal"));
      });
      poner(await api.post<Datos>(`incidencias/${ficha.id}/adjuntos`, { nombre: f.name, contenido }));
    }, "ficha.subido");
  return (
    <Panel
      accion={
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Button variant="outlined" startIcon={<UploadFileOutlined />} disabled={ocupado} onClick={() => campo.current?.click()} sx={{ whiteSpace: "nowrap", flex: "none" }}>
            {t("ficha.subir")}
          </Button>
          <Typography variant="body2" color="text.secondary">
            {t("ficha.subirAyuda")}
          </Typography>
          <input
            ref={campo}
            type="file"
            hidden
            aria-label={t("ficha.subir")}
            onChange={(e) => {
              void subir(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </Stack>
      }
    >
      {!ficha.adjuntos.length && <Vacio texto={t("ficha.sinFicheros")} />}
      <Stack divider={<Divider />}>
        {ficha.adjuntos.map((a) => (
          <Stack key={a.id} direction="row" spacing={1.5} sx={{ py: 1.25, alignItems: "center" }}>
            <AttachFileOutlined fontSize="small" color="disabled" />
            <Box sx={{ minWidth: 0 }}>
              <Link href={`api/incidencias/${ficha.id}/adjuntos/${a.id}`} download={a.nombre} sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                {a.nombre}
              </Link>
              <Typography variant="body2" color="text.secondary">
                {bytes(a.bytes, idioma)} · {fechaHora(a.fecha, idioma)}
              </Typography>
            </Box>
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}

function Historial({ ficha }: { ficha: Datos }) {
  const { t, idioma } = useT();
  return (
    <Panel>
      {!ficha.cambios.length && <Vacio texto={t("ficha.sinCambios")} />}
      <Stack divider={<Divider />}>
        {[...ficha.cambios].reverse().map((c, n) => (
          <Apunte
            key={n}
            cabeza={
              <>
                <strong>{c.campo}</strong> · {fechaHora(c.fecha, idioma)}
              </>
            }
          >
            {(c.antes ? c.antes + " → " : "") + c.despues}
          </Apunte>
        ))}
      </Stack>
    </Panel>
  );
}
