import { avisarStockCambiado } from '../utils/eventosStock';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { BRAND, S, btnStyle, badgeStyle, UI_CLS } from '../components/ui/tokens';
import type { VendedorFirma } from '../types';
import { CambioProducto, type ItemLleva } from '../components/devoluciones/CambioProducto';
import { TableWrap } from '../components/ui/TableWrap';
import { useAuth } from '../context/AuthContext';
import { COD_SUC_PRINCIPAL } from '../utils/almacenes';

type TipoDocumento = 'VENTA' | 'CREDITO';

interface ItemDoc {
  idFab: number;
  codFab: string;
  descPro: string;
  cantidadDisponible: number; // cantidad vendida (venta) o disponible a devolver (crédito)
  precioUnit: number;
}

// Devolución firmada (SISTEMA_DEVOLUCION_REGISTRO): quién la registró y qué vendedor firmó
interface DevolucionRegistrada {
  idGrupo: string;
  fecha: string;
  hora: string;
  obs: string | null;
  codVentaCambio: string | null;
  registra: { codUsu: string; nombre: string };
  firmante: { codUsu: string; nombre: string };
  items: { movimiento: string; idFab: number; codFab: string; descPro: string | null; cantidad: number; total: number; nomSuc: string | null }[];
}

interface Documento {
  tipo: TipoDocumento;
  codigo: string;
  fecha: string;
  total: number;
  estado: string;
  obs: string | null;
  codCli: number | null;
  nomCliente: string | null;
  apeCliente: string | null;
  razonSocial: string | null;
  numCiNit: string | null;
  codUsu: string;
  codSuc: string | null; // almacén del crédito
  /** Almacén del que salió la venta o el crédito (informativo). */
  origen: { codSuc: string; nomSuc: string | null } | null;
  saldo?: number; // solo crédito
  items: ItemDoc[];
  devoluciones: DevolucionRegistrada[];
}

interface ItemDevolucion extends ItemDoc {
  cantidadDevolver: number;
}

const fmtMoney = (n: number) =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB', minimumFractionDigits: 2 }).format(n);

const fmtDateTime = (d: string) => {
  const date = new Date(d);
  return isNaN(date.getTime())
    ? d
    : date.toLocaleString('es-BO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

function nombreCliente(v: Documento) {
  if (v.razonSocial && v.razonSocial.trim().toUpperCase() !== 'NINGUNO') return v.razonSocial;
  const partes = [v.nomCliente, v.apeCliente].filter(Boolean);
  return partes.length > 0 ? partes.join(' ') : 'Cliente ocasional';
}

function detectarTipo(cod: string): TipoDocumento | null {
  const len = cod.trim().length;
  if (len === 14) return 'VENTA';
  if (len === 13) return 'CREDITO';
  return null;
}

// Overlay con scroll propio: el modal se centra con margin:auto (patrón que
// no recorta el borde superior cuando el contenido supera la ventana).
const overlayStyle: React.CSSProperties = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
  display: 'flex', zIndex: 600, padding: 16, overflowY: 'auto',
};

const modalStyle: React.CSSProperties = {
  background: BRAND.white, borderRadius: 12, padding: '28px 32px', maxWidth: 440, width: '100%',
  margin: 'auto', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto',
  boxShadow: '0 8px 40px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', gap: 20,
};

/** Crédito ya pagado: lo devuelto se entrega en efectivo. */
const esCreditoPagado = (d: Documento | null) => d?.tipo === 'CREDITO' && (d.estado === 'C' || d.estado === 'CD');

export function Devoluciones() {
  // Ventas al contado: solo el Administrador. Créditos: Administrador y rol Créditos.
  const { usuario } = useAuth();
  const esAdmin = usuario?.roles?.includes('Administrador') ?? false;

  const [codInput, setCodInput] = useState('');
  const [doc, setDoc] = useState<Documento | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [errorDoc, setErrorDoc] = useState('');

  const [items, setItems] = useState<ItemDevolucion[]>([]);
  const [obs, setObs] = useState('');
  // Almacén al que reingresa lo devuelto: por defecto MOTOR ZONE, se puede elegir otro
  const [almacenes, setAlmacenes] = useState<{ codSuc: string; nomSuc: string }[]>([]);
  const [sucReingreso, setSucReingreso] = useState(COD_SUC_PRINCIPAL);
  useEffect(() => {
    api.get<{ codSuc: string; nomSuc: string }[]>('/almacenes')
      .then(({ data }) => setAlmacenes((data ?? []).map((a) => ({ codSuc: String(a.codSuc).trim(), nomSuc: String(a.nomSuc).trim() }))))
      .catch(() => setAlmacenes([]));
  }, []);
  const [procesando, setProcesando] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showExito, setShowExito] = useState(false);
  const [exitoMsg, setExitoMsg] = useState('');
  const [errorProceso, setErrorProceso] = useState('');

  // Firma digital (obligatoria): en ventas firma un Vendedor; en créditos, un usuario con rol Créditos
  const [firmantes, setFirmantes] = useState<{ tipo: TipoDocumento; lista: VendedorFirma[] } | null>(null);
  const vendedores = firmantes?.lista ?? [];
  const [codVendedor, setCodVendedor] = useState('');
  const [passwordVendedor, setPasswordVendedor] = useState('');
  const [errorFirma, setErrorFirma] = useState('');

  // Cambio de producto: lo que el cliente se lleva en la misma operación
  const [lleva, setLleva] = useState<ItemLleva[]>([]);

  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Llegada desde Gestión de clientes → detalle de compra → "Procesar devolución":
  // /devoluciones?venta=<código de venta o crédito> carga ese documento
  const location = useLocation();
  const navigate = useNavigate();
  const buscarDocumento = async (val: string) => {
    const cod = val.trim().toUpperCase();
    if (debounce.current) clearTimeout(debounce.current);
    if (!cod) { setDoc(null); setItems([]); setErrorDoc(''); return; }

    const tipo = detectarTipo(cod);
    if (tipo === 'VENTA' && !esAdmin) {
      setDoc(null);
      setItems([]);
      setErrorDoc('Las devoluciones de ventas al contado las registra el Administrador. Aquí puedes devolver créditos.');
      return;
    }
    if (!tipo) {
      // Sigue tipeando, no mostramos error hasta que tenga longitud razonable
      if (cod.length >= 13) {
        setErrorDoc('Código inválido: debe tener 13 caracteres (crédito) o 14 (venta).');
      }
      setDoc(null);
      setItems([]);
      return;
    }

    debounce.current = setTimeout(async () => {
      setLoadingDoc(true);
      setErrorDoc('');
      setDoc(null);
      setItems([]);
      setErrorProceso('');

      try {
        if (tipo === 'VENTA') {
          const { data } = await api.get(`/ventas/${cod}`);
          const documento: Documento = {
            tipo: 'VENTA',
            codigo: data.codVenta,
            fecha: data.fecha,
            total: Number(data.total),
            estado: data.estado,
            obs: data.obs,
            codCli: data.codCli,
            nomCliente: data.nomCliente,
            apeCliente: data.apeCliente,
            razonSocial: data.razonSocial,
            numCiNit: data.numCiNit,
            codUsu: data.codUsu,
            codSuc: null,
            origen: data.codSucVenta ? { codSuc: data.codSucVenta, nomSuc: data.nomSucVenta ?? null } : null,
            devoluciones: data.devoluciones ?? [],
            items: data.items.map((it: any) => ({
              idFab: it.idFab,
              codFab: it.codFab,
              descPro: it.descPro,
              cantidadDisponible: Number(it.cantidad),
              precioUnit: Number(it.precioVenta),
            })),
          };
          setDoc(documento);
          setSucReingreso(COD_SUC_PRINCIPAL);
          setItems(documento.items.map(it => ({ ...it, cantidadDevolver: 0 })));
        } else {
          const { data } = await api.get(`/creditos/${cod}`);
          const documento: Documento = {
            tipo: 'CREDITO',
            codigo: data.codCre,
            fecha: data.fecInicio,
            total: Number(data.total),
            estado: data.estado,
            obs: data.obs,
            codCli: data.codCli,
            nomCliente: data.nomCliente,
            apeCliente: data.apeCliente,
            razonSocial: data.razonSocial,
            numCiNit: data.numCiNit,
            codUsu: data.codUsu,
            codSuc: data.codSuc,
            origen: data.codSuc ? { codSuc: data.codSuc, nomSuc: data.nomSuc ?? null } : null,
            saldo: Number(data.saldo),
            devoluciones: data.devoluciones ?? [],
            items: data.items.map((it: any) => ({
              idFab: it.idFab,
              codFab: it.codFab,
              descPro: it.descPro,
              cantidadDisponible: Number(it.cantidadDisponible),
              precioUnit: Number(it.precioCre),
            })),
          };
          setDoc(documento);
          setSucReingreso(COD_SUC_PRINCIPAL);
          setItems(documento.items.map(it => ({ ...it, cantidadDevolver: 0 })));
        }
      } catch (e: any) {
        setErrorDoc(e?.response?.data?.message ?? `${tipo === 'VENTA' ? 'Venta' : 'Crédito'} no encontrado.`);
      } finally {
        setLoadingDoc(false);
      }
    }, 500);
  };

  useEffect(() => {
    if (location.pathname !== '/devoluciones') return;
    const desdeCliente = new URLSearchParams(location.search).get('venta')?.trim();
    if (!desdeCliente) return;
    const t = setTimeout(() => {
      setCodInput(desdeCliente);
      void buscarDocumento(desdeCliente);
      // Se limpia la URL para que volver a esta pantalla no repita la búsqueda
      navigate('/devoluciones', { replace: true });
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);


  const setCantidad = (idFab: number, val: number) => {
    setItems(prev =>
      prev.map(it =>
        it.idFab === idFab
          ? { ...it, cantidadDevolver: Math.max(0, Math.min(val, it.cantidadDisponible)) }
          : it,
      ),
    );
  };

  const totalDevolver = items.reduce((s, it) => s + it.cantidadDevolver * it.precioUnit, 0);
  const itemsSeleccionados = items.filter(it => it.cantidadDevolver > 0);
  const totalLleva = lleva.reduce((s, it) => s + it.cantidad * it.precio, 0);
  // > 0: el cliente paga la diferencia · < 0: se le devuelve
  const diferencia = Math.round((totalLleva - totalDevolver) * 100) / 100;
  // Precio entero, nunca por debajo del Mayor (igual que una venta)
  const llevaInvalido = lleva.some((it) => !(it.precio > 0) || !Number.isInteger(it.precio) || it.precio < (it.precioMinimo ?? 0) || it.cantidad < 1);

  const creditoPagado = esCreditoPagado(doc);
  const documentoBloqueado = doc
    ? (doc.tipo === 'VENTA' ? doc.estado === 'A' : doc.estado !== 'A' && !creditoPagado)
    : false;
  // Crédito: lo devuelto se descuenta del saldo; lo que pase de la deuda (o todo,
  // si ya está pagado) se entrega en efectivo. Lo que se lleva suma al saldo.
  const saldoBase = doc?.tipo === 'CREDITO' && !creditoPagado ? Number(doc.saldo ?? 0) : 0;
  const netoCredito = Math.round((saldoBase - totalDevolver + totalLleva) * 100) / 100;
  const efectivoCredito = Math.max(0, -netoCredito);
  const nuevoSaldoCredito = Math.max(0, netoCredito);
  const resumenCredito = efectivoCredito > 0
    ? `Devolver en efectivo ${fmtMoney(efectivoCredito)}`
    : `Nuevo saldo del crédito ${fmtMoney(nuevoSaldoCredito)}`;

  const abrirConfirm = () => {
    if (!doc || itemsSeleccionados.length === 0) return;
    setErrorProceso('');
    setErrorFirma('');
    setPasswordVendedor('');
    setShowConfirm(true);
    if (firmantes?.tipo !== doc.tipo) {
      const tipo = doc.tipo;
      setCodVendedor('');
      api.get<{ data: VendedorFirma[] }>(tipo === 'VENTA' ? '/usuarios/vendedores' : '/usuarios/con-rol/creditos')
        .then(({ data }) => setFirmantes({ tipo, lista: data.data ?? [] }))
        .catch(() => setErrorFirma(`No se pudo cargar la lista de ${tipo === 'VENTA' ? 'vendedores' : 'usuarios de Créditos'}.`));
    }
  };

  const procesar = async () => {
    if (!doc || itemsSeleccionados.length === 0) return;
    if (!codVendedor || !passwordVendedor) { setErrorFirma(`${etiquetaFirmante} debe elegir su usuario e ingresar su contraseña.`); return; }
    setProcesando(true);
    setErrorProceso('');
    setErrorFirma('');
    const firma = {
      cod_usu_vendedor: codVendedor,
      password_vendedor: passwordVendedor,
      ...(lleva.length ? {
        lleva: lleva.map((it) => ({
          id_fab: it.idFab, cod_fab: it.codFab, cantidad: it.cantidad,
          precio: it.precio, prec_lista: it.precioLista,
        })),
      } : {}),
    };
    type RespuestaFirmada = { firma?: { firmante?: { nombre?: string }; horaBolivia?: string | null } };
    const quienFirmo = (data: RespuestaFirmada) =>
      data?.firma?.firmante?.nombre
        ? ` Firmado por ${data.firma.firmante.nombre}${data.firma.horaBolivia ? ` a las ${data.firma.horaBolivia}` : ''}.`
        : '';

    try {
      if (doc.tipo === 'VENTA') {
        const { data } = await api.post('/devoluciones', {
          ...firma,
          cod_venta: doc.codigo,
          cod_suc: sucReingreso,
          obs: obs.trim() || undefined,
          items: itemsSeleccionados.map(it => ({
            id_fab: it.idFab,
            cod_fab: it.codFab,
            cantidad: it.cantidadDevolver,
          })),
        });
        avisarStockCambiado();

        setExitoMsg(
          (data.codVentaCambio
            ? `Cambio registrado. Devuelve ${fmtMoney(Number(data.totalDevuelto))}, se lleva ${fmtMoney(Number(data.totalLleva))} (venta ${data.codVentaCambio}). ` +
              (Number(data.diferencia) > 0
                ? `El cliente paga ${fmtMoney(Number(data.diferencia))}.`
                : Number(data.diferencia) < 0 ? `Devolver al cliente ${fmtMoney(-Number(data.diferencia))}.` : 'Sin diferencia de dinero.')
            : `Devolución realizada correctamente. ${itemsSeleccionados.length} producto${itemsSeleccionados.length !== 1 ? 's' : ''} por ${fmtMoney(totalDevolver)}.`) +
          quienFirmo(data),
        );
      } else {
        const { data } = await api.post(`/creditos/${doc.codigo}/devolucion`, {
          ...firma,
          cod_suc: sucReingreso,
          obs: obs.trim() || undefined,
          items: itemsSeleccionados.map(it => ({
            id_fab: it.idFab,
            cod_fab: it.codFab,
            cantidad: it.cantidadDevolver,
            total: it.cantidadDevolver * it.precioUnit,
          })),
        });

        avisarStockCambiado();
        const efectivo = Number(data.efectivoDevuelto ?? data.aFavorCliente) || 0;
        const cierre = !data.creditoPagado && data.estado === 'C' ? ' El crédito quedó saldado por completo.' : '';
        setExitoMsg(
          `Devolución realizada correctamente. ${itemsSeleccionados.length} producto${itemsSeleccionados.length !== 1 ? 's' : ''} por ${fmtMoney(totalDevolver)}. ` +
          (Number(data.totalLleva) > 0 ? `Se lleva ${fmtMoney(Number(data.totalLleva))}, agregado al crédito. ` : '') +
          (efectivo > 0 ? `Devolver al cliente en efectivo ${fmtMoney(efectivo)}. ` : '') +
          (data.creditoPagado && Number(data.nuevoSaldo) === 0 ? 'El crédito sigue pagado.' : `Nuevo saldo del crédito: ${fmtMoney(Number(data.nuevoSaldo))}.${cierre}`) +
          quienFirmo(data),
        );
      }

      setItems(prev =>
        prev.map(it => ({
          ...it,
          cantidadDisponible: it.cantidadDisponible - it.cantidadDevolver,
          cantidadDevolver: 0,
        })),
      );

      setDoc(prev =>
        prev
          ? { ...prev, total: Number(prev.total) - totalDevolver }
          : prev,
      );

      setObs('');
      setLleva([]);
      setShowConfirm(false);
      setPasswordVendedor('');
      setShowExito(true);
      // Recargar el documento para ver la devolución firmada en el historial
      void buscarDocumento(doc.codigo);
    } catch (e: any) {
      const m = e?.response?.data?.message;
      const texto = (Array.isArray(m) ? m[0] : m) ?? 'Error al procesar la devolución.';
      // Errores de firma se muestran en el mismo cuadro, para reintentar
      if ([403, 429].includes(e?.response?.status) || /vendedor|contraseña/i.test(texto)) setErrorFirma(texto);
      else { setShowConfirm(false); setErrorProceso(texto); }
    } finally {
      setProcesando(false);
    }
  };

  const etiquetaFirmante = doc?.tipo === 'CREDITO' ? 'El usuario de Créditos' : 'El vendedor';

  const limpiar = () => {
    setDoc(null);
    setItems([]);
    setCodInput('');
    setErrorDoc('');
    setErrorProceso('');
    setObs('');
    setLleva([]);
    setSucReingreso(COD_SUC_PRINCIPAL);
  };

  return(
    <div>
      {showConfirm &&(
        <div style={overlayStyle} onClick={() => !procesando && setShowConfirm(false)}
          role="dialog" aria-modal="true" aria-labelledby="dev-confirm-titulo">
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#ffeaea', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <i className="ti ti-arrow-back-up" style={{ color: BRAND.red, fontSize: 20 }} />
                </div>
                <div id="dev-confirm-titulo" style={{ fontSize: 17, fontWeight: 800, color: BRAND.black }}>
                  {lleva.length ? 'Confirmar cambio de producto' : 'Confirmar devolución'}
                </div>
              </div>
              <div style={{ fontSize: 14, color: BRAND.gray600, lineHeight: 1.6 }}>
                ¿Querés realizar la siguiente devolución{doc?.tipo === 'CREDITO' ? ' sobre este crédito' : ''}?
              </div>
            </div>

            <div style={{ background: BRAND.gray50, border: `1px solid ${BRAND.gray200}`, borderRadius: 8, padding: '12px 16px', display: 'flex', flexDirection: 'column' as const, gap: 6 }}>
              {itemsSeleccionados.map(it => (
                <div key={it.idFab} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: BRAND.black, fontWeight: 600 }}>
                    {it.descPro}
                    <span style={{ fontWeight: 400, color: BRAND.gray600 }}> × {it.cantidadDevolver}</span>
                  </span>
                  <span style={{ fontWeight: 700, color: '#1a7a40' }}>
                    {fmtMoney(it.cantidadDevolver * it.precioUnit)}
                  </span>
                </div>
              ))}
              <div style={{ borderTop: `1px solid ${BRAND.gray200}`, marginTop: 6, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 15 }}>
                <span>{lleva.length || doc?.tipo === 'CREDITO' ? 'Total devuelto' : 'Total a reembolsar'}</span>
                <span style={{ color: '#1a7a40' }}>{fmtMoney(totalDevolver)}</span>
              </div>
              {doc?.tipo === 'CREDITO' && lleva.length === 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 14, color: efectivoCredito > 0 ? BRAND.red : BRAND.black }}>
                  <span>{resumenCredito}</span>
                </div>
              )}
              {lleva.length > 0 && (
                <>
                  <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, marginTop: 8 }}>SE LLEVA</div>
                  {lleva.map((it) => (
                    <div key={it.idFab} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>{it.descPro}<span style={{ fontWeight: 400, color: BRAND.gray600 }}> × {it.cantidad}</span></span>
                      <span style={{ fontWeight: 700 }}>{fmtMoney(it.cantidad * it.precio)}</span>
                    </div>
                  ))}
                  <div style={{ borderTop: `1px solid ${BRAND.gray200}`, marginTop: 6, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 15 }}>
                    <span>{doc?.tipo === 'CREDITO' ? resumenCredito : diferencia >= 0 ? 'El cliente paga' : 'Devolver al cliente'}</span>
                    {doc?.tipo !== 'CREDITO' && (
                      <span style={{ color: diferencia > 0 ? BRAND.red : '#1a7a40' }}>{fmtMoney(Math.abs(diferencia))}</span>
                    )}
                  </div>
                </>
              )}
            </div>

            <form
              onSubmit={(e) => { e.preventDefault(); void procesar(); }}
              autoComplete="off"
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ fontSize: 12, color: BRAND.gray600 }}>
                <i className="ti ti-signature" /> {doc?.tipo === 'CREDITO' ? 'Firma del usuario de Créditos' : 'Firma del vendedor'}: elige tu usuario e ingresa tu contraseña.
              </div>
              {errorFirma && <div style={S.errorBanner} role="alert">{errorFirma}</div>}
              <div>
                <label htmlFor="dev-vendedor" style={S.label}>{doc?.tipo === 'CREDITO' ? 'Usuario de Créditos' : 'Vendedor'}</label>
                <select id="dev-vendedor" style={S.select} value={codVendedor} disabled={procesando}
                  onChange={(e) => setCodVendedor(e.target.value)}>
                  <option value="">Seleccione su usuario</option>
                  {vendedores.map((v) => (
                    <option key={v.codUsu} value={v.codUsu}>
                      {`${v.nomUsu ?? ''} ${v.apUsu ?? ''}`.trim()} ({v.alias})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dev-password" style={S.label}>{doc?.tipo === 'CREDITO' ? 'Contraseña' : 'Contraseña del vendedor'}</label>
                <input id="dev-password" type="password" autoComplete="new-password" style={S.input}
                  value={passwordVendedor} disabled={procesando}
                  onChange={(e) => setPasswordVendedor(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button type="button" style={btnStyle('secondary')} className={UI_CLS.btnTouch} onClick={() => setShowConfirm(false)} disabled={procesando}>Cancelar</button>
                <button type="submit" style={btnStyle('primary')} className={UI_CLS.btnTouch} disabled={procesando || !codVendedor || !passwordVendedor}>
                  <i className="ti ti-signature" /> {procesando ? 'Firmando…' : 'Firmar y devolver'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showExito && (
        <div style={overlayStyle} onClick={() => setShowExito(false)}>
          <div style={{ ...modalStyle, alignItems: 'center', textAlign: 'center' as const }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#e6f9ee', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <i className="ti ti-circle-check" style={{ color: '#1a7a40', fontSize: 32 }} />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: BRAND.black, marginBottom: 6 }}>Devolución realizada</div>
              <div style={{ fontSize: 14, color: BRAND.gray600, lineHeight: 1.6 }}>{exitoMsg}</div>
            </div>
            <button className={UI_CLS.btnTouch} style={{ ...btnStyle('primary'), width: '100%', justifyContent: 'center' }} onClick={() => setShowExito(false)}>
              Aceptar
            </button>
          </div>
        </div>
      )}

      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.black }}>Devoluciones</div>
        
      </div>

      <div style={{ ...S.card, display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <label style={S.label}>{esAdmin ? 'Código de Venta o Crédito' : 'Código de Crédito'}</label>
          <input
            style={S.input}
            placeholder={esAdmin ? 'Ej: 00000012026012 (venta) o 1010120260001 (crédito)' : 'Código del crédito (13 caracteres)'}
            value={codInput}
            onChange={e => { setCodInput(e.target.value); buscarDocumento(e.target.value); }}
          />
        </div>
        {loadingDoc && (
          <span style={{ fontSize: 12, color: BRAND.gray600, display: 'flex', alignItems: 'center', gap: 6 }}>
            <i className="ti ti-loader-2" /> Buscando…
          </span>
        )}
        {doc && (
          <button className={UI_CLS.btnTouch} style={btnStyle('secondary')} onClick={limpiar}>
            <i className="ti ti-x" /> Limpiar
          </button>
        )}
      </div>

      {errorDoc && (
        <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.red}`, color: BRAND.red, display: 'flex', gap: 8, alignItems: 'center' }}>
          <i className="ti ti-alert-circle" />{errorDoc}
        </div>
      )}

      {errorProceso && (
        <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.red}`, color: BRAND.red, display: 'flex', gap: 8, alignItems: 'center' }}>
          <i className="ti ti-alert-circle" />{errorProceso}
        </div>
      )}

      {doc && (
        <>
          <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.red}`, display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 16, fontWeight: 800, fontFamily: 'monospace', color: BRAND.black }}>
                  {doc.codigo}
                </span>
                <span style={badgeStyle('gray')}>{doc.tipo === 'VENTA' ? 'Venta' : 'Crédito'}</span>
                {documentoBloqueado
                  ? <span style={badgeStyle('red')}>{doc.tipo === 'VENTA' ? 'Anulada' : 'No activo'}</span>
                  : creditoPagado
                    ? <span style={badgeStyle('green')}>Pagado · se devuelve en efectivo</span>
                    : <span style={badgeStyle('green')}>Vigente</span>
                }
              </div>
              <table style={{ ...S.table, maxWidth: 500, fontSize: 13 }}>
                <tbody>
                  <tr>
                    <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, width: 130, fontSize: 12 }}>Cliente</td>
                    <td style={S.td}>{nombreCliente(doc)}</td>
                  </tr>
                  {doc.numCiNit && (
                    <tr>
                      <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, fontSize: 12 }}>CI / NIT</td>
                      <td style={S.td}>{doc.numCiNit}</td>
                    </tr>
                  )}
                  <tr>
                    <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, fontSize: 12 }}>Fecha</td>
                    <td style={S.td}>{fmtDateTime(doc.fecha)}</td>
                  </tr>
                  <tr>
                    <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, fontSize: 12 }}>Total original</td>
                    <td style={{ ...S.td, fontWeight: 700 }}>{fmtMoney(Number(doc.total))}</td>
                  </tr>
                  {doc.tipo === 'CREDITO' && (
                    <tr>
                      <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, fontSize: 12 }}>Saldo pendiente</td>
                      <td style={{ ...S.td, fontWeight: 700 }}>{creditoPagado ? 'Pagado' : fmtMoney(Number(doc.saldo))}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {doc.devoluciones.length > 0 && (
            <div style={S.card}>
              <div style={{ ...S.cardTitle, display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className="ti ti-history" style={{ color: BRAND.red, fontSize: 15 }} />
                Devoluciones registradas ({doc.devoluciones.length})
              </div>
              <TableWrap etiqueta="Devoluciones registradas">
                <table style={S.table}>
                  <thead>
                    <tr>
                      {['Fecha y hora', 'Productos', 'Almacén', 'Registró', 'Firmó (vendedor)'].map((h) => (
                        <th key={h} style={{ ...S.th, fontSize: 11 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {doc.devoluciones.map((d) => (
                      <tr key={d.idGrupo}>
                        <td style={{ ...S.td, whiteSpace: 'nowrap' }}>{d.fecha.split('-').reverse().join('/')} {d.hora}</td>
                        <td style={S.td}>
                          {d.items.map((it) => (
                            <div key={`${d.idGrupo}-${it.movimiento}-${it.idFab}`} style={{ fontSize: 12 }}>
                              {it.movimiento === 'LLEVA' ? '↗ Se lleva: ' : '↩ '}
                              {it.descPro ?? it.codFab} × {it.cantidad}
                            </div>
                          ))}
                          {d.codVentaCambio && (
                            <div style={{ fontSize: 11, color: BRAND.gray600 }}>Venta del cambio: {d.codVentaCambio}</div>
                          )}
                        </td>
                        <td style={S.td}>{d.items[0]?.nomSuc ?? '—'}</td>
                        <td style={S.td}>{d.registra.nombre || d.registra.codUsu}</td>
                        <td style={{ ...S.td, fontWeight: 600 }}>{d.firmante.nombre || d.firmante.codUsu}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
          )}

          {documentoBloqueado && (
            <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.red}`, background: '#ffeaea' }}>
              <div style={{ color: BRAND.red, fontWeight: 700, display: 'flex', gap: 8, alignItems: 'center' }}>
                <i className="ti ti-ban" />
                {doc.tipo === 'VENTA'
                  ? 'Esta venta está anulada. No se pueden registrar devoluciones.'
                  : 'Este crédito no está activo ni pagado. No se pueden registrar devoluciones.'}
              </div>
            </div>
          )}

          {!documentoBloqueado && (
            <>
              <div style={S.card}>
                <div style={{ ...S.cardTitle, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <i className="ti ti-arrow-back-up" style={{ color: BRAND.red, fontSize: 15 }} />
                  Selecciona los productos a devolver
                </div>
                <div style={{ fontSize: 13, color: BRAND.gray600, marginBottom: 16 }}>
                  Ingresa la cantidad a devolver de cada producto. Deja en 0 los que no se devuelven.
                </div>

                <TableWrap etiqueta="Productos a devolver">
                  <table style={S.table}>
                    <thead>
                      <tr>
                        {['Producto', 'Código', doc.tipo === 'VENTA' ? 'Cant. vendida' : 'Cant. disponible', 'Precio unit.', 'Devolver', 'Subtotal devolución'].map(h => (
                          <th key={h} style={S.th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it, i) => {
                        const subtotal = it.cantidadDevolver * it.precioUnit;
                        const activo = it.cantidadDevolver > 0;
                        return (
                          <tr key={it.idFab} style={{ background: activo ? '#e6f9ee' : i % 2 === 0 ? BRAND.white : BRAND.gray50, transition: 'background 0.15s' }}>
                            <td style={S.td}>
                              <div>{it.descPro}</div>
                            </td>
                            <td style={{ ...S.td, fontFamily: 'monospace', fontSize: 12, color: BRAND.black, fontWeight: 600 }}>{it.codFab}</td>
                            <td style={{ ...S.td, textAlign: 'center' as const }}>
                              <span style={badgeStyle('gray')}>{it.cantidadDisponible}</span>
                            </td>
                            <td style={{ ...S.td, textAlign: 'right' as const }}>{fmtMoney(it.precioUnit)}</td>
                            <td style={{ ...S.td, textAlign: 'center' as const }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                                <button
                                  className={UI_CLS.btnTouch}
                                  onClick={() => setCantidad(it.idFab, it.cantidadDevolver - 1)}
                                  disabled={it.cantidadDevolver <= 0}
                                  style={{ width: 28, height: 28, borderRadius: 6, border: `1px solid ${BRAND.gray200}`, background: BRAND.white, cursor: 'pointer', fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: it.cantidadDevolver <= 0 ? BRAND.gray400 : BRAND.black }}
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  max={it.cantidadDisponible}
                                  value={it.cantidadDevolver}
                                  onChange={e => setCantidad(it.idFab, parseInt(e.target.value) || 0)}
                                  style={{ width: 52, textAlign: 'center' as const, padding: '5px 4px', border: `1px solid ${activo ? '#1a7a40' : BRAND.gray200}`, borderRadius: 6, fontSize: 13, fontWeight: 700, color: activo ? '#1a7a40' : BRAND.black, background: BRAND.white, outline: 'none', fontFamily: 'inherit' }}
                                />
                                <button
                                  className={UI_CLS.btnTouch}
                                  onClick={() => setCantidad(it.idFab, it.cantidadDevolver + 1)}
                                  disabled={it.cantidadDevolver >= it.cantidadDisponible}
                                  style={{ width: 28, height: 28, borderRadius: 6, border: `1px solid ${BRAND.gray200}`, background: BRAND.white, cursor: 'pointer', fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: it.cantidadDevolver >= it.cantidadDisponible ? BRAND.gray400 : BRAND.black }}
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td style={{ ...S.td, textAlign: 'right' as const, fontWeight: activo ? 700 : 400, color: activo ? '#1a7a40' : BRAND.gray400 }}>
                              {subtotal > 0 ? fmtMoney(subtotal) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </TableWrap>
              </div>

              <div style={S.card}>
                <div style={{ ...S.cardTitle, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <i className="ti ti-clipboard-check" style={{ color: BRAND.red, fontSize: 15 }} />
                  Confirmar devolución
                </div>

                <div style={{ background: itemsSeleccionados.length > 0 ? '#e6f9ee' : BRAND.gray50, border: `1px solid ${itemsSeleccionados.length > 0 ? '#9be0b5' : BRAND.gray200}`, borderRadius: 8, padding: '14px 16px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 12, color: BRAND.gray600, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase' }}>Productos a devolver</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: BRAND.black }}>
                      {itemsSeleccionados.length} producto{itemsSeleccionados.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' as const }}>
                    <div style={{ fontSize: 12, color: BRAND.gray600, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                      {doc.tipo === 'CREDITO' && !creditoPagado ? 'Se descuenta del crédito' : 'Total a reembolsar'}
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: itemsSeleccionados.length > 0 ? '#1a7a40' : BRAND.gray400 }}>
                      {fmtMoney(totalDevolver)}
                    </div>
                    {doc.tipo === 'CREDITO' && itemsSeleccionados.length > 0 && (
                      <div style={{ fontSize: 12, fontWeight: 700, color: efectivoCredito > 0 ? BRAND.red : BRAND.gray600 }}>{resumenCredito}</div>
                    )}
                  </div>
                </div>

                <CambioProducto items={lleva} onChange={setLleva} disabled={procesando} />

                <div style={{ ...S.formGroup, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <div style={{ flex: '0 1 320px' }}>
                    <label htmlFor="dev-almacen" style={S.label}>Almacén de reingreso</label>
                    <select id="dev-almacen" style={S.input as React.CSSProperties} value={sucReingreso}
                      onChange={(e) => setSucReingreso(e.target.value)} disabled={procesando}>
                      {(almacenes.length ? almacenes : [{ codSuc: COD_SUC_PRINCIPAL, nomSuc: 'MOTOR ZONE' }]).map((a) => (
                        <option key={a.codSuc} value={a.codSuc}>{a.nomSuc} ({a.codSuc})</option>
                      ))}
                    </select>
                  </div>
                  {doc.origen && (
                    <span style={{ fontSize: 13, color: BRAND.gray700, paddingBottom: 10 }}>
                      {doc.tipo === 'VENTA' ? 'La venta' : 'El crédito'} salió de{' '}
                      <strong>{doc.origen.nomSuc ?? almacenes.find((a) => a.codSuc === doc.origen?.codSuc)?.nomSuc ?? doc.origen.codSuc}</strong>
                      {doc.origen.codSuc !== sucReingreso && (
                        <span style={{ ...badgeStyle('amber'), marginLeft: 8 }}>Reingresa a otro almacén</span>
                      )}
                    </span>
                  )}
                </div>

                <div style={S.formGroup}>
                  <label style={S.label}>Observación (opcional)</label>
                  <textarea
                    value={obs}
                    onChange={e => setObs(e.target.value)}
                    placeholder="Motivo de la devolución, estado del producto, etc."
                    rows={2}
                    style={{ ...S.input as React.CSSProperties, resize: 'vertical', minHeight: 64 }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <button className={UI_CLS.btnTouch} style={btnStyle('primary')} onClick={abrirConfirm} disabled={procesando || itemsSeleccionados.length === 0 || llevaInvalido}>
                    <i className={`ti ${procesando ? 'ti-loader-2' : lleva.length ? 'ti-arrows-exchange' : 'ti-arrow-back-up'}`} />
                    {procesando ? 'Procesando…' : lleva.length ? 'Registrar cambio' : 'Registrar devolución'}
                  </button>
                  {lleva.length > 0 && itemsSeleccionados.length > 0 && (
                    <span style={{ fontSize: 13, fontWeight: 700, color: diferencia > 0 ? BRAND.red : '#1a7a40' }}>
                      {doc.tipo === 'CREDITO'
                        ? resumenCredito
                        : diferencia > 0 ? `El cliente paga ${fmtMoney(diferencia)}`
                        : diferencia < 0 ? `Devolver al cliente ${fmtMoney(-diferencia)}` : 'Sin diferencia'}
                    </span>
                  )}
                  {itemsSeleccionados.length === 0 && (
                    <span style={{ fontSize: 12, color: BRAND.gray600 }}>Selecciona al menos un producto para devolver.</span>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}