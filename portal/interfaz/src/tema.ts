import { createTheme, darken, getContrastRatio, lighten, type PaletteColor, type PaletteColorOptions, type ThemeOptions } from "@mui/material/styles";
import { enUS, esES } from "@mui/material/locale";
import type { Idioma } from "./i18n";

declare module "@mui/material/styles" {
  /** `marca` rellena botones y burbujas; `primary` es el mismo tono, legible como texto. */
  interface Palette {
    marca: PaletteColor;
  }
  interface PaletteOptions {
    marca: PaletteColorOptions;
  }
}

export type Modo = "light" | "dark";

const LOCAL = { es: esES, en: enUS };

/** El color de Odin; el resto es el del framework. */
type Marca = { color: string; color_texto: string; color_fondo: string };
const ODIN: Marca = { color: "#b05c0e", color_texto: "#9a520c", color_fondo: "" };

const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "");

/** El color, aclarado u oscurecido lo justo para leerse como texto sobre ese fondo. */
export function legible(color: string, fondo: string, oscuro: boolean) {
  for (let i = 0; i <= 20; i++) {
    const c = oscuro ? lighten(color, i / 20) : darken(color, i / 20);
    if (getContrastRatio(c, fondo) >= 4.5) return c;
  }
  return oscuro ? "#ffffff" : "#000000";
}

/** Aspecto «Mezcla» del estándar: fondo gris claro y estados en etiquetas suaves. */
export function crearTema(modo: Modo, idioma: Idioma, marca: Marca = ODIN) {
  const claro = modo === "light";
  const fondoPapel = claro ? "#ffffff" : "#1a1e24";
  const color = hex(marca.color);
  // En claro mandan los enlaces; en oscuro luce el color de los botones.
  const deTexto = claro ? hex(marca.color_texto) || color : color || hex(marca.color_texto);
  const primario = deTexto ? legible(deTexto, fondoPapel, !claro) : claro ? "#1d4f7a" : "#8fbde6";
  const relleno = color && (claro || getContrastRatio(color, fondoPapel) >= 3) ? color : primario;
  const lienzo = hex(marca.color_fondo);
  const fondoClaro = lienzo && getContrastRatio(lienzo, "#17202a") >= 10 ? lienzo : "#f4f6f8";
  const opciones: ThemeOptions = {
    palette: {
      mode: modo,
      primary: { main: primario },
      marca: { main: relleno, dark: darken(relleno, 0.1), contrastText: getContrastRatio("#ffffff", relleno) >= 4.5 ? "#ffffff" : "#17202a" },
      secondary: { main: claro ? "#56616f" : "#aab4c2" },
      success: { main: claro ? "#1b6b40" : "#6fcf97" },
      info: { main: claro ? "#1f5fa8" : "#7cc0f5" },
      warning: { main: claro ? "#8a4f00" : "#f2b45c" },
      error: { main: claro ? "#b3302a" : "#ff8a80" },
      background: { default: claro ? fondoClaro : "#111418", paper: fondoPapel },
      text: claro ? { primary: "#17202a", secondary: "#56616f" } : { primary: "#e8ebef", secondary: "#a7b0bc" },
      divider: claro ? "#dfe4ea" : "#2c323b",
    },
    shape: { borderRadius: 8 },
    typography: { fontSize: 14, fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { textTransform: "none", fontWeight: 600 },
          containedPrimary: ({ theme }) => ({
            color: theme.palette.marca.contrastText,
            backgroundColor: theme.palette.marca.main,
            "&:hover": { backgroundColor: theme.palette.marca.dark },
          }),
        },
      },
      MuiToggleButton: { styleOverrides: { root: { textTransform: "none" } } },
      MuiTab: { styleOverrides: { root: { textTransform: "none", fontWeight: 600 } } },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { backgroundImage: "none" }, outlined: { borderRadius: 12 } },
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 14 }, paperFullScreen: { borderRadius: 0 } } },
      MuiTextField: { defaultProps: { size: "small" } },
      MuiChip: {
        styleOverrides: {
          // Estados en etiqueta de fondo suave, sin borde.
          outlined: ({ theme, ownerState }) => {
            const c = ownerState.color && ownerState.color !== "default" ? theme.palette[ownerState.color] : null;
            return c
              ? { border: 0, fontWeight: 600, color: c.main, backgroundColor: `color-mix(in srgb, ${c.main} 14%, transparent)` }
              : { border: 0, fontWeight: 600, backgroundColor: theme.palette.action.selected };
          },
        },
      },
    },
  };
  return createTheme(opciones, LOCAL[idioma]);
}
