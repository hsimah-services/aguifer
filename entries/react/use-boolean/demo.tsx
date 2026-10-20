import { memo, useRef, useState } from "react";
import { useBoolean } from "./typescript/useBoolean.ts";

/** Interactive example for the UI only; not part of the snippet. */
const ToggleButton = memo(function ToggleButton({ onToggle }: { onToggle: () => void }) {
  const renderCount = useRef(0);
  renderCount.current += 1;
  return (
    <button type="button" className="button" onClick={onToggle}>
      Toggle (memoized child, rendered {renderCount.current}×)
    </button>
  );
});

export default function UseBooleanDemo() {
  const [isOpen, { toggle, setTrue, setFalse }] = useBoolean(false);
  const [unrelatedCounter, setUnrelatedCounter] = useState(0);

  return (
    <div>
      <p>
        <strong>isOpen:</strong> <code>{String(isOpen)}</code>
      </p>
      <p className="demo-row">
        <ToggleButton onToggle={toggle} />
        <button type="button" className="button" onClick={setTrue}>setTrue</button>
        <button type="button" className="button" onClick={setFalse}>setFalse</button>
      </p>
      <p className="demo-row">
        <button type="button" className="button" onClick={() => setUnrelatedCounter((count) => count + 1)}>
          Re-render the parent ({unrelatedCounter})
        </button>
      </p>
      <p className="muted small">
        The memoized child's render count stays at 1 however often you toggle or re-render the parent, because
        <code> toggle</code> keeps its identity. An unstable callback would bump it every time.
      </p>
    </div>
  );
}
