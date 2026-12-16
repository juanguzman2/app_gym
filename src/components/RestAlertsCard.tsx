import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';

import { canShowRestCountdownInStatusBar } from '../../modules/rest-timer-notification';
import { prepareSecondsLeft } from '../domain/rest';
import { restAlarmPermission, scheduleRestAlarm } from '../notifications/restAlarm';
import { Body, Button, Card, Muted, Row } from './ui';

/** Duración del descanso de prueba: alcanza para bloquear el celular y ver los dos avisos. */
const TEST_SECONDS = 15;
const TEST_PREPARE_AT = TEST_SECONDS - (prepareSecondsLeft(TEST_SECONDS) ?? 0);

/** Ajustes: estado de los avisos del descanso y un botón para probarlos. */
export function RestAlertsCard() {
  const [permission, setPermission] = useState<boolean | null>(null);
  const [statusBar, setStatusBar] = useState<boolean | null>(null);

  const refresh = useCallback(() => {
    restAlarmPermission()
      .then(setPermission)
      .catch(() => setPermission(null));
    setStatusBar(canShowRestCountdownInStatusBar());
  }, []);

  useEffect(() => {
    refresh();
    // Al volver de los ajustes del celular.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const test = async () => {
    const status = await scheduleRestAlarm({
      endsAt: Date.now() + TEST_SECONDS * 1000,
      totalSeconds: TEST_SECONDS,
      context: null,
    });
    refresh();
    if (status === 'sin_permiso') {
      Alert.alert('Sin permiso', 'Activa las notificaciones de Gym en los ajustes del celular.');
    } else {
      Alert.alert('Prueba en marcha', `Bloquea el celular: a los ${TEST_PREPARE_AT} s suena «prepárate» y a los ${TEST_SECONDS} s la alarma.`);
    }
  };

  return (
    <Card title="Avisos del descanso">
      <Muted>
        Al guardar una serie empieza el descanso: la cuenta regresiva se ve en las notificaciones, suena «prepárate»
        cuando queda el 20 % y una alarma al terminar. Suenan con el volumen de la alarma, aunque el celular esté en
        vibrar.
      </Muted>
      <Row>
        <Body>Notificaciones</Body>
        <Muted>{permission === null ? '—' : permission ? 'activadas' : 'desactivadas'}</Muted>
      </Row>
      {statusBar !== null ? (
        <Row>
          <Body>Cronómetro junto a la hora</Body>
          <Muted>{statusBar ? 'sí' : 'no (Android 16 o activar «notificaciones en vivo»)'}</Muted>
        </Row>
      ) : null}
      <Row wrap>
        <Button label={`Probar avisos (${TEST_SECONDS} s)`} variant="primary" onPress={() => void test()} />
        <Button label="Ajustes de notificaciones" onPress={() => void Linking.openSettings()} />
      </Row>
    </Card>
  );
}
