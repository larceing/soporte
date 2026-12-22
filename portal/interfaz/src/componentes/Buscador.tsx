import { useEffect, useMemo, useState } from "react";
import { Box, Button, Dialog, DialogContent, IconButton, InputAdornment, List, ListItemButton, ListItemIcon, ListItemText, TextField, Tooltip, Typography, useMediaQuery, type Theme } from "@mui/material";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useNavigate } from "react-router-dom";
import { api, type Incidencia } from "../api";
import { MENU } from "../App";
import { sinTildes } from "../formato";
import { useT } from "../i18n";
import { ChipEstado } from "./comunes";

export function Buscador() {
  const { t } = useT();
  const ir = useNavigate();
  const ancho = useMediaQuery((x: Theme) => x.breakpoints.up("md"));
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [lista, setLista] = useState<Incidencia[]>([]);
  const [marcado, setMarcado] = useState(0);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAbierto(true);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  useEffect(() => {
    if (!abierto) return;
    setQ("");
    api.get<Incidencia[]>("incidencias").then(setLista).catch(() => setLista([]));
  }, [abierto]);

  const hallado = useMemo(() => {
    const palabras = sinTildes(q).split(/\s+/).filter(Boolean);
    const encaja = (x: string) => palabras.every((p) => sinTildes(x).includes(p));
    return [
      ...MENU.filter((m) => encaja(t(m.clave))).map((m) => ({ a: m.a, texto: t(m.clave), Icono: m.Icono, i: null })),
      ...lista.filter((i) => encaja(`${i.titulo} ${i.codigo} #${i.id}`)).slice(0, 12).map((i) => ({ a: `/incidencias/${i.id}`, texto: i.titulo, Icono: null, i })),
    ];
  }, [q, lista, t]);
  const abrir = (a?: string) => {
    if (!a) return;
    setAbierto(false);
    ir(a);
  };

  return (
    <>
      {ancho ? (
        <Button variant="outlined" color="secondary" startIcon={<SearchOutlined />} onClick={() => setAbierto(true)} sx={{ minWidth: 220, justifyContent: "flex-start", borderColor: "divider", fontWeight: 500 }}>
          {t("buscar.titulo")}
          <Box component="kbd" sx={{ ml: "auto", pl: 2, font: "inherit", fontSize: 12 }}>
            Ctrl K
          </Box>
        </Button>
      ) : (
        <Tooltip title={t("buscar.titulo")}>
          <IconButton aria-label={t("buscar.titulo")} onClick={() => setAbierto(true)}>
            <SearchOutlined />
          </IconButton>
        </Tooltip>
      )}
      <Dialog open={abierto} onClose={() => setAbierto(false)} fullWidth maxWidth="sm" aria-label={t("buscar.titulo")} sx={{ "& .MuiDialog-container": { alignItems: "flex-start" } }}>
        <DialogContent sx={{ p: 2 }}>
          <TextField
            autoFocus
            fullWidth
            type="search"
            placeholder={t("buscar.campo")}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setMarcado(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setMarcado((m) => Math.max(0, Math.min(hallado.length - 1, m + (e.key === "ArrowDown" ? 1 : -1))));
              } else if (e.key === "Enter") abrir(hallado[marcado]?.a);
            }}
            slotProps={{
              htmlInput: { "aria-label": t("buscar.campo") },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchOutlined />
                  </InputAdornment>
                ),
              },
            }}
          />
          <List dense sx={{ mt: 1 }}>
            {hallado.map(({ a, texto, Icono, i }, n) => (
              <ListItemButton key={a} selected={n === marcado} onClick={() => abrir(a)} sx={{ borderRadius: 1, minHeight: 44, gap: 1 }}>
                {Icono && (
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <Icono fontSize="small" />
                  </ListItemIcon>
                )}
                <ListItemText primary={texto} secondary={i ? `${i.codigo} · #${i.id}` : undefined} slotProps={{ primary: { noWrap: true } }} />
                {i && <ChipEstado i={i} />}
              </ListItemButton>
            ))}
          </List>
          {!hallado.length && (
            <Typography color="text.secondary" sx={{ p: 2, textAlign: "center" }}>
              {t("buscar.nada")}
            </Typography>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
