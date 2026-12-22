// The loading animation: a glowing core with two counter-rotating rings and five small lights orbiting it at
// different speeds. Pure CSS (transform and opacity only, so it stays smooth even on a busy computer); it stops
// moving for people who asked their system for reduced motion.
const LIGHTS = [{ r: 62, s: 2.4 }, { r: 50, s: 3.1 }, { r: 72, s: 3.8 }, { r: 44, s: 2.8 }, { r: 66, s: 4.4 }] as const;

export function OrbitLoader({ label }: { label?: string }) {
  return (
    <div className="orbit-wrap" aria-hidden={label ? undefined : true}>
      <div className="orbit">
        <i className="orbit-glow" />
        <i className="orbit-ring" />
        <i className="orbit-ring orbit-ring-2" />
        <i className="orbit-core" />
        {LIGHTS.map((l, i) => <b key={i} className="orbit-light" style={{ "--r": `${l.r}px`, "--s": `${l.s}s`, "--d": `${-i * 0.7}s` } as React.CSSProperties} />)}
      </div>
      {label ? <p className="orbit-label">{label}</p> : null}
    </div>
  );
}
