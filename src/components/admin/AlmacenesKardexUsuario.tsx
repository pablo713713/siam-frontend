import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { BRAND, S, btnStyle } from '../ui/tokens';
import { mensajeError } from '../../utils/errores';
import type { Almacen } from '../../types';

interface Props {
  codUsu: string;
  esAdmin: boolean;
  onMensaje: (texto: string, tipo?: 'ok' | 'err') => void;
}

/**
 * Almacenes cuyo kardex puede ver un usuario con el rol "Acceso al Kardex"
 * (SISTEMA_USUARIO_KARDEX). Es independiente de los almacenes para traspasos.
 */
export function AlmacenesKardexUsuario({ codUsu, esAdmin, onMensaje }: Props) {
  // Solo se pueden asignar almacenes con el kardex habilitado (Administración → Almacenes)
  const [almacenes, setAlmacenes] = useState<Almacen[]>([]);
  const [asignados, setAsignados] = useState<Almacen[]>([]);
  useEffect(() => {
    api.get<Almacen[]>('/almacenes/config/kardex')
      .then(({ data }) => setAlmacenes(Array.isArray(data) ? data : []))
      .catch(() => setAlmacenes([]));
  }, []);
  const [seleccion, setSeleccion] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = (cod: string) =>
    api.get<Almacen[]>(`/almacenes/kardex/usuario/${cod}`)
      .then(({ data }) => setAsignados(Array.isArray(data) ? data : []))
      .catch(() => setAsignados([]));

  useEffect(() => { void cargar(codUsu); }, [codUsu]);

  const asignar = async () => {
    if (!seleccion) return;
    setGuardando(true);
    try {
      await api.post('/almacenes/kardex/asignar', { cod_usu: codUsu, cod_suc: seleccion });
      onMensaje('Acceso al kardex asignado.');
      setSeleccion('');
      await cargar(codUsu);
    } catch (e) {
      onMensaje(mensajeError(e, 'No se pudo asignar el almacén.'), 'err');
    } finally {
      setGuardando(false);
    }
  };

  const quitar = async (codSuc: string) => {
    setGuardando(true);
    try {
      await api.delete(`/almacenes/kardex/usuario/${codUsu}/almacen/${codSuc}`);
      onMensaje('Acceso al kardex quitado.');
      await cargar(codUsu);
    } catch (e) {
      onMensaje(mensajeError(e, 'No se pudo quitar el almacén.'), 'err');
    } finally {
      setGuardando(false);
    }
  };

  const disponibles = almacenes.filter((a) => !asignados.some((x) => x.codSuc === a.codSuc));

  return (
    <>
      <div style={{ ...S.divider, marginTop: 20 }} />
      <div style={S.label}>Kardex que puede ver</div>
      <div style={{ fontSize: 12, color: BRAND.gray600, marginBottom: 8 }}>
        Cada almacén tiene su propio kardex. Este usuario solo ve el kardex de estos almacenes
        (es aparte de los almacenes para traspasos).
        {esAdmin && <strong> Como también es Administrador, ya ve todos.</strong>}
      </div>

      {asignados.length === 0 ? (
        <div style={{ fontSize: 13, color: BRAND.gray400, marginBottom: 12 }}>Sin almacenes asignados para el kardex</div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {asignados.map((a) => (
            <span
              key={a.codSuc}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 20,
                fontSize: 12, fontWeight: 600, background: BRAND.greenSubtle, color: BRAND.green,
              }}
            >
              {a.nomSuc} ({a.codSuc})
              <button
                onClick={() => void quitar(a.codSuc)}
                disabled={guardando}
                title="Quitar acceso al kardex de este almacén"
                aria-label={`Quitar kardex de ${a.nomSuc}`}
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16,
                  borderRadius: '50%', border: 'none', background: BRAND.green, color: BRAND.white,
                  cursor: 'pointer', padding: 0, fontSize: 10, lineHeight: 1, fontFamily: 'inherit',
                }}
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}

      {disponibles.length > 0 ? (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={S.label} htmlFor="asignar-kardex">Agregar kardex de almacén</label>
            <select id="asignar-kardex" style={S.select} value={seleccion} onChange={(e) => setSeleccion(e.target.value)}>
              <option value="">— Seleccione un almacén —</option>
              {disponibles.map((a) => <option key={a.codSuc} value={a.codSuc}>{a.nomSuc} ({a.codSuc})</option>)}
            </select>
          </div>
          <button style={btnStyle('primary')} onClick={() => void asignar()} disabled={!seleccion || guardando}>
            <i className="ti ti-list" aria-hidden="true" /> Dar acceso al kardex
          </button>
        </div>
      ) : (
        <div style={{ fontSize: 13, color: BRAND.gray600 }}>Ya puede ver el kardex de todos los almacenes habilitados.</div>
      )}
    </>
  );
}
