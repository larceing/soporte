import { Box, Link, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery, type Theme } from "@mui/material";
import { Link as EnlaceRuta, useNavigate } from "react-router-dom";
import type { Incidencia } from "../api";
import { dia, duracion, fecha } from "../formato";
import { useT } from "../i18n";
import { alta, ChipEstado, ChipLimite, ChipPrioridad, vencida, Vacio } from "./comunes";

/** Incidencias: tabla a todo el ancho y, en el móvil, tarjetas. */
export function Lista({ lista, vacio }: { lista: Incidencia[]; vacio: string }) {
  const { t, de, idioma } = useT();
  const ir = useNavigate();
  const ancha = useMediaQuery((x: Theme) => x.breakpoints.up("lg"));
  if (!lista.length)
    return (
      <Paper variant="outlined">
        <Vacio texto={vacio} />
      </Paper>
    );
  if (!ancha)
    return (
      <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: "none" }}>
        {lista.map((i) => (
          <Paper key={i.id} variant="outlined" component="li">
            <Box component={EnlaceRuta} to={`/incidencias/${i.id}`} sx={{ display: "block", p: 1.5, color: "inherit", textDecoration: "none", borderRadius: "inherit", "&:hover": { bgcolor: "action.hover" } }}>
              <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{i.titulo}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                {i.codigo} · #{i.id} · {fecha(i.actualizada, idioma)}
                {i.minutos > 0 && ` · ${duracion(i.minutos)}`}
              </Typography>
              <Stack direction="row" useFlexGap spacing={0.75} sx={{ mt: 1, flexWrap: "wrap" }}>
                <ChipEstado i={i} />
                {i.abierta && alta(i) && <ChipPrioridad i={i} />}
                {i.abierta && <ChipLimite i={i} />}
              </Stack>
            </Box>
          </Paper>
        ))}
      </Stack>
    );
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" sx={{ "& td": { py: 1.1 }, "& tr:last-child td": { border: 0 } }}>
        <TableHead>
          <TableRow>
            <TableCell>{t("inc.titulo")}</TableCell>
            <TableCell>{t("inc.tipo")}</TableCell>
            <TableCell>{t("inc.estado")}</TableCell>
            <TableCell>{t("inc.prioridad")}</TableCell>
            <TableCell>{t("inc.limite")}</TableCell>
            <TableCell>{t("inc.actualizada")}</TableCell>
            <TableCell align="right">{t("inc.tiempo")}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {lista.map((i) => (
            <TableRow key={i.id} hover onClick={() => ir(`/incidencias/${i.id}`)} sx={{ cursor: "pointer" }}>
              <TableCell sx={{ width: "45%" }}>
                <Link component={EnlaceRuta} to={`/incidencias/${i.id}`} color="text.primary" underline="hover" sx={{ fontWeight: 600 }} onClick={(e) => e.stopPropagation()}>
                  {i.titulo}
                </Link>
                <Typography variant="caption" component="p" color="text.secondary">
                  {i.codigo} · #{i.id}
                </Typography>
              </TableCell>
              <TableCell>{de(`tipo.${i.tipo}`, i.tipo)}</TableCell>
              <TableCell>
                <ChipEstado i={i} />
              </TableCell>
              <TableCell>
                <ChipPrioridad i={i} />
              </TableCell>
              <TableCell sx={{ whiteSpace: "nowrap", ...(vencida(i) ? { color: "error.main", fontWeight: 600 } : {}) }}>{i.limite ? (vencida(i) ? t("inc.vencida", { x: dia(i.limite) }) : dia(i.limite)) : "—"}</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{fecha(i.actualizada, idioma)}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                {duracion(i.minutos)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
