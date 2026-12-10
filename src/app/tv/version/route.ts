import { huellaDeLosDatos } from "@/lib/datos/tv";
import { supabaseServidor } from "@/lib/supabase/servidor";

/**
 * GET /tv/version — la huella de los datos, para que la tele sepa si se subió
 * algo nuevo sin volver a pedir la pantalla entera.
 */
export async function GET() {
  const supabase = await supabaseServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sin sesión" }, { status: 401 });

  return Response.json({ version: await huellaDeLosDatos() }, { headers: { "Cache-Control": "no-store" } });
}
