import { useEffect, useState } from 'react';
import api from '../api/axios';
import { BRAND, S } from '../components/ui/tokens';
import { mensajeError } from '../utils/errores';

interface AlmacenConfig {
  codSuc: string;
  nomSuc: string;
  kardex: boolean;
  traspasoInterno: boolean;
  traspasoExterno: boolean;
}

type Marca = 'kardex' | 'traspasoInterno' | 'traspasoExterno';

const COLUMNAS: { marca: Marca; titulo: string; ayuda: string }[] = [
  { marca: 'kardex', titulo: 'Kardex', ayuda: 'Se puede ver su kardex' },
  { marca: 'traspasoInterno', titulo: 'Traspaso interno', ayuda: 'Mismo lugar: firman el que entrega y el que lleva' },
  { marca: 'traspasoExterno', titulo: 'Traspaso externo', ayuda: 'Llega de otra ubicación: firma solo el encargado de destino' },
];

/**
 * Administración → Almacenes: qué almacenes de la empresa se usan para kardex,
 * traspaso interno y traspaso externo. Para un traspaso, los DOS almacenes
 * deben tener marcada la modalidad; los combos solo muestran los marcados.
 */
export function ConfigAlmacenes() {
  const [almacenes, setAlmacenes] = useState<AlmacenConfig[]>([]);
  const [tablaDisponible, setTablaDisponible] = useState(true);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    api.get<{ tablaDisponible: boolean; almacenes: AlmacenConfig[] }>('/almacenes/config')
      .then(({ data }) => { setAlmacenes(data.almacenes); setTablaDisponible(data.tablaDisponible); })
      .catch((e) => setError(mensajeError(e, 'No se pudo cargar la configuración de almacenes.')))
      .finally(() => setCargando(false));
  }, []);

  const cambiar = async (a: AlmacenConfig, marca: Marca, valor: boolean) => {
    const nuevo = { ...a, [marca]: valor };
    setGuardando(`${a.codSuc}-${marca}`);
    setError('');
    setAviso('');
    try {
      await api.put(`/almacenes/config/${a.codSuc}`, {
        kardex: nuevo.kardex,
        traspaso_interno: nuevo.traspasoInterno,
        traspaso_externo: nuevo.traspasoExterno,
      });
      setAlmacenes((lista) => lista.map((x) => (x.codSuc === a.codSuc ? nuevo : x)));
      const col = COLUMNAS.find((c) => c.marca === marca)!;
      setAviso(`${a.nomSuc}: ${col.titulo.toLowerCase()} ${valor ? 'activado' : 'desactivado'}.`);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo guardar el cambio.'));
    } finally {
      setGuardando(null);
    }
  };

  const total = (m: Marca) => almacenes.filter((a) => a[m]).length;

  return (
    <div>
      <header style={S.pageHeader}>
        <div>
          <h1 style={S.pageTitle}>Almacenes</h1>
          <p style={S.pageSubtitle}>
            Elige qué almacenes de la empresa se usan para kardex y para cada tipo de traspaso.
            Un almacén puede tener los dos tipos de traspaso.
          </p>
        </div>
      </header>

      {!tablaDisponible && (
        <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.amber}`, background: BRAND.amberSubtle, fontSize: 13 }}>
          Falta ejecutar el bloque 14 de <code>sql/siam_scripts.sql</code>. Mientras tanto se usa la lista anterior y no se pueden guardar cambios.
        </div>
      )}
      {error && <div style={S.errorBanner} role="alert">{error}</div>}
      {aviso && <div style={S.successBanner} role="status">{aviso}</div>}

      <section style={S.card}>
        <p style={{ fontSize: 12, color: BRAND.gray600, margin: '0 0 12px' }}>
          Para registrar un traspaso, el almacén de origen y el de destino deben tener marcada esa modalidad.
          Los cambios se guardan al marcar o desmarcar.
        </p>
        {cargando ? (
          <p style={{ color: BRAND.gray600, fontSize: 13 }}>Cargando almacenes…</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Almacén</th>
                  {COLUMNAS.map((c) => (
                    <th key={c.marca} style={{ ...S.th, textAlign: 'center' }} title={c.ayuda}>
                      {c.titulo}
                      <div style={{ fontSize: 10, fontWeight: 500, textTransform: 'none', letterSpacing: 0, color: BRAND.gray600 }}>
                        {total(c.marca)} de {almacenes.length}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {almacenes.map((a) => (
                  <tr key={a.codSuc}>
                    <td style={S.td}>
                      <div style={{ fontWeight: 600 }}>{a.nomSuc}</div>
                      <div style={{ fontSize: 11, color: BRAND.gray600, fontFamily: 'monospace' }}>{a.codSuc}</div>
                    </td>
                    {COLUMNAS.map((c) => {
                      const id = `${a.codSuc}-${c.marca}`;
                      return (
                        <td key={c.marca} style={{ ...S.td, textAlign: 'center' }}>
                          <input
                            id={id}
                            type="checkbox"
                            checked={a[c.marca]}
                            disabled={!tablaDisponible || guardando !== null}
                            onChange={(e) => void cambiar(a, c.marca, e.target.checked)}
                            aria-label={`${c.titulo} en ${a.nomSuc}`}
                            style={{ width: 18, height: 18, cursor: 'pointer', accentColor: BRAND.red }}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
