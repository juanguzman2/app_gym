import { Banner, Body, Card, Muted, Screen } from '../../src/components/ui';
import { formatDisplayDate, todayInBogota } from '../../src/domain/dates';
import { nextMeasurementDate } from '../../src/domain/measurements';

export default function CuerpoScreen() {
  const next = nextMeasurementDate(todayInBogota());
  return (
    <Screen>
      <Card title="Próxima medición">
        <Body bold>{next ? `Sábado ${formatDisplayDate(next)}` : 'No hay más mediciones programadas'}</Body>
        <Muted>En ayunas, antes de entrenar. Cinta en el punto más ancho, brazo relajado colgando.</Muted>
      </Card>
      <Banner tone="info">
        En construcción: registro de peso y medidas, gráficas con las marcas de cada bloque e
        importación desde la báscula.
      </Banner>
    </Screen>
  );
}
