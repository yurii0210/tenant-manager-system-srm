import { useEffect, useState } from 'react';

export function Pill({ tone = 'mute', children }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

// Two-step delete: the first click asks "Sure?", the second performs the action.
export function ConfirmButton({ label, confirmLabel, onConfirm, className = 'btn sm danger' }) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return undefined;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}

export function Empty({ title, text, children }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children && <div className="row-actions">{children}</div>}
    </div>
  );
}
