import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle, badgeStyle, UI_CLS } from '../components/ui/tokens';
import { mensajeError } from '../utils/errores';
import { fechaLocalISO } from '../utils/fechas';
import { COD_SUC_PRINCIPAL } from '../utils/almacenes';

/** Período por defecto de la clasificación: los últimos 6 meses hasta hoy. */
function periodoPorDefecto() {
  const hoy = new Date();
  const ini = new Date(hoy.getFullYear(), hoy.getMonth() - 6, hoy.getDate() + 1);
  return { desde: fechaLocalISO(ini), hasta: fechaLocalISO(hoy) };
}
import {
  agregarGrupo, coincide, exportarExcel, exportarPdf, fechaCorta, ordenarPorModAuto, ordenarPorTotal,
  promedioDe, tituloVentas, ventasDe,
  type AlmacenReporte, type Clasificacion, type FilaReporte, type InfoReporte, type ReporteGenerado,
} from '../utils/reporteExistencias';

interface Guardado {
  id: number;
  nombre: string;
  codFab: string | null;
  descripcion: string | null;
  almacenes: string[];
  modificado: string;
  nomUsuMod: string | null;
  conModAuto: number;
}

interface Abierto extends ReporteGenerado {
  id: number;
  nombre: string;
  codFab: string | null;
  descripcion: string | null;
  almacenesElegidos: string[];
  clasifDesde: string | null;
  clasifHasta: string | null;
  clasifCodSuc?: string | null;
  modAuto: Record<string, string>;
}

// Colores del segundo reporte
const COLOR = {
  sinModAuto: '#fde4e4',    // rojo: MOD AUTO vacío
  conModAuto: '#eceff1',    // plomo suave: ya tiene MOD AUTO
  seleccion: '#d8f3dc',     // verde pastel: coincide y aún no tiene MOD AUTO
  seleccionCon: '#ffe0b8',  // naranja: coincide y ya tiene MOD AUTO (se le suma)
};

const fmtBs = (n: number | null) =>
  n == null ? '—' : n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtCant = (n: number) => (n ? n.toLocaleString('es-BO') : '');
const fmtFecha = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
};

/**
 * Reporte de existencias.
 *  1. Filtra por código de fábrica y/o descripción, elige almacenes y genera:
 *     una columna de cantidad por almacén, el total y el CIFF en Bs.
 *  2. "Aceptar" pasa al reporte por MOD AUTO: se busca en la descripción
 *     (ej. "mitsub"), los que coinciden se pintan y se les pone un grupo.
 * Los dos se exportan a Excel (columnas ordenables) y a PDF, y se pueden guardar.
 */
export function ReporteExistencias() {
  const [almacenes, setAlmacenes] = useState<AlmacenReporte[]>([]);
  const [guardados, setGuardados] = useState<Guardado[]>([]);
  const [codFab, setCodFab] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [elegidos, setElegidos] = useState<string[]>([]);
  // Solo productos con TOTAL > 0 en los almacenes elegidos (vale para los 3 reportes)
  const [soloExistencia, setSoloExistencia] = useState(true);
  const [reporte, setReporte] = useState<ReporteGenerado | null>(null);
  // Filtros con los que se generó el reporte que está en pantalla
  const [info, setInfo] = useState<InfoReporte>({ codFab: '', descripcion: '' });
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  // Reporte 3: clasificación (ventas de una sucursal en el período; por defecto MOTOR ZONE)
  const [periodo, setPeriodo] = useState(periodoPorDefecto);
  const [sucVentas, setSucVentas] = useState(COD_SUC_PRINCIPAL);
  const [clasif, setClasif] = useState<Clasificacion | null>(null);
  const [calculando, setCalculando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [exportando, setExportando] = useState('');

  // Reporte 2
  const [mod, setMod] = useState<Record<number, string>>({});
  const [busqueda, setBusqueda] = useState('');
  const [grupo, setGrupo] = useState('');
  const busquedaDiferida = useDeferredValue(busqueda);

  // Guardado
  const [guardadoId, setGuardadoId] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [sinGuardar, setSinGuardar] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargarGuardados = useCallback(async () => {
    try {
      const { data } = await api.get<Guardado[]>('/reporte-existencias/guardados');
      setGuardados(data);
    } catch { /* la lista es opcional */ }
  }, []);

  useEffect(() => {
    let vivo = true;
    api.get<AlmacenReporte[]>('/reporte-existencias/almacenes')
      .then(({ data }) => { if (vivo) setAlmacenes(data); })
      .catch((e) => { if (vivo) setError(mensajeError(e, 'No se pudieron cargar los almacenes.')); });
    const t = setTimeout(() => { void cargarGuardados(); }, 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [cargarGuardados]);

  const alternar = (cod: string) =>
    setElegidos((l) => (l.includes(cod) ? l.filter((c) => c !== cod) : [...l, cod]));

  const generar = async () => {
    if (!codFab.trim() && !descripcion.trim()) { setError('Escribe un código de fábrica o una descripción.'); return; }
    if (!elegidos.length) { setError('Elige al menos un almacén.'); return; }
    setCargando(true);
    setError('');
    setAviso('');
    try {
      const { data } = await api.post<ReporteGenerado>('/reporte-existencias/generar', {
        cod_fab: codFab.trim() || undefined,
        descripcion: descripcion.trim() || undefined,
        almacenes: elegidos,
        solo_con_existencia: soloExistencia,
      });
      setReporte(data);
      setInfo({ codFab: codFab.trim(), descripcion: descripcion.trim() });
      setPaso(1);
      setMod({});
      setClasif(null);
      setGuardadoId(null);
      setNombre([codFab.trim(), descripcion.trim()].filter(Boolean).join(' ').toUpperCase());
      setSinGuardar(false);
      if (data.truncado) setAviso(`Hay más de ${data.filas.length} productos: se muestran los primeros ${data.filas.length}. Afina los filtros.`);
      else if (!data.filas.length) {
        setAviso(soloExistencia
          ? 'Ningún producto con existencia en esos almacenes coincide con los filtros. Desmarca "Solo productos con existencia" para verlos todos.'
          : 'Ningún producto coincide con esos filtros.');
      }
    } catch (e) {
      setError(mensajeError(e, 'No se pudo generar el reporte.'));
    } finally {
      setCargando(false);
    }
  };

  const calcularClasificacion = async (
    filtros: { codFab: string; descripcion: string; almacenes: string[] },
    p: { desde: string; hasta: string },
    suc: string,
  ) => {
    if (!p.desde || !p.hasta) { setError('Indica la fecha de inicio y la de fin.'); return; }
    if (p.desde > p.hasta) { setError('La fecha de inicio no puede ser posterior a la de fin.'); return; }
    setCalculando(true);
    setError('');
    try {
      const { data } = await api.post<Clasificacion>('/reporte-existencias/clasificacion', {
        cod_fab: filtros.codFab || undefined,
        descripcion: filtros.descripcion || undefined,
        almacenes: filtros.almacenes,
        desde: p.desde,
        hasta: p.hasta,
        cod_suc_ventas: suc,
      });
      setClasif(data);
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron calcular las ventas del período.'));
    } finally {
      setCalculando(false);
    }
  };

  const irAClasificacion = () => {
    setPaso(3);
    setBusqueda('');
    if (!clasif && reporte) {
      void calcularClasificacion({ ...info, almacenes: reporte.almacenes.map((a) => a.codSuc) }, periodo, sucVentas);
    }
  };

  const abrir = async (id: number) => {
    setCargando(true);
    setError('');
    setAviso('');
    try {
      const { data } = await api.get<Abierto>(`/reporte-existencias/guardados/${id}`);
      setReporte(data);
      setCodFab(data.codFab ?? '');
      setDescripcion(data.descripcion ?? '');
      setElegidos(data.almacenesElegidos);
      setSoloExistencia(!!data.soloConExistencia);
      setInfo({ codFab: data.codFab ?? '', descripcion: data.descripcion ?? '', nombre: data.nombre });
      const m: Record<number, string> = {};
      for (const [k, v] of Object.entries(data.modAuto)) m[Number(k)] = v;
      setMod(m);
      setGuardadoId(data.id);
      setNombre(data.nombre);
      setSinGuardar(false);
      setClasif(null);
      if (data.clasifDesde && data.clasifHasta) {
        // Guardado con clasificación: se abre en el reporte 3 con su período
        const p = { desde: data.clasifDesde, hasta: data.clasifHasta };
        const suc = data.clasifCodSuc || COD_SUC_PRINCIPAL;
        setPeriodo(p);
        setSucVentas(suc);
        setPaso(3);
        void calcularClasificacion(
          { codFab: data.codFab ?? '', descripcion: data.descripcion ?? '', almacenes: data.almacenes.map((a) => a.codSuc) }, p, suc,
        );
      } else {
        setPaso(2);
      }
      if (data.truncado) setAviso(`Hay más de ${data.filas.length} productos: se muestran los primeros ${data.filas.length}.`);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo abrir el reporte.'));
    } finally {
      setCargando(false);
    }
  };

  const eliminar = async (g: Guardado) => {
    if (!window.confirm(`¿Eliminar el reporte guardado "${g.nombre}"?`)) return;
    try {
      await api.delete(`/reporte-existencias/guardados/${g.id}`);
      if (guardadoId === g.id) setGuardadoId(null);
      void cargarGuardados();
    } catch (e) {
      setError(mensajeError(e, 'No se pudo eliminar el reporte.'));
    }
  };

  // ── Reporte 2: coincidencias de la búsqueda ──
  const coincidencias = useMemo(() => {
    const ids = new Set<number>();
    if (!reporte || !busquedaDiferida.trim()) return ids;
    for (const f of reporte.filas) if (coincide(f.descripcion, busquedaDiferida)) ids.add(f.idFab);
    return ids;
  }, [reporte, busquedaDiferida]);

  const nuevosEnGrupo = [...coincidencias].filter((id) => !mod[id]).length;
  const sumanGrupo = coincidencias.size - nuevosEnGrupo;
  const sinModAuto = reporte ? reporte.filas.filter((f) => !mod[f.idFab]).length : 0;

  const agregar = () => {
    const g = grupo.replace(/\s+/g, ' ').trim();
    if (!g || !coincidencias.size) return;
    setMod((m) => {
      const n = { ...m };
      for (const id of coincidencias) n[id] = agregarGrupo(n[id], g);
      return n;
    });
    setSinGuardar(true);
    setBusqueda('');
    setGrupo('');
  };

  const quitar = (idFab: number) => {
    setMod((m) => { const n = { ...m }; delete n[idFab]; return n; });
    setSinGuardar(true);
  };

  const guardar = async () => {
    if (!reporte) return;
    const n = nombre.trim();
    if (!n) { setError('Ponle un nombre al reporte para guardarlo.'); return; }
    setGuardando(true);
    setError('');
    try {
      const cuerpo = {
        nombre: n,
        cod_fab: info.codFab || undefined,
        descripcion: info.descripcion || undefined,
        almacenes: reporte.almacenes.map((a) => a.codSuc),
        mod_auto: Object.entries(mod).filter(([, v]) => v).map(([id, v]) => ({ id_fab: Number(id), mod_auto: v })),
        solo_con_existencia: !!reporte.soloConExistencia,
        // Período y sucursal de la clasificación, si se calculó
        ...(clasif ? { clasif_desde: clasif.desde, clasif_hasta: clasif.hasta, clasif_cod_suc: clasif.codSuc } : {}),
      };
      const { data } = guardadoId
        ? await api.put<{ id: number }>(`/reporte-existencias/guardados/${guardadoId}`, cuerpo)
        : await api.post<{ id: number }>('/reporte-existencias/guardados', cuerpo);
      setGuardadoId(data.id);
      setInfo((i) => ({ ...i, nombre: n }));
      setSinGuardar(false);
      setAviso(`Reporte "${n}" guardado.`);
      void cargarGuardados();
    } catch (e) {
      setError(mensajeError(e, 'No se pudo guardar el reporte.'));
    } finally {
      setGuardando(false);
    }
  };

  const filasVista = useMemo(
    () => (reporte ? (paso === 3 ? ordenarPorTotal(reporte.filas) : reporte.filas) : []),
    [reporte, paso],
  );

  const exportar = async (tipo: 'xlsx' | 'pdf') => {
    if (!reporte) return;
    const conMod = paso >= 2;
    if (paso === 3 && !clasif) { setError('Calcula primero las ventas del período.'); return; }
    if (conMod && sinModAuto > 0
      && !window.confirm(`Quedan ${sinModAuto} producto(s) sin MOD AUTO. Saldrán con esa columna vacía. ¿Exportar igual?`)) return;
    setExportando(tipo);
    try {
      const filas = paso === 3 ? ordenarPorTotal(reporte.filas) : paso === 2 ? ordenarPorModAuto(reporte.filas, mod) : reporte.filas;
      const datos = { ...info, nombre: conMod ? nombre.trim() || info.nombre : info.nombre };
      const c = paso === 3 ? clasif : null;
      if (tipo === 'xlsx') await exportarExcel(reporte, filas, datos, conMod ? mod : null, c);
      else await exportarPdf(reporte, filas, datos, conMod ? mod : null, c);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo exportar el reporte.'));
    } finally {
      setExportando('');
    }
  };

  const colorFila = (f: FilaReporte, i: number) => {
    if (paso !== 2) return i % 2 === 0 ? BRAND.white : BRAND.gray50;
    const tiene = !!mod[f.idFab];
    if (coincidencias.has(f.idFab)) return tiene ? COLOR.seleccionCon : COLOR.seleccion;
    return tiene ? COLOR.conModAuto : COLOR.sinModAuto;
  };

  const panelGuardar = (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 12, paddingTop: 12, borderTop: `1px solid ${BRAND.gray200}` }}>
      <div style={{ flex: '1 1 260px' }}>
        <label htmlFor="rep-nombre" style={S.label}>Nombre del reporte</label>
        <input id="rep-nombre" style={S.input} value={nombre} maxLength={100} onChange={(e) => { setNombre(e.target.value); setSinGuardar(true); }} />
      </div>
      <button style={btnStyle('primary')} onClick={() => void guardar()} disabled={guardando}>
        <i className="ti ti-device-floppy" /> {guardando ? 'Guardando…' : guardadoId ? 'Guardar cambios' : 'Guardar reporte'}
      </button>
      {sinGuardar && <span style={badgeStyle('amber')}>Cambios sin guardar</span>}
    </div>
  );

  const th = { ...S.th, fontSize: 11, position: 'sticky' as const, top: 0, zIndex: 1, background: '#fff8c5' };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.black }}>Reporte de existencias</div>
        <div style={{ color: BRAND.gray600, fontSize: 14, marginTop: 4 }}>
          Busca por código de fábrica y/o descripción, elige los almacenes y genera el listado. Luego agrúpalo por MOD AUTO.
        </div>
      </div>

      {/* ── Filtros ── */}
      <div style={S.card}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 220px' }}>
            <label htmlFor="rep-codfab" style={S.label}>Código de fábrica contiene</label>
            <input id="rep-codfab" style={S.input} value={codFab} placeholder="Ej.: taiho"
              onChange={(e) => setCodFab(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void generar(); }} />
          </div>
          <div style={{ flex: '1 1 260px' }}>
            <label htmlFor="rep-desc" style={S.label}>Descripción contiene</label>
            <input id="rep-desc" style={S.input} value={descripcion} placeholder="Ej.: cojinete"
              onChange={(e) => setDescripcion(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void generar(); }} />
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span style={S.label}>Almacenes del reporte</span>
            <button type="button" style={{ ...btnStyle('secondary'), padding: '2px 10px', fontSize: 12 }}
              onClick={() => setElegidos(almacenes.map((a) => a.codSuc))}>Todos</button>
            <button type="button" style={{ ...btnStyle('secondary'), padding: '2px 10px', fontSize: 12 }}
              onClick={() => setElegidos([])}>Ninguno</button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {almacenes.map((a) => {
              const on = elegidos.includes(a.codSuc);
              return (
                <label key={a.codSuc} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
                  border: `1px solid ${on ? BRAND.red : BRAND.gray200}`, background: on ? '#fff1f1' : BRAND.white, fontSize: 13,
                }}>
                  <input type="checkbox" checked={on} onChange={() => alternar(a.codSuc)} />
                  {a.nombre} <span style={{ color: BRAND.gray600, fontSize: 11 }}>{a.codSuc}</span>
                </label>
              );
            })}
          </div>
        </div>

        <label style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={soloExistencia} onChange={(e) => setSoloExistencia(e.target.checked)} />
          <span><strong>Solo productos con existencia</strong> (TOTAL mayor a 0 en los almacenes elegidos)</span>
        </label>

        <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className={UI_CLS.btnTouch} style={btnStyle('primary')} onClick={() => void generar()} disabled={cargando}>
            <i className="ti ti-report-search" /> {cargando ? 'Generando…' : 'Generar reporte'}
          </button>
        </div>
      </div>

      {/* ── Reportes guardados ── */}
      {guardados.length > 0 && (
        <div style={S.card}>
          <div style={{ ...S.cardTitle, marginBottom: 8 }}>Reportes guardados</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {guardados.map((g) => (
              <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 6, background: guardadoId === g.id ? '#fff8c5' : BRAND.gray50, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 13 }}>{g.nombre}</strong>
                <span style={{ fontSize: 12, color: BRAND.gray600 }}>
                  {[g.codFab && `código "${g.codFab}"`, g.descripcion && `descripción "${g.descripcion}"`].filter(Boolean).join(' · ')}
                  {' · '}{g.almacenes.length} almacén(es) · {g.conModAuto} con MOD AUTO · {fmtFecha(g.modificado)}{g.nomUsuMod ? ` por ${g.nomUsuMod}` : ''}
                </span>
                <span style={{ flex: 1 }} />
                <button style={{ ...btnStyle('secondary'), padding: '4px 10px', fontSize: 12 }} onClick={() => void abrir(g.id)}>Abrir</button>
                <button style={{ ...btnStyle('secondary'), padding: '4px 10px', fontSize: 12, color: BRAND.red }} onClick={() => void eliminar(g)} aria-label={`Eliminar ${g.nombre}`}>
                  <i className="ti ti-trash" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div style={{ ...S.errorBanner, marginBottom: 12 }} role="alert">{error}</div>}
      {aviso && <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.amber}`, padding: '10px 14px', fontSize: 13 }}>{aviso}</div>}

      {/* ── Reporte ── */}
      {reporte && reporte.filas.length > 0 && (
        <div style={S.card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>
              {paso === 1 ? 'Reporte 1 · Existencias por almacén' : paso === 2 ? 'Reporte 2 · Agrupar por MOD AUTO' : 'Reporte 3 · Clasificación'}
            </div>
            <span style={badgeStyle('gray')}>{reporte.filas.length} productos</span>
            {reporte.dolarParalelo == null && <span style={badgeStyle('red')}>Sin dólar paralelo: CIFF sin calcular</span>}
            <span style={{ flex: 1 }} />
            <button style={btnStyle('secondary')} onClick={() => void exportar('xlsx')} disabled={!!exportando}>
              <i className="ti ti-file-spreadsheet" /> {exportando === 'xlsx' ? 'Exportando…' : 'Excel'}
            </button>
            <button style={btnStyle('secondary')} onClick={() => void exportar('pdf')} disabled={!!exportando}>
              <i className="ti ti-file-type-pdf" /> {exportando === 'pdf' ? 'Exportando…' : 'PDF'}
            </button>
            {paso === 1 && (
              <button className={UI_CLS.btnTouch} style={btnStyle('primary')} onClick={() => setPaso(2)}>
                <i className="ti ti-check" /> Aceptar · agrupar por MOD AUTO
              </button>
            )}
            {paso === 2 && (
              <>
                <button style={btnStyle('secondary')} onClick={() => { setPaso(1); setBusqueda(''); }}>
                  <i className="ti ti-arrow-left" /> Volver al reporte 1
                </button>
                <button className={UI_CLS.btnTouch} style={btnStyle('primary')} onClick={irAClasificacion}>
                  <i className="ti ti-check" /> Aceptar · clasificación
                </button>
              </>
            )}
            {paso === 3 && (
              <button style={btnStyle('secondary')} onClick={() => setPaso(2)}>
                <i className="ti ti-arrow-left" /> Volver al reporte 2
              </button>
            )}
          </div>

          {paso === 2 && (
            <div style={{ border: `1px solid ${BRAND.gray200}`, borderRadius: 8, padding: 12, marginBottom: 12, background: BRAND.gray50 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ flex: '1 1 220px' }}>
                  <label htmlFor="rep-busca" style={S.label}>Buscar en la descripción</label>
                  <input id="rep-busca" style={S.input} value={busqueda} placeholder="Ej.: mitsub"
                    onChange={(e) => { setBusqueda(e.target.value); if (!grupo || grupo === busqueda.toUpperCase()) setGrupo(e.target.value.toUpperCase()); }} />
                </div>
                <div style={{ flex: '1 1 180px' }}>
                  <label htmlFor="rep-grupo" style={S.label}>Nombre del grupo (MOD AUTO)</label>
                  <input id="rep-grupo" style={S.input} value={grupo} placeholder="Ej.: MITSUB." maxLength={60}
                    onChange={(e) => setGrupo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') agregar(); }} />
                </div>
                <button className={UI_CLS.btnTouch} style={btnStyle('primary')} onClick={agregar} disabled={!coincidencias.size || !grupo.trim()}>
                  <i className="ti ti-plus" /> Agregar ({coincidencias.size})
                </button>
              </div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10, fontSize: 12, color: BRAND.gray700 }}>
                <Leyenda color={COLOR.sinModAuto} texto={`Sin MOD AUTO: ${sinModAuto}`} />
                <Leyenda color={COLOR.conModAuto} texto={`Con MOD AUTO: ${reporte.filas.length - sinModAuto}`} />
                <Leyenda color={COLOR.seleccion} texto={`Coinciden, nuevos: ${nuevosEnGrupo}`} />
                <Leyenda color={COLOR.seleccionCon} texto={`Coinciden, ya tienen MOD AUTO (se suma): ${sumanGrupo}`} />
              </div>
              {panelGuardar}
            </div>
          )}

          {paso === 3 && (
            <div style={{ border: `1px solid ${BRAND.gray200}`, borderRadius: 8, padding: 12, marginBottom: 12, background: BRAND.gray50 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div>
                  <label htmlFor="rep-suc-ventas" style={S.label}>Ventas de</label>
                  <select id="rep-suc-ventas" style={S.input} value={sucVentas} onChange={(e) => setSucVentas(e.target.value)}>
                    {(almacenes.some((a) => a.codSuc === COD_SUC_PRINCIPAL)
                      ? almacenes
                      : [{ codSuc: COD_SUC_PRINCIPAL, nombre: 'MOTOR ZONE', virtual: false }, ...almacenes]
                    ).map((a) => (
                      <option key={a.codSuc} value={a.codSuc}>{a.nombre} ({a.codSuc})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rep-desde" style={S.label}>Inicio</label>
                  <input id="rep-desde" type="date" style={S.input} value={periodo.desde} max={periodo.hasta}
                    onChange={(e) => setPeriodo((p) => ({ ...p, desde: e.target.value }))} />
                </div>
                <div>
                  <label htmlFor="rep-hasta" style={S.label}>Fin</label>
                  <input id="rep-hasta" type="date" style={S.input} value={periodo.hasta} min={periodo.desde}
                    onChange={(e) => setPeriodo((p) => ({ ...p, hasta: e.target.value }))} />
                </div>
                <button className={UI_CLS.btnTouch} style={btnStyle('primary')} disabled={calculando}
                  onClick={() => { setSinGuardar(true); void calcularClasificacion({ ...info, almacenes: reporte.almacenes.map((a) => a.codSuc) }, periodo, sucVentas); }}>
                  <i className="ti ti-calculator" /> {calculando ? 'Calculando…' : 'Calcular ventas'}
                </button>
                {clasif && (
                  <span style={{ fontSize: 13, color: BRAND.gray700 }}>
                    Ventas de <strong>{clasif.nomSuc}</strong> · <strong>{fechaCorta(clasif.desde)}</strong> al <strong>{fechaCorta(clasif.hasta)}</strong> · {clasif.meses.toLocaleString('es-BO')} meses
                    {(clasif.desde !== periodo.desde || clasif.hasta !== periodo.hasta || clasif.codSuc !== sucVentas) && (
                      <span style={{ ...badgeStyle('amber'), marginLeft: 8 }}>Cambiaste la sucursal o las fechas: vuelve a calcular</span>
                    )}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12, color: BRAND.gray600, marginTop: 8 }}>
                Ventas de la sucursal en el período: contado (incluye preventas) y crédito, más lo que se lleva en un cambio de producto,
                menos las devoluciones hechas en el período. Las ventas al contado del sistema anterior se cuentan en la sucursal del vendedor.
                Promedio mensual = ventas ÷ meses del período.
              </div>
              {panelGuardar}
            </div>
          )}

          <div style={{ overflow: 'auto', maxHeight: '65vh', border: `1px solid ${BRAND.gray200}`, borderRadius: 8 }}>
            <table style={{ ...S.table, fontSize: 12 }}>
              <thead>
                <tr>
                  <th style={th}>COD. FABRICA</th>
                  <th style={th}>DESCRIPCION</th>
                  {paso >= 2 && <th style={th}>MOD AUTO</th>}
                  <th style={th}>UNID.</th>
                  {reporte.almacenes.map((a) => <th key={a.codSuc} style={{ ...th, textAlign: 'right' }} title={a.codSuc}>{a.nombre}</th>)}
                  <th style={{ ...th, textAlign: 'right' }}>TOTALES</th>
                  <th style={{ ...th, textAlign: 'right' }}>PRECIO CIFF (Bs)</th>
                  {paso === 3 && clasif && (
                    <>
                      <th style={{ ...th, textAlign: 'right', background: '#e3f2fd' }}>{tituloVentas(clasif)}</th>
                      <th style={{ ...th, textAlign: 'right', background: '#e3f2fd' }}>PROMEDIO MENSUAL</th>
                      <th style={{ ...th, background: '#e3f2fd' }}>ULTIMA VENTA</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {filasVista.map((f, i) => (
                  <tr key={f.idFab} style={{ background: colorFila(f, i) }}>
                    <td style={{ ...S.td, fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{f.codFab}</td>
                    <td style={{ ...S.td, minWidth: 240 }}>{f.descripcion}</td>
                    {paso === 3 && <td style={{ ...S.td, whiteSpace: 'nowrap', fontWeight: 700 }}>{mod[f.idFab] ?? ''}</td>}
                    {paso === 2 && (
                      <td style={{ ...S.td, whiteSpace: 'nowrap', fontWeight: 700 }}>
                        {mod[f.idFab] ?? ''}
                        {mod[f.idFab] && (
                          <button onClick={() => quitar(f.idFab)} title="Quitar MOD AUTO" aria-label={`Quitar MOD AUTO de ${f.codFab}`}
                            style={{ marginLeft: 6, border: 'none', background: 'none', cursor: 'pointer', color: BRAND.gray600, padding: 0 }}>
                            <i className="ti ti-x" aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    )}
                    <td style={S.td}>{f.unidad ?? ''}</td>
                    {reporte.almacenes.map((a) => (
                      <td key={a.codSuc} style={{ ...S.td, textAlign: 'right' }}>{fmtCant(f.stock[a.codSuc] ?? 0)}</td>
                    ))}
                    <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{fmtCant(f.total)}</td>
                    <td style={{ ...S.td, textAlign: 'right' }}>{fmtBs(f.ciffBs)}</td>
                    {paso === 3 && clasif && (
                      <>
                        <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{fmtCant(ventasDe(clasif, f.idFab))}</td>
                        <td style={{ ...S.td, textAlign: 'right' }}>{promedioDe(clasif, f.idFab) ? fmtBs(promedioDe(clasif, f.idFab)) : ''}</td>
                        <td style={{ ...S.td, whiteSpace: 'nowrap' }}>{fechaCorta(clasif.ventas[f.idFab]?.ultimaVenta)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 14, height: 14, borderRadius: 3, background: color, border: '1px solid rgba(0,0,0,0.12)' }} />
      {texto}
    </span>
  );
}
