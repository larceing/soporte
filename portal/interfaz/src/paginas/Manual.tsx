import { Box, Typography } from "@mui/material";
import { Panel } from "../componentes/comunes";
import { useT } from "../i18n";
import { MANUAL } from "../manual";

export function Manual() {
  const { idioma } = useT();
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "repeat(2, minmax(0, 1fr))", xl: "repeat(3, minmax(0, 1fr))" } }}>
      {MANUAL[idioma].map((c) => (
        <Panel key={c.titulo} titulo={c.titulo}>
          {c.parrafos.map((p) => (
            <Typography key={p} sx={{ mb: 1, "&:last-child": { mb: 0 } }}>
              {p}
            </Typography>
          ))}
        </Panel>
      ))}
    </Box>
  );
}
