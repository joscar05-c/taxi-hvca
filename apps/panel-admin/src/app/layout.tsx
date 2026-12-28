import type { Metadata } from 'next';
import '../styles/globals.css';
import { AuthProvider } from '../lib/authContext';

export const metadata: Metadata = {
  title: 'Haku Ride — Tu viaje seguro y a precio justo en Huancavelica',
  description:
    'Pide tu Haku Ride o afíliate como conductor en Huancavelica. Negocia tu tarifa libremente, viaja con GPS en tiempo real y conductores 100% verificados.',
  keywords: [
    'haku ride',
    'haku ride huancavelica',
    'taxi huancavelica',
    'app movilidad huancavelica',
    'conductores huancavelica',
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="dark">
      <body className="bg-[#120726] text-[#F7F8FA] antialiased selection:bg-[#FACC15] selection:text-[#18181B]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
