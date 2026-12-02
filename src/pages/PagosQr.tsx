import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import { BRAND, S, badgeStyle, btnStyle } from '../components/ui/tokens';
import { mensajeError } from '../utils/errores';
import { fechaLegible } from '../utils/traspasoPdf';
import { contenidoPagoQr, documentoPagoQr, exportarPagosQr, TIPO_PAGO_QR, type PagoQr } from '../utils/pagosQrPdf';

interface Respuesta {
  data: PagoQr[];
  meta: { total: number; page: number; limit: number; totalPages: number; montoTotal: number };
  tablaDisponible: boolean;
}

interface Filtros {
  fecha_ini: string; fecha_fin: string; tipo: string; cod_usu_cuenta: string; cod_usu_registra: string; q: string;
}

type Usuario = { codUsu: string; nombre: string };

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
const haceDias = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(d);
};
const bs = (n: number) =>
  new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);

const COLOR_TIPO: Record<PagoQr['tipo'], Parameters<typeof badgeStyle>[0]> = {
  VENTA: 'green', PAGO_CREDITO: 'blue', PAGO_MULTIPLE: 'blue',
};

/**
 * Historial de pagos por QR (Administrador): ventas al contado y pagos de
 * créditos cobrados por QR, con el vendedor que cobró y la cuenta QR que recibió.
 */
export function PagosQr() {
  const [filtros, setFiltros] = useState<Filtros>({
    fecha_ini: haceDias(30), fecha_fin: hoy(), tipo: '', cod_usu_cuenta: '', cod_usu_registra: '', q: '',
  });
  const [aplicados, setAplicados] = useState<Filtros>(filtros);
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<Respuesta | null>(null);
  const [cuentas, setCuentas] = useState<Usuario[]>([]);
  const [vendedores, setVendedores] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState('');

  const params = (f: Filtros) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ''));

  const cargar = useCallback(async (f: Filtros, p: number) => {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.get<Respuesta>('/pagos-qr', { params: { ...params(f), page: p, limit: 50 } });
      setRes(data);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar el historial de pagos por QR.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    api.get<{ cuentas: Usuario[]; vendedores: Usuario[] }>('/pagos-qr/filtros')
      .then(({ data }) => { setCuentas(data.cuentas); setVendedores(data.vendedores); })
      .catch(() => undefined);
  }, []);

  useEffect(() => { void cargar(aplicados, page); }, [aplicados, page, cargar]);

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    if (filtros.fecha_ini && filtros.fecha_fin && filtros.fecha_ini > filtros.fecha_fin) {
      setError('La fecha "desde" no puede ser posterior a la fecha "hasta".');
      return;
    }
    setPage(1);
    setAplicados({ ...filtros });
  };

  const textoFiltros = () => {
    const partes: string[] = [];
    if (aplicados.fecha_ini || aplicados.fecha_fin) {
      partes.push(`del ${aplicados.fecha_ini ? fechaLegible(aplicados.fecha_ini) : '…'} al ${aplicados.fecha_fin ? fechaLegible(aplicados.fecha_fin) : '…'}`);
    }
    if (aplicados.tipo) partes.push(TIPO_PAGO_QR[aplicados.tipo as PagoQr['tipo']]);
    if (aplicados.cod_usu_cuenta) partes.push(`cuenta ${cuentas.find((u) => u.codUsu === aplicados.cod_usu_cuenta)?.nombre ?? aplicados.cod_usu_cuenta}`);
    if (aplicados.cod_usu_registra) partes.push(`vendedor ${vendedores.find((u) => u.codUsu === aplicados.cod_usu_registra)?.nombre ?? aplicados.cod_usu_registra}`);
    if (aplicados.q) partes.push(`"${aplicados.q}"`);
    return partes.join(' · ') || 'sin filtros';
  };

  // El PDF lleva todos los pagos del filtro (hasta 1000), no solo la página visible
  const exportar = async () => {
    setExportando(true);
    try {
      const { data } = await api.get<Respuesta>('/pagos-qr', { params: { ...params(aplicados), page: 1, limit: 1000 } });
      await exportarPagosQr(
        data.data,
        textoFiltros() + (data.meta.total > 1000 ? ` (primeros 1000 de ${data.meta.total})` : ''),
        data.meta.montoTotal,
      );
    } catch (e) {
      setError(mensajeError(e, 'No se pudo exportar el PDF.'));
    } finally {
      setExportando(false);
    }
  };

  const total = res?.meta.total ?? 0;
  const set = (k: keyof Filtros) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFiltros({ ...filtros, [k]: e.target.value });

  return (
    <div>
      <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.black }}>Pagos por QR</div>
          <div style={{ color: BRAND.gray600, fontSize: 14, marginTop: 4 }}>
            Ventas y pagos de créditos cobrados por QR: quién cobró y a qué cuenta llegó (hora de Bolivia).
          </div>
        </div>
        <button style={btnStyle('secondary')} onClick={() => void exportar()} disabled={exportando || total === 0}>
          <i className="ti ti-file-type-pdf" /> {exportando ? 'Generando…' : 'Exportar PDF'}
        </button>
      </div>

      {res && !res.tablaDisponible && (
        <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.amber}`, background: BRAND.amberSubtle }}>
          Falta ejecutar el bloque 12 de <code>sql/siam_scripts.sql</code> (SISTEMA_PAGO_QR). Hasta entonces no se puede cobrar por QR.
        </div>
      )}

      <form onSubmit={buscar} style={{ ...S.card, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, alignItems: 'end' }}>
        <div>
          <label htmlFor="qr-desde" style={S.label}>Desde</label>
          <input id="qr-desde" type="date" style={S.input} value={filtros.fecha_ini} onChange={set('fecha_ini')} />
        </div>
        <div>
          <label htmlFor="qr-hasta" style={S.label}>Hasta</label>
          <input id="qr-hasta" type="date" style={S.input} value={filtros.fecha_fin} onChange={set('fecha_fin')} />
        </div>
        <div>
          <label htmlFor="qr-tipo" style={S.label}>Tipo</label>
          <select id="qr-tipo" style={S.select} value={filtros.tipo} onChange={set('tipo')}>
            <option value="">Todos</option>
            {Object.entries(TIPO_PAGO_QR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="qr-cuenta" style={S.label}>Cuenta QR</label>
          <select id="qr-cuenta" style={S.select} value={filtros.cod_usu_cuenta} onChange={set('cod_usu_cuenta')}>
            <option value="">Todas</option>
            {cuentas.map((u) => <option key={u.codUsu} value={u.codUsu}>{u.nombre}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="qr-vendedor" style={S.label}>Vendedor</label>
          <select id="qr-vendedor" style={S.select} value={filtros.cod_usu_registra} onChange={set('cod_usu_registra')}>
            <option value="">Todos</option>
            {vendedores.map((u) => <option key={u.codUsu} value={u.codUsu}>{u.nombre}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="qr-q" style={S.label}>N° de documento</label>
          <input id="qr-q" style={S.input} placeholder="Venta, crédito…" value={filtros.q} onChange={set('q')} />
        </div>
        <button type="submit" style={btnStyle('primary')} disabled={cargando}>
          <i className="ti ti-search" /> Buscar
        </button>
      </form>

      {error && <div style={S.errorBanner} role="alert">{error}</div>}

      <div style={S.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: 12, color: BRAND.gray600, marginBottom: 10 }}>
          <span>{cargando ? 'Cargando…' : `${total} pago${total === 1 ? '' : 's'} · ${textoFiltros()}`}</span>
          {!cargando && total > 0 && (
            <span>Total cobrado por QR: <strong style={{ color: BRAND.black, fontSize: 14 }}>Bs {bs(res?.meta.montoTotal ?? 0)}</strong></span>
          )}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={S.table}>
            <thead>
              <tr>
                {['Fecha y hora', 'Documento', 'Cliente', 'Productos / detalle', 'Total', 'Vendedor', 'Cuenta QR'].map((h) => (
                  <th key={h} style={{ ...S.th, fontSize: 11, textAlign: h === 'Total' ? 'right' : undefined }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(res?.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td style={{ ...S.td, whiteSpace: 'nowrap', fontSize: 12 }}>{fechaLegible(p.fecha)} {p.hora}</td>
                  <td style={S.td}>
                    <span style={badgeStyle(COLOR_TIPO[p.tipo])}>{TIPO_PAGO_QR[p.tipo]}</span>
                    <div style={{ fontFamily: 'monospace', fontSize: 12, marginTop: 4 }}>{documentoPagoQr(p)}</div>
                  </td>
                  <td style={{ ...S.td, fontSize: 13 }}>{p.cliente || '—'}</td>
                  <td style={{ ...S.td, fontSize: 12, whiteSpace: 'pre-line', maxWidth: 340 }}>{contenidoPagoQr(p) || '—'}</td>
                  <td style={{ ...S.td, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>Bs {bs(p.monto)}</td>
                  <td style={{ ...S.td, fontSize: 13 }}>{p.vendedor}</td>
                  <td style={{ ...S.td, fontSize: 13, fontWeight: 600 }}>{p.cuenta}</td>
                </tr>
              ))}
              {!cargando && (res?.data.length ?? 0) === 0 && (
                <tr><td colSpan={7} style={{ ...S.td, textAlign: 'center', color: BRAND.gray600, padding: 24 }}>No hay pagos por QR con estos filtros.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {(res?.meta.totalPages ?? 0) > 1 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <button style={btnStyle('ghost')} disabled={page <= 1 || cargando} onClick={() => setPage((p) => p - 1)}>
              <i className="ti ti-chevron-left" /> Anterior
            </button>
            <span style={{ fontSize: 12, color: BRAND.gray600 }}>Página {page} de {res?.meta.totalPages}</span>
            <button style={btnStyle('ghost')} disabled={page >= (res?.meta.totalPages ?? 1) || cargando} onClick={() => setPage((p) => p + 1)}>
              Siguiente <i className="ti ti-chevron-right" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
