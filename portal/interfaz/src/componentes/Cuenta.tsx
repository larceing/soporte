import { useState, type ElementType } from "react";
import { Box, Button, ButtonBase, type Theme, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, ListItemIcon, Menu, MenuItem, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import AppsOutlined from "@mui/icons-material/AppsOutlined";
import HelpOutlineOutlined from "@mui/icons-material/HelpOutlineOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import LogoutOutlined from "@mui/icons-material/LogoutOutlined";
import UnfoldMoreOutlined from "@mui/icons-material/UnfoldMoreOutlined";
import { Link as EnlaceRuta } from "react-router-dom";
import { api } from "../api";
import { useSesion } from "../sesion";
import { useT } from "../i18n";
import { Logo, useAvisos } from "./comunes";

/** Vuelve a la lista de aplicaciones. Va siempre lo primero, arriba a la izquierda. */
export function VolverAplicaciones({ corto }: { corto?: boolean }) {
  const { t } = useT();
  const { portada } = useSesion();
  const movil = useMediaQuery((x: Theme) => x.breakpoints.down("sm"));
  if (!portada) return null;
  const nombre = t("menu.aplicaciones");
  const aspecto = {
    minHeight: 44,
    borderRadius: "10px",
    color: "text.primary",
    bgcolor: "action.hover",
    border: 1,
    borderColor: "divider",
    "&:hover": { bgcolor: "action.selected" },
  };
  if (corto && movil)
    return (
      <Tooltip title={nombre}>
        <IconButton href={portada} aria-label={nombre} sx={{ ...aspecto, width: 44, flex: "none" }}>
          <AppsOutlined />
        </IconButton>
      </Tooltip>
    );
  return (
    <Button href={portada} fullWidth={!corto} startIcon={<AppsOutlined />} sx={{ ...aspecto, flex: "none", justifyContent: "flex-start", px: 1.5, mb: corto ? 0 : 1.5 }}>
      {nombre}
    </Button>
  );
}

function Iniciales({ nombre }: { nombre: string }) {
  const ini = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  return (
    <Box
      aria-hidden
      sx={{ width: 34, height: 34, flex: "none", borderRadius: "50%", bgcolor: "action.selected", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 700 }}
    >
      {ini || "?"}
    </Box>
  );
}

function AcercaDe({ cerrar }: { cerrar: () => void }) {
  const { t, de } = useT();
  const { app, version, entorno, usuario } = useSesion();
  const filas = [
    [t("app.version"), version],
    [t("acerca.entorno"), entorno.toUpperCase()],
    [t("acerca.usuario"), usuario.usuario],
    [t("acerca.permiso"), de(`rol.${usuario.rol}`, usuario.rol)],
  ];
  return (
    <Dialog open onClose={cerrar} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Logo />
        {app}
      </DialogTitle>
      <DialogContent>
        <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 3, rowGap: 1 }}>
          {filas.map(([nombre, valor]) => (
            <Box key={nombre} sx={{ display: "contents" }}>
              <Typography component="dt" variant="body2" color="text.secondary">
                {nombre}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: "anywhere" }}>
                {valor}
              </Typography>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={cerrar}>
          {t("app.cerrar")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Lo que en el móvil no cabe en la cabecera y pasa al menú de la persona. */
export type Extra = { nombre: string; Icono: ElementType; hacer: (ancla: HTMLElement) => void };

/** Menú de la persona: quién es, manual, información de la app y, lo último, salir. */
export function Cuenta({ corto, extras = [] }: { corto?: boolean; extras?: Extra[] }) {
  const { t, de, fallo } = useT();
  const { version, usuario, portada } = useSesion();
  const { avisar } = useAvisos();
  const [ancla, setAncla] = useState<HTMLElement | null>(null);
  const [acerca, setAcerca] = useState(false);
  const nombre = usuario.usuario;
  const cerrar = () => setAncla(null);
  const salir = async () => {
    try {
      const r = await api.post<{ salir?: string }>("logout");
      window.location.href = r.salir ?? "login";
    } catch (e) {
      avisar(fallo(e), true);
    }
  };
  const boton = { "aria-label": t("menu.cuenta", { x: nombre }), "aria-haspopup": "menu" as const, "aria-expanded": !!ancla };
  return (
    <>
      {corto ? (
        <IconButton {...boton} edge="end" onClick={(e) => setAncla(e.currentTarget)}>
          <Iniciales nombre={nombre} />
        </IconButton>
      ) : (
        <ButtonBase {...boton} onClick={(e) => setAncla(e.currentTarget)} sx={{ gap: 1.25, p: 1, borderRadius: 1, width: "100%", textAlign: "left", "&:hover": { bgcolor: "action.hover" } }}>
          <Iniciales nombre={nombre} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {nombre}
            </Typography>
            <Typography variant="caption" component="p" color="text.secondary" noWrap>
              {t("app.version")} {version}
            </Typography>
          </Box>
          <UnfoldMoreOutlined fontSize="small" sx={{ color: "text.secondary" }} />
        </ButtonBase>
      )}
      <Menu anchorEl={ancla} open={!!ancla} onClose={cerrar} slotProps={{ paper: { sx: { minWidth: 220, maxWidth: 320 } } }}>
        <Stack component="li" role="presentation" sx={{ px: 2, py: 1 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {nombre}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap>
            {de(`rol.${usuario.rol}`, usuario.rol)}
          </Typography>
        </Stack>
        <Divider component="li" role="presentation" />
        {portada && (
          <MenuItem component="a" href={portada}>
            <ListItemIcon>
              <AppsOutlined fontSize="small" />
            </ListItemIcon>
            {t("menu.aplicaciones")}
          </MenuItem>
        )}
        <MenuItem component={EnlaceRuta} to="/manual" onClick={cerrar}>
          <ListItemIcon>
            <HelpOutlineOutlined fontSize="small" />
          </ListItemIcon>
          {t("menu.manual")}
        </MenuItem>
        <MenuItem
          onClick={() => {
            cerrar();
            setAcerca(true);
          }}
        >
          <ListItemIcon>
            <InfoOutlined fontSize="small" />
          </ListItemIcon>
          {t("acerca.titulo")}
        </MenuItem>
        {extras.map(({ nombre: texto, Icono, hacer }) => (
          <MenuItem
            key={texto}
            onClick={() => {
              const donde = ancla;
              cerrar();
              if (donde) hacer(donde);
            }}
          >
            <ListItemIcon>
              <Icono fontSize="small" />
            </ListItemIcon>
            {texto}
          </MenuItem>
        ))}
        <Divider component="li" role="presentation" />
        <MenuItem onClick={salir}>
          <ListItemIcon>
            <LogoutOutlined fontSize="small" />
          </ListItemIcon>
          {t("menu.salir")}
        </MenuItem>
      </Menu>
      {acerca && <AcercaDe cerrar={() => setAcerca(false)} />}
    </>
  );
}
