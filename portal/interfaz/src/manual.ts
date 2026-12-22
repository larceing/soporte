import type { Idioma } from "./i18n";

export type Capitulo = { titulo: string; parrafos: string[] };

export const MANUAL: Record<Idioma, Capitulo[]> = {
  es: [
    { titulo: "Qué es Odin", parrafos: ["Odin guarda las incidencias y peticiones, lo que se hace en cada una y el tiempo que lleva.", "Las horas pendientes llegan solas a Sindri, donde se facturan. Cada incidencia abierta tiene su tarea en el gestor de tareas."] },
    { titulo: "Abrir una incidencia", parrafos: ["En Inicio o en Incidencias, pulsa «Nueva incidencia». Solo el título es obligatorio.", "«Crear y empezar» la crea y pone en marcha el cronómetro. «Solo crear» la deja apuntada."] },
    { titulo: "Medir el tiempo", parrafos: ["Solo hay un cronómetro por persona. Al pararlo, escribe qué has hecho: queda como nota y como sesión de trabajo.", "Si se te olvidó ponerlo, abre la incidencia, entra en Sesiones y pulsa «Añadir sesión con horas».", "Cada hora empezada se cobra entera: de 1 a 59 minutos es 1 h; de 60 a 119, 2 h."] },
    { titulo: "Corregir una sesión", parrafos: ["En la pestaña Sesiones o en Horas puedes cambiar el inicio, el fin y las horas a cobrar.", "Una sesión cobrada, facturada o que ya está en un pedido de Sindri no se puede cambiar."] },
    { titulo: "Horas y cobros", parrafos: ["Horas enseña todas las sesiones y gastos, con su situación. «Resumen por mes» suma lo cobrado, lo que está en Sindri y lo pendiente.", "«Marcar como cobradas» es para lo que se cobró fuera de Sindri: así no se vuelve a facturar. Se puede deshacer."] },
    { titulo: "Escribir un correo", parrafos: ["Al escribir ves a la derecha cómo quedará. Si lo empiezas desde una incidencia, queda anotado en ella.", "Un correo enviado no se puede retirar: antes de salir se pide confirmación."] },
    { titulo: "Conexiones", parrafos: ["Las de Sindri y Tareas están en Ajustes. Sus llaves nunca se enseñan.", "Para cambiar una dirección hace falta la llave de la nueva. Mientras no la pongas, sigue funcionando la de antes."] },
    { titulo: "Atajos", parrafos: ["Ctrl + K abre el buscador desde cualquier pantalla. Muévete con las flechas y abre con Intro."] },
  ],
  en: [
    { titulo: "What Odin is", parrafos: ["Odin keeps incidents and requests, what is done on each one and how long it takes.", "Pending hours go by themselves to Sindri, where they are invoiced. Every open issue has its task in the task manager."] },
    { titulo: "Open an issue", parrafos: ["On Home or Issues, press “New issue”. Only the title is required.", "“Create and start” creates it and starts the stopwatch. “Just create” leaves it noted."] },
    { titulo: "Measure time", parrafos: ["There is one stopwatch per person. When you stop it, write what you did: it is kept as a note and as a work session.", "If you forgot to start it, open the issue, go to Sessions and press “Add session with times”.", "Every started hour is billed in full: 1 to 59 minutes is 1 h; 60 to 119 is 2 h."] },
    { titulo: "Correct a session", parrafos: ["On the Sessions tab or in Hours you can change the start, the end and the hours to bill.", "A session that is paid, invoiced or already in a Sindri order cannot be changed."] },
    { titulo: "Hours and payments", parrafos: ["Hours shows every session and expense with its situation. “Monthly summary” adds up what is paid, in Sindri and pending.", "“Mark as paid” is for what was paid outside Sindri, so it is not invoiced again. It can be undone."] },
    { titulo: "Write an email", parrafos: ["As you write, you see on the right how it will look. If you start from an issue, it is noted there.", "A sent email cannot be taken back: you are asked to confirm first."] },
    { titulo: "Connections", parrafos: ["Sindri and Tasks are in Settings. Their keys are never shown.", "To change an address you need the key for the new one. Until you add it, the previous connection keeps working."] },
    { titulo: "Shortcuts", parrafos: ["Ctrl + K opens search from any page. Move with the arrows and open with Enter."] },
  ],
};
