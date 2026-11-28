import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SugerenciasChat } from './SugerenciasChat';

describe('SugerenciasChat', () => {
  it('elige una sugerencia al hacer clic', async () => {
    const onElegir = vi.fn();
    render(
      <SugerenciasChat
        sugerencias={['¿Cómo creo una solicitud?', 'Estados del proceso']}
        onElegir={onElegir}
      />,
    );

    expect(screen.getByLabelText('Preguntas sugeridas')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Estados del proceso' }));
    expect(onElegir).toHaveBeenCalledWith('Estados del proceso');
  });

  it('deshabilita los chips mientras se envía', async () => {
    const onElegir = vi.fn();
    render(
      <SugerenciasChat
        sugerencias={['¿Qué documentos subo?']}
        onElegir={onElegir}
        disabled
      />,
    );

    const chip = screen.getByRole('button', { name: '¿Qué documentos subo?' });
    expect(chip).toBeDisabled();
    await userEvent.click(chip);
    expect(onElegir).not.toHaveBeenCalled();
  });

  it('no renderiza nada sin sugerencias', () => {
    const { container } = render(<SugerenciasChat sugerencias={[]} onElegir={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
