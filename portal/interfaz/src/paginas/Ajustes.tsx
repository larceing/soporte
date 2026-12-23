import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import { useNavigate, useParams } from "react-router-dom";
import { api, type Cliente, type Config, type Cuenta, type EnvioSindri, type EstadoSindri, type EstadoTareas, type LlaveAgente, type QuienAparte } from "../api";
import { Acciones, Campos, Cargando, Elegir, Fallo, Panel, TODO, useAccion, useAvisos, useDatos, useSinGuardar, Vacio } from "../componentes/comunes";
import { dinero, fechaHora } from "../formato";
import { useT } from "../i18n";

const SECCIONES = ["tarifas", "sindri", "tareas", "compartir", "agentes", "cuenta"] as const;
type Seccion = (typeof SECCIONES)[number];
const VISTA = { tarifas: Tarifas, sindri: Sindri, tareas: Tareas, compartir: Compartir, agentes: Agentes, cuenta: TuCuenta };

export function Ajustes() {
  const { t } = useT();
  const ir = useNavigate();
  const { seccion } = useParams();
  const abierta: Seccion = SECCIONES.find((s) => s === seccion) ?? "tarifas";
  const Vista = VISTA[abierta];
  return (
    <Stack spacing={2}>
      <Tabs value={abierta} onChange={(_, s: Seccion) => ir(`/ajustes/${s}`)} variant="scrollable" allowScrollButtonsMobile sx={{ borderBottom: 1, borderColor: "divider" }}>
        {SECCIONES.map((s) => (
          <Tab key={s} value={s} id={`a-${s}`} aria-controls="panel-ajustes" label={t(`aj.${s}`)} />
        ))}
      </Tabs>
      <Stack spacing={2} role="tabpanel" id="panel-ajustes" aria-labelledby={`a-${abierta}`}>
        <Vista />
      </Stack>
    </Stack>
  );
}

const Ayuda = ({ children }: { children: string }) => (
  <Typography color="text.secondary" sx={{ mb: 2 }}>
    {children}
  </Typography>
);

/** Un formulario que se rellena con lo guardado y sabe si ha cambiado. */
function useFormulario<T extends Record<string, string>>(id: string, guardado: T) {
  const huella = JSON.stringify(guardado);
  const [d, setD] = useState(guardado);
  useEffect(() => setD(JSON.parse(huella) as T), [huella]);
  const sucio = JSON.stringify(d) !== huella;
  useSinGuardar(id, sucio);
  const campo = (k: keyof T & string) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value })) });
  return { d, setD, sucio, campo };
}

// ── Tarifa y cliente ───────────────────────────────────────────────────────
function Tarifas() {
  const { datos, error, recargar } = useDatos(() => Promise.all([api.get<Config>("config"), api.get<Cliente[]>("clientes")]), []);
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!datos) return <Cargando />;
  return (
    <>
      <General cfg={datos[0]} recargar={recargar} />
      {/* Tu cliente: el primero tuyo; los que te comparten no se cambian aquí. */}
      <TuCliente cliente={datos[1].find((c) => !c.deOtro)} recargar={recargar} />
    </>
  );
}

const CFG = ["TARIFA_HORA", "HORAS_MINIMAS", "MONEDA", "IVA", "IRPF"] as const;
function General({ cfg, recargar }: { cfg: Config; recargar: () => Promise<void> }) {
  const { t } = useT();
  const { ocupado, hacer } = useAccion();
  const { d, sucio, campo } = useFormulario("cfg", Object.fromEntries(CFG.map((k) => [k, cfg[k] ?? ""])));
  return (
    <Panel titulo={t("aj.tarifaTitulo")}>
      <Campos>
        {CFG.map((k) => (
          <TextField key={k} label={t(`aj.${k}`)} type={k === "MONEDA" ? "text" : "number"} {...campo(k)} slotProps={{ htmlInput: k === "MONEDA" ? {} : { step: k === "HORAS_MINIMAS" ? 1 : 0.01, min: 0 } }} />
        ))}
      </Campos>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        {t("aj.tarifaAyuda")}
      </Typography>
      <Acciones>
        <Button
          variant="contained"
          disabled={ocupado || !sucio}
          onClick={() =>
            hacer(async () => {
              await api.put("config", d);
              await recargar();
            }, "aj.guardado")
          }
        >
          {t("app.guardar")}
        </Button>
      </Acciones>
    </Panel>
  );
}

const CLI = ["nombre", "tarifa_hora", "razon_social", "nif", "contacto", "email", "telefono", "direccion", "notas"] as const;
function TuCliente({ cliente, recargar }: { cliente?: Cliente; recargar: () => Promise<void> }) {
  const { t } = useT();
  const { ocupado, hacer } = useAccion();
  const { d, sucio, campo } = useFormulario("cliente", Object.fromEntries(CLI.map((k) => [k, String(cliente?.[k] ?? "")])));
  return (
    <Panel titulo={t("aj.cliente")}>
      <Campos>
        {CLI.map((k) => {
          const largo = k === "direccion" || k === "notas";
          return (
            <TextField
              key={k}
              label={t(`aj.c.${k}`)}
              type={k === "tarifa_hora" ? "number" : k === "email" ? "email" : "text"}
              placeholder={k === "tarifa_hora" ? t("aj.c.tarifaVacia") : undefined}
              {...(largo ? { multiline: true, minRows: 2, sx: TODO } : {})}
              {...campo(k)}
              slotProps={k === "tarifa_hora" ? { inputLabel: { shrink: true }, htmlInput: { step: 0.01, min: 0 } } : {}}
            />
          );
        })}
      </Campos>
      <Acciones>
        <Button
          variant="contained"
          disabled={ocupado || !sucio}
          onClick={() =>
            hacer(async () => {
              await api.post("clientes", { ...d, id: cliente?.id ?? "" });
              await recargar();
            }, "aj.clienteGuardado")
          }
        >
          {t("app.guardar")}
        </Button>
        <Button variant="outlined" startIcon={<DownloadOutlined />} href="api/exportar-sindri" download>
          {t("aj.descargar")}
        </Button>
      </Acciones>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        {t("aj.descargarAyuda")}
      </Typography>
    </Panel>
  );
}

// ── Conexiones ─────────────────────────────────────────────────────────────
const primeros = (e: { ref: string; error: string }[]) => e.slice(0, 3).map((x) => `${x.ref} (${x.error})`).join("; ") + (e.length > 3 ? "…" : "");

function useResumenSindri() {
  const { t, idioma } = useT();
  return (u: EnvioSindri) => {
    const f = fechaHora(u.cuando, idioma);
    if (!u.ok) return t("aj.fallo", { f, x: u.error ?? "" });
    const a = u.altas;
    return [
      t("aj.envioSindri", { e: u.empresa || "Sindri", f, p: u.pendientes - u.en_pedido, n: u.creado, a: u.actualizado, r: u.retirados }),
      u.en_pedido > 0 && t("aj.enPedido", { n: u.en_pedido }),
      a && a.clientes + a.servicios > 0 && t("aj.altas", { c: a.clientes, s: a.servicios }),
      u.errores.length > 0 && t("aj.errores", { n: u.errores.length, x: primeros(u.errores) }),
      u.aviso,
    ]
      .filter(Boolean)
      .join(" ");
  };
}
const tono = (u?: { ok: boolean; errores?: unknown[] } | null) => (!u ? "info" : !u.ok ? "error" : u.errores?.length ? "warning" : "success");

/** Dirección, llave y (en Tareas) proyecto. Sin llave nueva no se deja cambiar la dirección. */
function Conexion<E extends { configurado: boolean; url: string; desde: string | null; proyecto?: string }>({ ruta, e, poner, direccion, fija }: { ruta: "sindri" | "tareas"; e: E; poner: (e: E) => void; direccion: string; fija: boolean }) {
  const { t } = useT();
  const { confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const { d, setD, sucio, campo } = useFormulario(ruta, { url: e.url, llave: "", proyecto: e.proyecto ?? "" });
  const cambia = e.configurado && d.url.trim().replace(/\/+$/, "") !== e.url;
  const guardar = () =>
    hacer(async () => {
      const { proyecto, ...resto } = d;
      const nuevo = await api.put<E>(ruta, ruta === "tareas" ? { ...resto, proyecto } : resto);
      setD((x) => ({ ...x, llave: "" }));
      poner(nuevo);
    }, "aj.conexionGuardada");
  const quitar = async () => {
    if (!(await confirmar({ titulo: t("aj.quitar"), texto: t("aj.quitarTexto"), si: t("aj.quitar"), peligro: true }))) return;
    await hacer(async () => poner(await api.put<E>(ruta, { quitar: true })), "aj.llaveQuitada");
  };
  return (
    <>
      {!fija && (
        <Campos>
          <TextField type="url" label={direccion} {...campo("url")} />
          <TextField
            type="password"
            autoComplete="off"
            label={t("aj.llave")}
            required={cambia}
            error={cambia && !d.llave}
            helperText={cambia ? t("aj.llaveNueva") : e.configurado ? t("aj.llaveGuardada") : " "}
            {...campo("llave")}
          />
          {ruta === "tareas" && <TextField label={t("aj.proyecto")} {...campo("proyecto")} />}
        </Campos>
      )}
      <Acciones>
        {!fija && (
          <Button variant="contained" disabled={ocupado || !sucio || (cambia && !d.llave)} onClick={guardar}>
            {t("app.guardar")}
          </Button>
        )}
        <Button variant="outlined" disabled={ocupado} onClick={() => hacer(async () => poner(await api.post<E>(`${ruta}/enviar`)))}>
          {t("aj.enviar")}
        </Button>
        {!fija && e.configurado && (
          <Button color="error" disabled={ocupado} onClick={quitar}>
            {t("aj.quitar")}
          </Button>
        )}
      </Acciones>
    </>
  );
}

function Sindri() {
  const { t } = useT();
  const { confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const resumen = useResumenSindri();
  const { datos: e, error, recargar, poner } = useDatos(() => api.get<EstadoSindri>("sindri"), []);
  const [llave, setLlave] = useState("");
  useSinGuardar("mia", !!llave);
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!e) return <Cargando />;
  const m = e.mia;
  const texto = e.independiente ? t("aj.independiente") : !e.configurado ? t("aj.sinGeneral") : e.ultima ? resumen(e.ultima) : t("aj.conectado");
  const quitar = async () => {
    if (!(await confirmar({ titulo: t("aj.quitar"), texto: t("aj.miaQuitarTexto"), si: t("aj.quitar"), peligro: true }))) return;
    await hacer(async () => poner(await api.put<EstadoSindri>("sindri/mia", { quitar: true })), "aj.llaveQuitada");
  };
  return (
    <>
      <Panel titulo={t("aj.conexion")}>
        <Ayuda>{t("aj.sindriAyuda")}</Ayuda>
        <Alert severity={e.independiente ? "info" : tono(e.ultima)} sx={{ mb: 2, overflowWrap: "anywhere" }}>
          {[texto, e.personas.length > 0 && t("aj.personas", { x: e.personas.join(", ") }), e.desde === "entorno" && t("aj.delServidor")].filter(Boolean).join(" ")}
        </Alert>
        <Conexion ruta="sindri" e={e} poner={poner} direccion={t("aj.direccionSindri")} fija={e.desde === "entorno" || e.independiente} />
      </Panel>
      <Panel titulo={t("aj.miaTitulo")}>
        <Ayuda>{t("aj.miaAyuda")}</Ayuda>
        <Alert severity={m.enEspera ? "warning" : tono(m.ultima)} sx={{ mb: 2, overflowWrap: "anywhere" }}>
          {m.enEspera ? t("aj.miaEspera") : !m.configurada ? t("aj.miaNo") : m.ultima ? resumen(m.ultima) : t("aj.miaSi")}
        </Alert>
        <Campos>
          <TextField type="password" autoComplete="off" label={t("aj.miaLlave")} helperText={m.configurada ? t("aj.llaveGuardada") : " "} value={llave} onChange={(x) => setLlave(x.target.value)} />
        </Campos>
        <Acciones>
          <Button
            variant="contained"
            disabled={ocupado || !llave}
            onClick={() =>
              hacer(async () => {
                poner(await api.put<EstadoSindri>("sindri/mia", { llave }));
                setLlave("");
              }, "aj.conexionGuardada")
            }
          >
            {t("app.guardar")}
          </Button>
          {m.configurada && (
            <Button color="error" disabled={ocupado} onClick={quitar}>
              {t("aj.quitar")}
            </Button>
          )}
        </Acciones>
      </Panel>
      <TuTarifa />
    </>
  );
}

type Tarifa = { tarifa: number | null; porDefecto: number; seAplica: number; independiente: boolean };
function TuTarifa() {
  const { t, idioma } = useT();
  const { ocupado, hacer } = useAccion();
  const { datos, error, recargar, poner } = useDatos(() => Promise.all([api.get<Tarifa>("horas/tarifa"), api.get<Config>("config")]), []);
  const { d, sucio, campo } = useFormulario("tarifa", { tarifa: String(datos?.[0].tarifa ?? "") });
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!datos) return <Cargando />;
  const [x, cfg] = datos;
  return (
    <Panel titulo={t("aj.tuTarifa")}>
      <Ayuda>{t(x.independiente ? "aj.tuTarifaSola" : "aj.tuTarifaAyuda", { x: dinero(x.seAplica, cfg.MONEDA, idioma) })}</Ayuda>
      <Campos>
        <TextField type="number" label={t("aj.TARIFA_HORA")} placeholder={t("aj.porDefecto", { x: x.porDefecto })} {...campo("tarifa")} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: 0, step: 0.01 } }} />
      </Campos>
      <Acciones>
        <Button variant="contained" disabled={ocupado || !sucio} onClick={() => hacer(async () => poner([await api.put<Tarifa>("horas/tarifa", d), cfg]), "aj.tarifaGuardada")}>
          {t("app.guardar")}
        </Button>
      </Acciones>
    </Panel>
  );
}

function Tareas() {
  const { t, idioma } = useT();
  const { datos: e, error, recargar, poner } = useDatos(() => api.get<EstadoTareas>("tareas"), []);
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!e) return <Cargando />;
  const u = e.ultima;
  const f = u ? fechaHora(u.cuando, idioma) : "";
  const texto = !e.configurado
    ? t("aj.tareasNo")
    : !u
      ? t("aj.conectado")
      : !u.ok
        ? t("aj.fallo", { f, x: u.error ?? "" })
        : [t("aj.envioTareas", { p: u.proyecto, f, a: u.creadas, b: u.cambiadas, c: u.cerradas, d: u.reabiertas }), u.errores.length > 0 && t("aj.errores", { n: u.errores.length, x: primeros(u.errores) })].filter(Boolean).join(" ");
  return (
    <Panel titulo={t("aj.conexion")}>
      <Ayuda>{t("aj.tareasAyuda")}</Ayuda>
      <Alert severity={tono(u)} sx={{ mb: 2, overflowWrap: "anywhere" }}>
        {texto + (e.desde === "entorno" ? " " + t("aj.delServidor") : "")}
      </Alert>
      <Conexion ruta="tareas" e={e} poner={poner} direccion={t("aj.direccionTareas")} fija={e.desde === "entorno"} />
    </Panel>
  );
}

// ── Compartir ──────────────────────────────────────────────────────────────
type Que = "incidencias" | "clientes" | "horas";
type Permisos = { dejo: { usuario: string; que: Que }[]; meDejan: { de: string; que: Que }[] };
function Compartir() {
  const { t } = useT();
  const { ocupado, hacer } = useAccion();
  const { datos: p, error, recargar, poner } = useDatos(() => api.get<Permisos>("compartir"), []);
  const [usuario, setUsuario] = useState("");
  const [que, setQue] = useState<Que>("incidencias");
  const cambiar = (quien: string, cosa: Que, ver: boolean) => hacer(async () => poner(await api.put<Permisos>("compartir", { usuario: quien, que: cosa, ver })), ver ? "aj.compartido" : "aj.noCompartido");
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!p) return <Cargando />;
  const lista = (titulo: string, filas: { quien: string; que: Que }[], quitar?: boolean) =>
    filas.length > 0 && (
      <Box sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
          {titulo}
        </Typography>
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
          {filas.map((x) => (
            <Chip key={x.quien + x.que} label={`${x.quien}: ${t(`aj.q.${x.que}`)}`} onDelete={quitar ? () => void cambiar(x.quien, x.que, false) : undefined} />
          ))}
        </Stack>
      </Box>
    );
  return (
    <>
      <Panel titulo={t("aj.compartirTitulo")}>
        <Ayuda>{t("aj.compartirAyuda")}</Ayuda>
        {!p.dejo.length && <Ayuda>{t("aj.compartesNada")}</Ayuda>}
        {lista(t("aj.compartes"), p.dejo.map((x) => ({ quien: x.usuario, que: x.que })), true)}
        {lista(t("aj.teComparten"), p.meDejan.map((x) => ({ quien: x.de, que: x.que })))}
        <Campos>
          <TextField label={t("aj.compartirCon")} autoComplete="off" value={usuario} onChange={(e) => setUsuario(e.target.value)} slotProps={{ htmlInput: { autoCapitalize: "none" } }} />
          <Elegir nombre={t("aj.que")} valor={que} cambiar={(v) => setQue(v as Que)} opciones={(["incidencias", "clientes", "horas"] as const).map((q) => [q, t(`aj.q.${q}`)])} />
        </Campos>
        <Acciones>
          <Button
            variant="contained"
            disabled={ocupado || !usuario.trim()}
            onClick={async () => {
              if (await cambiar(usuario, que, true)) setUsuario("");
            }}
          >
            {t("aj.compartirSi")}
          </Button>
          <Button variant="outlined" disabled={ocupado || !usuario.trim()} onClick={() => cambiar(usuario, que, false)}>
            {t("aj.compartirNo")}
          </Button>
        </Acciones>
      </Panel>
      <Aparte />
    </>
  );
}

function Aparte() {
  const { t } = useT();
  const { confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const { datos: e, error, recargar, poner } = useDatos(() => api.get<QuienAparte>("sindri/aparte"), []);
  const [usuario, setUsuario] = useState("");
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!e) return <Cargando />;
  if (!e.puede) return null;
  const cambiar = (quien: string, aparte: boolean) =>
    hacer(async () => poner(await api.put<QuienAparte>("sindri/aparte", { usuario: quien, aparte })), aparte ? "aj.aparteHecho" : "aj.aparteDeshecho");
  const juntar = async (quien: string) => {
    if (await confirmar({ titulo: t("aj.aparteQuitar"), texto: t("aj.aparteQuitarTexto", { x: quien }), si: t("aj.aparteQuitar"), peligro: true })) await cambiar(quien, false);
  };
  return (
    <Panel titulo={t("aj.aparteTitulo")}>
      <Ayuda>{t("aj.aparteAyuda")}</Ayuda>
      {e.personas.length + e.aparte.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
            {t("aj.aparteLista")}
          </Typography>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
            {e.personas.map((x) => (
              <Chip key={x} label={x} />
            ))}
            {e.aparte.map((x) => (
              <Chip key={x} label={x} onDelete={() => void juntar(x)} />
            ))}
          </Stack>
        </Box>
      )}
      <Campos>
        <TextField label={t("aj.compartirCon")} autoComplete="off" value={usuario} onChange={(x) => setUsuario(x.target.value)} slotProps={{ htmlInput: { autoCapitalize: "none" } }} />
      </Campos>
      <Acciones>
        <Button
          variant="contained"
          disabled={ocupado || !usuario.trim()}
          onClick={async () => {
            if (await cambiar(usuario, true)) setUsuario("");
          }}
        >
          {t("aj.aparteSi")}
        </Button>
      </Acciones>
    </Panel>
  );
}

// ── Llaves de agente ───────────────────────────────────────────────────────
function Agentes() {
  const { t, idioma } = useT();
  const { avisar, confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const { datos, error, recargar } = useDatos(() => api.get<LlaveAgente[]>("llaves-agente"), []);
  const [d, setD] = useState({ nombre: "claude", nivel: "cambiar", dias: "" });
  const poner = (k: keyof typeof d) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const [creada, setCreada] = useState<{ nombre: string; llave: string } | null>(null);
  const revocar = async (k: LlaveAgente) => {
    if (!(await confirmar({ titulo: `${t("aj.revocar")}: ${k.nombre}`, texto: t("aj.revocarTexto"), si: t("aj.revocar"), peligro: true }))) return;
    await hacer(async () => {
      await api.post(`llaves-agente/${k.id}/revocar`);
      await recargar();
    }, "aj.llaveRevocada");
  };
  const cuando = (x: string | null) => (x ? fechaHora(x, idioma) : t("aj.d."));
  return (
    <>
      <Panel titulo={t("aj.agentes")}>
        <Ayuda>{t("aj.agentesAyuda")}</Ayuda>
        <Campos>
          <TextField label={t("aj.agenteNombre")} autoComplete="off" value={d.nombre} onChange={(e) => poner("nombre")(e.target.value)} />
          <Elegir nombre={t("aj.agentePuede")} valor={d.nivel} cambiar={poner("nivel")} opciones={(["cambiar", "consultar"] as const).map((n) => [n, t(`aj.n.${n}`)])} />
          <Elegir nombre={t("aj.caduca")} valor={d.dias} cambiar={poner("dias")} opciones={(["", "30", "90", "365"] as const).map((n) => [n, t(`aj.d.${n}`)])} />
        </Campos>
        <Acciones>
          <Button
            variant="contained"
            disabled={ocupado}
            onClick={() =>
              hacer(async () => {
                setCreada(await api.post("llaves-agente", { ...d, dias: d.dias || null }));
                await recargar();
              })
            }
          >
            {t("aj.crearLlave")}
          </Button>
        </Acciones>
        {creada && (
          <Alert
            severity="success"
            sx={{ mt: 2 }}
            action={
              <Button color="inherit" size="small" startIcon={<ContentCopyOutlined />} onClick={() => navigator.clipboard.writeText(creada.llave).then(() => avisar(t("aj.copiada")), (e) => avisar(String(e), true))}>
                {t("aj.copiar")}
              </Button>
            }
          >
            {t("aj.llaveCreada", { x: creada.nombre })}
            <Box component="code" sx={{ display: "block", mt: 0.5, overflowWrap: "anywhere" }}>
              {creada.llave}
            </Box>
          </Alert>
        )}
      </Panel>
      <Panel>
        {error ? (
          <Fallo texto={error} reintentar={recargar} />
        ) : !datos ? (
          <Cargando />
        ) : !datos.length ? (
          <Vacio texto={t("aj.sinLlaves")} />
        ) : (
          <TableContainer tabIndex={0} role="region" aria-label={t("aj.agentes")}>
            <Table size="small" sx={{ whiteSpace: "nowrap", "& tr:last-child td": { border: 0 } }}>
              <TableHead>
                <TableRow>
                  {[t("aj.agenteNombre"), t("aj.agentePuede"), t("aj.llave"), t("aj.caduca"), t("aj.usada"), t("inc.estado"), t("sesion.acciones")].map((c) => (
                    <TableCell key={c}>{c}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {datos.map((k) => {
                  const caducada = !!k.caduca && Date.parse(k.caduca) < Date.now();
                  return (
                    <TableRow key={k.id}>
                      <TableCell sx={{ fontWeight: 600 }}>{k.nombre}</TableCell>
                      <TableCell>{t(`aj.n.${k.nivel}`)}</TableCell>
                      <TableCell>
                        <code>…{k.final}</code>
                      </TableCell>
                      <TableCell>{cuando(k.caduca)}</TableCell>
                      <TableCell>{cuando(k.usada)}</TableCell>
                      <TableCell>
                        <Chip size="small" variant="outlined" color={k.revocada || caducada ? "default" : "success"} label={t(k.revocada ? "aj.revocada" : caducada ? "aj.caducada" : "aj.activa")} />
                      </TableCell>
                      <TableCell>
                        {!k.revocada && (
                          <Button size="small" color="error" disabled={ocupado} onClick={() => revocar(k)}>
                            {t("aj.revocar")}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Panel>
    </>
  );
}

// ── Tu cuenta ──────────────────────────────────────────────────────────────
function TuCuenta() {
  const { t } = useT();
  const { avisar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const { datos: c, error, recargar, poner } = useDatos(() => api.get<Cuenta>("cuenta"), []);
  const correo = useFormulario("email", useMemo(() => ({ email: c?.email ?? "" }), [c]));
  const clave = useFormulario("clave", CLAVE);
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!c) return <Cargando />;
  const mandar = (que: string) =>
    hacer(async () => {
      const r = await api.post<{ para: string }>(`cuenta/${que}`);
      avisar(t("aj.enviadoA", { x: r.para }));
    });
  return (
    <>
      <Panel titulo={t("aj.correoTitulo")}>
        <Ayuda>{t(c.correoActivo ? "aj.correoSi" : "aj.correoNo")}</Ayuda>
        <Campos>
          <TextField type="email" autoComplete="email" label={t("aj.tuCorreo")} {...correo.campo("email")} />
        </Campos>
        <Acciones>
          <Button variant="contained" disabled={ocupado || !correo.sucio} onClick={() => hacer(async () => poner(await api.put<Cuenta>("cuenta/email", correo.d)), "aj.correoGuardado")}>
            {t("aj.correoGuardar")}
          </Button>
          <Button variant="outlined" disabled={ocupado} onClick={() => mandar("correo-prueba")}>
            {t("aj.prueba")}
          </Button>
          <Button variant="outlined" disabled={ocupado} onClick={() => mandar("resumen")}>
            {t("aj.resumen")}
          </Button>
        </Acciones>
      </Panel>
      <Panel titulo={t("aj.clave")}>
        {c.keycloak ? (
          <Typography color="text.secondary">{t("aj.claveKeycloak")}</Typography>
        ) : (
          <>
            <Campos>
              <TextField type="password" autoComplete="current-password" label={t("aj.claveActual")} {...clave.campo("actual")} />
              <TextField type="password" autoComplete="new-password" label={t("restablecer.nueva")} {...clave.campo("nueva")} />
            </Campos>
            <Acciones>
              <Button
                variant="contained"
                disabled={ocupado || !clave.d.actual || !clave.d.nueva}
                onClick={() =>
                  hacer(async () => {
                    await api.post("cuenta/clave", clave.d);
                    clave.setD(CLAVE);
                  }, "aj.claveCambiada")
                }
              >
                {t("aj.claveCambiar")}
              </Button>
            </Acciones>
          </>
        )}
      </Panel>
    </>
  );
}
const CLAVE = { actual: "", nueva: "" };
