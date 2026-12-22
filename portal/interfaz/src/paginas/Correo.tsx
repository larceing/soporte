import { useEffect, useRef, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Stack, TextField, Typography } from "@mui/material";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import SendOutlined from "@mui/icons-material/SendOutlined";
import { Link as EnlaceRuta, useSearchParams } from "react-router-dom";
import { api, type Cliente, type CorreoEnviado, type Ficha } from "../api";
import { Acciones, Campos, Cargando, Fallo, Panel, useAccion, useAvisos, useDatos, useSinGuardar, Vacio } from "../componentes/comunes";
import { fechaHora } from "../formato";
import { useT } from "../i18n";

const VACIO = { asunto: "", mensaje: "", botonTexto: "", botonUrl: "" };

export function Correo() {
  const { t, idioma } = useT();
  const { avisar, confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const [direccion, setDireccion] = useSearchParams();
  const incidenciaId = Number(direccion.get("incidencia")) || null;
  const [d, setD] = useState({ para: "", ...VACIO });
  const poner = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const [html, setHtml] = useState("");
  const enviados = useDatos(() => api.get<CorreoEnviado[]>("correo/enviados"), []);
  const incidencia = useDatos(async () => (incidenciaId ? api.get<Ficha>(`incidencias/${incidenciaId}`) : null), [incidenciaId]).datos;
  useSinGuardar("correo", !!(d.mensaje || d.botonUrl));

  // Por defecto, el correo del cliente.
  useEffect(() => {
    api
      .get<Cliente[]>("clientes")
      .then(([c]) => c?.email && setD((x) => (x.para ? x : { ...x, para: c.email })))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (incidencia) setD((x) => ({ ...x, asunto: `[${incidencia.codigo} #${incidencia.id}] ${incidencia.titulo}` }));
  }, [incidencia]);

  // La vista previa la hace el servidor con la misma plantilla que se envía.
  const turno = useRef(0);
  const { asunto, mensaje, botonTexto, botonUrl } = d;
  useEffect(() => {
    const mio = ++turno.current;
    const espera = setTimeout(() => {
      api
        .post<{ html: string }>("correo/vista", { asunto, mensaje, botonTexto, botonUrl })
        .then((r) => mio === turno.current && setHtml(r.html))
        .catch(() => undefined);
    }, 400);
    return () => clearTimeout(espera);
  }, [asunto, mensaje, botonTexto, botonUrl]);

  const enviar = async () => {
    const destinos = d.para.split(/[,;\s]+/).filter(Boolean).join(", ");
    if (!(await confirmar({ titulo: t("correo.confirmar"), texto: t("correo.confirmarTexto", { x: destinos || t("correo.sinDestino") }), si: t("correo.enviar") }))) return;
    await hacer(async () => {
      const r = await api.post<{ para: string[]; anotado: boolean }>("correo/enviar", { ...d, incidenciaId });
      setD((x) => ({ ...x, ...VACIO }));
      avisar([t("correo.enviado", { x: r.para.join(", ") }), incidenciaId && t(r.anotado ? "correo.anotado" : "correo.noAnotado")].filter(Boolean).join(" "));
      await enviados.recargar();
    });
  };

  return (
    <Stack spacing={2}>
      <Typography color="text.secondary">{t("correo.intro")}</Typography>
      {incidencia && (
        <Alert
          severity="info"
          action={
            <Button color="inherit" size="small" onClick={() => setDireccion({}, { replace: true })}>
              {t("correo.desligar")}
            </Button>
          }
        >
          {t("correo.ligado", { id: incidencia.id, x: incidencia.titulo })}
        </Alert>
      )}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { lg: "repeat(2, minmax(0, 1fr))" } }}>
        <Panel>
          <Stack spacing={2}>
            <TextField label={t("correo.para")} value={d.para} onChange={poner("para")} slotProps={{ htmlInput: { inputMode: "email", autoCapitalize: "none" } }} />
            <TextField label={t("correo.asunto")} value={d.asunto} onChange={poner("asunto")} slotProps={{ htmlInput: { maxLength: 200 } }} />
            <TextField multiline minRows={9} label={t("correo.mensaje")} value={d.mensaje} onChange={poner("mensaje")} helperText={t("correo.ayuda")} />
          </Stack>
          <Accordion disableGutters variant="outlined" sx={{ mt: 2, "&::before": { display: "none" } }}>
            <AccordionSummary expandIcon={<ExpandMoreOutlined />}><Typography>{t("correo.boton")}</Typography></AccordionSummary>
            <AccordionDetails>
              <Campos>
                <TextField label={t("correo.botonTexto")} value={d.botonTexto} onChange={poner("botonTexto")} slotProps={{ htmlInput: { maxLength: 60 } }} />
                <TextField type="url" label={t("correo.botonUrl")} placeholder="https://" value={d.botonUrl} onChange={poner("botonUrl")} slotProps={{ inputLabel: { shrink: true } }} />
              </Campos>
            </AccordionDetails>
          </Accordion>
          <Acciones>
            <Button variant="contained" startIcon={<SendOutlined />} disabled={ocupado} onClick={enviar}>
              {t("correo.enviar")}
            </Button>
            <Button variant="outlined" disabled={ocupado} onClick={() => setD((x) => ({ ...x, ...VACIO }))}>
              {t("correo.vaciar")}
            </Button>
          </Acciones>
        </Panel>
        <Panel titulo={t("correo.vista")}>
          <Box component="iframe" title={t("correo.vista")} sandbox="" srcDoc={html} sx={{ width: "100%", height: { xs: 420, lg: 520 }, border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "#fff", colorScheme: "light" }} />
        </Panel>
      </Box>
      <Panel titulo={t("correo.enviados")}>
        {enviados.error ? (
          <Fallo texto={enviados.error} reintentar={enviados.recargar} />
        ) : !enviados.datos ? (
          <Cargando />
        ) : !enviados.datos.length ? (
          <Vacio texto={t("correo.vacio")} />
        ) : (
          enviados.datos.map((c) => (
            <Accordion key={c.id} disableGutters elevation={0} sx={{ "&::before": { opacity: 1 }, bgcolor: "transparent" }}>
              <AccordionSummary expandIcon={<ExpandMoreOutlined />} sx={{ px: 0 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{c.asunto}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {fechaHora(c.enviadoEn, idioma)} · {t("correo.a", { x: c.para })}
                  </Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails sx={{ px: 0 }}>
                {c.adjunto && (
                  <Typography variant="body2" color="text.secondary">
                    {t("correo.adjunto", { x: c.adjunto })}
                  </Typography>
                )}
                <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{c.mensaje}</Typography>
                {c.incidenciaId && (
                  <Button component={EnlaceRuta} to={`/incidencias/${c.incidenciaId}/notas`} variant="outlined" size="small" sx={{ mt: 1.5 }}>
                    {t("horas.ver")}
                  </Button>
                )}
              </AccordionDetails>
            </Accordion>
          ))
        )}
      </Panel>
    </Stack>
  );
}
