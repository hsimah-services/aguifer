import { useRef, type KeyboardEvent } from "react";

export type TabDefinition<TId extends string> = { id: TId; label: string };

type TabsProps<TId extends string> = {
  label: string;
  tabs: readonly TabDefinition<TId>[];
  activeTab: TId;
  onChange: (tabId: TId) => void;
};

/** Accessible tablist: roving tabindex, arrow keys, Home/End. Panels are rendered by the caller. */
export function Tabs<TId extends string>({ label, tabs, activeTab, onChange }: TabsProps<TId>) {
  const buttonRefs = useRef(new Map<TId, HTMLButtonElement>());

  function moveTo(tabId: TId) {
    onChange(tabId);
    buttonRefs.current.get(tabId)?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const lastIndex = tabs.length - 1;
    const targetIndex = { ArrowRight: index === lastIndex ? 0 : index + 1, ArrowLeft: index === 0 ? lastIndex : index - 1, Home: 0, End: lastIndex }[event.key];
    const target = targetIndex === undefined ? undefined : tabs[targetIndex];
    if (target !== undefined) {
      event.preventDefault();
      moveTo(target.id);
    }
  }

  return (
    <div role="tablist" aria-label={label} className="tabs">
      {tabs.map((tab, index) => (
        <button
          key={tab.id}
          ref={(element) => {
            if (element) buttonRefs.current.set(tab.id, element);
          }}
          role="tab"
          id={`tab-${tab.id}`}
          aria-selected={tab.id === activeTab}
          aria-controls={`panel-${tab.id}`}
          tabIndex={tab.id === activeTab ? 0 : -1}
          className="tab"
          onClick={() => onChange(tab.id)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
