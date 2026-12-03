import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import css from './MainLayout.module.css';

interface MainLayoutProps {
  children: ReactNode;
}

// Por encima de este ancho la navegación es fija y NO existe drawer.
// El botón del menú del Topbar se oculta en este rango.
const ANCHO_ESCRITORIO = '(min-width: 1200px)';

// Un solo layout para todas las pantallas (las pantallas abiertas viven dentro de <main>).
// El estado del drawer vive aquí para que Topbar (disparador) y Sidebar (panel) compartan
// el mismo estado sin tocar el router ni el mecanismo PantallasVivas de App.tsx.
export function MainLayout({ children }: MainLayoutProps) {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const hamburguesaRef = useRef<HTMLButtonElement | null>(null);
  const logoRef = useRef<HTMLButtonElement | null>(null);

  // El foco vuelve al disparador VISIBLE: en el rail de tablet el botón del
  // Topbar está oculto, así que el disparador es el ícono de la empresa.
  const devolverFoco = useCallback(() => {
    const hamburguesa = hamburguesaRef.current;
    const visible = hamburguesa && hamburguesa.getClientRects().length > 0;
    if (visible) hamburguesa.focus();
    else logoRef.current?.focus();
  }, []);

  // Cerrar el drawer devuelve el foco al botón que lo abrió (el foco nunca "se pierde")
  const cerrarMenu = useCallback(() => {
    setMenuAbierto(false);
    devolverFoco();
  }, [devolverFoco]);

  const alternarMenu = useCallback(() => setMenuAbierto((abierto) => !abierto), []);

  // En escritorio no hay drawer: si la ventana crece, se limpia el estado abierto
  // para que al volver a tablet no reaparezca un menú desplegado.
  useEffect(() => {
    const mq = window.matchMedia(ANCHO_ESCRITORIO);
    const alCambiar = () => { if (mq.matches) setMenuAbierto(false); };
    alCambiar();
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, []);

  // Escape cierra el drawer (solo mientras esté abierto)
  useEffect(() => {
    if (!menuAbierto) return;
    const alTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') cerrarMenu();
    };
    document.addEventListener('keydown', alTeclar);
    return () => document.removeEventListener('keydown', alTeclar);
  }, [menuAbierto, cerrarMenu]);

  return (
    <div className={css.shell}>
      <Sidebar
        abierto={menuAbierto}
        onCerrar={cerrarMenu}
        onAlternar={alternarMenu}
        logoRef={logoRef}
      />
      {menuAbierto && (
        <button
          type="button"
          className={css.backdrop}
          onClick={cerrarMenu}
          aria-label="Cerrar menú de navegación"
        />
      )}
      <div className={css.content}>
        <Topbar
          menuAbierto={menuAbierto}
          onAlternarMenu={alternarMenu}
          hamburguesaRef={hamburguesaRef}
        />
        <main className={css.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
