// Lo que Odin añade a cada petición de Express.
declare namespace Express {
  interface Request {
    prefijo: string;
    peticion?: string;
    usuario?: any;
    agente?: any;
    rawBody?: any;
  }
}
