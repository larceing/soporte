import { useEffect, useRef, useState, type ElementType } from "react";
import { BottomNavigation, BottomNavigationAction, Box, Button, Chip, Drawer, IconButton, List, ListItem, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Paper, Stack, Tooltip, Typography, useMediaQuery, useTheme } from "@mui/material";
import BugReportOutlined from "@mui/icons-material/BugReportOutlined";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import HelpOutlineOutlined from "@mui/icons-material/HelpOutlineOutlined";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import MailOutlined from "@mui/icons-material/MailOutlined";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import TranslateOutlined from "@mui/icons-material/TranslateOutlined";
import { Link as EnlaceRuta, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Buscador } from "./componentes/Buscador";
import { Cuenta, VolverAplicaciones } from "./componentes/Cuenta";
import { Logo } from "./componentes/comunes";
import { IDIOMAS, useT, type Clave, type Idioma } from "./i18n";
import { Ajustes } from "./paginas/Ajustes";
import { Correo } from "./paginas/Correo";
import { Ficha } from "./paginas/Ficha";
import { Horas } from "./paginas/Horas";
import { Incidencias } from "./paginas/Incidencias";
import { Inicio } from "./paginas/Inicio";
import { Manual } from "./paginas/Manual";
import { Nueva } from "./paginas/Nueva";
import { useSesion } from "./sesion";

const ANCHO = 232;

export type Entrada = { a: string; clave: Clave; Icono: ElementType; movil?: boolean };
// `movil: false` = no cabe abajo en el móvil; se llega por el menú de la persona.
export const MENU: Entrada[] = [
  { a: "/", clave: "menu.inicio", Icono: HomeOutlined },
  { a: "/incidencias", clave: "menu.incidencias", Icono: BugReportOutlined },
  { a: "/horas", clave: "menu.horas", Icono: ScheduleOutlined },
  { a: "/correo", clave: "menu.correo", Icono: MailOutlined },
  { a: "/ajustes", clave: "menu.ajustes", Icono: SettingsOutlined },
  { a: "/manual", clave: "menu.manual", Icono: HelpOutlineOutlined, movil: false },
];
const activa = (ruta: string, a: string) => (a === "/" ? ruta === "/" : ruta === a || ruta.startsWith(a + "/"));

export function App({ alternarTema }: { alternarTema: () => void }) {
  const { t, idioma, cambiar } = useT();
  const { app, entorno } = useSesion();
  const tema = useTheme();
  const ancho = useMediaQuery(tema.breakpoints.up("md"));
  const movil = useMediaQuery(tema.breakpoints.down("sm"));
  const { pathname } = useLocation();
  const principal = useRef<HTMLElement>(null);
  const [menuIdioma, setMenuIdioma] = useState<HTMLElement | null>(null);
  const actual = MENU.find((m) => activa(pathname, m.a));
  const titulo = pathname === "/incidencias/nueva" ? t("inc.nueva") : actual ? t(actual.clave) : app;
  const oscuro = tema.palette.mode === "dark";

  useEffect(() => {
    document.title = `${titulo} · ${app}`;
    window.scrollTo(0, 0);
  }, [titulo, app, pathname]);

  return (
    <Box sx={{ minHeight: "100vh" }}>
      <Button variant="contained" onClick={() => principal.current?.focus()} sx={{ position: "fixed", left: 8, top: -80, zIndex: 2000, "&:focus": { top: 8 } }}>
        {t("menu.saltar")}
      </Button>

      {ancho && (
        <Drawer variant="permanent" slotProps={{ paper: { sx: { width: ANCHO, px: 1.25, py: 1.75 } } }}>
          <VolverAplicaciones />
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", px: 1, pb: 1 }}>
            <Logo />
            <Typography noWrap sx={{ fontWeight: 700, fontSize: 17 }}>
              {app}
            </Typography>
          </Stack>
          <Box component="nav" aria-label={app} sx={{ overflowY: "auto", flex: 1 }}>
            <List
              dense
              subheader={
                <ListSubheader disableSticky sx={{ bgcolor: "transparent", lineHeight: "32px", px: 1.25 }}>
                  {t("menu.trabajo")}
                </ListSubheader>
              }
            >
              {MENU.map(({ a, clave, Icono }) => {
                const si = activa(pathname, a);
                return (
                  <ListItem key={a} disablePadding sx={{ mb: 0.25 }}>
                    <ListItemButton component={EnlaceRuta} to={a} selected={si} aria-current={si ? "page" : undefined} sx={{ borderRadius: 1, minHeight: 40, px: 1.25 }}>
                      <ListItemIcon sx={{ minWidth: 32, color: si ? "primary.main" : undefined }}>
                        <Icono fontSize="small" />
                      </ListItemIcon>
                      <ListItemText primary={t(clave)} slotProps={{ primary: { noWrap: true, sx: { fontSize: "body2.fontSize", fontWeight: si ? 700 : 500, color: si ? "primary.main" : "text.secondary" } } }} />
                    </ListItemButton>
                  </ListItem>
                );
              })}
            </List>
          </Box>
          <Box sx={{ pt: 1, borderTop: 1, borderColor: "divider" }}>
            <Cuenta />
          </Box>
        </Drawer>
      )}

      <Box sx={{ ml: { md: `${ANCHO}px` } }}>
        <Stack
          component="header"
          direction="row"
          spacing={{ xs: 0.25, sm: 1 }}
          sx={{ position: "sticky", top: 0, zIndex: 10, height: 60, px: { xs: 2, md: 3 }, alignItems: "center", bgcolor: "background.paper", borderBottom: 1, borderColor: "divider" }}
        >
          {!ancho && (
            <Box sx={{ pr: 1.25, display: "flex", alignItems: "center", gap: 1.25 }}>
              <VolverAplicaciones corto />
              <Logo />
            </Box>
          )}
          <Box sx={{ minWidth: 0 }}>
            {!ancho && (
              <Typography variant="caption" component="p" color="text.secondary" noWrap sx={{ lineHeight: 1.2 }}>
                {app}
              </Typography>
            )}
            <Typography component="h1" noWrap sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>
              {titulo}
            </Typography>
          </Box>
          {entorno === "dev" && <Chip size="small" variant="outlined" color="warning" label="DEV" />}
          <Box sx={{ flex: 1 }} />
          <Buscador />
          {!movil && (
            <Tooltip title={t("menu.idioma")}>
              <IconButton aria-label={t("menu.idioma")} aria-haspopup="menu" onClick={(e) => setMenuIdioma(e.currentTarget)}>
                <TranslateOutlined />
              </IconButton>
            </Tooltip>
          )}
          <Menu anchorEl={menuIdioma} open={!!menuIdioma} onClose={() => setMenuIdioma(null)}>
            {(Object.keys(IDIOMAS) as Idioma[]).map((i) => (
              <MenuItem
                key={i}
                lang={i}
                selected={i === idioma}
                onClick={() => {
                  cambiar(i);
                  setMenuIdioma(null);
                }}
              >
                {IDIOMAS[i]}
              </MenuItem>
            ))}
          </Menu>
          {!movil && (
            <Tooltip title={t("menu.tema")}>
              <IconButton aria-label={t("menu.tema")} onClick={alternarTema}>
                {oscuro ? <LightModeOutlined /> : <DarkModeOutlined />}
              </IconButton>
            </Tooltip>
          )}
          {!ancho && (
            <Cuenta
              corto
              extras={
                movil
                  ? [
                      { nombre: t("menu.idioma"), Icono: TranslateOutlined, hacer: setMenuIdioma },
                      { nombre: t("menu.tema"), Icono: oscuro ? LightModeOutlined : DarkModeOutlined, hacer: alternarTema },
                    ]
                  : []
              }
            />
          )}
        </Stack>
        <Box component="main" ref={principal} tabIndex={-1} sx={{ p: { xs: 2, md: 3 }, pb: { xs: 12, md: 6 }, outline: 0, minWidth: 0 }}>
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/incidencias" element={<Incidencias />} />
            <Route path="/incidencias/nueva" element={<Nueva />} />
            <Route path="/incidencias/:id/:pestana?" element={<Ficha />} />
            <Route path="/horas" element={<Horas />} />
            <Route path="/correo" element={<Correo />} />
            <Route path="/ajustes/:seccion?" element={<Ajustes />} />
            <Route path="/manual" element={<Manual />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Box>
      </Box>

      {!ancho && (
        <Paper component="nav" square aria-label={app} sx={{ position: "fixed", insetInline: 0, bottom: 0, zIndex: 10, borderTop: 1, borderColor: "divider", pb: "env(safe-area-inset-bottom, 0px)" }}>
          <BottomNavigation showLabels value={actual?.a ?? false} sx={{ bgcolor: "transparent", height: 60 }}>
            {MENU.filter((m) => m.movil !== false).map(({ a, clave, Icono }) => (
              <BottomNavigationAction
                key={a}
                value={a}
                label={t(clave)}
                component={EnlaceRuta}
                to={a}
                aria-current={actual?.a === a ? "page" : undefined}
                icon={<Icono fontSize="small" />}
                sx={{ minWidth: 0, px: 0.25, "& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected": { fontSize: 12 } }}
              />
            ))}
          </BottomNavigation>
        </Paper>
      )}
    </Box>
  );
}
