import type { ColorValue } from 'react-native';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bell,
  Briefcase,
  Camera,
  Car,
  CarFront,
  CarTaxiFront,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Handshake,
  Heart,
  Home,
  IdCard,
  Image as ImageIcon,
  Info,
  LocateFixed,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MapPinned,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Route,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Star,
  User,
  Wallet,
  WifiOff,
  X,
  XCircle,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';

import { colores } from './theme';

export type NombreIcono =
  | 'mapa'
  | 'volante'
  | 'viajes'
  | 'perfil'
  | 'ojo'
  | 'ojoCerrado'
  | 'taxi'
  | 'auto'
  | 'objetivo'
  | 'check'
  | 'checkCirculo'
  | 'lupa'
  | 'alerta'
  | 'error'
  | 'info'
  | 'escudo'
  | 'estrella'
  | 'telefono'
  | 'mensaje'
  | 'reloj'
  | 'documento'
  | 'credencial'
  | 'billete'
  | 'rayo'
  | 'acuerdo'
  | 'brujula'
  | 'navegacion'
  | 'ubicacion'
  | 'destino'
  | 'bandera'
  | 'cerrar'
  | 'flechaDerecha'
  | 'flechaIzquierda'
  | 'chevronDerecha'
  | 'mas'
  | 'menos'
  | 'refrescar'
  | 'salir'
  | 'campana'
  | 'candado'
  | 'correo'
  | 'radio'
  | 'copiar'
  | 'ajustes'
  | 'enviar'
  | 'qr'
  | 'smartphone'
  | 'billetera'
  | 'camara'
  | 'imagen'
  | 'wifiOff'
  | 'corazon'
  | 'casa'
  | 'maletin'
  | 'sos';

export interface IconoProps {
  nombre: NombreIcono;
  size?: number;
  color?: ColorValue;
  activo?: boolean;
  strokeWidth?: number;
  relleno?: boolean;
}

const MAPA_ICONOS: Record<NombreIcono, LucideIcon> = {
  mapa: MapPin,
  volante: CarFront,
  viajes: Route,
  perfil: User,
  ojo: Eye,
  ojoCerrado: EyeOff,
  taxi: CarTaxiFront,
  auto: Car,
  objetivo: Crosshair,
  check: Check,
  checkCirculo: CheckCircle2,
  lupa: Search,
  alerta: AlertTriangle,
  error: XCircle,
  info: Info,
  escudo: ShieldCheck,
  estrella: Star,
  telefono: Phone,
  mensaje: MessageCircle,
  reloj: Clock,
  documento: FileText,
  credencial: IdCard,
  billete: Banknote,
  rayo: Zap,
  acuerdo: Handshake,
  brujula: Compass,
  navegacion: Navigation,
  ubicacion: LocateFixed,
  destino: MapPinned,
  bandera: Flag,
  cerrar: X,
  flechaDerecha: ArrowRight,
  flechaIzquierda: ArrowLeft,
  chevronDerecha: ChevronRight,
  mas: Plus,
  menos: Minus,
  refrescar: RefreshCw,
  salir: LogOut,
  campana: Bell,
  candado: Lock,
  correo: Mail,
  radio: Radio,
  copiar: Copy,
  ajustes: SlidersHorizontal,
  enviar: Send,
  qr: QrCode,
  smartphone: Smartphone,
  billetera: Wallet,
  camara: Camera,
  imagen: ImageIcon,
  wifiOff: WifiOff,
  corazon: Heart,
  casa: Home,
  maletin: Briefcase,
  sos: ShieldAlert,
};

/**
 * Biblioteca normalizada de íconos vectoriales Lucide para toda la suite Haku Ride
 * (unificada con `lucide-react` del Panel Admin; reemplaza por completo los emojis).
 */
export function Icono({
  nombre,
  size = 22,
  color = colores.texto,
  activo = false,
  strokeWidth,
  relleno = false,
}: IconoProps) {
  const Componente = MAPA_ICONOS[nombre] ?? MapPin;
  const colorStr = typeof color === 'string' ? color : colores.texto;
  const grosor = strokeWidth ?? (activo ? 2.4 : 2);
  const fill = relleno ? colorStr : 'none';

  return <Componente size={size} color={colorStr} strokeWidth={grosor} fill={fill} />;
}
