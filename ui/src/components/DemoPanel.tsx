import { Component, lazy, Suspense, useMemo, type ComponentType, type ReactNode } from "react";

const demoModules = import.meta.glob<{ default: ComponentType }>("../../../entries/*/*/demo.tsx");

class DemoErrorBoundary extends Component<{ children: ReactNode }, { message?: string }> {
  state: { message?: string } = {};
  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) };
  }
  render() {
    return this.state.message === undefined ? this.props.children : <p className="case-detail">The demo crashed: {this.state.message}</p>;
  }
}

export function DemoPanel({ demoPath }: { demoPath: string }) {
  const loadDemo = demoModules[`../../../entries/${demoPath}`];
  // Stable component identity per demo; lazy() inside render would remount the demo on every render.
  const Demo = useMemo(() => (loadDemo === undefined ? undefined : lazy(loadDemo)), [loadDemo]);
  if (Demo === undefined) {
    return <p className="empty">No demo module found for {demoPath}.</p>;
  }
  return (
    <div className="demo">
      <DemoErrorBoundary>
        <Suspense fallback={<p className="muted">Loading demo…</p>}>
          <Demo />
        </Suspense>
      </DemoErrorBoundary>
    </div>
  );
}
