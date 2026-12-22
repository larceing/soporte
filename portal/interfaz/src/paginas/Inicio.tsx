import { useEffect, useState } from "react";
import { Box, Button, Card, CardActionArea, Link, Paper, Stack, Typography } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import StopOutlined from "@mui/icons-material/StopOutlined";
import { Link as EnlaceRuta, useNavigate } from "react-router-dom";
import { api, type Cronometro, type Incidencia } from "../api";
import { Cargando, Dato, Fallo, useDatos, vencida } from "../componentes/comunes";
import { Parar } from "../componentes/Dialogos";
import { Lista } from "../componentes/Lista";
import { fechaHora, LOCAL, reloj } from "../formato";
import { useT } from "../i18n";
import { porPrioridad } from "./Incidencias";

function Reloj({ inicio }: { inicio: string }) {
  const [ahora, setAhora] = useState(Date.now);
  useEffect(() => {
    const cada = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(cada);
  }, []);
  return (
    <Typography role="timer" sx={{ fontSize: { xs: 36, sm: 40 }, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>
      {reloj((ahora - Date.parse(inicio)) / 1000)}
    </Typography>
  );
}

export function Inicio() {
  const { t, idioma } = useT();
  const ir = useNavigate();
  const [parando, setParando] = useState(false);
  const { datos, error, recargar } = useDatos(() => Promise.all([api.get<Incidencia[]>("incidencias"), api.get<Cronometro>("cronometro")]), []);
  if (error) return <Fallo texto={error} reintentar={recargar} />;
  if (!datos) return <Cargando />;
  const [lista, crono] = datos;
  const abiertas = lista.filter((i) => i.abierta);
  const totales = [
    ["abiertas", t("inicio.abiertas"), abiertas.length],
    ["feedback", t("inicio.esperando"), abiertas.filter((i) => i.estado === "feedback").length],
    ["vencidas", t("inicio.vencidas"), abiertas.filter(vencida).length],
  ] as const;
  const primeras = [...abiertas].sort((a, b) => porPrioridad(a, b) || (a.limite || "9999").localeCompare(b.limite || "9999") || b.actualizada.localeCompare(a.actualizada)).slice(0, 8);

  return (
    <Stack spacing={2.5}>
      <Typography color="text.secondary" sx={{ "&::first-letter": { textTransform: "uppercase" } }}>
        {new Date().toLocaleDateString(LOCAL[idioma], { weekday: "long", day: "numeric", month: "long" })}
      </Typography>
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, ...(crono ? { borderColor: "marca.main", borderWidth: 2 } : {}) }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
          {crono && <Reloj inicio={crono.inicio} />}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {crono ? (
              <>
                <Link component={EnlaceRuta} to={`/incidencias/${crono.incidenciaId}`} color="text.primary" underline="hover" sx={{ fontWeight: 700, fontSize: 17, overflowWrap: "anywhere" }}>
                  {crono.titulo}
                </Link>
                <Typography variant="body2" color="text.secondary">
                  {t("inicio.desde", { id: crono.incidenciaId, x: fechaHora(crono.inicio, idioma) })}
                </Typography>
              </>
            ) : (
              <>
                <Typography variant="body2" color="text.secondary">
                  {t("inicio.crono")}
                </Typography>
                <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{t("inicio.libre")}</Typography>
              </>
            )}
          </Box>
          {crono ? (
            <Button variant="contained" size="large" startIcon={<StopOutlined />} onClick={() => setParando(true)}>
              {t("parar.parar")}
            </Button>
          ) : (
            <Button variant="contained" size="large" startIcon={<AddOutlined />} component={EnlaceRuta} to="/incidencias/nueva">
              {t("inc.nueva")}
            </Button>
          )}
        </Stack>
      </Paper>

      <Box sx={{ display: "grid", gap: { xs: 1, sm: 2 }, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {totales.map(([filtro, nombre, n]) => (
          <Card key={filtro} variant="outlined">
            <CardActionArea component={EnlaceRuta} to={`/incidencias?ver=${filtro}`} sx={{ p: { xs: 1.5, sm: 2 }, height: "100%" }}>
              <Dato nombre={nombre} valor={n} aviso={filtro === "vencidas" && n > 0} />
            </CardActionArea>
          </Card>
        ))}
      </Box>

      <Stack spacing={1}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography component="h2" sx={{ fontWeight: 700 }}>
            {t("inicio.prioridad")}
          </Typography>
          <Button component={EnlaceRuta} to="/incidencias">
            {t("inicio.todas")}
          </Button>
        </Stack>
        <Lista lista={primeras} vacio={t("inicio.vacio")} />
      </Stack>
      {parando && (
        <Parar
          cerrar={() => setParando(false)}
          alParar={(f) => {
            setParando(false);
            if (f) ir(`/incidencias/${f.id}/sesiones`);
            else void recargar();
          }}
        />
      )}
    </Stack>
  );
}
