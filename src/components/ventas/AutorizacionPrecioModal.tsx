import { useState } from 'react';
import api from '../../api/axios';
import { Modal } from '../ui/Modal';
import { BRAND, S, btnStyle } from '../ui/tokens';
import { FirmaConRol } from '../firma/FirmaConRol';
import { mensajeError } from '../../utils/errores';

/** Firma del Administrador que se envía con la venta. */
export interface AutorizacionPrecio {
  cod_usu_admin: string;
  password_admin: string;
  motivo?: string;
}

export interface ProductoBajoMayor {
  idFab: number;
  codFab: string;
  descPro: string;
  cantidad: number;
  precio: number;
  precioMayor: number;
}

interface Props {
  productos: ProductoBajoMayor[];
  onAutorizada: (a: AutorizacionPrecio, nombreAdmin: string) => void;
  onClose: () => void;
}

/**
 * Vender por debajo del precio Mayor (p. ej. productos que llevan años sin
 * venderse): un Administrador elige su usuario y firma con su contraseña.
 * La firma se verifica aquí y de nuevo al registrar la venta, y queda en
 * Auditoría. La contraseña solo se usa para verificar; no se guarda.
 */
export function AutorizacionPrecioModal({ productos, onAutorizada, onClose }: Props) {
  const [admin, setAdmin] = useState('');
  const [password, setPassword] = useState('');
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const autorizar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admin || !password || enviando) return;
    setEnviando(true);
    setError('');
    const a: AutorizacionPrecio = {
      cod_usu_admin: admin,
      password_admin: password,
      ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
    };
    try {
      const { data } = await api.post<{ nombre: string }>('/ventas/autorizacion-precio/verificar', a);
      onAutorizada(a, data.nombre);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo verificar la firma del administrador.'));
      setPassword('');
    } finally {
      setEnviando(false);
    }
  };

  const descuentoTotal = productos.reduce((s, p) => s + (p.precioMayor - p.precio) * p.cantidad, 0);

  return (
    <Modal titulo="Venta bajo autorización" icono="ti-shield-check" ancho={520} onClose={enviando ? undefined : onClose}>
      <form onSubmit={(e) => void autorizar(e)} autoComplete="off">
        <p style={{ fontSize: 13, color: BRAND.gray700, margin: '0 0 10px' }}>
          {productos.length === 1 ? 'Este producto se vende' : 'Estos productos se venden'} por debajo del precio Mayor.
          Un administrador debe autorizarlo con su firma; queda registrado en Auditoría.
        </p>
        <div style={{ border: '1px solid #f5d9a8', background: BRAND.amberSubtle, borderRadius: 6, marginBottom: 14, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ color: BRAND.amber, textAlign: 'left' }}>
                <th style={{ padding: '6px 8px' }}>Producto</th>
                <th style={{ padding: '6px 8px', textAlign: 'right' }}>Cant.</th>
                <th style={{ padding: '6px 8px', textAlign: 'right' }}>P. Mayor</th>
                <th style={{ padding: '6px 8px', textAlign: 'right' }}>Precio</th>
              </tr>
            </thead>
            <tbody>
              {productos.map((p) => (
                <tr key={p.idFab} style={{ borderTop: '1px solid #f5d9a8' }}>
                  <td style={{ padding: '6px 8px' }}>
                    <div style={{ fontWeight: 600 }}>{p.descPro}</div>
                    <div style={{ fontFamily: 'monospace', color: BRAND.gray600 }}>{p.codFab}</div>
                  </td>
                  <td style={{ padding: '6px 8px', textAlign: 'right' }}>{p.cantidad}</td>
                  <td style={{ padding: '6px 8px', textAlign: 'right', color: BRAND.gray600 }}>Bs {p.precioMayor}</td>
                  <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 700, color: BRAND.red }}>Bs {p.precio}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ padding: '6px 8px', fontSize: 12, color: BRAND.amber, borderTop: '1px solid #f5d9a8', textAlign: 'right' }}>
            Bs {descuentoTotal} por debajo del precio Mayor
          </div>
        </div>

        <FirmaConRol
          tipo="admin" codUsu={admin} password={password}
          onCodUsu={setAdmin} onPassword={setPassword} disabled={enviando}
          etiquetaUsuario="Administrador que autoriza" etiquetaPassword="Contraseña del administrador"
        />
        <div style={S.formGroup}>
          <label htmlFor="autorizacion-motivo" style={S.label}>Motivo (opcional)</label>
          <input
            id="autorizacion-motivo" style={S.input} maxLength={200} value={motivo} disabled={enviando}
            placeholder="Ej.: producto sin venta desde 2021"
            onChange={(e) => setMotivo(e.target.value)}
          />
        </div>
        {error && <div style={S.errorBanner} role="alert">{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={btnStyle('secondary')} onClick={onClose} disabled={enviando}>Cancelar</button>
          <button type="submit" style={btnStyle('primary')} disabled={!admin || !password || enviando}>
            <i className="ti ti-signature" aria-hidden="true" /> {enviando ? 'Verificando…' : 'Firmar y continuar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
