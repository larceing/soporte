import { useState, type FormEvent, type ReactNode } from "react";
import { Alert, Box, Button, Link, Paper, Stack, TextField, Typography } from "@mui/material";
import { api } from "../api";
import { Logo } from "../componentes/comunes";
import { useT } from "../i18n";

function Marco({ titulo, enviar, children }: { titulo: string; enviar: () => Promise<void>; children: ReactNode }) {
  const { fallo } = useT();
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const alEnviar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setOcupado(true);
    try {
      await enviar();
    } catch (x) {
      setError(fallo(x));
    }
    setOcupado(false);
  };
  return (
    <Box component="main" sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
      <Paper variant="outlined" component="form" onSubmit={alEnviar} sx={{ width: "100%", maxWidth: 400, p: { xs: 2.5, sm: 4 } }}>
        <Stack component="fieldset" disabled={ocupado} spacing={2} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <Logo tam={44} />
            <Typography component="h1" sx={{ fontSize: 22, fontWeight: 700 }}>
              {titulo}
            </Typography>
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
          {children}
        </Stack>
      </Paper>
    </Box>
  );
}
const GRANDE = { minHeight: 44 };

export function Entrar({ alEntrar }: { alEntrar: () => void }) {
  const { t } = useT();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [olvido, setOlvido] = useState(false);
  const [enviado, setEnviado] = useState(false);
  if (olvido)
    return (
      <Marco
        key="olvido"
        titulo="Odin"
        enviar={async () => {
          await api.post("recuperar", { usuario });
          setEnviado(true);
        }}
      >
        {enviado && <Alert severity="success">{t("entrar.enviado")}</Alert>}
        <TextField label={t("entrar.dato")} required autoFocus value={usuario} onChange={(e) => setUsuario(e.target.value)} slotProps={{ htmlInput: { autoCapitalize: "none" } }} />
        <Button type="submit" variant="contained" sx={GRANDE}>
          {t("entrar.enlace")}
        </Button>
        <Button onClick={() => setOlvido(false)}>{t("entrar.volver")}</Button>
      </Marco>
    );
  return (
    <Marco
      key="entrar"
      titulo="Odin"
      enviar={async () => {
        await api.post("login", { usuario, clave });
        alEntrar();
      }}
    >
      <TextField label={t("entrar.usuario")} required autoFocus autoComplete="username" value={usuario} onChange={(e) => setUsuario(e.target.value)} slotProps={{ htmlInput: { autoCapitalize: "none" } }} />
      <TextField label={t("entrar.clave")} required type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} />
      <Button type="submit" variant="contained" sx={GRANDE}>
        {t("entrar.entrar")}
      </Button>
      <Button
        onClick={() => {
          setEnviado(false);
          setOlvido(true);
        }}
      >
        {t("entrar.olvido")}
      </Button>
    </Marco>
  );
}

/** La pantalla del enlace de recuperación (/restablecer?token=…). */
export function Restablecer() {
  const { t } = useT();
  const [token] = useState(() => new URLSearchParams(location.search).get("token") ?? "");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [hecho, setHecho] = useState(false);
  return (
    <Marco
      titulo={t("restablecer.titulo")}
      enviar={async () => {
        if (nueva !== repetida) throw new Error(t("restablecer.distintas"));
        await api.post("restablecer", { token, nueva });
        setHecho(true);
      }}
    >
      {!token && <Alert severity="error">{t("restablecer.falta")}</Alert>}
      {hecho ? (
        <Alert severity="success">{t("restablecer.hecho")}</Alert>
      ) : (
        <>
          <TextField label={t("restablecer.nueva")} required type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} slotProps={{ htmlInput: { minLength: 10 } }} />
          <TextField label={t("restablecer.repetir")} required type="password" autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} slotProps={{ htmlInput: { minLength: 10 } }} />
          <Button type="submit" variant="contained" disabled={!token} sx={GRANDE}>
            {t("restablecer.guardar")}
          </Button>
        </>
      )}
      <Link href="login" sx={{ alignSelf: "center", py: 1 }}>
        {t("entrar.volver")}
      </Link>
    </Marco>
  );
}
