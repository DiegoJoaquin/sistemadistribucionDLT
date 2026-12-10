import { notFound } from "next/navigation";
import { PantallaTV } from "@/componentes/tv/PantallaTV";
import { semanaPorDefecto } from "@/lib/datos/tv";
import { hoyISO, semanaDe } from "@/lib/dominio/formato";
import { navegacionSemanas } from "@/lib/dominio/tv";
import { anualDemo, tableroDemo } from "@/lib/dominio/tv-demo";

/**
 * /tv/demo — la misma pantalla con datos inventados, para diseñarla sin
 * sesión. Solo existe en desarrollo y lo dice en pantalla.
 */
export default async function PaginaTVDemo(props: PageProps<"/tv/demo">) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await props.searchParams;
  const d = Number(Array.isArray(sp.d) ? sp.d[0] : sp.d);
  const pedida = Array.isArray(sp.semana) ? sp.semana[0] : sp.semana;
  const semana = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? semanaDe(pedida) : semanaPorDefecto();
  return (
    <PantallaTV
      tablero={tableroDemo(semana)}
      anual={anualDemo(semana)}
      navegacion={navegacionSemanas(semana, hoyISO())}
      fija={Number.isInteger(d) && d >= 0 && d <= 4 ? d : null}
      demo
    />
  );
}
