import {
  formatSeconds,
  nextUpText,
  prepareSecondsLeft,
  restAlerts,
  restCountdownText,
  restPhase,
  type RestContext,
} from '../rest';

const pressBanca: RestContext = { exerciseName: 'Press banca', nextSet: 3, targetSets: 4 };

describe('formatSeconds', () => {
  it('muestra minutos y segundos, redondeando hacia arriba', () => {
    expect(formatSeconds(95)).toBe('1:35');
    expect(formatSeconds(4.2)).toBe('0:05');
    expect(formatSeconds(-3)).toBe('0:00');
  });
});

describe('prepareSecondsLeft', () => {
  it('es el 20 % del descanso', () => {
    expect(prepareSecondsLeft(120)).toBe(24);
    expect(prepareSecondsLeft(90)).toBe(18);
    expect(prepareSecondsLeft(180)).toBe(36);
  });

  it('no hay aviso de prepararse si el descanso es muy corto', () => {
    expect(prepareSecondsLeft(15)).toBe(3);
    expect(prepareSecondsLeft(10)).toBeNull();
    expect(prepareSecondsLeft(0)).toBeNull();
  });
});

describe('restAlerts', () => {
  it('avisa al 80 % del descanso y al terminar', () => {
    expect(restAlerts(120, pressBanca)).toEqual([
      {
        kind: 'preparate',
        afterSeconds: 96,
        title: 'Prepárate · quedan 24 s',
        body: 'Sigue: Press banca · serie 3 de 4',
      },
      { kind: 'empieza', afterSeconds: 120, title: '¡A entrenar!', body: 'Press banca · serie 3 de 4' },
    ]);
  });

  it('con 3 minutos el aviso llega a los 2:24', () => {
    const [prepare] = restAlerts(180, null);
    expect(prepare).toMatchObject({ kind: 'preparate', afterSeconds: 144, title: 'Prepárate · quedan 36 s' });
  });

  it('con descansos largos muestra los minutos', () => {
    expect(restAlerts(300, null)[0]!.title).toBe('Prepárate · quedan 1:00 min');
  });

  it('con un descanso muy corto solo avisa al terminar', () => {
    expect(restAlerts(10, null).map((a) => a.kind)).toEqual(['empieza']);
  });

  it('sin duración no hay avisos', () => {
    expect(restAlerts(0, null)).toEqual([]);
  });
});

describe('nextUpText', () => {
  it('dice qué serie sigue', () => {
    expect(nextUpText(pressBanca)).toBe('Press banca · serie 3 de 4');
    expect(nextUpText(null)).toBe('Siguiente serie');
  });

  it('si ya completó las series, sigue otro ejercicio', () => {
    expect(nextUpText({ exerciseName: 'Press banca', nextSet: 5, targetSets: 4 })).toBe(
      'Terminaste Press banca: sigue el próximo ejercicio',
    );
  });
});

describe('restPhase', () => {
  it('cambia a "prepárate" en el último 20 %', () => {
    expect(restPhase(100, 120)).toBe('descansando');
    expect(restPhase(24.5, 120)).toBe('descansando');
    expect(restPhase(24, 120)).toBe('preparate');
    expect(restPhase(0.2, 120)).toBe('preparate');
    expect(restPhase(0, 120)).toBe('terminado');
  });

  it('sin aviso de prepararse no hay fase "prepárate"', () => {
    expect(restPhase(1, 10)).toBe('descansando');
  });
});

describe('restCountdownText', () => {
  it('título fijo y lo que sigue', () => {
    expect(restCountdownText(pressBanca)).toEqual({ title: 'Descanso', body: 'Sigue: Press banca · serie 3 de 4' });
  });
});
