import { useState, type ReactNode } from "react";
import { Box, Button, IconButton, Menu, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography, useMediaQuery, type Theme } from "@mui/material";
import EditOutlined from "@mui/icons-material/EditOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import type { Trabajo } from "../api";
import { dia, dinero, duracion, numero, tramo } from "../formato";
import { useT } from "../i18n";
import { ChipSituacion } from "./comunes";

/** Solo las propias que aún no están cobradas, facturadas ni en un pedido de Sindri. */
export const libre = (x: Trabajo) => !x.deOtro && ["PENDIENTE", "NO_COBRAR"].includes(x.situacion.clave);
export const editable = (x: Trabajo) => x.tipo === "TIEMPO" && libre(x);

export type Accion = { nombre: string; hacer: () => void };
function MasAcciones({ de, acciones }: { de: string; acciones: Accion[] }) {
  const { t } = useT();
  const [ancla, setAncla] = useState<HTMLElement | null>(null);
  if (!acciones.length) return null;
  return (
    <>
      <Tooltip title={t("sesion.acciones")}>
        <IconButton aria-label={`${t("sesion.acciones")}: ${de}`} aria-haspopup="menu" onClick={(e) => setAncla(e.currentTarget)}>
          <MoreVertOutlined />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={ancla} open={!!ancla} onClose={() => setAncla(null)}>
        {acciones.map((a) => (
          <MenuItem
            key={a.nombre}
            onClick={() => {
              setAncla(null);
              a.hacer();
            }}
          >
            {a.nombre}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/** Sesiones y gastos: tabla a todo el ancho y, en el móvil, tarjetas. */
export function TablaSesiones({ lista, moneda, corregir, acciones }: { lista: Trabajo[]; moneda: string; corregir?: (x: Trabajo) => void; acciones?: (x: Trabajo) => Accion[] }) {
  const { t, idioma } = useT();
  const ancha = useMediaQuery((x: Theme) => x.breakpoints.up("lg"));
  const conConcepto = !!acciones;
  const cuando = (x: Trabajo) => (x.inicio && x.fin ? tramo(x.inicio, x.fin, idioma) : "");
  const quien = (x: Trabajo) => x.codigo + (x.deOtro ? " · " + t("horas.de", { x: x.autor || t("horas.general") }) : "");
  const boton = (x: Trabajo): ReactNode =>
    acciones ? (
      <MasAcciones de={x.concepto} acciones={acciones(x)} />
    ) : (
      corregir &&
      editable(x) && (
        <Button size="small" startIcon={<EditOutlined />} onClick={() => corregir(x)}>
          {t("sesion.corregir")}
        </Button>
      )
    );
  if (!ancha)
    return (
      <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: "none" }}>
        {lista.map((x) => (
          <Paper key={x.id} variant="outlined" component="li" sx={{ p: 1.5 }}>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{conConcepto ? x.concepto : dia(x.dia)}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {[conConcepto && dia(x.dia), cuando(x), x.tipo === "UNICO" ? t("horas.gastoSuelto") : `${duracion(x.minutos)} · ${t("horas.a", { h: numero(x.horas, idioma), t: dinero(x.tarifa, moneda, idioma) })}`].filter(Boolean).join(" · ")}
                </Typography>
                {conConcepto && (
                  <Typography variant="caption" component="p" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {x.cliente} · {quien(x)}
                  </Typography>
                )}
              </Box>
              {conConcepto && boton(x)}
            </Stack>
            <Stack direction="row" useFlexGap spacing={1} sx={{ mt: 1, flexWrap: "wrap", alignItems: "center" }}>
              <ChipSituacion s={x.situacion} pedido={x.sindriPedido} />
              <Typography sx={{ fontWeight: 700, ml: "auto" }}>{dinero(x.importe, moneda, idioma)}</Typography>
              {!conConcepto && boton(x)}
            </Stack>
          </Paper>
        ))}
      </Stack>
    );
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" sx={{ "& td": { py: 1 }, "& tr:last-child td": { border: 0 } }}>
        <TableHead>
          <TableRow>
            <TableCell>{t("sesion.fecha")}</TableCell>
            {conConcepto && <TableCell>{t("horas.concepto")}</TableCell>}
            {conConcepto && <TableCell>{t("horas.cliente")}</TableCell>}
            <TableCell align="right">{t("sesion.real")}</TableCell>
            <TableCell align="right">{t("sesion.facturable")}</TableCell>
            <TableCell align="right">{t("sesion.importe")}</TableCell>
            <TableCell>{t("sesion.facturacion")}</TableCell>
            <TableCell align="right">{t("sesion.acciones")}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {lista.map((x) => (
            <TableRow key={x.id} hover>
              <TableCell sx={{ whiteSpace: "nowrap" }}>
                {dia(x.dia)}
                <Typography variant="caption" component="p" color="text.secondary">
                  {cuando(x)}
                </Typography>
              </TableCell>
              {conConcepto && (
                <TableCell sx={{ width: "40%" }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {x.concepto}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {quien(x)}
                  </Typography>
                </TableCell>
              )}
              {conConcepto && <TableCell>{x.cliente}</TableCell>}
              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                {x.tipo === "UNICO" ? t("horas.gastoSuelto") : duracion(x.minutos)}
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                {x.tipo === "UNICO" ? "—" : t("horas.a", { h: numero(x.horas, idioma), t: dinero(x.tarifa, moneda, idioma) })}
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: "nowrap", fontWeight: 700 }}>
                {dinero(x.importe, moneda, idioma)}
              </TableCell>
              <TableCell>
                <ChipSituacion s={x.situacion} pedido={x.sindriPedido} />
              </TableCell>
              <TableCell align="right">{boton(x)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
