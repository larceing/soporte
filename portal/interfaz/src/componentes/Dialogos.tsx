import { useEffect, useState, type ReactNode } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, TextField, Typography, useMediaQuery, type Theme } from "@mui/material";
import { api, ErrorApi, type Config, type Cronometro, type Ficha, type Trabajo } from "../api";
import { aCampo, deCampo, dia, dinero, duracion, horasAuto, hoy, numero } from "../formato";
import { useT } from "../i18n";
import { CampoFecha, Campos, TODO, useAccion, useAvisos } from "./comunes";

export function Ventana({ titulo, cerrar, acciones, children }: { titulo: string; cerrar: () => void; acciones: ReactNode; children: ReactNode }) {
  const movil = useMediaQuery((x: Theme) => x.breakpoints.down("sm"));
  return (
    <Dialog open onClose={cerrar} fullWidth maxWidth="sm" fullScreen={movil}>
      <DialogTitle>{titulo}</DialogTitle>
      <DialogContent>{children}</DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1, p: 2, "& .MuiButton-root": { m: 0, minHeight: 40 } }}>{acciones}</DialogActions>
    </Dialog>
  );
}

/** Parar el cronómetro: guarda el tiempo como sesión, o lo descarta. */
export function Parar({ cerrar, alParar }: { cerrar: () => void; alParar: (ficha: Ficha | null) => void }) {
  const { t, fallo } = useT();
  const { avisar, confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const [texto, setTexto] = useState("");
  const parar = () =>
    hacer(async () => {
      try {
        const r = await api.post<{ recortado: boolean; incidencia: Ficha }>("cronometro/parar", { texto });
        if (r.recortado) avisar(t("parar.recortado"));
        alParar(r.incidencia);
      } catch (e) {
        // El servidor puede haberlo detenido por su cuenta: entonces no hay nada que seguir.
        const sigue = await api.get<Cronometro>("cronometro").catch(() => ({}));
        if (!sigue) alParar(null);
        throw e instanceof ErrorApi ? e : new Error(fallo(e));
      }
    });
  const descartar = async () => {
    if (!(await confirmar({ titulo: t("parar.descartarTitulo"), texto: t("parar.descartarTexto"), si: t("parar.descartarSi"), peligro: true }))) return;
    await hacer(async () => {
      await api.post("cronometro/descartar");
      alParar(null);
    });
  };
  return (
    <Ventana
      titulo={t("parar.titulo")}
      cerrar={cerrar}
      acciones={
        <>
          <Button color="error" disabled={ocupado} onClick={descartar} sx={{ mr: "auto" }}>
            {t("parar.descartar")}
          </Button>
          <Button onClick={cerrar}>{t("parar.seguir")}</Button>
          <Button variant="contained" disabled={ocupado} onClick={parar}>
            {t("parar.titulo")}
          </Button>
        </>
      }
    >
      <DialogContentText sx={{ mb: 2 }}>{t("parar.texto")}</DialogContentText>
      <TextField autoFocus fullWidth multiline minRows={4} label={t("sesion.que")} value={texto} onChange={(e) => setTexto(e.target.value)} />
    </Ventana>
  );
}

/** Corregir una sesión de trabajo o apuntar una que no se midió. */
export function Sesion({ sesion, incidenciaId, cerrar, alGuardar }: { sesion?: Trabajo; incidenciaId?: number; cerrar: () => void; alGuardar: (f: Ficha | null) => void }) {
  const { t, idioma } = useT();
  const { ocupado, hacer } = useAccion();
  const [cfg, setCfg] = useState<Config | null>(null);
  const [inicio, setInicio] = useState(() => aCampo(sesion ? sesion.inicio : new Date(Date.now() - 3600000).toISOString()));
  const [fin, setFin] = useState(() => aCampo(sesion ? sesion.fin : new Date().toISOString()));
  const [horas, setHoras] = useState(sesion?.horasManual != null ? String(Number(sesion.horasManual)) : "");
  const [texto, setTexto] = useState(sesion?.detalle ?? "");
  useEffect(() => {
    api.get<Config>("config").then(setCfg).catch(() => undefined);
  }, []);
  const a = deCampo(inicio);
  const b = deCampo(fin);
  const minutos = a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 60000) : 0;
  const cobradas = horas ? Number(horas) : horasAuto(minutos, Number(cfg?.HORAS_MINIMAS || 1));

  const guardar = () =>
    hacer(
      async () => {
        const datos = { inicio: a, fin: b, texto };
        alGuardar(
          sesion
            ? ((await api.put<{ incidencia?: Ficha }>(`trabajos/${sesion.id}`, { ...datos, horas })).incidencia ?? null)
            : await api.post<Ficha>(`incidencias/${incidenciaId}/notas`, datos),
        );
      },
      sesion ? "sesion.corregida" : "sesion.anadida",
    );
  return (
    <Ventana
      titulo={t(sesion ? "sesion.tituloCorregir" : "sesion.tituloNueva")}
      cerrar={cerrar}
      acciones={
        <>
          <Button onClick={cerrar}>{t("app.cancelar")}</Button>
          <Button variant="contained" disabled={ocupado} onClick={guardar}>
            {t("app.guardar")}
          </Button>
        </>
      }
    >
      <DialogContentText sx={{ mb: 2 }}>{t(sesion ? "sesion.ayudaCorregir" : "sesion.ayudaNueva")}</DialogContentText>
      <Campos>
        <CampoFecha tipo="datetime-local" nombre={t("sesion.inicio")} valor={inicio} cambiar={setInicio} autoFocus />
        <CampoFecha tipo="datetime-local" nombre={t("sesion.fin")} valor={fin} cambiar={setFin} />
        {sesion && (
          <TextField type="number" label={t("sesion.horas")} placeholder={t("sesion.auto")} value={horas} onChange={(e) => setHoras(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: 0.25, max: 48, step: 0.25 } }} />
        )}
        <TextField multiline minRows={3} label={t("sesion.que")} value={texto} onChange={(e) => setTexto(e.target.value)} sx={TODO} />
      </Campos>
      <Typography role="status" color="text.secondary" sx={{ mt: 1.5, minHeight: 24 }}>
        {minutos > 0 && t(horas ? "sesion.duracionMano" : "sesion.duracion", { a: duracion(minutos), b: numero(cobradas, idioma) })}
      </Typography>
    </Ventana>
  );
}

/** Las sesiones que se cobraron fuera de Sindri se apuntan aquí para no volver a facturarlas. */
export function Cobro({ lista, moneda, cerrar, alGuardar }: { lista: Trabajo[]; moneda: string; cerrar: () => void; alGuardar: () => void }) {
  const { t, idioma } = useT();
  const { avisar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const [fecha, setFecha] = useState(hoy);
  const [concepto, setConcepto] = useState("");
  const [nota, setNota] = useState("");
  const dias = lista.map((x) => x.dia).sort();
  const enSindri = lista.filter((x) => x.sindriPedido).length;
  const guardar = () =>
    hacer(async () => {
      const r = await api.post<{ codigo: string; sesiones: number; importe: number }>("cobros", { ids: lista.map((x) => x.id), fecha, concepto, nota });
      avisar(t("cobro.hecho", { c: r.codigo, n: r.sesiones, i: dinero(r.importe, moneda, idioma) }));
      alGuardar();
    });
  return (
    <Ventana
      titulo={t("cobro.titulo")}
      cerrar={cerrar}
      acciones={
        <>
          <Button onClick={cerrar}>{t("app.cancelar")}</Button>
          <Button variant="contained" disabled={ocupado} onClick={guardar}>
            {t("cobro.titulo")}
          </Button>
        </>
      }
    >
      <DialogContentText sx={{ mb: 2 }}>
        {t("cobro.ayuda", { n: lista.length, c: [...new Set(lista.map((x) => x.cliente))].join(", "), a: dia(dias[0]!), b: dia(dias.at(-1)!), i: dinero(lista.reduce((s, x) => s + Number(x.importe), 0), moneda, idioma) })}
        {enSindri > 0 && " " + t("cobro.enSindri", { n: enSindri })}
      </DialogContentText>
      <Campos>
        <CampoFecha nombre={t("cobro.fecha")} valor={fecha} cambiar={setFecha} />
        <TextField label={t("horas.concepto")} value={concepto} onChange={(e) => setConcepto(e.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }} />
        <TextField multiline minRows={2} label={t("cobro.nota")} value={nota} onChange={(e) => setNota(e.target.value)} sx={TODO} />
      </Campos>
    </Ventana>
  );
}

export function Gasto({ cerrar, alGuardar }: { cerrar: () => void; alGuardar: () => void }) {
  const { t } = useT();
  const { ocupado, hacer } = useAccion();
  const [g, setG] = useState({ concepto: "", importe: "", dia: hoy(), detalle: "" });
  const poner = (k: keyof typeof g) => (v: string) => setG((x) => ({ ...x, [k]: v }));
  return (
    <Ventana
      titulo={t("horas.gasto")}
      cerrar={cerrar}
      acciones={
        <>
          <Button onClick={cerrar}>{t("app.cancelar")}</Button>
          <Button
            variant="contained"
            disabled={ocupado}
            onClick={() =>
              hacer(async () => {
                await api.post("trabajos/gasto", g);
                alGuardar();
              }, "horas.gastoGuardado")
            }
          >
            {t("app.guardar")}
          </Button>
        </>
      }
    >
      <Stack sx={{ pt: 1 }}>
        <Campos>
          <TextField autoFocus label={t("horas.concepto")} value={g.concepto} onChange={(e) => poner("concepto")(e.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }} sx={TODO} />
          <TextField type="number" label={t("sesion.importe")} value={g.importe} onChange={(e) => poner("importe")(e.target.value)} slotProps={{ htmlInput: { min: 0, step: 0.01, inputMode: "decimal" } }} />
          <CampoFecha nombre={t("horas.fecha")} valor={g.dia} cambiar={poner("dia")} />
          <TextField multiline minRows={3} label={t("horas.detalle")} value={g.detalle} onChange={(e) => poner("detalle")(e.target.value)} sx={TODO} />
        </Campos>
      </Stack>
    </Ventana>
  );
}
