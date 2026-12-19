import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { BRAND, S } from '../ui/tokens';
import type { VendedorFirma } from '../../types';

export type TipoFirma = 'revisor' | 'cuenta-qr' | 'admin';

const ROL: Record<TipoFirma, string> = { revisor: 'Revisor', 'cuenta-qr': 'Cuenta QR', admin: 'Administrador' };

interface Props {
  tipo: TipoFirma;
  codUsu: string;
  password: string;
  onCodUsu: (v: string) => void;
  onPassword: (v: string) => void;
  disabled?: boolean;
  etiquetaUsuario: string;
  etiquetaPassword: string;
}

/**
 * Combo de usuarios con un rol + contraseña, para firmar (revisión de una venta,
 * confirmación de un pago por QR o autorización de un Administrador). En el combo de revisores la API ya quita
 * al usuario en sesión: un vendedor no revisa su propia venta.
 * La contraseña solo se envía para verificar; no se guarda.
 */
export function FirmaConRol({
  tipo, codUsu, password, onCodUsu, onPassword, disabled, etiquetaUsuario, etiquetaPassword,
}: Props) {
  const [usuarios, setUsuarios] = useState<VendedorFirma[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    api.get<{ data: VendedorFirma[] }>(`/usuarios/con-rol/${tipo}`)
      .then(({ data }) => { if (vivo) setUsuarios(data.data ?? []); })
      .catch(() => { if (vivo) setError(`No se pudo cargar la lista de usuarios con el rol ${ROL[tipo]}.`); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [tipo]);

  const idSel = `firma-${tipo}-usuario`;
  const idPass = `firma-${tipo}-password`;

  return (
    <>
      {error && <div style={S.errorBanner} role="alert">{error}</div>}
      <div style={S.formGroup}>
        <label htmlFor={idSel} style={S.label}>{etiquetaUsuario}</label>
        <select
          id={idSel} style={S.select} value={codUsu} disabled={disabled || cargando}
          onChange={(e) => onCodUsu(e.target.value)}
        >
          <option value="">{cargando ? 'Cargando…' : 'Seleccione el usuario'}</option>
          {usuarios.map((u) => (
            <option key={u.codUsu} value={u.codUsu}>
              {`${u.nomUsu ?? ''} ${u.apUsu ?? ''}`.trim()} ({u.alias})
            </option>
          ))}
        </select>
        {!cargando && !error && usuarios.length === 0 && (
          <p style={{ fontSize: 12, color: BRAND.red, margin: '6px 0 0' }}>
            No hay {tipo === 'revisor' ? 'otros usuarios' : 'usuarios'} con el rol {ROL[tipo]}. Pide al administrador que lo asigne.
          </p>
        )}
      </div>
      <div style={S.formGroup}>
        <label htmlFor={idPass} style={S.label}>{etiquetaPassword}</label>
        <input
          id={idPass} type="password" autoComplete="new-password" style={S.input}
          value={password} disabled={disabled} onChange={(e) => onPassword(e.target.value)}
        />
      </div>
    </>
  );
}
