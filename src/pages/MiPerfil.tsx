import { useEffect, useState } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle, badgeStyle } from '../components/ui/tokens';
import { mensajeError } from '../utils/errores';
import { ATAJOS } from '../utils/atajos';
import { useAuth } from '../context/AuthContext';

interface Perfil {
  codUsu: string;
  nombre: string | null;
  apellido: string | null;
  alias: string | null;
  email: string | null;
  telefono: string | null;
  celular: string | null;
  cargo: string | null;
  sucursal: string | null;
  codSuc: string | null;
  roles: string[];
  almacenesACargo: { codSuc: string; nombre: string }[];
}

/** Mi perfil: mis datos, cambiar mi contraseña y los atajos de teclado. */
export function MiPerfil() {
  const { usuario } = useAuth();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [error, setError] = useState('');
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [verClaves, setVerClaves] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [msgClave, setMsgClave] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    api.get<Perfil>('/perfil')
      .then(({ data }) => { if (vivo) setPerfil(data); })
      .catch((e) => { if (vivo) setError(mensajeError(e, 'No se pudo cargar tu información.')); });
    return () => { vivo = false; };
  }, []);

  const cambiar = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsgClave(null);
    if (nueva.length < 3) { setMsgClave({ ok: false, texto: 'La contraseña nueva debe tener al menos 3 caracteres.' }); return; }
    if (nueva !== repetir) { setMsgClave({ ok: false, texto: 'La contraseña nueva y su repetición no coinciden.' }); return; }
    if (nueva === actual) { setMsgClave({ ok: false, texto: 'La contraseña nueva debe ser distinta de la actual.' }); return; }
    setGuardando(true);
    try {
      await api.put('/perfil/contrasena', { actual, nueva });
      setActual(''); setNueva(''); setRepetir('');
      setMsgClave({ ok: true, texto: 'Contraseña actualizada. Úsala la próxima vez que inicies sesión.' });
    } catch (err) {
      setMsgClave({ ok: false, texto: mensajeError(err, 'No se pudo cambiar la contraseña.') });
      setActual('');
    } finally {
      setGuardando(false);
    }
  };

  const esAdmin = usuario?.roles?.includes('Administrador') ?? false;
  const filas: [string, string | null][] = perfil ? [
    ['Nombre', [perfil.nombre, perfil.apellido].filter(Boolean).join(' ') || null],
    ['Usuario (alias)', perfil.alias],
    ['Código', perfil.codUsu],
    ['Cargo', perfil.cargo],
    ['Sucursal', perfil.sucursal ? `${perfil.sucursal} (${perfil.codSuc})` : null],
    ['Correo', perfil.email],
    ['Teléfono', perfil.telefono],
    ['Celular', perfil.celular],
  ] : [];

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.black }}>Mi perfil</div>
        <div style={{ color: BRAND.gray600, fontSize: 14, marginTop: 4 }}>Tu información en el sistema y el cambio de tu contraseña.</div>
      </div>

      {error && <div style={{ ...S.errorBanner, marginBottom: 12 }} role="alert">{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div style={S.card}>
          <div style={{ ...S.cardTitle, marginBottom: 10 }}>Mi información</div>
          {!perfil && !error && <div style={{ color: BRAND.gray600, fontSize: 13 }}>Cargando…</div>}
          {perfil && (
            <>
              <table style={{ ...S.table, fontSize: 13 }}>
                <tbody>
                  {filas.map(([k, v]) => (
                    <tr key={k}>
                      <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, width: 130, fontSize: 12 }}>{k}</td>
                      <td style={S.td}>{v ?? <span style={{ color: BRAND.gray400 }}>—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, color: BRAND.gray600, fontWeight: 600, marginBottom: 6 }}>Roles</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {perfil.roles.length
                    ? perfil.roles.map((r) => <span key={r} style={badgeStyle('gray')}>{r}</span>)
                    : <span style={{ fontSize: 13, color: BRAND.gray600 }}>Sin roles asignados</span>}
                </div>
              </div>
              {perfil.almacenesACargo.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, color: BRAND.gray600, fontWeight: 600, marginBottom: 6 }}>Almacenes a tu cargo</div>
                  <div style={{ fontSize: 13 }}>{perfil.almacenesACargo.map((a) => `${a.nombre} (${a.codSuc})`).join(', ')}</div>
                </div>
              )}
              <div style={{ marginTop: 12, fontSize: 12, color: BRAND.gray600 }}>
                Para corregir tus datos o tus roles, pídeselo al Administrador.
              </div>
            </>
          )}
        </div>

        <div style={S.card}>
          <div style={{ ...S.cardTitle, marginBottom: 10 }}>Cambiar contraseña</div>
          <form onSubmit={(e) => void cambiar(e)} autoComplete="off">
            <div style={S.formGroup}>
              <label htmlFor="pf-actual" style={S.label}>Contraseña actual</label>
              <input id="pf-actual" type={verClaves ? 'text' : 'password'} style={S.input} value={actual}
                autoComplete="current-password" onChange={(e) => setActual(e.target.value)} disabled={guardando} />
            </div>
            <div style={S.formGroup}>
              <label htmlFor="pf-nueva" style={S.label}>Contraseña nueva</label>
              <input id="pf-nueva" type={verClaves ? 'text' : 'password'} style={S.input} value={nueva}
                autoComplete="new-password" maxLength={100} onChange={(e) => setNueva(e.target.value)} disabled={guardando} />
            </div>
            <div style={S.formGroup}>
              <label htmlFor="pf-repetir" style={S.label}>Repite la contraseña nueva</label>
              <input id="pf-repetir" type={verClaves ? 'text' : 'password'} style={S.input} value={repetir}
                autoComplete="new-password" maxLength={100} onChange={(e) => setRepetir(e.target.value)} disabled={guardando} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: BRAND.gray600, marginBottom: 12 }}>
              <input type="checkbox" checked={verClaves} onChange={(e) => setVerClaves(e.target.checked)} /> Mostrar contraseñas
            </label>
            {msgClave && (
              <div role={msgClave.ok ? 'status' : 'alert'} style={msgClave.ok
                ? { background: '#f3fbf6', border: '1px solid #b7e1c4', color: '#1a7a40', borderRadius: 6, padding: '8px 12px', fontSize: 13, marginBottom: 12 }
                : { ...S.errorBanner, marginBottom: 12 }}>
                {msgClave.texto}
              </div>
            )}
            <button type="submit" style={btnStyle('primary')} disabled={guardando || !actual || !nueva || !repetir}>
              <i className="ti ti-key" aria-hidden="true" /> {guardando ? 'Guardando…' : 'Cambiar contraseña'}
            </button>
          </form>
        </div>
      </div>

      <div style={{ ...S.card, marginTop: 16 }}>
        <div style={{ ...S.cardTitle, marginBottom: 10 }}>Atajos de teclado</div>
        <table style={{ ...S.table, fontSize: 13 }}>
          <tbody>
            {ATAJOS.filter((a) => !a.soloAdmin || esAdmin).map((a) => (
              <tr key={a.teclas}>
                <td style={{ ...S.td, width: 150 }}>
                  {a.teclas.split('+').map((t, i) => (
                    <span key={t}>
                      {i > 0 && ' + '}
                      <kbd style={{ border: `1px solid ${BRAND.gray200}`, borderBottomWidth: 2, borderRadius: 4, padding: '1px 6px', fontFamily: 'inherit', fontSize: 12, background: BRAND.gray50 }}>{t}</kbd>
                    </span>
                  ))}
                </td>
                <td style={S.td}>{a.descripcion}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
