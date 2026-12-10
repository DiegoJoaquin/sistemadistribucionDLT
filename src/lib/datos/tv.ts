import "server-only";

import { listarCuentas } from "@/lib/datos/consultas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { hoyISO, type Semana } from "@/lib/dominio/formato";
import {
  armarEvolucionAnual,
  armarTablero,
  type EvolucionAnual,
  type FilaAnual,
  type FilaTV,
  rangoAnual,
  rangoDelTablero,
  type Tablero,
  ultimaSemanaCompleta,
} from "@/lib/dominio/tv";

/** La semana que muestra la pantalla si no se pide otra: la última completa. */
export function semanaPorDefecto(hoy = hoyISO()): Semana {
  return ultimaSemanaCompleta(hoy);
}

/** Solo las columnas que usa la pantalla: es la mitad de lo que pesa un registro entero. */
const COLUMNAS_TV =
  "fecha, cuenta_id, publicaciones, visualizaciones, alcance, interacciones, me_gusta, comentarios, compartidos, titulo_contenido, enlace, categoria";

interface RegistroTV {
  fecha: string;
  cuenta_id: string;
  publicaciones: number;
  visualizaciones: number | null;
  alcance: number | null;
  interacciones: number | null;
  me_gusta: number | null;
  comentarios: number | null;
  compartidos: number | null;
  titulo_contenido: string | null;
  enlace: string | null;
  categoria: string | null;
}

/** Los registros del rango, de a mil: es el techo de filas por respuesta de Supabase. */
async function registrosDelRango(desde: string, hasta: string): Promise<RegistroTV[]> {
  const supabase = await supabaseServidor();
  const todos: RegistroTV[] = [];
  const TANDA = 1000;
  for (let inicio = 0; inicio < 100_000; inicio += TANDA) {
    const { data, error } = await supabase
      .from("registros")
      .select(COLUMNAS_TV)
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("id", { ascending: true })
      .range(inicio, inicio + TANDA - 1);
    if (error) throw new Error(`No pude leer los registros: ${error.message}`);
    const tanda = (data ?? []) as unknown as RegistroTV[];
    todos.push(...tanda);
    if (tanda.length < TANDA) break;
  }
  return todos;
}

/**
 * Huella de los datos: cuántos registros hay, cuándo cambió el último y cómo
 * están las cuentas. Si alguien sube una exportación, edita o borra un
 * registro, o marca una cuenta como influencer, la huella cambia y la tele se
 * actualiza sola. Son dos consultas de una fila cada una.
 */
export async function huellaDeLosDatos(): Promise<string> {
  const supabase = await supabaseServidor();
  const [registros, cuentas] = await Promise.all([
    supabase.from("registros").select("updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(1),
    supabase.from("cuentas").select("id, nombre, usuario, es_influencer, activa").order("id"),
  ]);
  const ultimo = (registros.data?.[0] as { updated_at?: string } | undefined)?.updated_at ?? "";
  const deCuentas = (cuentas.data ?? [])
    .map((c) => [c.id, c.nombre, c.usuario, c.es_influencer, c.activa].join(":"))
    .join("|");
  return `${registros.count ?? 0}·${ultimo}·${resumen(deCuentas)}`;
}

/** Un número corto que cambia si cambia el texto. No es criptografía: solo detecta cambios. */
function resumen(texto: string): string {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * Lo del año, solo de los rostros y solo tres columnas: un año entero de DLT
 * serían miles de filas que el gráfico no usa.
 */
async function filasAnualesDeRostros(desde: string, hasta: string, ids: string[]): Promise<FilaAnual[]> {
  if (ids.length === 0) return [];
  const supabase = await supabaseServidor();
  const todas: FilaAnual[] = [];
  const TANDA = 1000;
  for (let inicio = 0; inicio < 100_000; inicio += TANDA) {
    const { data, error } = await supabase
      .from("registros")
      .select("id, fecha, cuenta_id, publicaciones, visualizaciones")
      .in("cuenta_id", ids)
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("id", { ascending: true })
      .range(inicio, inicio + TANDA - 1);
    if (error) throw new Error(`No pude leer los registros del año: ${error.message}`);
    const tanda = (data ?? []) as { fecha: string; cuenta_id: string; publicaciones: number; visualizaciones: number | null }[];
    for (const r of tanda) {
      todas.push({ fecha: r.fecha, cuentaId: r.cuenta_id, publicaciones: r.publicaciones, visualizaciones: r.visualizaciones });
    }
    if (tanda.length < TANDA) break;
  }
  return todas;
}

/** Todo lo que muestra la pantalla: la semana y el año de los rostros. */
export async function pantallaDeLaSemana(semana: Semana): Promise<{ tablero: Tablero; anual: EvolucionAnual }> {
  const cuentas = (await listarCuentas()).filter((c) => c.activa);
  const rostros = cuentas.filter((c) => c.es_influencer).map((c) => c.id);
  const anio = rangoAnual(semana);
  const [tablero, filasAnio] = await Promise.all([
    tableroDeLaSemana(semana, cuentas),
    filasAnualesDeRostros(anio.desde, anio.hasta, rostros),
  ]);
  return { tablero, anual: armarEvolucionAnual(filasAnio, cuentas, semana) };
}

export async function tableroDeLaSemana(
  semana: Semana,
  cuentasYaLeidas?: Awaited<ReturnType<typeof listarCuentas>>,
): Promise<Tablero> {
  const { desde, hasta } = rangoDelTablero(semana);
  const [registros, cuentas] = await Promise.all([
    registrosDelRango(desde, hasta),
    cuentasYaLeidas ?? listarCuentas(),
  ]);

  // Una cuenta desactivada no compite: ya no publica para DLT.
  const activas = cuentas.filter((c) => c.activa);

  const filas: FilaTV[] = registros.map((r) => ({
    fecha: r.fecha,
    cuentaId: r.cuenta_id,
    publicaciones: r.publicaciones,
    visualizaciones: r.visualizaciones,
    alcance: r.alcance,
    interacciones: r.interacciones,
    meGusta: r.me_gusta,
    comentarios: r.comentarios,
    compartidos: r.compartidos,
    titulo: r.titulo_contenido,
    enlace: r.enlace,
    categoria: r.categoria,
  }));

  return armarTablero(filas, activas, semana);
}
