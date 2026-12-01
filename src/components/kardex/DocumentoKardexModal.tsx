import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { Modal } from '../ui/Modal';
import { BRAND, S, badgeStyle, btnStyle } from '../ui/tokens';
import { mensajeError } from '../../utils/errores';

export type TipoDocumentoKardex = 'VENTA' | 'CREDITO' | 'REMISION_ENTRADA' | 'REMISION_SALIDA' | 'INVENTARIO';

interface Persona { codUsu: string | null; nombre: string | null }
interface Almacen { codSuc: string | null; nomSuc: string | null }

interface DocumentoKardex {
  tipo: TipoDocumentoKardex;
  codigo: string;
  fecha: string;
  estado: string | null;
  usuario: Persona;
  cliente?: { codCli: number; nombre: string; ciNit: string | null } | null;
  origen?: Almacen | null;
  destino?: Almacen | null;
  recibe?: Persona | null;
  firma?: { tipo: string; estado: string; fecha: string; hora: string; encargado: Persona; firmante: Persona } | null;
  obs: string | null;
  datos: { etiqueta: string; valor: string }[];
  items: { idFab: number; codFab: string; descPro: string | null; cantidad: number; precio?: number | null; subtotal?: number | null; devuelto?: number | null; obs?: string | null }[];
  totales: { etiqueta: string; valor: number }[];
  pagos?: { nPago: string; fecha: string; monto: number; usuario: string | null }[];
  devoluciones?: { idGrupo: string; fecha: string; hora: string; firmante: Persona; items: { movimiento: string; descPro: string | null; codFab: string; cantidad: number }[] }[];
}

const TITULO: Record<TipoDocumentoKardex, { texto: string; icono: string; color: 'green' | 'blue' | 'red' | 'amber' | 'gray' }> = {
  VENTA: { texto: 'Venta', icono: 'ti-receipt', color: 'green' },
  CREDITO: { texto: 'Venta a crédito', icono: 'ti-credit-card', color: 'blue' },
  REMISION_ENTRADA: { texto: 'Remisión de entrada', icono: 'ti-package-import', color: 'green' },
  REMISION_SALIDA: { texto: 'Remisión de salida', icono: 'ti-package-export', color: 'red' },
  INVENTARIO: { texto: 'Inventario', icono: 'ti-clipboard-list', color: 'gray' },
};

const fmtBs = (n: number) => new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' }).format(n);
const fecha = (v: string) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
};
const hora = (v: string) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
};
const persona = (p?: Persona | null) => (p ? `${p.nombre || p.codUsu || '—'}${p.nombre && p.codUsu ? ` (${p.codUsu})` : ''}` : '—');
const almacen = (a?: Almacen | null) => (a ? `${a.nomSuc ?? a.codSuc}${a.nomSuc && a.codSuc ? ` (${a.codSuc})` : ''}` : '—');

function Dato({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: BRAND.gray600, textTransform: 'uppercase', letterSpacing: 0.3 }}>{etiqueta}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: BRAND.black }}>{valor}</div>
    </div>
  );
}

/** Ventana con el detalle del documento de un movimiento del kardex. */
export function DocumentoKardexModal({ tipo, codigo, onClose }: { tipo: TipoDocumentoKardex; codigo: string; onClose: () => void }) {
  const [doc, setDoc] = useState<DocumentoKardex | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<DocumentoKardex>('/productos/kardex/documento', { params: { tipo, codigo } })
      .then(({ data }) => setDoc(data))
      .catch((e) => setError(mensajeError(e, 'No se pudo cargar el documento.')));
  }, [tipo, codigo]);

  const t = TITULO[tipo];
  const conPrecio = doc?.items.some((i) => i.precio != null) ?? false;
  const conDevuelto = doc?.items.some((i) => (i.devuelto ?? 0) > 0) ?? false;
  const conObs = doc?.items.some((i) => i.obs) ?? false;
  const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 };
  const caja: React.CSSProperties = { background: BRAND.gray50, border: `1px solid ${BRAND.gray200}`, borderRadius: 8, padding: '12px 14px', marginBottom: 14 };

  return (
    <Modal
      titulo={<>{t.texto} <span style={{ fontFamily: 'monospace', fontWeight: 600, color: BRAND.gray600 }}>N° {codigo}</span></>}
      icono={t.icono}
      ancho={760}
      onClose={onClose}
      etiqueta={doc?.estado ? <span style={badgeStyle(t.color)}>{doc.estado}</span> : undefined}
    >
      {error && <div style={S.errorBanner} role="alert">{error}</div>}
      {!doc && !error && <p style={{ fontSize: 13, color: BRAND.gray600 }}>Cargando…</p>}

      {doc && (
        <>
          <div style={{ ...caja, ...grid }}>
            <Dato etiqueta="Fecha" valor={fecha(doc.fecha)} />
            <Dato etiqueta="Hora" valor={hora(doc.fecha) || '—'} />
            {(tipo === 'VENTA' || tipo === 'CREDITO') && (
              <>
                <Dato etiqueta="Cliente" valor={doc.cliente ? `${doc.cliente.nombre} (cód. ${doc.cliente.codCli})` : '—'} />
                {doc.cliente?.ciNit && doc.cliente.ciNit !== '0' && <Dato etiqueta="CI / NIT" valor={doc.cliente.ciNit} />}
                <Dato etiqueta="Vendedor" valor={persona(doc.usuario)} />
              </>
            )}
            {(tipo === 'REMISION_ENTRADA' || tipo === 'REMISION_SALIDA') && (
              <>
                <Dato etiqueta="Hecha por" valor={persona(doc.usuario)} />
                <Dato etiqueta={tipo === 'REMISION_ENTRADA' ? 'Llegó desde' : 'Salió de'}
                  valor={tipo === 'REMISION_ENTRADA' && !doc.origen ? 'Ingreso de mercadería' : almacen(doc.origen)} />
                <Dato etiqueta={tipo === 'REMISION_ENTRADA' ? 'Ingresó a' : 'Fue a'} valor={almacen(doc.destino)} />
                {doc.recibe && <Dato etiqueta="Recibe / se lleva" valor={persona(doc.recibe)} />}
              </>
            )}
            {tipo === 'INVENTARIO' && (
              <>
                <Dato etiqueta="Hecho por" valor={persona(doc.usuario)} />
                <Dato etiqueta="Almacén" valor={almacen(doc.destino)} />
              </>
            )}
            {doc.datos.map((d) => <Dato key={d.etiqueta} etiqueta={d.etiqueta} valor={d.valor} />)}
          </div>

          {doc.firma && (
            <div style={{ ...caja, background: '#f3f8ff', borderColor: '#cfe0fb' }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <i className="ti ti-signature" /> Traspaso firmado · {doc.firma.tipo} · {doc.firma.estado}
              </div>
              <div style={grid}>
                <Dato etiqueta="Registró (encargado)" valor={persona(doc.firma.encargado)} />
                <Dato etiqueta="Firmó" valor={persona(doc.firma.firmante)} />
                <Dato etiqueta="Fecha y hora (Bolivia)" valor={`${doc.firma.fecha.split('-').reverse().join('/')} ${doc.firma.hora}`} />
              </div>
            </div>
          )}

          <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, textTransform: 'uppercase', marginBottom: 6 }}>
            Productos ({doc.items.length})
          </div>
          <div style={{ overflowX: 'auto', border: `1px solid ${BRAND.gray200}`, borderRadius: 8, marginBottom: 14 }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Código</th>
                  <th style={S.th}>Producto</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Cant.</th>
                  {conDevuelto && <th style={{ ...S.th, textAlign: 'right' }}>Devuelto</th>}
                  {conPrecio && <th style={{ ...S.th, textAlign: 'right' }}>Precio</th>}
                  {conPrecio && <th style={{ ...S.th, textAlign: 'right' }}>Subtotal</th>}
                  {conObs && <th style={S.th}>Obs.</th>}
                </tr>
              </thead>
              <tbody>
                {doc.items.map((i, k) => (
                  <tr key={`${i.idFab}-${k}`}>
                    <td style={{ ...S.td, fontFamily: 'monospace', fontSize: 12 }}>{i.codFab}</td>
                    <td style={S.td}>{i.descPro ?? '—'}</td>
                    <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{i.cantidad}</td>
                    {conDevuelto && <td style={{ ...S.td, textAlign: 'right', color: (i.devuelto ?? 0) > 0 ? BRAND.amber : BRAND.gray400 }}>{i.devuelto || '—'}</td>}
                    {conPrecio && <td style={{ ...S.td, textAlign: 'right' }}>{i.precio != null ? fmtBs(i.precio) : '—'}</td>}
                    {conPrecio && <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{i.subtotal != null ? fmtBs(i.subtotal) : '—'}</td>}
                    {conObs && <td style={{ ...S.td, fontSize: 12, color: BRAND.gray600 }}>{i.obs ?? ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {doc.totales.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 18, flexWrap: 'wrap', marginBottom: 14 }}>
              {doc.totales.map((x) => (
                <div key={x.etiqueta} style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: BRAND.gray600, textTransform: 'uppercase' }}>{x.etiqueta}</div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{x.etiqueta === 'Unidades' ? x.valor : fmtBs(x.valor)}</div>
                </div>
              ))}
            </div>
          )}

          {doc.pagos && doc.pagos.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, textTransform: 'uppercase', marginBottom: 6 }}>Pagos</div>
              {doc.pagos.map((p) => (
                <div key={p.nPago} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '3px 0', borderBottom: `1px dashed ${BRAND.gray200}` }}>
                  <span>{fecha(p.fecha)} {hora(p.fecha)} · {p.usuario || '—'}</span>
                  <strong>{fmtBs(p.monto)}</strong>
                </div>
              ))}
            </div>
          )}

          {doc.devoluciones && doc.devoluciones.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, textTransform: 'uppercase', marginBottom: 6 }}>Devoluciones firmadas</div>
              {doc.devoluciones.map((d) => (
                <div key={d.idGrupo} style={{ fontSize: 12, padding: '4px 0', borderBottom: `1px dashed ${BRAND.gray200}` }}>
                  <strong>{d.fecha.split('-').reverse().join('/')} {d.hora}</strong> · firmó {d.firmante.nombre || d.firmante.codUsu}:{' '}
                  {d.items.map((it) => `${it.movimiento === 'LLEVA' ? 'llevó' : 'devolvió'} ${it.descPro ?? it.codFab} × ${it.cantidad}`).join(', ')}
                </div>
              ))}
            </div>
          )}

          {doc.obs && <p style={{ fontSize: 12, color: BRAND.gray600, margin: '0 0 12px' }}><strong>Observación:</strong> {doc.obs}</p>}
        </>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" style={btnStyle('secondary')} onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}
