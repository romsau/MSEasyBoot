type GesturesProps = { gestures: readonly (readonly [action: string, detail: string])[] };

export function Gestures({ gestures }: GesturesProps) {
  return (
    <ol className="gestures">
      {gestures.map(([action, detail], position) => (
        <li key={action}>
          <span className="gradient-text numeric">{position + 1}</span>
          <span className="text-stack">
            <span>{action}</span>
            <small>{detail}</small>
          </span>
        </li>
      ))}
    </ol>
  );
}
