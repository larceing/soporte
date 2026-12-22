import type { Cliente } from "../api";
import type { useT } from "../i18n";

/** A quién se cobra: los clientes que se ven y, si es otro, el que ya tenía. */
export function opcionesCliente(t: ReturnType<typeof useT>["t"], clientes: Cliente[], elegido = ""): [string, string][] {
  const lista: [string, string][] = clientes.map((c) => [String(c.id), c.deOtro ? t("inc.compartido", { x: c.nombre }) : c.nombre]);
  if (elegido && !lista.some(([id]) => id === elegido)) lista.unshift([elegido, t("inc.clienteAjeno")]);
  return [["", t("inc.miCliente")], ...lista];
}
