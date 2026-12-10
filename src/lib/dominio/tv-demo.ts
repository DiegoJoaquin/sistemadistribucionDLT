/**
 * Datos INVENTADOS para ver la pantalla sin sesión mientras se diseña.
 *
 * Solo los usa /tv/demo, que no existe en producción y muestra un rótulo
 * "Datos de ejemplo" en pantalla. Los nombres son genéricos a propósito: nadie
 * debería poder confundir esta pantalla con números reales de una persona.
 */
import { sumarDias, type Semana } from "./formato";
import {
  armarEvolucionAnual,
  armarTablero,
  type CuentaTV,
  type EvolucionAnual,
  type FilaAnual,
  type FilaTV,
  mesesDelAnio,
  rangoDelTablero,
  type Tablero,
} from "./tv";

/** Pseudoaleatorio con semilla: la demo se ve igual cada vez que se recarga. */
function generador(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const CUENTAS: CuentaTV[] = [
  { id: "ig", nombre: "Instagram DLT", usuario: "@cuenta", red: "Instagram", es_influencer: false, activa: true },
  { id: "dbf", nombre: "Instagram DBF", usuario: "@cuenta", red: "Instagram", es_influencer: false, activa: true },
  { id: "tt", nombre: "TikTok", usuario: "@cuenta", red: "TikTok", es_influencer: false, activa: true },
  { id: "yt", nombre: "YouTube", usuario: "@cuenta", red: "YouTube", es_influencer: false, activa: true },
  ...["Rostro A", "Rostro B", "Rostro C", "Rostro D", "Rostro E", "Rostro F", "Rostro G"].map(
    (nombre, i): CuentaTV => ({
      id: `r${i}`,
      nombre,
      usuario: `@rostro_${String.fromCharCode(97 + i)}`,
      red: i === 3 ? "TikTok" : "Instagram",
      es_influencer: true,
      activa: true,
    }),
  ),
];

/** Escala de cada cuenta: visualizaciones típicas por publicación y publicaciones por semana. */
const ESCALA: Record<string, [number, number]> = {
  ig: [60_000, 28], dbf: [22_000, 14], tt: [35_000, 18], yt: [9_000, 6],
  r0: [95_000, 4], r1: [60_000, 5], r2: [48_000, 3], r3: [70_000, 6], r4: [25_000, 4], r5: [30_000, 2], r6: [15_000, 5],
};

const TITULOS = [
  "#TEAMCHILE | EL GOL QUE NADIE VIO VENIR",
  "Así se vivió la previa del clásico",
  "🏆 #ELLIVING | Una semana para la historia",
  "LA JUGADA DEL AÑO???",
  "El récord que se rompió este domingo",
  "Le preguntamos a la gente quién gana la final",
  "#AXIS | La remontada más loca del torneo",
];

export function tableroDemo(semana: Semana): Tablero {
  const azar = generador(2026);
  const { desde } = rangoDelTablero(semana);
  const filas: FilaTV[] = [];
  for (let dia = 0; dia < 63; dia++) {
    const fecha = sumarDias(desde, dia);
    const semanaN = Math.floor(dia / 7);
    for (const c of CUENTAS) {
      const [vis, porSemana] = ESCALA[c.id];
      // Cada cuenta tiene su propio pulso: algunas vienen subiendo, otras no.
      const tendencia = 1 + (c.id.charCodeAt(c.id.length - 1) % 3 - 1) * 0.05 * semanaN;
      const publicaHoy = azar() < porSemana / 7;
      if (!publicaHoy) continue;
      const v = Math.round(vis * tendencia * (0.4 + azar() * 1.6));
      filas.push({
        fecha,
        cuentaId: c.id,
        publicaciones: 1,
        visualizaciones: v,
        alcance: c.red === "YouTube" ? null : Math.round(v * (0.55 + azar() * 0.2)),
        interacciones: Math.round(v * (0.03 + azar() * 0.03)),
        meGusta: Math.round(v * (0.025 + azar() * 0.025)),
        comentarios: Math.round(v * (0.001 + azar() * 0.003)),
        compartidos: Math.round(v * 0.004),
        titulo: TITULOS[Math.floor(azar() * TITULOS.length)],
        enlace: null,
        categoria: "Reel",
      });
    }
  }
  return armarTablero(filas, CUENTAS, semana);
}

/** Un año inventado de los rostros: cada uno con su escala y su racha, y meses sin publicar. */
export function anualDemo(semana: Semana): EvolucionAnual {
  const azar = generador(77);
  const filas: FilaAnual[] = [];
  const rostros = CUENTAS.filter((c) => c.es_influencer).slice(0, 5);
  mesesDelAnio(semana.hasta).forEach((mes, m) => {
    rostros.forEach((c, i) => {
      if (azar() < 0.08) return; // a veces alguien no publica en todo el mes
      const racha = 1 + Math.sin((m + i * 2.3) / 2.2) * 0.45;
      const vis = ESCALA[c.id][0] * 4 * racha * (0.75 + azar() * 0.5);
      filas.push({ fecha: `${mes}-15`, cuentaId: c.id, publicaciones: 1, visualizaciones: Math.round(vis) });
    });
  });
  return armarEvolucionAnual(filas, CUENTAS, semana);
}
