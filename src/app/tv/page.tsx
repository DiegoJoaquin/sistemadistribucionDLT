import { PantallaTV } from "@/componentes/tv/PantallaTV";
import { huellaDeLosDatos, pantallaDeLaSemana, semanaPorDefecto } from "@/lib/datos/tv";
import { hoyISO, semanaDe } from "@/lib/dominio/formato";
import { navegacionSemanas } from "@/lib/dominio/tv";
import { exigirSesion } from "@/lib/supabase/servidor";

function uno(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * /tv — la pantalla de la oficina.
 *
 * Parámetros opcionales:
 *   ?semana=2026-12-01  cualquier día de la semana a mostrar (por defecto, la última completa).
 *                       En pantalla se cambia con las flechas ‹ › junto a la fecha, o ↑ ↓ en el teclado.
 *   ?seg=20             segundos por diapositiva
 *   ?d=1                deja fija una diapositiva (0 a 4)
 */
export default async function PaginaTV(props: PageProps<"/tv">) {
  await exigirSesion();
  const sp = await props.searchParams;

  const pedida = uno(sp.semana);
  const semana = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? semanaDe(pedida) : semanaPorDefecto();
  const seg = Number(uno(sp.seg));
  const d = Number(uno(sp.d));

  const [{ tablero, anual }, version] = await Promise.all([pantallaDeLaSemana(semana), huellaDeLosDatos()]);

  return (
    <PantallaTV
      tablero={tablero}
      anual={anual}
      navegacion={navegacionSemanas(semana, hoyISO())}
      version={version}
      segundos={Number.isFinite(seg) && seg >= 5 ? seg : 20}
      fija={Number.isInteger(d) && d >= 0 && d <= 4 ? d : null}
    />
  );
}
