"""Genera los sonidos de los avisos del descanso (WAV mono, 16 bits).

    python3 scripts/generar-sonidos.py

- assets/sounds/descanso_preparate.wav: tres tonos que suben, dos veces (~1,6 s).
- assets/sounds/descanso_alarma.wav: alarma de reloj, bip-bip-bip-bip x4 (~3,7 s).

Si cambias un sonido, sube la versión del canal en src/notifications/restAlarm.ts:
Android no deja cambiar el sonido de un canal ya creado.
"""
import math
import struct
import wave
from pathlib import Path

RATE = 22050
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'sounds'


def tone(freq, seconds, harmonics=(1.0,), fade=0.005):
    n = int(RATE * seconds)
    f = int(RATE * fade)
    out = []
    for i in range(n):
        t = i / RATE
        v = sum(a * math.sin(2 * math.pi * freq * (2 * k + 1) * t) for k, a in enumerate(harmonics))
        env = min(1.0, i / f, (n - 1 - i) / f) if f else 1.0
        out.append(v * env)
    return out


def silence(seconds):
    return [0.0] * int(RATE * seconds)


def write(name, samples):
    peak = max(abs(s) for s in samples) or 1.0
    with wave.open(str(OUT / name), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(s / peak * 0.9 * 32767)) for s in samples))


def preparate():
    soft = (1.0, 0.15)
    once = tone(784, 0.12, soft) + silence(0.07) + tone(988, 0.12, soft) + silence(0.07) + tone(1175, 0.28, soft)
    return once + silence(0.3) + once


def alarma():
    harsh = (1.0, 1 / 3, 1 / 5)  # casi cuadrada: se oye con ruido de gimnasio
    burst = []
    for _ in range(4):
        burst += tone(1000, 0.08, harsh) + silence(0.06)
    return (burst + silence(0.35)) * 4


OUT.mkdir(parents=True, exist_ok=True)
write('descanso_preparate.wav', preparate())
write('descanso_alarma.wav', alarma())
print('ok')
