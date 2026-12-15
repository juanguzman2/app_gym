import { Card, Muted, Screen } from './ui';

/** Pantalla provisional mientras se construye según el orden del CLAUDE.md. */
export function ComingSoon({ title, items }: { title: string; items: string[] }) {
  return (
    <Screen>
      <Card title={title}>
        <Muted>En construcción. Aquí va a estar:</Muted>
        {items.map((item) => (
          <Muted key={item}>• {item}</Muted>
        ))}
      </Card>
    </Screen>
  );
}
