import "./globals.css";

export const metadata = {
  title: "Visor GeoServer",
  description: "Visor agnóstico de capas WMS de GeoServer (multi-servidor).",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
