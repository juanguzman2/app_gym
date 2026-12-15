import { ComingSoon } from '../../src/components/ComingSoon';

export default function ProgramaScreen() {
  return (
    <ComingSoon
      title="Programa"
      items={[
        'Los 4 bloques en una línea de tiempo con la semana actual resaltada',
        'Ajustes del upper/lower de cada bloque',
        'Editor de las plantillas de Upper y Lower',
        'Editor de la rotación A–D',
      ]}
    />
  );
}
