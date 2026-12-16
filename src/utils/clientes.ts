/** 'NINGUNO', '0' y '.' son los valores vacíos que guarda el sistema legacy en CLIENTE. */
export const textoCliente = (v: string | null | undefined) => {
  const t = (v ?? '').trim();
  return t === '' || t === '0' || t === '.' || t.toUpperCase() === 'NINGUNO' ? '' : t;
};
