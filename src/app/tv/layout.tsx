import "./tv.css";

export const metadata = { title: "Tablero · DLT Sports" };

/**
 * La pantalla de la oficina vive fuera del layout de la aplicación: sin
 * cabecera ni navegación, ocupa toda la tele.
 */
export default function LayoutTV({ children }: LayoutProps<"/tv">) {
  return children;
}
