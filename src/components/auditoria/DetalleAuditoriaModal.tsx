import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { BRAND, S, badgeStyle, btnStyle } from '../ui/tokens';
import { DocumentoKardexModal, type TipoDocumentoKardex } from '../kardex/DocumentoKardexModal';
import { MODULO_TEXTO, type RegistroAuditoria } from '../../utils/auditoriaPdf';
import { fechaLegible } from '../../utils/traspasoPdf';

/**
 * Documento (venta o crédito) al que se refiere un registro de auditoría, para
 * abrirlo con la misma ventana del kardex. Los demás módulos (roles, almacenes,
 * usuarios, clientes, tipo de cambio) no tienen documento: se ve solo el detalle.
 */
function documentoDeRegistro(r: RegistroAuditoria): { tipo: TipoDocumentoKardex; codigo: string } | null {
  const codigo = (r.documento ?? '').trim();
  if (!codigo) return null;
  switch (r.modulo) {
    case 'VENTA':
      return { tipo: 'VENTA', codigo };
    case 'CREDITO':
      return { tipo: 'CREDITO', codigo };
    case 'PAGO':
      // PAGAR: documento = crédito. PAGO_MULTIPLE: documento = cliente (sin documento único)
      return r.accion === 'PAGAR' ? { tipo: 'CREDITO', codigo } : null;
    case 'DEVOLUCION':
      return r.accion === 'CREDITO' || r.accion === 'CAMBIO_CREDITO'
        ? { tipo: 'CREDITO', codigo }
        : { tipo: 'VENTA', codigo };
    default:
      return null;
  }
}

/** Lee el JSON guardado en la auditoría (puede venir como texto). */
function leer(datos: unknown): unknown {
  if (typeof datos !== 'string') return datos;
  try {
    return JSON.parse(datos);
  } catch {
    return datos;
  }
}

const etiqueta = (clave: string) =>
  clave.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, (c) => c.toUpperCase());

function valorLegible(valor: unknown): string {
  let v = valor;
  if (typeof v === 'string') v = v.trim();
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== 'object' || x === null)) return v.join(', ') || '—';
    return v.map((x) => (typeof x === 'object' && x ? Object.entries(x).map(([k, y]) => `${etiqueta(k)}: ${valorLegible(y)}`).join(' · ') : String(x))).join('\n');
  }
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([k, y]) => `${etiqueta(k)}: ${valorLegible(y)}`).join('\n');
  return String(v);
}

/** Antes / después como tabla de campos; los que cambiaron se resaltan. */
function Cambios({ antes, despues }: { antes: unknown; despues: unknown }) {
  const a = leer(antes);
  const d = leer(despues);
  const esObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

  if (!esObjeto(a) && !esObjeto(d)) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: a != null && d != null ? '1fr 1fr' : '1fr', gap: 12 }}>
        {a != null && <Caja titulo="Antes" texto={valorLegible(a)} />}
        {d != null && <Caja titulo={a != null ? 'Después' : 'Datos'} texto={valorLegible(d)} />}
      </div>
    );
  }

  const claves = Array.from(new Set([...Object.keys(esObjeto(a) ? a : {}), ...Object.keys(esObjeto(d) ? d : {})]));
  const conAntes = esObjeto(a);
  const conDespues = esObjeto(d);
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={S.table}>
        <thead>
          <tr>
            <th style={{ ...S.th, fontSize: 11 }}>Campo</th>
            {conAntes && <th style={{ ...S.th, fontSize: 11 }}>Antes</th>}
            {conDespues && <th style={{ ...S.th, fontSize: 11 }}>{conAntes ? 'Después' : 'Datos'}</th>}
          </tr>
        </thead>
        <tbody>
          {claves.map((k) => {
            const va = conAntes ? (a as Record<string, unknown>)[k] : undefined;
            const vd = conDespues ? (d as Record<string, unknown>)[k] : undefined;
            const cambio = conAntes && conDespues && k in (d as Record<string, unknown>) && valorLegible(va) !== valorLegible(vd);
            return (
              <tr key={k} style={{ background: cambio ? '#fff7e6' : undefined }}>
                <td style={{ ...S.td, fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>{etiqueta(k)}</td>
                {conAntes && <td style={{ ...S.td, fontSize: 12, whiteSpace: 'pre-wrap' }}>{valorLegible(va)}</td>}
                {conDespues && (
                  <td style={{ ...S.td, fontSize: 12, whiteSpace: 'pre-wrap', fontWeight: cambio ? 700 : undefined }}>
                    {k in (d as Record<string, unknown>) ? valorLegible(vd) : '—'}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Caja({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.gray600, textTransform: 'uppercase', marginBottom: 4 }}>{titulo}</div>
      <div style={{
        padding: 10, background: BRAND.white, border: `1px solid ${BRAND.gray200}`, borderRadius: 6,
        fontSize: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
      }}>{texto}</div>
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: BRAND.gray600, textTransform: 'uppercase', letterSpacing: 0.3 }}>{titulo}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: BRAND.black }}>{valor}</div>
    </div>
  );
}

/** Ventana con el detalle de un registro de auditoría (como el detalle del kardex). */
export function DetalleAuditoriaModal({ registro, onClose }: { registro: RegistroAuditoria; onClose: () => void }) {
  const [verDocumento, setVerDocumento] = useState(false);
  const documento = documentoDeRegistro(registro);
  const conCambios = registro.antes != null || registro.despues != null;

  if (verDocumento && documento) {
    return <DocumentoKardexModal tipo={documento.tipo} codigo={documento.codigo} onClose={() => setVerDocumento(false)} />;
  }

  return (
    <Modal
      titulo={<>Registro de auditoría <span style={{ fontFamily: 'monospace', fontWeight: 600, color: BRAND.gray600 }}>N° {registro.id}</span></>}
      icono="ti-shield-search"
      ancho={760}
      onClose={onClose}
      etiqueta={<span style={badgeStyle('gray')}>{MODULO_TEXTO[registro.modulo] ?? registro.modulo}</span>}
    >
      <div style={{
        background: BRAND.gray50, border: `1px solid ${BRAND.gray200}`, borderRadius: 8, padding: '12px 14px', marginBottom: 14,
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12,
      }}>
        <Dato titulo="Fecha y hora" valor={`${fechaLegible(registro.fecha)} ${registro.hora}`} />
        <Dato titulo="Usuario" valor={<>{registro.nombreUsuario || registro.codUsu}<div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 400 }}>{registro.alias}</div></>} />
        <Dato titulo="Acción" valor={registro.accion} />
        <Dato titulo="Documento" valor={<span style={{ fontFamily: 'monospace' }}>{registro.documento ?? '—'}</span>} />
      </div>

      <div style={{ fontSize: 11, color: BRAND.gray600, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 4 }}>Descripción</div>
      <p style={{ fontSize: 13, margin: '0 0 14px', whiteSpace: 'pre-wrap' }}>{registro.descripcion}</p>

      {conCambios ? (
        <>
          <div style={{ ...S.cardTitle, marginBottom: 8 }}>Detalle del cambio</div>
          <Cambios antes={registro.antes} despues={registro.despues} />
        </>
      ) : (
        <p style={{ fontSize: 12, color: BRAND.gray600, margin: 0 }}>Este registro no guarda datos de antes y después.</p>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        {documento && (
          <button type="button" style={btnStyle('primary')} onClick={() => setVerDocumento(true)}>
            Ver {documento.tipo === 'VENTA' ? 'la venta' : 'el crédito'} {documento.codigo}
          </button>
        )}
        <button type="button" style={btnStyle('ghost')} onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}
