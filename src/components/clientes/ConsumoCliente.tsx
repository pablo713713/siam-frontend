import { useCallback, useEffect, useState } from 'react';
import {
  Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api from '../../api/axios';
import { BRAND, S } from '../ui/tokens';
import { mensajeError } from '../../utils/errores';

interface PuntoConsumo {
  periodo: string;
  etiqueta: string;
  contado: number;
  credito: number;
  total: number;
  compras: number;
  unidades: number;
}

interface Consumo {
  serie: PuntoConsumo[];
  meses: number;
  resumen: {
    total: number;
    compras: number;
    unidades: number;
    promedioMensual: number;
    ticketPromedio: number;
    mejorMes: { etiqueta: string; total: number } | null;
    primeraCompra: string | null;
    ultimaCompra: string | null;
  };
}

const RANGOS = [
  { valor: 6, texto: '6 meses' },
  { valor: 12, texto: '12 meses' },
  { valor: 24, texto: '24 meses' },
  { valor: 0, texto: 'Todo' },
];

// Se vuelve a consultar solo cada minuto mientras el perfil está abierto
const REFRESCO_MS = 60_000;

const bs = (n: number) => new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB', maximumFractionDigits: 0 }).format(n);
const bsCorto = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(Math.round(n)));
const fecha = (v: string | null) => (v ? new Date(v).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

function Kpi({ etiqueta, valor, sub }: { etiqueta: string; valor: string; sub?: string }) {
  return (
    <div style={{ background: BRAND.gray50, border: `1px solid ${BRAND.gray200}`, borderRadius: 8, padding: '10px 12px' }}>
      <div style={{ fontSize: 11, color: BRAND.gray600, textTransform: 'uppercase', letterSpacing: 0.3 }}>{etiqueta}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color: BRAND.black, fontVariantNumeric: 'tabular-nums' }}>{valor}</div>
      {sub && <div style={{ fontSize: 11, color: BRAND.gray600 }}>{sub}</div>}
    </div>
  );
}

/**
 * Volumen de consumo del cliente mes a mes (contado + crédito, menos lo
 * devuelto). Los datos se calculan en el momento desde las ventas y créditos.
 */
export function ConsumoCliente({ codCli }: { codCli: number | string }) {
  const [meses, setMeses] = useState(12);
  const [datos, setDatos] = useState<Consumo | null>(null);
  const [error, setError] = useState('');
  const [actualizado, setActualizado] = useState<Date | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Consumo>(`/clientes/${codCli}/consumo`, { params: { meses } });
      setDatos(data);
      setError('');
      setActualizado(new Date());
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar el consumo del cliente.'));
    }
  }, [codCli, meses]);

  useEffect(() => {
    void cargar();
    const id = setInterval(() => { if (document.visibilityState === 'visible') void cargar(); }, REFRESCO_MS);
    return () => clearInterval(id);
  }, [cargar]);

  const r = datos?.resumen;
  const sinCompras = !!datos && datos.resumen.total === 0;

  return (
    <div style={S.card}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ ...S.cardTitle, marginBottom: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <i className="ti ti-chart-bar" style={{ color: BRAND.red, fontSize: 15 }} />
          Volumen de consumo
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} role="group" aria-label="Periodo">
          {RANGOS.map((x) => (
            <button
              key={x.valor} type="button" onClick={() => setMeses(x.valor)} aria-pressed={meses === x.valor}
              style={{
                padding: '5px 10px', fontSize: 12, borderRadius: 999, cursor: 'pointer',
                border: `1px solid ${meses === x.valor ? BRAND.black : BRAND.gray200}`,
                background: meses === x.valor ? BRAND.black : BRAND.white,
                color: meses === x.valor ? BRAND.white : BRAND.gray700,
              }}
            >
              {x.texto}
            </button>
          ))}
          <button type="button" onClick={() => void cargar()} title="Actualizar ahora"
            style={{ border: 'none', background: 'none', cursor: 'pointer', color: BRAND.gray600, padding: 4 }}>
            <i className="ti ti-refresh" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && <div style={S.errorBanner} role="alert">{error}</div>}
      {!datos && !error && <p style={{ fontSize: 13, color: BRAND.gray600 }}>Cargando…</p>}

      {r && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
          <Kpi etiqueta="Consumo del periodo" valor={bs(r.total)} sub={`${r.compras} compra(s) · ${r.unidades} unid.`} />
          <Kpi etiqueta="Promedio mensual" valor={bs(r.promedioMensual)} sub={`en ${datos!.meses} mes(es)`} />
          <Kpi etiqueta="Ticket promedio" valor={bs(r.ticketPromedio)} sub="por compra" />
          <Kpi etiqueta="Mejor mes" valor={r.mejorMes ? bs(r.mejorMes.total) : '—'} sub={r.mejorMes?.etiqueta} />
          <Kpi etiqueta="Última compra" valor={fecha(r.ultimaCompra)} sub={r.primeraCompra ? `cliente desde ${fecha(r.primeraCompra)}` : undefined} />
        </div>
      )}

      {datos && !sinCompras && (
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <ComposedChart data={datos.serie} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={BRAND.gray200} vertical={false} />
              <XAxis dataKey="etiqueta" tick={{ fontSize: 11, fill: BRAND.gray600 }} tickLine={false} axisLine={{ stroke: BRAND.gray200 }} />
              <YAxis tickFormatter={bsCorto} tick={{ fontSize: 11, fill: BRAND.gray600 }} tickLine={false} axisLine={false} width={44} />
              <Tooltip
                formatter={(v, nombre) => [bs(Number(v)), String(nombre)]}
                labelFormatter={(l) => `Mes: ${l}`}
                contentStyle={{ fontSize: 12, borderRadius: 8, border: `1px solid ${BRAND.gray200}` }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="contado" name="Contado" stackId="c" fill={BRAND.green} radius={[0, 0, 0, 0]} maxBarSize={36} />
              <Bar dataKey="credito" name="Crédito" stackId="c" fill={BRAND.blue} radius={[4, 4, 0, 0]} maxBarSize={36} />
              <Line type="monotone" dataKey="total" name="Total" stroke={BRAND.red} strokeWidth={2} dot={{ r: 2 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      {sinCompras && (
        <p style={{ fontSize: 13, color: BRAND.gray600, margin: 0 }}>Sin compras en este periodo.</p>
      )}

      <div style={{ fontSize: 11, color: BRAND.gray400, marginTop: 8 }}>
        Contado + crédito, menos devoluciones. Se calcula con los datos actuales y se actualiza cada minuto
        {actualizado ? ` (última: ${actualizado.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })})` : ''}
      </div>
    </div>
  );
}
