/**
 * Fotos de perfil de los rostros, para la pantalla de la tele.
 *
 * Van como archivos en /public/rostros y no como enlace a Instagram: los
 * enlaces de sus fotos vencen a los pocos días y la tele quedaría con el
 * círculo vacío. Se busca por el @ de la cuenta, así que la misma foto sirve
 * para su Instagram y su TikTok.
 *
 * Para sumar un rostro: guardar su foto cuadrada como
 * public/rostros/<usuario>.jpg y agregar el @ acá. Sin foto, la pantalla
 * muestra sus iniciales.
 */
import { usuarioComparable } from "@/lib/importar/cuentas";

const CON_FOTO = new Set(["pedrocanalest", "josemorak_", "diegoaaaat"]);

export function fotoDeRostro(usuario: string | null | undefined): string | null {
  const u = usuarioComparable(usuario);
  return u !== null && CON_FOTO.has(u) ? `/rostros/${u}.jpg` : null;
}
