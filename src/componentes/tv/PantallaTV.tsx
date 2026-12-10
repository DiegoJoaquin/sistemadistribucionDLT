"use client";

import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { Red } from "@/lib/dominio/redes";
import { fotoDeRostro } from "@/lib/dominio/rostros";
import {
  type CuentaTV,
  type Destacada,
  type EvolucionAnual,
  type MetricaTV,
  NOMBRE_METRICA,
  type NavegacionSemanas,
  type PuestoRanking,
  type Tablero,
} from "@/lib/dominio/tv";

/* ------------------------------------------------------------------ */
/* Formato para leer a distancia                                       */
/* ------------------------------------------------------------------ */

function miles(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** 12,4 M · 845 mil · 8.432. Lo justo para leerlo desde lejos sin perder el orden de magnitud. */
export function compacto(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${(n / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2).replace(".", ",")} M`;
  if (a >= 10_000) return `${miles(n / 1000)} mil`;
  return miles(n);
}

function porcentaje(d: number): string {
  const v = Math.abs(d * 100);
  return `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(".", ",")} %`;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "30 de noviembre al 6 de diciembre", o "1 al 7 de diciembre". */
function semanaCorta(desde: string, hasta: string): string {
  const dia = (iso: string) => Number(iso.slice(8, 10));
  const mes = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1];
  return mes(desde) === mes(hasta)
    ? `${dia(desde)} al ${dia(hasta)} de ${mes(hasta)}`
    : `${dia(desde)} de ${mes(desde)} al ${dia(hasta)} de ${mes(hasta)}`;
}

const SIGLA_RED: Record<Red, string> = {
  Instagram: "IG",
  TikTok: "TT",
  YouTube: "YT",
  "Twitter/X": "X",
};

function iniciales(nombre: string): string {
  const partes = nombre.replace(/[^\p{L}\p{N}\s]/gu, "").trim().split(/\s+/);
  return (partes.length > 1 ? partes[0][0] + partes[1][0] : partes[0].slice(0, 2)).toUpperCase();
}

/** La foto del rostro si la tenemos; si no, sus iniciales. */
function Avatar({ cuenta, chico = false, style }: { cuenta: CuentaTV; chico?: boolean; style?: CSSProperties }) {
  const foto = fotoDeRostro(cuenta.usuario);
  return (
    <div className="tv-avatar" data-chico={chico} style={style}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" />
      ) : (
        <span>{iniciales(cuenta.nombre)}</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Piezas                                                              */
/* ------------------------------------------------------------------ */

function Flecha({ arriba }: { arriba: boolean }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden>
      <path d={arriba ? "M5 1 9 8H1z" : "M5 9 1 2h8z"} fill="currentColor" />
    </svg>
  );
}

/** Variación contra lo normal. Bajo ±3 % se muestra como "en lo normal": no es una noticia. */
function Delta({ valor, texto }: { valor: number | null; texto?: string }) {
  if (valor === null) return <span className="tv-delta">Sin comparación</span>;
  const signo = valor > 0.03 ? "sube" : valor < -0.03 ? "baja" : "igual";
  return (
    <span className="tv-delta" data-signo={signo}>
      {signo !== "igual" && <Flecha arriba={signo === "sube"} />}
      {signo === "igual" ? "En lo normal" : porcentaje(valor)}
      {texto && signo !== "igual" && <span style={{ fontWeight: 500 }}>{texto}</span>}
    </span>
  );
}

function IconoRed({ red }: { red: Red }) {
  return (
    <span className="tv-red" title={red}>
      {SIGLA_RED[red]}
    </span>
  );
}

/**
 * Una cifra que cuenta hacia arriba al entrar la diapositiva. Con movimiento
 * reducido aparece directo. Siempre termina en el valor exacto.
 */
function Cifra({ valor, activa }: { valor: number | null; activa: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);

  /*
   * La cuenta hacia arriba escribe el texto directo en el nodo: con React
   * serían sesenta renders por segundo por cada cifra, y el navegador de una
   * tele no da para tanto. React solo pinta el valor final.
   */
  useEffect(() => {
    const nodo = ref.current;
    if (!activa || valor === null || !nodo) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const inicio = performance.now();
    const duracion = 900;
    let marco = 0;
    const paso = (t: number) => {
      const p = Math.min(1, (t - inicio) / duracion);
      nodo.textContent = compacto(valor * (1 - Math.pow(1 - p, 4)));
      if (p < 1) marco = requestAnimationFrame(paso);
    };
    marco = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(marco);
      nodo.textContent = compacto(valor);
    };
  }, [activa, valor]);

  return <span ref={ref}>{compacto(valor)}</span>;
}

function Movimiento({ m }: { m: number | null }) {
  if (m === null) return <span className="tv-mov" data-signo="igual" title="Nuevo en el ranking">•</span>;
  if (m === 0) return <span className="tv-mov" data-signo="igual" title="Mismo puesto">=</span>;
  return (
    <span className="tv-mov" data-signo={m > 0 ? "sube" : "baja"} title={m > 0 ? `Subió ${m}` : `Bajó ${-m}`}>
      {m > 0 ? "▲" : "▼"}
      {Math.abs(m)}
    </span>
  );
}

function Vacio({ texto }: { texto: string }) {
  return (
    <div className="tv-vacio tv-tarjeta">
      <p>{texto}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Diapositivas                                                        */
/* ------------------------------------------------------------------ */

function DiapoDLT({ t, activa }: { t: Tablero; activa: boolean }) {
  const { total, delta, serie, cuentas } = t.dlt;
  if (total.publicaciones === 0) {
    return <Vacio texto="Todavía no se suben las publicaciones de DLT de esta semana. Apenas se carguen las exportaciones, aparecen acá." />;
  }
  const max = Math.max(1, ...serie.map((v) => v ?? 0));
  const etiqueta = (i: number) => {
    const d = t.semanas[i].desde;
    return `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
  };

  const metricas: { nombre: string; valor: number | null; delta: number | null }[] = [
    { nombre: "Alcance", valor: total.alcance, delta: delta.alcance },
    { nombre: "Interacciones", valor: total.interacciones, delta: delta.interacciones },
    { nombre: "Me gusta", valor: total.meGusta, delta: delta.meGusta },
    { nombre: "Comentarios", valor: total.comentarios, delta: delta.comentarios },
  ];

  return (
    <div className="tv-dlt">
      <section className="tv-heroe tv-tarjeta">
        <div>
          <div className="tv-rotulo">Visualizaciones de la semana</div>
          <div className="tv-heroe-cifra">
            <Cifra valor={total.visualizaciones} activa={activa} />
          </div>
          <div className="tv-heroe-pie">
            <Delta valor={delta.visualizaciones} />
            <span>
              {delta.visualizaciones === null || Math.abs(delta.visualizaciones) <= 0.03
                ? `${total.publicaciones} publicaciones`
                : `${delta.visualizaciones > 0 ? "sobre" : "bajo"} una semana normal · ${total.publicaciones} publicaciones`}
            </span>
          </div>
        </div>
        <div className="tv-semanas" aria-label="Visualizaciones de las últimas semanas">
          {serie.map((v, i) => (
            <div key={t.semanas[i].desde} className="tv-semana-col" data-actual={i === serie.length - 1}>
              <div className="tv-semana-caja">
                <div
                  className="tv-semana-barra"
                  style={{
                    height: `${Math.max(3, ((v ?? 0) / max) * 88)}%`,
                    transform: `scaleY(${activa ? 1 : 0.2})`,
                  }}
                  title={compacto(v)}
                />
                {i === serie.length - 1 && (
                  <span className="tv-semana-valor" style={{ bottom: `calc(${Math.max(3, ((v ?? 0) / max) * 88)}% + 0.35em)` }}>
                    {compacto(v)}
                  </span>
                )}
              </div>
              <span className="tv-semana-etq">{etiqueta(i)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="tv-metricas">
        {metricas.map((m) => (
          <div key={m.nombre} className="tv-metrica tv-tarjeta">
            <div className="tv-rotulo">{m.nombre}</div>
            <div className="tv-metrica-cifra">
              <Cifra valor={m.valor} activa={activa} />
            </div>
            <Delta valor={m.delta} />
          </div>
        ))}
      </section>

      <section className="tv-cuentas">
        {cuentas
          .filter((c) => c.semana.publicaciones > 0)
          .map((c) => (
            <div key={c.cuenta.id} className="tv-cuenta tv-tarjeta">
              <div className="tv-cuenta-nombre">
                <IconoRed red={c.cuenta.red} />
                {c.cuenta.nombre}
              </div>
              <div className="tv-cuenta-cifra">{compacto(c.semana.visualizaciones)}</div>
              <Delta valor={c.delta.visualizaciones} />
              <div className="tv-cuenta-sub">
                {c.semana.publicaciones} {c.semana.publicaciones === 1 ? "publicación" : "publicaciones"}
                {c.porPublicacion !== null && ` · ${compacto(c.porPublicacion)} por publicación`}
              </div>
            </div>
          ))}
      </section>
    </div>
  );
}

function Podio({ puestos, activa }: { puestos: PuestoRanking[]; activa: boolean }) {
  // Orden visual clásico: segundo, primero, tercero.
  const orden = [puestos[1], puestos[0], puestos[2]];
  return (
    <div className="tv-podio">
      {orden.map((p, i) =>
        p ? (
          <div key={p.cuenta.id} className="tv-podio-lugar" data-puesto={p.puesto}>
            <Avatar cuenta={p.cuenta} />
            <div className="tv-podio-nombre">{p.cuenta.nombre}</div>
            <div className="tv-podio-cifra">
              <Cifra valor={p.valor} activa={activa} />
            </div>
            <Delta valor={p.delta} />
            <div
              className="tv-podio-pedestal"
              style={{ transform: `scaleY(${activa ? 1 : 0.3})` }}
            >
              {p.puesto}
            </div>
          </div>
        ) : (
          <div key={`vacio-${i}`} />
        ),
      )}
    </div>
  );
}

function DiapoRanking({ t, activa }: { t: Tablero; activa: boolean }) {
  const puestos = t.rostros.rankings.visualizaciones;
  if (puestos.length === 0) {
    return <Vacio texto="Esta semana todavía no hay publicaciones de los rostros cargadas. Cuando se suban sus exportaciones, el ranking se arma solo." />;
  }
  const max = puestos[0].valor || 1;
  return (
    <div className="tv-ranking">
      <Podio puestos={puestos} activa={activa} />
      <section className="tv-lista tv-tarjeta">
        {puestos.slice(0, 9).map((p) => (
          <div key={p.cuenta.id} className="tv-fila" data-podio={p.puesto <= 3}>
            <span className="tv-fila-puesto">{p.puesto}</span>
            <Movimiento m={p.movimiento} />
            <Avatar cuenta={p.cuenta} chico />
            <div className="tv-fila-nombre">
              <strong>
                {p.cuenta.nombre}{" "}
                <span style={{ color: "var(--tinta-3)", fontWeight: 500 }}>
                  · {p.publicaciones} {p.publicaciones === 1 ? "pub." : "pubs."}
                </span>
              </strong>
              <div
                className="tv-fila-barra"
                style={{ width: `${(p.valor / max) * 100}%`, transform: `scaleX(${activa ? 1 : 0})` }}
              />
            </div>
            <span className="tv-fila-cifra">{compacto(p.valor)}</span>
            <Delta valor={p.delta} />
          </div>
        ))}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* El año de los rostros                                               */
/* ------------------------------------------------------------------ */

/**
 * Un color por rostro, siempre el mismo. Probada sobre el azul DLT: los cinco
 * primeros se distinguen entre sí también con daltonismo. Desde el sexto ya no
 * alcanza el color solo, pero cada línea termina en la foto y el nombre.
 */
const PALETA_ROSTROS = ["#4cc9f0", "#ff9a3c", "#ff5c8a", "#f4f1a0", "#a78bfa", "#3ddc97", "#9aa8ff", "#ffc2e0"];
const colorDe = (i: number) => PALETA_ROSTROS[i % PALETA_ROSTROS.length];

/** El último mes en que publicó. A mano y no con findLastIndex: el navegador de algunas teles es viejo. */
function ultimoMesConDato(puestos: (number | null)[]): number {
  for (let m = puestos.length - 1; m >= 0; m--) if (puestos[m] !== null) return m;
  return -1;
}

// El gráfico se dibuja en estas unidades y el SVG lo escala a la pantalla.
const ANCHO = 1800;
const ALTO = 640;
const MARGEN = { izq: 90, der: 250, arriba: 50, abajo: 80 };

function DiapoAnual({ anual, activa }: { anual: EvolucionAnual; activa: boolean }) {
  const { meses, series, puestos } = anual;
  if (series.length === 0) {
    return <Vacio texto="Todavía no hay publicaciones de los rostros en el último año. Cuando se suban sus exportaciones, el gráfico se arma solo." />;
  }

  const filas = Math.max(puestos, 2);
  const x = (m: number) => MARGEN.izq + (m * (ANCHO - MARGEN.izq - MARGEN.der)) / (meses.length - 1);
  const y = (p: number) => MARGEN.arriba + ((p - 1) * (ALTO - MARGEN.arriba - MARGEN.abajo)) / (filas - 1);

  /*
   * La línea se corta en los meses sin publicar: unir por encima del hueco
   * diría que estuvo en un puesto que no tuvo. Entre dos meses seguidos va una
   * curva con tangentes horizontales, la forma clásica de un gráfico de
   * posiciones: se lee quién adelantó a quién.
   */
  const tramos = (puestosSerie: (number | null)[]) => {
    const d: string[] = [];
    for (let m = 0; m < puestosSerie.length; m++) {
      const p = puestosSerie[m];
      if (p === null) continue;
      const anterior = m > 0 ? puestosSerie[m - 1] : null;
      if (anterior === null) {
        d.push(`M ${x(m)} ${y(p)}`);
      } else {
        const medio = (x(m - 1) + x(m)) / 2;
        d.push(`C ${medio} ${y(anterior)} ${medio} ${y(p)} ${x(m)} ${y(p)}`);
      }
    }
    return d.join(" ");
  };

  // El último mes con datos de alguien: el mes en curso puede estar todavía vacío.
  const mesFinal = Math.max(...series.map((s) => ultimoMesConDato(s.puestos)));
  // Para la leyenda: cada uno con su puesto del último mes en que publicó.
  const enOrden = [...series]
    .map((s) => {
      const m = ultimoMesConDato(s.puestos);
      return { s, m, p: s.puestos[m]! };
    })
    .sort((a, b) => (b.m === a.m ? a.p - b.p : b.m - a.m));

  return (
    <div className="tv-anual tv-tarjeta">
      <div className="tv-anual-leyenda">
        {enOrden.map(({ s, m, p }) => (
          <div key={s.cuenta.id} className="tv-anual-quien">
            <span className="tv-anual-muestra" style={{ background: colorDe(s.color) }} />
            <Avatar cuenta={s.cuenta} chico style={{ "--medalla": colorDe(s.color) } as CSSProperties} />
            <span className="tv-anual-nombre">{s.cuenta.nombre}</span>
            <span className="tv-anual-puesto">
              {p}º en {meses[m].mes}
            </span>
          </div>
        ))}
      </div>

      <svg className="tv-anual-grafico" viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="xMidYMid meet" role="img"
        aria-label="Puesto de cada rostro, mes a mes, según visualizaciones">
        <defs>
          {series.map((s) => (
            <clipPath key={s.cuenta.id} id={`tv-foto-${s.cuenta.id}`}>
              <circle r={34} />
            </clipPath>
          ))}
        </defs>

        {/* Una guía por puesto, y el número a la izquierda. */}
        {Array.from({ length: filas }, (_, i) => i + 1).map((p) => (
          <g key={p}>
            <line x1={MARGEN.izq} x2={ANCHO - MARGEN.der} y1={y(p)} y2={y(p)} className="tv-anual-guia" />
            <text x={MARGEN.izq - 40} y={y(p)} className="tv-anual-eje" textAnchor="end" dominantBaseline="central">
              {p}º
            </text>
          </g>
        ))}

        {/* Los meses, con el año bajo el primero y bajo cada enero. */}
        {meses.map((mes, m) => (
          <g key={mes.clave}>
            <text x={x(m)} y={ALTO - MARGEN.abajo + 46} textAnchor="middle" className="tv-anual-eje" data-actual={m === mesFinal}>
              {mes.mes}
            </text>
            {(m === 0 || mes.mes === "ene") && (
              <text x={x(m)} y={ALTO - MARGEN.abajo + 76} textAnchor="middle" className="tv-anual-anio">
                {mes.anio}
              </text>
            )}
          </g>
        ))}

        {series.map((s) => (
          <path
            key={s.cuenta.id}
            d={tramos(s.puestos)}
            className="tv-anual-linea"
            stroke={colorDe(s.color)}
            pathLength={1}
            style={{ strokeDashoffset: activa ? 0 : 1 }}
          />
        ))}

        {series.map((s) =>
          s.puestos.map((p, m) =>
            p === null ? null : (
              <circle key={`${s.cuenta.id}-${m}`} cx={x(m)} cy={y(p)} r={9} fill={colorDe(s.color)} className="tv-anual-punto" />
            ),
          ),
        )}

        {/* Al final de cada línea, la foto: es lo que se reconoce desde lejos. */}
        {series.map((s) => {
          const m = ultimoMesConDato(s.puestos);
          const p = s.puestos[m]!;
          const foto = fotoDeRostro(s.cuenta.usuario);
          return (
            <g key={s.cuenta.id} transform={`translate(${x(m)} ${y(p)})`} className="tv-anual-final">
              <circle r={40} fill={colorDe(s.color)} />
              {foto ? (
                <image href={foto} x={-34} y={-34} width={68} height={68} clipPath={`url(#tv-foto-${s.cuenta.id})`} preserveAspectRatio="xMidYMid slice" />
              ) : (
                <>
                  <circle r={34} className="tv-anual-sin-foto" />
                  <text textAnchor="middle" dominantBaseline="central" className="tv-anual-iniciales">
                    {iniciales(s.cuenta.nombre)}
                  </text>
                </>
              )}
              {/* El nombre va solo al final del gráfico: a mitad de camino se montaría sobre otras líneas. */}
              {m === mesFinal && (
                <text x={56} textAnchor="start" dominantBaseline="central" className="tv-anual-rotulo">
                  {s.cuenta.nombre}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Ganador({ metrica, puestos }: { metrica: MetricaTV; puestos: PuestoRanking[] }) {
  const [primero, ...resto] = puestos;
  return (
    <div className="tv-ganador tv-tarjeta">
      <div className="tv-rotulo">Más {NOMBRE_METRICA[metrica].toLowerCase()}</div>
      {primero ? (
        <>
          <div className="tv-ganador-quien">
            <Avatar cuenta={primero.cuenta} chico />
            <div className="tv-ganador-nombre">{primero.cuenta.nombre}</div>
          </div>
          <div className="tv-ganador-cifra">{compacto(primero.valor)}</div>
          <div>
            <Delta valor={primero.delta} texto="vs su semana normal" />
          </div>
          <div className="tv-ganador-resto">
            {resto.slice(0, 2).map((p) => (
              <div key={p.cuenta.id}>
                <span>
                  {p.puesto}. {p.cuenta.nombre}
                </span>
                <span>{compacto(p.valor)}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="tv-ganador-texto">Sin datos esta semana.</div>
      )}
    </div>
  );
}

function DiapoGanadores({ t }: { t: Tablero }) {
  const { rankings, mejora } = t.rostros;
  const crack = mejora[0];
  return (
    <div className="tv-ganadores">
      <div className="tv-ganador tv-tarjeta" data-especial="true">
        <div className="tv-rotulo">El que más se superó</div>
        {crack && crack.valor > 0 ? (
          <>
            <Avatar cuenta={crack.cuenta} style={{ "--medalla": "var(--oro)" } as CSSProperties} />
            <div className="tv-ganador-nombre">{crack.cuenta.nombre}</div>
            <div className="tv-ganador-cifra">+{porcentaje(crack.valor)}</div>
            <div className="tv-ganador-texto">
              más visualizaciones que en una semana normal suya. Acá no gana el que tiene más seguidores: gana el que
              mejoró más contra sí mismo.
            </div>
          </>
        ) : (
          <div className="tv-ganador-texto">
            Esta semana nadie superó su propio promedio. La próxima se puede.
          </div>
        )}
      </div>
      <Ganador metrica="visualizaciones" puestos={rankings.visualizaciones} />
      <Ganador metrica="meGusta" puestos={rankings.meGusta} />
      <Ganador metrica="comentarios" puestos={rankings.comentarios} />
      <Ganador metrica="alcance" puestos={rankings.alcance} />
    </div>
  );
}

function ListaPosts({ titulo, posts }: { titulo: string; posts: Destacada[] }) {
  return (
    <section className="tv-columna tv-tarjeta">
      <h3>{titulo}</h3>
      {posts.length === 0 && <div className="tv-ganador-texto">Sin publicaciones cargadas esta semana.</div>}
      {posts.map((p, i) => (
        <div key={`${p.cuenta.id}-${i}`} className="tv-post">
          <span className="tv-post-n">{i + 1}</span>
          <div>
            <div className="tv-post-titulo">{p.titulo}</div>
            <div className="tv-post-cuenta">
              {p.cuenta.nombre} · {Number(p.fecha.slice(8, 10))}/{Number(p.fecha.slice(5, 7))}
            </div>
          </div>
          <div className="tv-post-cifra">
            {compacto(p.visualizaciones)}
            <small>visualizaciones</small>
          </div>
        </div>
      ))}
    </section>
  );
}

function DiapoMasVisto({ t }: { t: Tablero }) {
  return (
    <div className="tv-mas-visto">
      <ListaPosts titulo="En las cuentas de DLT" posts={t.destacadas} />
      <ListaPosts titulo="En las cuentas de los rostros" posts={t.destacadasRostros} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* La pantalla                                                         */
/* ------------------------------------------------------------------ */

interface Diapo {
  id: string;
  pestana: string;
  titulo: string;
  bajada: string;
}

/** Cada cuánto se pregunta si se subió algo nuevo. Es una consulta mínima. */
const REVISAR_MS = 30 * 1000;

/** Recarga completa igual, por si algo se escapa de la revisión. */
const RECARGA_MS = 15 * 60 * 1000;

/** Sin mover el mouse por este tiempo, se esconden los controles. */
const OCULTAR_CONTROLES_MS = 3000;

/** El reloj va aparte: así, cada vez que cambia el minuto no se vuelve a pintar toda la pantalla. */
function Reloj() {
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    const tic = () => setAhora(new Date());
    tic();
    const id = setInterval(tic, 15_000);
    return () => clearInterval(id);
  }, []);
  const hora = ahora
    ? new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hour12: false }).format(ahora)
    : "";
  const fecha = ahora
    ? new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long" }).format(ahora)
    : "";
  return (
    <div className="tv-reloj">
      <div className="tv-hora">{hora}</div>
      <div className="tv-fecha">{fecha}</div>
    </div>
  );
}

type ElementoConPrefijo = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type DocumentoConPrefijo = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

/** Pantalla completa, con el prefijo de Safari y de los navegadores de algunas teles. */
function alternarPantallaCompleta() {
  const doc = document as DocumentoConPrefijo;
  const raiz = document.documentElement as ElementoConPrefijo;
  const dentro = doc.fullscreenElement ?? doc.webkitFullscreenElement;
  if (dentro) {
    void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
  } else {
    void (raiz.requestFullscreen?.() ?? raiz.webkitRequestFullscreen?.());
  }
}

export function PantallaTV({
  tablero: t,
  anual,
  segundos = 20,
  fija = null,
  demo = false,
  navegacion,
  version = null,
}: {
  tablero: Tablero;
  /** El puesto de cada rostro, mes a mes, del último año. */
  anual: EvolucionAnual;
  /** Semanas a las que se puede ir desde esta. */
  navegacion: NavegacionSemanas;
  /** Huella de los datos con que se armó la pantalla: si cambia, hay algo nuevo. */
  version?: string | null;
  /** Cuánto dura cada diapositiva en pantalla. */
  segundos?: number;
  /** Para dejar una sola diapositiva fija (?d=2). */
  fija?: number | null;
  demo?: boolean;
}) {
  const router = useRouter();
  const semana = semanaCorta(t.semana.desde, t.semana.hasta);

  const diapos: Diapo[] = [
    { id: "dlt", pestana: "DLT", titulo: "La semana de DLT", bajada: "Todas las cuentas de DLT, contra una semana normal" },
    { id: "ranking", pestana: "Ranking", titulo: "Ranking de rostros", bajada: "Visualizaciones de la semana · flecha: puestos ganados o perdidos" },
    { id: "anual", pestana: "El año", titulo: "El año de los rostros", bajada: "Puesto de cada mes según visualizaciones · un hueco es un mes sin publicar" },
    { id: "ganadores", pestana: "Ganadores", titulo: "Los ganadores de la semana", bajada: "Rostros, métrica por métrica" },
    { id: "top", pestana: "Lo más visto", titulo: "Lo más visto de la semana", bajada: "Las publicaciones con más visualizaciones" },
  ];

  const [actual, setActual] = useState(fija ?? 0);
  const [pausa, setPausa] = useState(false);
  const [completa, setCompleta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  // Rotación.
  useEffect(() => {
    if (fija !== null || pausa) return;
    const id = setTimeout(() => setActual((a) => (a + 1) % diapos.length), segundos * 1000);
    return () => clearTimeout(id);
  }, [actual, pausa, fija, segundos, diapos.length]);

  /*
   * Datos al día. Cada treinta segundos se pregunta por la huella de los datos
   * (cuántos registros hay y cuándo cambió el último): es una consulta de una
   * fila. Solo si cambió —porque alguien subió una exportación— se vuelve a
   * armar la pantalla. Así lo nuevo aparece en menos de un minuto sin que la
   * tele esté recalculando todo a cada rato.
   */
  useEffect(() => {
    if (version === null) return;
    let vivo = true;
    const revisar = async () => {
      try {
        const r = await fetch("/tv/version", { cache: "no-store" });
        if (!r.ok) return;
        const { version: nueva } = (await r.json()) as { version?: string };
        if (vivo && nueva && nueva !== version) router.refresh();
      } catch {
        // Sin red o la sesión venció: se intenta en la próxima vuelta.
      }
    };
    const id = setInterval(revisar, REVISAR_MS);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, [version, router]);

  useEffect(() => {
    const id = setInterval(() => router.refresh(), RECARGA_MS);
    return () => clearInterval(id);
  }, [router]);

  // Pantalla completa: el botón cambia según el estado real, también si se sale con Esc.
  useEffect(() => {
    const doc = document as DocumentoConPrefijo;
    const sync = () => setCompleta(Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement));
    sync();
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  /*
   * Los controles (semana, pantalla completa) aparecen al mover el mouse y se
   * van solos a los tres segundos: en la tele no tienen que verse. Se marca
   * directo en el nodo para no volver a pintar la pantalla con cada movimiento.
   */
  useEffect(() => {
    const nodo = raiz.current;
    if (!nodo) return;
    let id = 0;
    const mover = () => {
      nodo.dataset.controles = "true";
      window.clearTimeout(id);
      id = window.setTimeout(() => {
        nodo.dataset.controles = "false";
      }, OCULTAR_CONTROLES_MS);
    };
    mover();
    window.addEventListener("pointermove", mover);
    window.addEventListener("keydown", mover);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("keydown", mover);
    };
  }, []);

  // Cambiar de semana es cambiar ?semana= en la dirección: así un enlace
  // compartido abre la misma semana, y el resto de los parámetros se respeta.
  const irASemana = (lunes: string | null) => {
    if (!lunes) return;
    const url = new URL(window.location.href);
    if (lunes === navegacion.ultima) url.searchParams.delete("semana");
    else url.searchParams.set("semana", lunes);
    router.push(`${url.pathname}${url.search}`, { scroll: false });
  };

  // Teclado, por si alguien lo maneja desde un notebook:
  // ← → diapositivas · ↑ ↓ semanas · espacio pausa · F pantalla completa.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setActual((a) => (a + 1) % diapos.length);
      else if (e.key === "ArrowLeft") setActual((a) => (a - 1 + diapos.length) % diapos.length);
      else if (e.key === "ArrowDown") irASemana(navegacion.anterior);
      else if (e.key === "ArrowUp") irASemana(navegacion.siguiente);
      else if (e.key === " ") setPausa((p) => !p);
      else if (e.key === "f" || e.key === "F") alternarPantallaCompleta();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  return (
    <div
      ref={raiz}
      className={`tv${pausa ? " tv-pausa" : ""}`}
      style={{ "--duracion": `${segundos}s` } as CSSProperties}
    >
      <header className="tv-barra">
        <div className="tv-marca">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-dlt-blanco.png" alt="DLT Sports" />
          <div className="tv-marca-texto">
            <span className="tv-marca-titulo">El tablero de DLT</span>
            <div className="tv-semana-nav">
              <button
                type="button"
                className="tv-semana-boton tv-control"
                onClick={() => irASemana(navegacion.anterior)}
                aria-label="Semana anterior"
              >
                ‹
              </button>
              <span className="tv-marca-semana">
                Semana del {semana}
                {navegacion.enCurso && <em className="tv-semana-aviso"> · en curso, todavía incompleta</em>}
              </span>
              <button
                type="button"
                className="tv-semana-boton tv-control"
                onClick={() => irASemana(navegacion.siguiente)}
                disabled={navegacion.siguiente === null}
                aria-label="Semana siguiente"
              >
                ›
              </button>
              {!navegacion.esLaUltima && (
                <button type="button" className="tv-semana-volver tv-control" onClick={() => irASemana(navegacion.ultima)}>
                  Volver a la última
                </button>
              )}
            </div>
          </div>
        </div>

        <nav className="tv-pestanas" aria-label="Diapositivas">
          {diapos.map((d, i) => (
            <button
              key={d.id}
              type="button"
              className="tv-pestana"
              aria-current={i === actual}
              onClick={() => setActual(i)}
            >
              {d.pestana}
              {/* La key reinicia la barra de avance cada vez que vuelve a tocarle. */}
              <span key={i === actual ? `on-${actual}` : "off"} className="tv-pestana-avance" aria-hidden />
            </button>
          ))}
        </nav>

        <div className="tv-derecha">
          <button
            type="button"
            className="tv-completa tv-control"
            onClick={alternarPantallaCompleta}
            aria-label={completa ? "Salir de pantalla completa" : "Pantalla completa"}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {completa ? (
                <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
              ) : (
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              )}
            </svg>
            <span>{completa ? "Salir" : "Pantalla completa"}</span>
          </button>
          <Reloj />
        </div>
      </header>

      <main className="tv-escenario">
        {diapos.map((d, i) => {
          const activa = i === actual;
          return (
            <section key={d.id} className="tv-diapo" data-activa={activa} aria-hidden={!activa}>
              <div className="tv-encabezado">
                <h2 className="tv-titulo">{d.titulo}</h2>
                <span className="tv-bajada">{d.bajada}</span>
              </div>
              {d.id === "dlt" && <DiapoDLT t={t} activa={activa} />}
              {d.id === "ranking" && <DiapoRanking t={t} activa={activa} />}
              {d.id === "anual" && <DiapoAnual anual={anual} activa={activa} />}
              {d.id === "ganadores" && <DiapoGanadores t={t} />}
              {d.id === "top" && <DiapoMasVisto t={t} />}
            </section>
          );
        })}
      </main>

      <footer className="tv-pie">
        <span>
          {demo ? <span className="tv-demo">Datos de ejemplo · </span> : null}
          «Semana normal»: el promedio de las {t.semanas.length - 1} semanas anteriores en que cada cuenta publicó.
        </span>
        <span>
          {t.ultimaCarga
            ? `Datos cargados hasta el ${Number(t.ultimaCarga.slice(8, 10))}/${Number(t.ultimaCarga.slice(5, 7))}`
            : "Sin datos cargados en este período"}
          {pausa ? " · En pausa" : ""}
        </span>
      </footer>
    </div>
  );
}

