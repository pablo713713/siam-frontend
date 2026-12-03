import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { BRAND, S } from '../ui/tokens';
import type { VendedorFirma } from '../../types';

/** Descuento acordado con el cliente al pagar créditos (monto en Bs, no porcentaje). */
export interface DescuentoPago {
  monto: number;
  cod_usu_admin: string;
  password_vendedor: string;
  motivo?: string;
}

interface Props {
  /** Total de los créditos seleccionados. */
  total: number;
  disabled?: boolean;
  /** null = sin descuento (o incompleto). `valido` indica si se puede registrar. */
  onChange: (descuento: DescuentoPago | null, valido: boolean) => void;
}

const fmt = (n: number) =>
  new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/**
 * Sección "¿Acordaste un descuento?" del pago de créditos.
 * Firma el vendedor que registra el pago (su contraseña) y elige qué
 * administrador lo autorizó. Sin tope: lo decide el administrador.
 */
export function DescuentoPagoSeccion({ total, disabled, onChange }: Props) {
  const [activo, setActivo] = useState(false);
  const [monto, setMonto] = useState('');
  const [admin, setAdmin] = useState('');
  const [password, setPassword] = useState('');
  const [motivo, setMotivo] = useState('');
  const [admins, setAdmins] = useState<VendedorFirma[]>([]);

  useEffect(() => {
    if (!activo || admins.length > 0) return;
    api.get<{ data: VendedorFirma[] }>('/usuarios/con-rol/admin')
      .then(({ data }) => setAdmins(data.data ?? []))
      .catch(() => setAdmins([]));
  }, [activo, admins.length]);

  const montoNum = Number(monto.replace(',', '.'));
  const montoValido = Number.isFinite(montoNum) && montoNum > 0 && montoNum < total
    && Math.round(montoNum * 100) === montoNum * 100;
  const valido = !activo || (montoValido && admin !== '' && password.length > 0);

  useEffect(() => {
    onChange(
      activo && montoValido && admin && password
        ? { monto: montoNum, cod_usu_admin: admin, password_vendedor: password, ...(motivo.trim() ? { motivo: motivo.trim() } : {}) }
        : null,
      valido,
    );
    // onChange es estable para este uso; se avisa cuando cambian los datos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activo, monto, admin, password, motivo, total]);

  return (
    <div style={{ border: `1px solid ${activo ? '#b7e4c7' : BRAND.gray200}`, background: activo ? '#f3fbf6' : BRAND.white, borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: BRAND.black, cursor: 'pointer' }}>
        <input type="checkbox" checked={activo} disabled={disabled} onChange={(e) => setActivo(e.target.checked)} />
        Aplicar descuento acordado con el cliente
      </label>

      {activo && (
        <div style={{ marginTop: 10 }}>
          <div style={S.formGroup}>
            <label htmlFor="desc-monto" style={S.label}>Descuento en Bs (al total de los créditos)</label>
            <input
              id="desc-monto" inputMode="decimal" style={S.input} value={monto} disabled={disabled}
              placeholder={`Menos de ${fmt(total)}`}
              onChange={(e) => setMonto(e.target.value.replace(/[^\d.,]/g, ''))}
              aria-invalid={monto !== '' && !montoValido}
            />
            {monto !== '' && !montoValido && (
              <p style={{ fontSize: 11, color: BRAND.red, margin: '4px 0 0' }}>
                Debe ser mayor a 0 y menor que Bs {fmt(total)} (el cliente tiene que pagar algo), con máximo 2 decimales.
              </p>
            )}
          </div>
          <div style={S.formGroup}>
            <label htmlFor="desc-admin" style={S.label}>Administrador que autorizó</label>
            <select id="desc-admin" style={S.select} value={admin} disabled={disabled} onChange={(e) => setAdmin(e.target.value)}>
              <option value="">Seleccione el administrador</option>
              {admins.map((u) => (
                <option key={u.codUsu} value={u.codUsu}>{`${u.nomUsu ?? ''} ${u.apUsu ?? ''}`.trim()} ({u.alias})</option>
              ))}
            </select>
          </div>
          <div style={S.formGroup}>
            <label htmlFor="desc-motivo" style={S.label}>Motivo (opcional)</label>
            <input id="desc-motivo" style={S.input} maxLength={100} value={motivo} disabled={disabled} onChange={(e) => setMotivo(e.target.value)} />
          </div>
          <div style={{ ...S.formGroup, marginBottom: 0 }}>
            <label htmlFor="desc-password" style={S.label}>Tu contraseña (firma del vendedor)</label>
            <input
              id="desc-password" type="password" autoComplete="new-password" style={S.input}
              value={password} disabled={disabled} onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
