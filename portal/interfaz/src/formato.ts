// Fechas, duraciones e importes. Los días ('AAAA-MM-DD') no pasan por la zona horaria.
export const LOCAL = { es: "es-ES", en: "en-GB" } as const;
type Idioma = keyof typeof LOCAL;

const dos = (n: number) => String(n).padStart(2, "0");

export const duracion = (minutos: number) => {
  const m = Math.abs(Number(minutos) || 0);
  if (!m) return "—";
  const h = Math.floor(m / 60);
  return (minutos < 0 ? "−" : "") + (h ? `${h} h ` : "") + `${m % 60} min`;
};
export const reloj = (segundos: number) => {
  const s = Math.max(0, Math.floor(segundos));
  return `${dos(Math.floor(s / 3600))}:${dos(Math.floor(s / 60) % 60)}:${dos(s % 60)}`;
};
export const dia = (valor: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};
export const fecha = (iso: string, i: Idioma) =>
  iso ? new Date(iso).toLocaleDateString(LOCAL[i], { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
export const fechaHora = (iso: string, i: Idioma) =>
  iso ? new Date(iso).toLocaleString(LOCAL[i], { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
export const hora = (iso: string, i: Idioma) => new Date(iso).toLocaleTimeString(LOCAL[i], { hour: "2-digit", minute: "2-digit" });
/** '09:45 – 14:30', o con el día de fin si acaba otro día. */
export const tramo = (inicio: string, fin: string, i: Idioma) =>
  hora(inicio, i) + " – " + (new Date(inicio).toDateString() === new Date(fin).toDateString() ? hora(fin, i) : fechaHora(fin, i));
export const mes = (valor: string, i: Idioma) => {
  const m = /^(\d{4})-(\d{2})$/.exec(valor);
  if (!m) return valor;
  const t = new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString(LOCAL[i], { month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const numero = (n: number, i: Idioma) => Number(n || 0).toLocaleString(LOCAL[i], { maximumFractionDigits: 2 });
export const dinero = (n: number, moneda: string, i: Idioma) =>
  Number(n || 0).toLocaleString(LOCAL[i], { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + moneda;
export const bytes = (n: number, i: Idioma) =>
  n >= 1048576 ? (n / 1048576).toLocaleString(LOCAL[i], { maximumFractionDigits: 1 }) + " MB" : `${Math.max(1, Math.round(n / 1024))} KB`;

export const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};
/** Un instante ISO en el formato de un campo datetime-local, en la hora del navegador, y al revés. */
export const aCampo = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
};
export const deCampo = (valor: string) => {
  const d = valor ? new Date(valor) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
};
/** Las horas que cobra Odin solo, como en el servidor: por hora empezada, con un mínimo. */
export const horasAuto = (minutos: number, minimas: number) => Math.max(minimas, minutos > 0 ? Math.floor(minutos / 60) + 1 : 0);
export const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
