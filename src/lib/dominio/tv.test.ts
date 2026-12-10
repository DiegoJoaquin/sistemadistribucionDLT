import { describe, expect, it } from "vitest";
import { semanaDe, sumarDias } from "./formato";
import { armarTablero, type CuentaTV, type FilaTV, navegacionSemanas, tituloLegible, variacion } from "./tv";
import { fotoDeRostro } from "./rostros";

const semana = semanaDe("2026-12-07"); // lunes 7 al domingo 13

const cuentas: CuentaTV[] = [
  { id: "dlt", nombre: "Instagram DLT", usuario: null, red: "Instagram", es_influencer: false, activa: true },
  { id: "a", nombre: "Rostro A", usuario: null, red: "Instagram", es_influencer: true, activa: true },
  { id: "b", nombre: "Rostro B", usuario: null, red: "Instagram", es_influencer: true, activa: true },
  { id: "c", nombre: "Rostro C", usuario: null, red: "YouTube", es_influencer: true, activa: true },
];

function fila(cuentaId: string, fecha: string, vis: number, extra: Partial<FilaTV> = {}): FilaTV {
  return {
    fecha, cuentaId, publicaciones: 1, visualizaciones: vis, alcance: vis / 2, interacciones: vis / 20,
    meGusta: vis / 25, comentarios: vis / 500, compartidos: null, titulo: null, enlace: null, categoria: "Reel",
    ...extra,
  };
}

/** Una publicación por semana en cada una de las ocho semanas anteriores. */
function historia(cuentaId: string, vis: number): FilaTV[] {
  return Array.from({ length: 8 }, (_, i) => fila(cuentaId, sumarDias(semana.desde, -7 * (i + 1)), vis));
}

describe("armarTablero", () => {
  it("compara la semana contra el promedio de las semanas en que la cuenta publicó", () => {
    const filas = [
      // Rostro A publicó solo en dos de las ocho semanas: su habitual es 100, no 25.
      fila("a", sumarDias(semana.desde, -7), 100),
      fila("a", sumarDias(semana.desde, -21), 100),
      fila("a", semana.desde, 150),
    ];
    const t = armarTablero(filas, cuentas, semana);
    const a = t.rostros.cuentas.find((r) => r.cuenta.id === "a")!;
    expect(a.habitual?.visualizaciones).toBe(100);
    expect(a.delta.visualizaciones).toBeCloseTo(0.5);
    expect(a.semanasHabitual).toBe(2);
  });

  it("el ranking absoluto y el de mejora pueden tener ganadores distintos", () => {
    const filas = [
      ...historia("a", 1000),
      fila("a", semana.desde, 1100), // más visualizaciones, +10 %
      ...historia("b", 100),
      fila("b", semana.desde, 300), // menos visualizaciones, +200 %
    ];
    const t = armarTablero(filas, cuentas, semana);
    expect(t.rostros.rankings.visualizaciones.map((p) => p.cuenta.id)).toEqual(["a", "b"]);
    expect(t.rostros.mejora.map((p) => p.cuenta.id)).toEqual(["b", "a"]);
    expect(t.rostros.mejora[0].valor).toBeCloseTo(2);
  });

  it("separa DLT de los rostros", () => {
    const filas = [...historia("dlt", 500), fila("dlt", semana.hasta, 800), fila("a", semana.desde, 50)];
    const t = armarTablero(filas, cuentas, semana);
    expect(t.dlt.total.visualizaciones).toBe(800);
    expect(t.dlt.delta.visualizaciones).toBeCloseTo(0.6);
    expect(t.rostros.rankings.visualizaciones).toHaveLength(1);
    expect(t.ultimaCarga).toBe(semana.hasta);
  });

  it("sin dato no es cero: YouTube no entra al ranking de alcance", () => {
    const filas = [fila("c", semana.desde, 900, { alcance: null }), fila("a", semana.desde, 50)];
    const t = armarTablero(filas, cuentas, semana);
    expect(t.rostros.rankings.alcance.map((p) => p.cuenta.id)).toEqual(["a"]);
    expect(t.rostros.rankings.visualizaciones.map((p) => p.cuenta.id)).toEqual(["c", "a"]);
  });

  it("marca cuántos puestos subió cada uno contra la semana anterior", () => {
    const anterior = sumarDias(semana.desde, -7);
    const filas = [
      fila("a", anterior, 500), fila("b", anterior, 100),
      fila("a", semana.desde, 100), fila("b", semana.desde, 500),
    ];
    const t = armarTablero(filas, cuentas, semana);
    const [primero, segundo] = t.rostros.rankings.visualizaciones;
    expect(primero.cuenta.id).toBe("b");
    expect(primero.movimiento).toBe(1);
    expect(segundo.movimiento).toBe(-1);
  });

  it("una cuenta que no publicó esta semana no compite", () => {
    const filas = [...historia("a", 1000), fila("b", semana.desde, 10)];
    const t = armarTablero(filas, cuentas, semana);
    expect(t.rostros.rankings.visualizaciones.map((p) => p.cuenta.id)).toEqual(["b"]);
  });
});

describe("variacion", () => {
  it("sin base no hay variación", () => {
    expect(variacion(10, null)).toBeNull();
    expect(variacion(10, 0)).toBeNull();
    expect(variacion(null, 5)).toBeNull();
  });
});

describe("tituloLegible", () => {
  it("saca la serie, los emojis y los hashtags, y baja las mayúsculas", () => {
    expect(tituloLegible("🏆 #TEAMCHILE | EL GOL QUE NADIE VIO VENIR #FUTBOL")).toBe("El gol que nadie vio venir");
  });
  it("no deja un título vacío", () => {
    expect(tituloLegible("🔥🔥🔥")).toBe("Publicación sin texto");
    expect(tituloLegible(null)).toBe("Publicación sin texto");
  });
});

describe("navegacionSemanas", () => {
  const hoy = "2026-12-10"; // jueves: la semana en curso empieza el lunes 7
  it("por defecto es la última semana completa y no deja ir al futuro", () => {
    const n = navegacionSemanas(semanaDe("2026-11-30"), hoy);
    expect(n).toMatchObject({ anterior: "2026-11-23", siguiente: "2026-12-07", ultima: "2026-11-30", esLaUltima: true, enCurso: false });
    const enCurso = navegacionSemanas(semanaDe(hoy), hoy);
    expect(enCurso.siguiente).toBeNull();
    expect(enCurso.enCurso).toBe(true);
  });
  it("desde una semana vieja ofrece volver a la última", () => {
    expect(navegacionSemanas(semanaDe("2026-10-05"), hoy).esLaUltima).toBe(false);
  });
});

describe("fotoDeRostro", () => {
  it("encuentra la foto por el @, escrito como sea", () => {
    expect(fotoDeRostro("@PedroCanalesT")).toBe("/rostros/pedrocanalest.jpg");
    expect(fotoDeRostro("diegoaaaat")).toBe("/rostros/diegoaaaat.jpg");
    expect(fotoDeRostro("@otro")).toBeNull();
    expect(fotoDeRostro(null)).toBeNull();
  });
});
