import "server-only";

import { listarCuentas, listarRegistrosDelRango } from "@/lib/datos/consultas";
import { hoyISO, type Semana } from "@/lib/dominio/formato";
import { armarTablero, type FilaTV, rangoDelTablero, type Tablero, ultimaSemanaCompleta } from "@/lib/dominio/tv";

/** La semana que muestra la pantalla si no se pide otra: la última completa. */
export function semanaPorDefecto(hoy = hoyISO()): Semana {
  return ultimaSemanaCompleta(hoy);
}

export async function tableroDeLaSemana(semana: Semana): Promise<Tablero> {
  const { desde, hasta } = rangoDelTablero(semana);
  const [registros, cuentas] = await Promise.all([
    listarRegistrosDelRango(desde, hasta),
    listarCuentas(),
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
