/**
 * La pantalla de la oficina: cómo le fue a DLT esta semana y cómo quedaron los
 * rostros entre ellos.
 *
 * Todo sale de los mismos registros que se suben cada semana. No hay datos
 * propios de la pantalla: si una semana no se subió, la pantalla lo dice en vez
 * de mostrar ceros.
 *
 * Dos comparaciones conviven a propósito:
 *
 * - El ranking por valor absoluto ("quién tuvo más visualizaciones"). Es lo que
 *   se entiende de un vistazo desde el otro lado de la sala.
 * - El ranking contra el propio habitual ("quién mejoró más respecto de sus
 *   semanas normales"). Sin este, el rostro con más seguidores gana siempre y
 *   el ranking deja de motivar a los demás.
 *
 * El habitual de una cuenta es el promedio de sus totales semanales en las
 * semanas anteriores EN QUE PUBLICÓ. Una semana sin publicaciones no es una
 * semana de cero visualizaciones: es una semana sin dato (§9.4).
 */

import type { Red } from "./redes";
import { semanaDe, sumarDias, type Semana, semanaAnterior } from "./formato";

/** Cuántas semanas anteriores forman el habitual. */
export const SEMANAS_HABITUAL = 8;

export interface CuentaTV {
  id: string;
  nombre: string;
  usuario: string | null;
  red: Red;
  es_influencer: boolean;
  activa: boolean;
}

/** Lo mínimo de un registro que necesita la pantalla. */
export interface FilaTV {
  fecha: string;
  cuentaId: string;
  publicaciones: number;
  visualizaciones: number | null;
  alcance: number | null;
  interacciones: number | null;
  meGusta: number | null;
  comentarios: number | null;
  compartidos: number | null;
  titulo: string | null;
  enlace: string | null;
  categoria: string | null;
}

export const METRICAS_TV = ["visualizaciones", "meGusta", "comentarios", "alcance"] as const;
export type MetricaTV = (typeof METRICAS_TV)[number];

export const NOMBRE_METRICA: Record<MetricaTV, string> = {
  visualizaciones: "Visualizaciones",
  meGusta: "Me gusta",
  comentarios: "Comentarios",
  alcance: "Alcance",
};

/** Totales de una cuenta en una semana. Null = ninguna fila trajo ese dato. */
export interface Totales {
  publicaciones: number;
  visualizaciones: number | null;
  alcance: number | null;
  interacciones: number | null;
  meGusta: number | null;
  comentarios: number | null;
}

export interface ResumenCuenta {
  cuenta: CuentaTV;
  semana: Totales;
  /** Promedio de sus semanas anteriores con publicaciones; null si no tiene. */
  habitual: Totales | null;
  /** Semanas que entraron al habitual. */
  semanasHabitual: number;
  /** Variación de cada métrica contra su habitual: 0,25 = 25 % sobre lo normal. */
  delta: Record<MetricaTV | "interacciones", number | null>;
  /** Visualizaciones por publicación esta semana y en su habitual. */
  porPublicacion: number | null;
  porPublicacionHabitual: number | null;
  /** Total de visualizaciones de cada una de las semanas del gráfico, de la más antigua a esta. */
  serie: (number | null)[];
}

export interface PuestoRanking {
  puesto: number;
  cuenta: CuentaTV;
  valor: number;
  delta: number | null;
  publicaciones: number;
  /** Cambio de puesto contra la semana anterior: +2 = subió dos. Null si no estaba. */
  movimiento: number | null;
}

export interface Destacada {
  cuenta: CuentaTV;
  titulo: string;
  enlace: string | null;
  fecha: string;
  visualizaciones: number;
  meGusta: number | null;
  comentarios: number | null;
}

export interface Tablero {
  semana: Semana;
  /** Las semanas del gráfico, de la más antigua a la actual. */
  semanas: Semana[];
  /** Última fecha con registros cargados, para avisar si la semana viene incompleta. */
  ultimaCarga: string | null;
  dlt: {
    total: Totales;
    habitual: Totales | null;
    delta: Record<MetricaTV | "interacciones", number | null>;
    serie: (number | null)[];
    cuentas: ResumenCuenta[];
  };
  rostros: {
    cuentas: ResumenCuenta[];
    rankings: Record<MetricaTV, PuestoRanking[]>;
    /** Los que más mejoraron contra su propio habitual, en visualizaciones. */
    mejora: PuestoRanking[];
  };
  destacadas: Destacada[];
  destacadasRostros: Destacada[];
}

/* ------------------------------------------------------------------ */

function suma(filas: readonly FilaTV[], campo: keyof FilaTV): number | null {
  let total = 0;
  let alguna = false;
  for (const f of filas) {
    const v = f[campo];
    if (typeof v === "number" && Number.isFinite(v)) {
      total += v;
      alguna = true;
    }
  }
  return alguna ? total : null;
}

export function totales(filas: readonly FilaTV[]): Totales {
  return {
    publicaciones: filas.reduce((s, f) => s + f.publicaciones, 0),
    visualizaciones: suma(filas, "visualizaciones"),
    alcance: suma(filas, "alcance"),
    interacciones: suma(filas, "interacciones"),
    meGusta: suma(filas, "meGusta"),
    comentarios: suma(filas, "comentarios"),
  };
}

const CAMPOS: (keyof Omit<Totales, "publicaciones">)[] = [
  "visualizaciones",
  "alcance",
  "interacciones",
  "meGusta",
  "comentarios",
];

/** Promedio campo a campo, ignorando las semanas sin ese dato. */
function promedio(semanas: readonly Totales[]): Totales | null {
  if (semanas.length === 0) return null;
  const prom = (vals: (number | null)[]) => {
    const ok = vals.filter((v): v is number => v !== null);
    return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
  };
  const r: Totales = {
    publicaciones: semanas.reduce((s, t) => s + t.publicaciones, 0) / semanas.length,
    visualizaciones: null,
    alcance: null,
    interacciones: null,
    meGusta: null,
    comentarios: null,
  };
  for (const c of CAMPOS) r[c] = prom(semanas.map((t) => t[c]));
  return r;
}

export function variacion(actual: number | null, base: number | null): number | null {
  if (actual === null || base === null || base <= 0) return null;
  return actual / base - 1;
}

function deltas(actual: Totales, base: Totales | null): ResumenCuenta["delta"] {
  return {
    visualizaciones: variacion(actual.visualizaciones, base?.visualizaciones ?? null),
    alcance: variacion(actual.alcance, base?.alcance ?? null),
    interacciones: variacion(actual.interacciones, base?.interacciones ?? null),
    meGusta: variacion(actual.meGusta, base?.meGusta ?? null),
    comentarios: variacion(actual.comentarios, base?.comentarios ?? null),
  };
}

/** La semana actual y las SEMANAS_HABITUAL anteriores, de la más antigua a la actual. */
export function semanasDelTablero(semana: Semana): Semana[] {
  const lista = [semana];
  for (let i = 0; i < SEMANAS_HABITUAL; i++) lista.unshift(semanaAnterior(lista[0]));
  return lista;
}

/** El rango de fechas que hay que leer para armar el tablero. */
export function rangoDelTablero(semana: Semana): { desde: string; hasta: string } {
  return { desde: sumarDias(semana.desde, -7 * SEMANAS_HABITUAL), hasta: semana.hasta };
}

function indiceSemana(semanas: readonly Semana[], fecha: string): number {
  return semanas.findIndex((s) => fecha >= s.desde && fecha <= s.hasta);
}

function resumir(cuenta: CuentaTV, porSemana: FilaTV[][]): ResumenCuenta | null {
  const actual = porSemana[porSemana.length - 1];
  const previas = porSemana.slice(0, -1).filter((f) => f.length > 0);
  const semana = totales(actual);
  const habitual = promedio(previas.map(totales));
  if (actual.length === 0 && !habitual) return null;

  const pp = (t: Totales | null) =>
    t && t.visualizaciones !== null && t.publicaciones > 0 ? t.visualizaciones / t.publicaciones : null;

  return {
    cuenta,
    semana,
    habitual,
    semanasHabitual: previas.length,
    delta: deltas(semana, habitual),
    porPublicacion: pp(semana),
    porPublicacionHabitual: pp(habitual),
    serie: porSemana.map((f) => (f.length ? totales(f).visualizaciones : null)),
  };
}

function ranking(
  resumenes: readonly ResumenCuenta[],
  valor: (r: ResumenCuenta) => number | null,
  delta: (r: ResumenCuenta) => number | null,
  anterior?: Map<string, number>,
): PuestoRanking[] {
  return resumenes
    .filter((r) => r.semana.publicaciones > 0)
    .map((r) => ({ r, v: valor(r) }))
    .filter((x): x is { r: ResumenCuenta; v: number } => x.v !== null)
    .sort((a, b) => b.v - a.v || a.r.cuenta.nombre.localeCompare(b.r.cuenta.nombre, "es"))
    .map(({ r, v }, i) => {
      const antes = anterior?.get(r.cuenta.id);
      return {
        puesto: i + 1,
        cuenta: r.cuenta,
        valor: v,
        delta: delta(r),
        publicaciones: r.semana.publicaciones,
        movimiento: antes === undefined ? null : antes - (i + 1),
      };
    });
}

function destacadas(filas: readonly FilaTV[], cuentas: Map<string, CuentaTV>, n: number): Destacada[] {
  return filas
    .filter((f) => f.visualizaciones !== null && f.publicaciones === 1)
    .sort((a, b) => (b.visualizaciones ?? 0) - (a.visualizaciones ?? 0))
    .slice(0, n)
    .flatMap((f) => {
      const cuenta = cuentas.get(f.cuentaId);
      return cuenta
        ? [{
            cuenta,
            titulo: tituloLegible(f.titulo),
            enlace: f.enlace,
            fecha: f.fecha,
            visualizaciones: f.visualizaciones ?? 0,
            meGusta: f.meGusta,
            comentarios: f.comentarios,
          }]
        : [];
    });
}

/**
 * El titular de una publicación, legible a tres metros: sin el «#SERIE |» del
 * comienzo, sin emojis ni hashtags, y en minúsculas si venía todo en mayúsculas.
 */
export function tituloLegible(texto: string | null, largo = 90): string {
  let t = (texto ?? "").split("\n")[0];
  t = t.replace(/^\W*#\s*\S+\s*[|lI]\s+/u, "");
  t = t.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu, "");
  t = t.replace(/#[\p{L}\p{N}_]+/gu, "").replace(/\s+/g, " ").trim().replace(/^[|·\-–\s]+/, "");
  const corte = t.match(/^(.{14,}?[.!?…])\s/u);
  if (corte) t = corte[1];
  if (t && !/\p{Ll}/u.test(t.replace(/@\S+/g, ""))) {
    t = t.toLocaleLowerCase("es-CL");
  }
  t = t.replace(/^([¿¡«"“(]*)(\p{L})/u, (_, a: string, b: string) => a + b.toLocaleUpperCase("es-CL"));
  if (!/[\p{L}\p{N}]/u.test(t)) return "Publicación sin texto";
  return t.length <= largo ? t : t.slice(0, largo - 1).trimEnd() + "…";
}

/**
 * Arma todo lo que muestra la pantalla para una semana.
 *
 * `filas` tiene que cubrir `rangoDelTablero(semana)`; lo que quede fuera se
 * ignora.
 */
export function armarTablero(
  filas: readonly FilaTV[],
  cuentasLista: readonly CuentaTV[],
  semana: Semana,
): Tablero {
  const semanas = semanasDelTablero(semana);
  const cuentas = new Map(cuentasLista.map((c) => [c.id, c]));
  const n = semanas.length;

  // Filas por cuenta y por semana.
  const grilla = new Map<string, FilaTV[][]>();
  let ultimaCarga: string | null = null;
  for (const f of filas) {
    const i = indiceSemana(semanas, f.fecha);
    if (i < 0 || !cuentas.has(f.cuentaId)) continue;
    if (!grilla.has(f.cuentaId)) grilla.set(f.cuentaId, Array.from({ length: n }, () => []));
    grilla.get(f.cuentaId)![i].push(f);
    if (!ultimaCarga || f.fecha > ultimaCarga) ultimaCarga = f.fecha;
  }

  const resumenes: ResumenCuenta[] = [];
  for (const c of cuentasLista) {
    const g = grilla.get(c.id);
    if (!g) continue;
    const r = resumir(c, g);
    if (r) resumenes.push(r);
  }

  const propias = resumenes.filter((r) => !r.cuenta.es_influencer);
  const rostros = resumenes.filter((r) => r.cuenta.es_influencer);

  // DLT en conjunto: la suma de sus cuentas, semana a semana.
  const filasPropias = (i: number) =>
    propias.flatMap((r) => grilla.get(r.cuenta.id)![i]);
  const totalDLT = totales(filasPropias(n - 1));
  const previasDLT = Array.from({ length: n - 1 }, (_, i) => filasPropias(i))
    .filter((f) => f.length > 0)
    .map(totales);
  const habitualDLT = promedio(previasDLT);

  // Puestos de la semana anterior, para las flechas de subió / bajó.
  const puestosAnteriores = (valor: (t: Totales) => number | null) => {
    const lista = rostros
      .map((r) => {
        const f = grilla.get(r.cuenta.id)![n - 2] ?? [];
        return { id: r.cuenta.id, v: f.length ? valor(totales(f)) : null };
      })
      .filter((x): x is { id: string; v: number } => x.v !== null)
      .sort((a, b) => b.v - a.v);
    return new Map(lista.map((x, i) => [x.id, i + 1]));
  };

  const rankings = Object.fromEntries(
    METRICAS_TV.map((m) => [
      m,
      ranking(
        rostros,
        (r) => r.semana[m],
        (r) => r.delta[m],
        puestosAnteriores((t) => t[m]),
      ),
    ]),
  ) as Record<MetricaTV, PuestoRanking[]>;

  // Mejora contra el propio habitual: solo quien tiene habitual y publicó esta semana.
  const mejora = ranking(
    rostros.filter((r) => r.delta.visualizaciones !== null),
    (r) => r.delta.visualizaciones,
    (r) => r.delta.visualizaciones,
  );

  const filasSemana = filas.filter((f) => f.fecha >= semana.desde && f.fecha <= semana.hasta);
  const esRostro = (f: FilaTV) => cuentas.get(f.cuentaId)?.es_influencer === true;

  return {
    semana,
    semanas,
    ultimaCarga,
    dlt: {
      total: totalDLT,
      habitual: habitualDLT,
      delta: deltas(totalDLT, habitualDLT),
      serie: Array.from({ length: n }, (_, i) => {
        const f = filasPropias(i);
        return f.length ? totales(f).visualizaciones : null;
      }),
      cuentas: propias,
    },
    rostros: { cuentas: rostros, rankings, mejora },
    destacadas: destacadas(filasSemana.filter((f) => !esRostro(f)), cuentas, 5),
    destacadasRostros: destacadas(filasSemana.filter(esRostro), cuentas, 5),
  };
}

/* ------------------------------------------------------------------ */
/* Cambiar de semana                                                    */
/* ------------------------------------------------------------------ */

/**
 * La semana que muestra la pantalla si no se pide otra: la última COMPLETA.
 * La semana en curso todavía no tiene sus exportaciones subidas, y compararla
 * contra semanas enteras la haría verse siempre peor.
 */
export function ultimaSemanaCompleta(hoy: string): Semana {
  return semanaAnterior(semanaDe(hoy));
}

export interface NavegacionSemanas {
  /** Lunes de la semana anterior a la que se muestra. */
  anterior: string;
  /** Lunes de la siguiente, o null si ya es la semana en curso: no hay futuro que mostrar. */
  siguiente: string | null;
  /** Lunes de la última semana completa, para volver con un toque. */
  ultima: string;
  /** La que se muestra es la última completa (la que la tele muestra sola). */
  esLaUltima: boolean;
  /** La que se muestra es la semana en curso: sus números todavía no están completos. */
  enCurso: boolean;
}

export function navegacionSemanas(semana: Semana, hoy: string): NavegacionSemanas {
  const actual = semanaDe(hoy);
  const ultima = ultimaSemanaCompleta(hoy);
  return {
    anterior: sumarDias(semana.desde, -7),
    siguiente: semana.desde < actual.desde ? sumarDias(semana.desde, 7) : null,
    ultima: ultima.desde,
    esLaUltima: semana.desde === ultima.desde,
    enCurso: semana.desde >= actual.desde,
  };
}

/* ------------------------------------------------------------------ */
/* El año de los rostros: el puesto de cada uno, mes a mes             */
/* ------------------------------------------------------------------ */

/** Cuántos meses muestra el gráfico del año. */
export const MESES_DEL_ANIO = 12;

const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Lo mínimo para el gráfico del año: de cada registro, cuándo, de quién y cuánto se vio. */
export type FilaAnual = Pick<FilaTV, "fecha" | "cuentaId" | "publicaciones" | "visualizaciones">;

export interface SerieAnual {
  cuenta: CuentaTV;
  /**
   * Su color, como índice de la paleta. Va por la CUENTA y no por el puesto:
   * Pedro es siempre del mismo color aunque un mes gane y otro quede último.
   */
  color: number;
  /** Su puesto en cada mes (1 es el primero), o null si ese mes no publicó. */
  puestos: (number | null)[];
  /** Sus visualizaciones de cada mes, o null si no publicó. */
  valores: (number | null)[];
}

export interface EvolucionAnual {
  meses: { clave: string; mes: string; anio: string }[];
  series: SerieAnual[];
  /** El peor puesto que aparece: cuántas filas tiene el gráfico. */
  puestos: number;
}

/** Los meses del gráfico ("YYYY-MM"), del más antiguo al de la semana que se muestra. */
export function mesesDelAnio(hasta: string, cantidad = MESES_DEL_ANIO): string[] {
  let anio = Number(hasta.slice(0, 4));
  let mes = Number(hasta.slice(5, 7));
  const meses: string[] = [];
  for (let i = 0; i < cantidad; i++) {
    meses.unshift(`${anio}-${String(mes).padStart(2, "0")}`);
    mes -= 1;
    if (mes === 0) {
      mes = 12;
      anio -= 1;
    }
  }
  return meses;
}

/** Del primer día del primer mes al domingo de la semana que se muestra. */
export function rangoAnual(semana: Semana): { desde: string; hasta: string } {
  return { desde: `${mesesDelAnio(semana.hasta)[0]}-01`, hasta: semana.hasta };
}

/**
 * El puesto de cada rostro en cada mes, por visualizaciones.
 *
 * Compiten, como en el ranking de la semana, solo los que publicaron ese mes:
 * un mes sin publicar es un hueco en su línea, no un último lugar. Quien no
 * publicó en todo el año no aparece.
 */
export function armarEvolucionAnual(filas: FilaAnual[], cuentas: CuentaTV[], semana: Semana): EvolucionAnual {
  const claves = mesesDelAnio(semana.hasta);
  const indiceMes = new Map(claves.map((c, i) => [c, i]));

  // El color se asigna por nombre entre todos los rostros: estable semana a semana.
  const rostros = cuentas
    .filter((c) => c.es_influencer)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id));
  const esRostro = new Map(rostros.map((c, i) => [c.id, i]));

  // vistas[cuenta][mes] y si publicó ese mes.
  const vistas = new Map<string, number[]>();
  const publico = new Map<string, boolean[]>();
  for (const f of filas) {
    if (!esRostro.has(f.cuentaId) || f.fecha > semana.hasta) continue;
    const m = indiceMes.get(f.fecha.slice(0, 7));
    if (m === undefined) continue;
    if (!vistas.has(f.cuentaId)) {
      vistas.set(f.cuentaId, Array(claves.length).fill(0));
      publico.set(f.cuentaId, Array(claves.length).fill(false));
    }
    vistas.get(f.cuentaId)![m] += f.visualizaciones ?? 0;
    if (f.publicaciones > 0) publico.get(f.cuentaId)![m] = true;
  }

  const series: SerieAnual[] = rostros
    .filter((c) => publico.get(c.id)?.some(Boolean))
    .map((cuenta) => ({
      cuenta,
      color: esRostro.get(cuenta.id)!,
      puestos: Array(claves.length).fill(null),
      valores: claves.map((_, m) => (publico.get(cuenta.id)![m] ? vistas.get(cuenta.id)![m] : null)),
    }));

  let peor = 0;
  for (let m = 0; m < claves.length; m++) {
    const compiten = series
      .filter((s) => s.valores[m] !== null)
      .sort((a, b) => b.valores[m]! - a.valores[m]! || a.cuenta.nombre.localeCompare(b.cuenta.nombre, "es"));
    compiten.forEach((s, i) => {
      s.puestos[m] = i + 1;
    });
    peor = Math.max(peor, compiten.length);
  }

  return {
    meses: claves.map((c) => ({ clave: c, mes: MES_CORTO[Number(c.slice(5, 7)) - 1], anio: c.slice(0, 4) })),
    series,
    puestos: peor,
  };
}
