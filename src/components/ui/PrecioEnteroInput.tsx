import { BRAND } from './tokens';

interface Props {
  valor: number;
  minimo: number;
  onChange: (n: number) => void;
  ariaLabel: string;
  disabled?: boolean;
  width?: number;
}

/**
 * Campo de precio en Bs, solo enteros. Si el precio queda por debajo del
 * mínimo (precio Mayor) se marca en rojo y se avisa. En Nueva venta eso pide
 * la firma de un Administrador; en las demás pantallas bloquea el registro.
 */
export function PrecioEnteroInput({ valor, minimo, onChange, ariaLabel, disabled, width = 90 }: Props) {
  const bajo = minimo > 0 && valor < minimo;
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <input
        type="number"
        inputMode="numeric"
        min={minimo || 0}
        step={1}
        value={valor}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={bajo}
        onKeyDown={(e) => { if (['.', ',', 'e', 'E', '-', '+'].includes(e.key)) e.preventDefault(); }}
        onChange={(e) => onChange(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
        style={{
          width, textAlign: 'right', fontWeight: 600, fontSize: 13,
          border: `1px solid ${bajo ? BRAND.red : BRAND.gray200}`,
          background: bajo ? '#fff0f0' : BRAND.white,
          borderRadius: 4, padding: '3px 6px', fontFamily: 'inherit',
        }}
      />
      {bajo && (
        <span style={{ fontSize: 10, color: BRAND.red, fontWeight: 600, marginTop: 2 }}>
          mín. Bs {minimo}
        </span>
      )}
    </div>
  );
}
