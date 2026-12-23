import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle, badgeStyle, UI_CLS } from '../components/ui/tokens';
import { TableWrap } from '../components/ui/TableWrap';
import { FirmaConRol } from '../components/firma/FirmaConRol';
import { useAuth } from '../context/AuthContext';
import { mensajeError } from '../utils/errores';
import { useAlCambiarStock } from '../utils/eventosStock';
import { fmtDateTime, fmtMoney } from './VentasRealizadas';

interface Pendiente {
  codVenta: string;
  creado: string;
  fecha: string;
  total: number;
  estadoVenta: string;
  codUsuVendedor: string;
  nomVendedor: string;
  nomCliente: string | null;
  apeCliente: string | null;
  razonSocial: string | null;
  items: number;
}

interface DetalleVenta {
  codVenta: string;
  estado: string;
  codUsu: string;
  nomVendedor: string | null;
  fecha: string;
  total: number;
  revisadoPor?: string | null;
  items: { idFab: number; codFab: string; descPro: string; cantidad: number }[];
}

const cliente = (p: { razonSocial: string | null; nomCliente: string | null; apeCliente: string | null }) => {
  if (p.razonSocial && p.razonSocial.trim().toUpperCase() !== 'NINGUNO') return p.razonSocial;
  const partes = [p.nomCliente, p.apeCliente].filter(Boolean);
  return partes.length ? partes.join(' ') : 'Cliente ocasional';
};

/** Firma de la revisión desde cualquier PC o tablet. */
function FirmarRevision({ codVenta, onFirmada, onClose }: {
  codVenta: string;
  onFirmada: (revisor: string) => void;
  onClose: () => void;
}) {
  const { usuario } = useAuth();
  const [detalle, setDetalle] = useState<DetalleVenta | null>(null);
  const [revisor, setRevisor] = useState(usuario?.roles?.includes('Revisor') ? usuario.cod_usu : '');
  const [password, setPassword] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    api.get<DetalleVenta>(`/ventas/${codVenta}`)
      .then(({ data }) => { if (vivo) setDetalle(data); })
      .catch((e) => { if (vivo) setError(mensajeError(e, 'No se pudo cargar la venta.')); });
    return () => { vivo = false; };
  }, [codVenta]);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape' && !enviando) onClose(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [onClose, enviando]);

  const firmar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisor || !password || enviando) return;
    setEnviando(true);
    setError('');
    try {
      const { data } = await api.post<{ revisor: string }>(`/ventas/revisiones/${codVenta}/firmar`, {
        cod_usu_revisor: revisor, password_revisor: password,
      });
      onFirmada(data.revisor);
    } catch (err) {
      const m = mensajeError(err, 'No se pudo registrar la revisión.');
      if (m.includes('ya fue revisada')) { onFirmada(''); return; }
      setError(m);
      setPassword('');
    } finally {
      setEnviando(false);
    }
  };

  const unidades = detalle?.items.reduce((s, it) => s + Number(it.cantidad), 0) ?? 0;

  return (
    <>
      <div onClick={() => { if (!enviando) onClose(); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 600 }} />
      <div role="dialog" aria-modal="true" aria-label={`Revisar la venta ${codVenta}`} style={{
        position: 'fixed', right: 0, top: 0, bottom: 0, width: 520, maxWidth: '100vw',
        background: BRAND.white, zIndex: 601, display: 'flex', flexDirection: 'column', boxShadow: '-4px 0 32px rgba(0,0,0,0.18)',
      }}>
        <div style={{ padding: '18px 22px', borderBottom: `1px solid ${BRAND.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>Revisión de venta</div>
            <div style={{ fontSize: 17, fontWeight: 800, fontFamily: 'monospace' }}>{codVenta}</div>
          </div>
          <button onClick={onClose} disabled={enviando} aria-label="Cerrar"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: BRAND.gray600, width: 44, height: 44 }}>
            <i className="ti ti-x" style={{ fontSize: 20 }} aria-hidden="true" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 22 }}>
          {!detalle && !error && <div style={{ textAlign: 'center', padding: 40, color: BRAND.gray600 }}>Cargando productos…</div>}
          {detalle && (
            <>
              <div style={{ fontSize: 13, color: BRAND.gray700, marginBottom: 12 }}>
                Vendedor: <strong>{detalle.nomVendedor || detalle.codUsu}</strong> · {fmtDateTime(detalle.fecha)} · {fmtMoney(Number(detalle.total))}
                {detalle.estado === 'C' && <span style={{ ...badgeStyle('amber'), marginLeft: 8 }}>Ya confirmada en caja</span>}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
                Productos a verificar ({detalle.items.length} · {unidades} unidad{unidades === 1 ? '' : 'es'})
              </div>
              <div style={{ border: `1px solid ${BRAND.gray200}`, borderRadius: 8, overflowX: 'auto', marginBottom: 18 }}>
                <table style={S.table}>
                  <thead>
                    <tr>{['Producto', 'Cant.'].map((h) => <th key={h} style={{ ...S.th, fontSize: 11 }}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {detalle.items.map((it, i) => (
                      <tr key={`${it.idFab}-${i}`} style={{ background: i % 2 === 0 ? BRAND.white : BRAND.gray50 }}>
                        <td style={S.td}>
                          <div style={{ fontWeight: 600, fontSize: 13, fontFamily: 'monospace' }}>{it.codFab}</div>
                          <div style={{ fontSize: 11, color: BRAND.gray600 }}>{it.descPro}</div>
                        </td>
                        <td style={{ ...S.td, textAlign: 'center', fontWeight: 800, fontSize: 15 }}>{it.cantidad}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={(e) => void firmar(e)} autoComplete="off">
                <div style={{ fontSize: 12, color: BRAND.gray600, marginBottom: 8 }}>
                  Verifica los productos y firma. El vendedor de la venta no puede revisarla.
                </div>
                <FirmaConRol
                  tipo="revisor" codUsu={revisor} password={password}
                  onCodUsu={setRevisor} onPassword={setPassword} disabled={enviando}
                  etiquetaUsuario="Revisor" etiquetaPassword="Contraseña del revisor"
                />
                {error && <div style={S.errorBanner} role="alert">{error}</div>}
                <button type="submit" className={UI_CLS.btnTouch}
                  style={{ ...btnStyle('primary'), width: '100%', justifyContent: 'center' }}
                  disabled={!revisor || !password || enviando}>
                  <i className="ti ti-signature" aria-hidden="true" /> {enviando ? 'Firmando…' : 'Firmar revisión'}
                </button>
              </form>
            </>
          )}
          {error && !detalle && <div style={S.errorBanner} role="alert">{error}</div>}
        </div>
      </div>
    </>
  );
}

/**
 * Revisiones pendientes: todas las preventas de la empresa que esperan la
 * firma de un revisor, de todos los vendedores. Se puede firmar desde aquí
 * (cualquier PC o tablet) o desde la PC donde se hizo la preventa; lo que se
 * firma en un lado desaparece de la lista.
 */
export function RevisionesPendientes() {
  const [lista, setLista] = useState<Pendiente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Pendiente[]>('/ventas/revisiones/pendientes');
      setLista(data);
      setError('');
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron cargar las revisiones pendientes.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void cargar(); }, 0);
    const id = setInterval(() => { void cargar(); }, 10_000);
    return () => { clearTimeout(t); clearInterval(id); };
  }, [cargar]);
  useAlCambiarStock(() => { void cargar(); }, { ruta: '/ventas/revisiones' });

  const firmada = (codVenta: string, revisor: string) => {
    setSel(null);
    setLista((l) => l.filter((p) => p.codVenta !== codVenta));
    setMsg(revisor ? `Venta ${codVenta} revisada por ${revisor}.` : `La venta ${codVenta} ya estaba revisada.`);
    void cargar();
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.black }}>Revisiones pendientes</div>
        <div style={{ color: BRAND.gray600, fontSize: 14, marginTop: 4 }}>
          Preventas de todos los vendedores que esperan la revisión física. Abre una, verifica los productos y firma.
          Se actualiza sola cada 10 segundos.
        </div>
      </div>

      {msg && (
        <div style={{ ...S.card, borderLeft: '4px solid #1a7a40', background: '#f3fbf6', padding: '10px 14px', fontSize: 13, display: 'flex', justifyContent: 'space-between' }} role="status">
          <span><i className="ti ti-circle-check" aria-hidden="true" style={{ color: '#1a7a40' }} /> {msg}</span>
          <button onClick={() => setMsg('')} style={{ border: 'none', background: 'none', cursor: 'pointer' }} aria-label="Cerrar aviso">
            <i className="ti ti-x" aria-hidden="true" />
          </button>
        </div>
      )}
      {error && <div style={{ ...S.errorBanner, marginBottom: 12 }} role="alert">{error}</div>}

      <div style={S.card}>
        {cargando && <div style={{ textAlign: 'center', padding: 40, color: BRAND.gray600 }}>Cargando…</div>}
        {!cargando && lista.length === 0 && !error && (
          <div style={{ textAlign: 'center', padding: 44, color: BRAND.gray600 }}>
            <i className="ti ti-checklist" style={{ fontSize: 36, display: 'block', marginBottom: 8 }} aria-hidden="true" />
            <div style={{ fontWeight: 600 }}>No hay revisiones pendientes</div>
          </div>
        )}
        {lista.length > 0 && (
          <TableWrap etiqueta="Revisiones pendientes">
            <table style={S.table}>
              <thead>
                <tr>{['Código venta', 'Vendedor', 'Cliente', 'Registrada', 'Productos', 'Total', 'Caja', ''].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {lista.map((p, i) => (
                  <tr key={p.codVenta} onClick={() => setSel(p.codVenta)}
                    style={{ background: i % 2 === 0 ? BRAND.white : BRAND.gray50, cursor: 'pointer' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#eef4ff')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? BRAND.white : BRAND.gray50)}>
                    <td style={{ ...S.td, fontFamily: 'monospace', fontSize: 12 }}>{p.codVenta}</td>
                    <td style={{ ...S.td, fontWeight: 600 }}>{p.nomVendedor || p.codUsuVendedor}</td>
                    <td style={{ ...S.td, fontSize: 12 }}>{cliente(p)}</td>
                    <td style={{ ...S.td, fontSize: 12, whiteSpace: 'nowrap' }}>{fmtDateTime(p.creado)}</td>
                    <td style={{ ...S.td, textAlign: 'center' }}>{p.items}</td>
                    <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{fmtMoney(Number(p.total))}</td>
                    <td style={S.td}>
                      {p.estadoVenta === 'C'
                        ? <span style={badgeStyle('green')}>Confirmada</span>
                        : <span style={badgeStyle('gray')}>Por confirmar</span>}
                    </td>
                    <td style={{ ...S.td, textAlign: 'right' }}>
                      <span style={{ ...btnStyle('primary'), padding: '4px 12px', fontSize: 12 }}>
                        <i className="ti ti-signature" aria-hidden="true" /> Revisar
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </div>

      {sel && <FirmarRevision codVenta={sel} onClose={() => setSel(null)} onFirmada={(r) => firmada(sel, r)} />}
    </div>
  );
}
