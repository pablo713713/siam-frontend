import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { BRAND, S, btnStyle } from '../ui/tokens';
import { FirmaConRol } from '../firma/FirmaConRol';
import { mensajeError } from '../../utils/errores';

/** Forma de pago que se envía a la API (uno u otro: no hay pago mixto). */
export type Pago =
  | { metodo: 'EFECTIVO' }
  | { metodo: 'QR'; cod_usu_cuenta_qr: string; password_cuenta_qr: string };

interface Props {
  titulo: string;
  /** Monto a cobrar en Bs. */
  total: number;
  /** Registra la operación con la forma de pago; si falla, el modal muestra el error y no se cierra. */
  onConfirmar: (pago: Pago) => Promise<void>;
  onClose: () => void;
}

const fmt = (n: number) =>
  new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/**
 * Elegir cómo paga el cliente: efectivo o QR.
 * QR: se elige la cuenta (usuario con rol Cuenta QR); ese usuario genera el QR
 * en su celular, verifica que le llegó el pago y pone su contraseña.
 * Si el pago no llega, se cierra o se elige otra forma: no se registra nada.
 */
export function FormaPagoModal({ titulo, total, onConfirmar, onClose }: Props) {
  const [metodo, setMetodo] = useState<'EFECTIVO' | 'QR' | null>(null);
  const [cuenta, setCuenta] = useState('');
  const [password, setPassword] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const listo = metodo === 'EFECTIVO' || (metodo === 'QR' && cuenta !== '' && password.length > 0);

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listo || enviando) return;
    setEnviando(true);
    setError('');
    try {
      await onConfirmar(metodo === 'QR'
        ? { metodo: 'QR', cod_usu_cuenta_qr: cuenta, password_cuenta_qr: password }
        : { metodo: 'EFECTIVO' });
    } catch (err) {
      setError(mensajeError(err, 'No se pudo registrar. Intenta nuevamente.'));
      setPassword('');
    } finally {
      setEnviando(false);
    }
  };

  const opcion = (m: 'EFECTIVO' | 'QR', icono: string, texto: string, ayuda: string) => {
    const activo = metodo === m;
    return (
      <button
        type="button"
        onClick={() => { setMetodo(m); setError(''); }}
        disabled={enviando}
        aria-pressed={activo}
        style={{
          flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
          padding: '16px 12px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit',
          border: `2px solid ${activo ? (m === 'QR' ? '#d9a400' : BRAND.red) : BRAND.gray200}`,
          background: activo ? (m === 'QR' ? '#fff4c2' : '#ffeaea') : BRAND.white,
        }}
      >
        <i className={`ti ${icono}`} aria-hidden="true" style={{ fontSize: 28, color: m === 'QR' ? '#8a6a00' : BRAND.red }} />
        <span style={{ fontWeight: 700, fontSize: 14, color: BRAND.black }}>{texto}</span>
        <span style={{ fontSize: 11, color: BRAND.gray600 }}>{ayuda}</span>
      </button>
    );
  };

  return (
    <Modal titulo={titulo} icono="ti-cash-register" ancho={460} onClose={enviando ? undefined : onClose}>
      <form onSubmit={(e) => void confirmar(e)} autoComplete="off">
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.gray600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Total a cobrar</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: BRAND.black }}>Bs {fmt(total)}</div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 14 }} role="group" aria-label="Forma de pago">
          {opcion('EFECTIVO', 'ti-cash', 'Efectivo', 'Se cobra en caja')}
          {opcion('QR', 'ti-qrcode', 'QR', 'Pago a una cuenta QR')}
        </div>

        {metodo === 'QR' && (
          <div style={{ background: '#fffbea', border: '1px solid #f0dc8a', borderRadius: 8, padding: '12px 14px', marginBottom: 12 }}>
            <p style={{ fontSize: 12, color: '#6b5200', margin: '0 0 10px' }}>
              El dueño de la cuenta genera en su celular un QR por <strong>Bs {fmt(total)}</strong>, verifica que
              le llegó el pago y recién ingresa su contraseña.
            </p>
            <FirmaConRol
              tipo="cuenta-qr" codUsu={cuenta} password={password}
              onCodUsu={setCuenta} onPassword={setPassword} disabled={enviando}
              etiquetaUsuario="Cuenta QR" etiquetaPassword="Contraseña de la cuenta QR"
            />
          </div>
        )}

        {error && <div style={S.errorBanner} role="alert">{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={btnStyle('secondary')} onClick={onClose} disabled={enviando}>Cancelar</button>
          <button type="submit" style={btnStyle('primary')} disabled={!listo || enviando}>
            <i className="ti ti-check" aria-hidden="true" />
            {enviando ? 'Registrando…' : metodo === 'QR' ? 'Pago recibido · registrar' : 'Registrar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
