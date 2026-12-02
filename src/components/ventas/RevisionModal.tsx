import { useState } from 'react';
import api from '../../api/axios';
import { Modal } from '../ui/Modal';
import { BRAND, S, btnStyle } from '../ui/tokens';
import { FirmaConRol } from '../firma/FirmaConRol';
import { mensajeError } from '../../utils/errores';

interface Props {
  codVenta: string;
  productos: number;
  unidades: number;
  onRevisada: (revisor: string) => void;
  onClose: () => void;
}

/**
 * Revisión física de una venta: un usuario con rol Revisor (que no sea el
 * vendedor de la venta) revisa los productos y firma con su contraseña.
 */
export function RevisionModal({ codVenta, productos, unidades, onRevisada, onClose }: Props) {
  const [revisor, setRevisor] = useState('');
  const [password, setPassword] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisor || !password || enviando) return;
    setEnviando(true);
    setError('');
    try {
      const { data } = await api.post<{ revisor: string }>(`/ventas/${codVenta}/revision`, {
        cod_usu_revisor: revisor, password_revisor: password,
      });
      onRevisada(data.revisor);
    } catch (err) {
      const m = mensajeError(err, 'No se pudo registrar la revisión.');
      // Si ya estaba revisada (p. ej. se cortó la conexión después de firmar), se da por terminada
      if (m.includes('ya fue revisada')) { onRevisada(''); return; }
      setError(m);
      setPassword('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal titulo="Revisión de la venta" icono="ti-checklist" ancho={440} onClose={enviando ? undefined : onClose}>
      <form onSubmit={(e) => void confirmar(e)} autoComplete="off">
        <p style={{ fontSize: 13, color: BRAND.gray700, margin: '0 0 4px' }}>
          Venta <strong style={{ fontFamily: 'monospace' }}>{codVenta}</strong>
        </p>
        <p style={{ fontSize: 12, color: BRAND.gray600, margin: '0 0 14px' }}>
          {productos} producto{productos === 1 ? '' : 's'} · {unidades} unidad{unidades === 1 ? '' : 'es'}.
          El revisor verifica físicamente los productos y firma. El vendedor de la venta no puede revisarla.
        </p>
        <FirmaConRol
          tipo="revisor" codUsu={revisor} password={password}
          onCodUsu={setRevisor} onPassword={setPassword} disabled={enviando}
          etiquetaUsuario="Revisor" etiquetaPassword="Contraseña del revisor"
        />
        {error && <div style={S.errorBanner} role="alert">{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={btnStyle('secondary')} onClick={onClose} disabled={enviando}>Cancelar</button>
          <button type="submit" style={btnStyle('primary')} disabled={!revisor || !password || enviando}>
            <i className="ti ti-signature" aria-hidden="true" /> {enviando ? 'Firmando…' : 'Firmar revisión'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
