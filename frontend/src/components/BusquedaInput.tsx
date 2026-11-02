import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Input } from './ui';

export function BusquedaInput({ value, onBuscar, ...props }: Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: string; onBuscar: (valor: string) => void;
}) {
  const [texto, setTexto] = useState(value);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const buscar = useRef(onBuscar);
  useEffect(() => { buscar.current = onBuscar; }, [onBuscar]);
  useEffect(() => {
    setTexto(value);
    clearTimeout(temporizador.current);
  }, [value]);
  useEffect(() => () => clearTimeout(temporizador.current), []);

  return <Input {...props} value={texto} maxLength={120} onChange={(e) => {
    const nuevo = e.target.value;
    setTexto(nuevo);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => buscar.current(nuevo), 300);
  }} />;
}
