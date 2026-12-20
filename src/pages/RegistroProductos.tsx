import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle } from '../components/ui/tokens';
import { mensajeError } from '../utils/errores';
import type { CatalogosProducto, Producto } from '../types';
import { ProductoForm } from '../components/productos/ProductoForm';
import {
  PRODUCTO_VACIO,
  payloadNuevoProducto,
  validarProducto,
  type ProductoFormValues,
} from '../components/productos/productoFormUtils';

/**
 * Registro de productos nuevos (Administrador y rol "Registro de Productos").
 * El producto queda sin stock: el stock entra después por Importaciones o
 * traspasos. Editar productos existentes sigue siendo del Administrador.
 */
export function RegistroProductos() {
  const [catalogos, setCatalogos] = useState<CatalogosProducto | null>(null);
  const [valores, setValores] = useState<ProductoFormValues>(PRODUCTO_VACIO);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [registrados, setRegistrados] = useState<Producto[]>([]);
  // Mientras no se edite a mano, el código de producto copia al de fábrica
  const codProManual = useRef(false);

  useEffect(() => {
    api.get<CatalogosProducto>('/productos/catalogos')
      .then(({ data }) => setCatalogos(data))
      .catch((e: unknown) => setError(mensajeError(e, 'No se pudieron cargar las marcas, tipos y modelos.')));
  }, []);

  const cambiar = (nuevos: ProductoFormValues) => {
    setValores(
      !codProManual.current && nuevos.codFab !== valores.codFab
        ? { ...nuevos, codPro: nuevos.codFab }
        : nuevos,
    );
  };

  const limpiar = () => {
    setValores(PRODUCTO_VACIO);
    codProManual.current = false;
    setError('');
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    const problema = validarProducto(valores, true);
    if (problema) { setError(problema); return; }

    setError('');
    setGuardando(true);
    try {
      const { data } = await api.post<{ producto: Producto }>('/productos', payloadNuevoProducto(valores));
      setRegistrados((lista) => [data.producto, ...lista].slice(0, 10));
      limpiar();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(mensajeError(e, 'No se pudo registrar el producto.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={S.pageTitle}>Registro de productos</h1>
        <div style={{ color: BRAND.gray600, fontSize: 14, marginTop: 4 }}>
          Registra productos nuevos con su código de fábrica, marca, modelo, tipo y precios. Quedan sin stock:
          el stock entra por Importaciones o traspasos.
        </div>
      </div>

      {registrados.length > 0 && (
        <div style={{ ...S.card, borderLeft: '4px solid #1a7a40', background: '#e6f9ee' }} role="status">
          <div style={{ fontWeight: 700, color: '#1a7a40', marginBottom: 6 }}>
            ✓ Producto registrado: {registrados[0].codFab} — {registrados[0].descPro}
          </div>
          {registrados.length > 1 && (
            <div style={{ fontSize: 12, color: BRAND.gray600 }}>
              Registrados en esta sesión: {registrados.map((p) => p.codFab).join(', ')}
            </div>
          )}
        </div>
      )}

      <div style={S.card}>
        {error && <div style={S.errorBanner} role="alert">{error}</div>}
        {!catalogos ? (
          !error && <p style={{ fontSize: 13, color: BRAND.gray600 }}>Cargando…</p>
        ) : (
          <form onSubmit={guardar} autoComplete="off">
            <ProductoForm
              valores={valores}
              onChange={cambiar}
              catalogos={catalogos}
              disabled={guardando}
              onCodProEditado={() => { codProManual.current = true; }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" style={btnStyle('ghost')} onClick={limpiar} disabled={guardando}>Limpiar</button>
              <button type="submit" style={btnStyle('primary')} disabled={guardando}>
                <i className="ti ti-device-floppy" aria-hidden="true" />
                {guardando ? 'Guardando…' : 'Registrar producto'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
