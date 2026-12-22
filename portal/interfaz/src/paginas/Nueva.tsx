import { useState } from "react";
import { Button, TextField } from "@mui/material";
import PlayArrowOutlined from "@mui/icons-material/PlayArrowOutlined";
import { useNavigate } from "react-router-dom";
import { api, type Cliente, type Cronometro, type Ficha } from "../api";
import { opcionesCliente } from "../componentes/clientes";
import { Acciones, CampoFecha, Campos, Elegir, Panel, TODO, useAccion, useAvisos, useDatos, useSinGuardar } from "../componentes/comunes";
import { useT } from "../i18n";
import { useSesion } from "../sesion";

export function Nueva() {
  const { t, de } = useT();
  const { catalogo } = useSesion();
  const { marcar } = useAvisos();
  const ir = useNavigate();
  const { ocupado, hacer } = useAccion();
  const clientes = useDatos(() => api.get<Cliente[]>("clientes"), []).datos ?? [];
  const [d, setD] = useState({ tipo: "Incidencia", prioridad: "normal", limite: "", titulo: "", descripcion: "", clienteId: "" });
  const poner = (k: keyof typeof d) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  useSinGuardar("nueva", !!(d.titulo || d.descripcion));

  const crear = (empezar: boolean) =>
    hacer(async () => {
      if (empezar && (await api.get<Cronometro>("cronometro"))) throw new Error(t("nueva.ocupado"));
      const i = await api.post<Ficha>("incidencias", { ...d, clienteId: d.clienteId || null });
      marcar("nueva", false);
      // Ya está creada: si el cronómetro falla, se abre su ficha y se avisa.
      ir(`/incidencias/${i.id}`, { replace: true });
      if (!empezar) return;
      await api.post("cronometro/iniciar", { incidenciaId: i.id });
      ir("/");
    });
  return (
    <Panel>
      <Campos>
        <TextField autoFocus required label={t("inc.titulo")} value={d.titulo} onChange={(e) => poner("titulo")(e.target.value)} slotProps={{ htmlInput: { maxLength: 120 } }} sx={TODO} />
        <Elegir nombre={t("inc.tipo")} valor={d.tipo} cambiar={poner("tipo")} opciones={catalogo.tipos.map((x) => [x, de(`tipo.${x}`, x)])} />
        <Elegir nombre={t("inc.prioridad")} valor={d.prioridad} cambiar={poner("prioridad")} opciones={catalogo.prioridades.filter((p) => p.elegible).map((p) => [p.nombre, de(`prioridad.${p.nombre}`, p.texto)])} />
        <CampoFecha nombre={t("nueva.limite")} valor={d.limite} cambiar={poner("limite")} />
        <Elegir nombre={t("inc.cliente")} valor={d.clienteId} cambiar={poner("clienteId")} opciones={opcionesCliente(t, clientes)} />
        <TextField multiline minRows={6} label={t("inc.descripcion")} value={d.descripcion} onChange={(e) => poner("descripcion")(e.target.value)} sx={TODO} />
      </Campos>
      <Acciones>
        <Button variant="contained" startIcon={<PlayArrowOutlined />} disabled={ocupado} onClick={() => crear(true)}>
          {t("nueva.empezar")}
        </Button>
        <Button variant="outlined" disabled={ocupado} onClick={() => crear(false)}>
          {t("nueva.crear")}
        </Button>
      </Acciones>
    </Panel>
  );
}
