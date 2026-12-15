import { ComingSoon } from '../../src/components/ComingSoon';

export default function ProgresoScreen() {
  return (
    <ComingSoon
      title="Progreso"
      items={[
        'Por ejercicio: peso × reps de la serie 1 en el tiempo',
        'Por músculo: series semanales hechas vs. objetivo',
      ]}
    />
  );
}
