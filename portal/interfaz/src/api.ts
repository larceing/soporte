// Cliente de la API. Todas las rutas son relativas para que la app funcione bajo cualquier prefijo.

export type Opcion = { nombre: string; texto: string; elegible: boolean };
export type Catalogo = { tipos: string[]; estados: Opcion[]; prioridades: Opcion[] };
export type Situacion = { clave: "PENDIENTE" | "SINDRI" | "NO_COBRAR" | "COBRADO" | "FACTURADO"; texto: string };
export type Incidencia = {
  id: number;
  codigo: string;
  tipo: string;
  titulo: string;
  estado: string;
  estadoTexto: string;
  abierta: boolean;
  prioridad: string;
  prioridadTexto: string;
  limite: string;
  servicio: string;
  servicioAuto: string;
  dueno: string;
  clienteId: number | null;
  creada: string;
  actualizada: string;
  minutos: number;
};
export type Trabajo = {
  id: number;
  codigo: string;
  cliente: string;
  incidenciaId: number | null;
  concepto: string;
  detalle: string;
  dia: string;
  minutos: number;
  horas: number;
  horasManual: number | null;
  tarifa: number;
  importe: number;
  tipo: "TIEMPO" | "UNICO";
  estado: string;
  inicio: string | null;
  fin: string | null;
  autor: string | null;
  deOtro?: boolean;
  pagoId: number | null;
  pagoCodigo?: string;
  cobroDeshacible?: boolean;
  sindriPedido: string | null;
  situacion: Situacion;
};
export type Nota = { id: number; texto: string; minutos: number; fecha: string; autor: string };
export type Ficha = Incidencia & {
  descripcion: string;
  notas: Nota[];
  adjuntos: { id: number; nombre: string; bytes: number; fecha: string }[];
  cambios: { fecha: string; campo: string; antes: string; despues: string }[];
  sesiones: Trabajo[];
};
export type Cronometro = { incidenciaId: number; titulo: string; inicio: string } | null;
export type Cliente = {
  id: number;
  nombre: string;
  tarifa_hora: number | null;
  razon_social: string;
  nif: string;
  direccion: string;
  contacto: string;
  email: string;
  telefono: string;
  notas: string;
  deOtro?: boolean;
};
export type Config = { TARIFA_HORA: string; MONEDA: string; HORAS_MINIMAS: string; IVA: string; IRPF: string };
export type Servicio = { sku: string; name: string; area?: string; alias?: string };
export type Resumen = {
  totales: { cobrado: number; enSindri: number; pendiente: number };
  meses: { mes: string; cobrado: number; cobros: number; enSindri: number; pendiente: number; horas: number }[];
  cobros: { fecha: string; cliente: string; concepto: string; codigo: string; sesiones: number; horas: number; importe: number }[];
};
export type EnvioSindri = {
  ok: boolean;
  cuando: string;
  error?: string;
  empresa?: string;
  pendientes: number;
  en_pedido: number;
  creado: number;
  actualizado: number;
  retirados: number;
  altas?: { clientes: number; servicios: number };
  errores: { ref: string; error: string }[];
  aviso?: string;
};
export type EstadoSindri = {
  configurado: boolean;
  url: string;
  desde: "entorno" | "ajustes" | null;
  ultima: EnvioSindri | null;
  independiente: boolean;
  mia: { configurada: boolean; enEspera: boolean; ultima: EnvioSindri | null };
  personas: string[];
};
export type QuienAparte = { puede: boolean; personas: string[]; aparte: string[] };
export type EstadoTareas = {
  configurado: boolean;
  url: string;
  proyecto: string;
  desde: "entorno" | "ajustes" | null;
  ultima: {
    ok: boolean;
    cuando: string;
    error?: string;
    proyecto: string;
    creadas: number;
    cambiadas: number;
    cerradas: number;
    reabiertas: number;
    errores: { ref: string; error: string }[];
  } | null;
};
export type LlaveAgente = {
  id: number;
  nombre: string;
  nivel: "consultar" | "cambiar";
  final: string;
  caduca: string | null;
  usada: string | null;
  revocada: string | null;
};
export type Cuenta = { usuario: string; rol: string; email: string; correoActivo: boolean; keycloak: boolean };
export type CorreoEnviado = {
  id: number;
  incidenciaId: number | null;
  adjunto: string;
  para: string;
  asunto: string;
  mensaje: string;
  enviadoEn: string;
};
export type Sesion = {
  app: string;
  version: string;
  entorno: "dev" | "pro" | "local";
  portada: string;
  auth: "sso" | "local";
  usuario: { usuario: string; rol: string } | null;
};

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    public estado: number,
    public clave = "",
  ) {
    super(mensaje);
  }
}

let alCaducar: () => void = () => undefined;
/** Qué hacer cuando la API dice que ya no hay sesión. */
export function siCaduca(hacer: () => void) {
  alCaducar = hacer;
}

async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch("api/" + ruta, {
      method: metodo,
      credentials: "same-origin",
      headers: cuerpo === undefined ? {} : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("No hay conexión con el servidor. Comprueba la red y vuelve a intentarlo.", 0, "sin_conexion");
  }
  const datos = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 401 && datos?.clave === "sin_sesion") alCaducar();
    throw new ErrorApi(datos?.error || `Ha ocurrido un error (${r.status}).`, r.status, datos?.clave);
  }
  return datos as T;
}

export const api = {
  get: <T>(r: string) => pedir<T>("GET", r),
  post: <T = unknown>(r: string, c: unknown = {}) => pedir<T>("POST", r, c),
  put: <T = unknown>(r: string, c: unknown) => pedir<T>("PUT", r, c),
  patch: <T = unknown>(r: string, c: unknown) => pedir<T>("PATCH", r, c),
};
