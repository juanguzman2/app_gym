import { ComingSoon } from '../../src/components/ComingSoon';

export default function EntrenarScreen() {
  return (
    <ComingSoon
      title="Sesión en curso"
      items={[
        'Peso sugerido, rango de reps, RIR objetivo y nota de técnica por ejercicio',
        'Filas por serie: peso, reps, RIR y dolor 0–10',
        'Lo que hiciste la vez anterior',
        'Temporizador de descanso',
      ]}
    />
  );
}
