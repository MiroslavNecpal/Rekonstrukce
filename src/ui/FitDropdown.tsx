import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dropdown, type DropdownProps } from 'primereact/dropdown';
import { swatch, type Option } from './surfaceOptions';
import { DecorCard } from './DecorCard';

/**
 * Dropdown, ktorého rozbalený zoznam má presne šírku poľa a sedí presne pod ním.
 * Šírka ide do `panelStyle` ešte pred otvorením, takže PrimeReact zoznam zarovná už so správnou
 * šírkou (žiadne dodatočné prepisovanie štýlu po otvorení → nebliká a neposúva sa).
 * Pole sa sleduje cez ResizeObserver; ak ho React vymení za nový uzol, sledovanie sa presunie.
 *
 * Výber povrchu (položky kreslené cez `swatch`) má pod sebou vždy kartu dekoru: náhľad, kód
 * a odkazy na výrobcu – takže ju má každý výber dekoru, farby či dlaždice v aplikácii.
 */
export function FitDropdown(props: DropdownProps) {
  const ref = useRef<Dropdown>(null);
  const [width, setWidth] = useState<number | null>(null);
  const watched = useRef<{ el: HTMLElement; ro: ResizeObserver } | null>(null);

  const measure = (el: HTMLElement) => {
    const w = Math.round(el.getBoundingClientRect().width);
    if (w > 0) setWidth((prev) => (prev === w ? prev : w));
  };

  // po každom vykreslení: sleduj aktuálny uzol poľa
  useLayoutEffect(() => {
    const el = ref.current?.getElement();
    if (!el || watched.current?.el === el) return;
    watched.current?.ro.disconnect();
    const ro = new ResizeObserver(() => measure(el));
    ro.observe(el);
    watched.current = { el, ro };
    measure(el);
  });
  useEffect(() => () => watched.current?.ro.disconnect(), []);

  const fit = width ? { width, minWidth: width, maxWidth: width } : undefined;
  return (
    <span
      style={{ display: 'contents' }}
      // tesne pred otvorením ešte raz zmeraj (napr. po zmene rozloženia bez zmeny veľkosti uzla)
      onPointerDownCapture={() => {
        const el = ref.current?.getElement();
        if (el) measure(el);
      }}
    >
      <Dropdown {...props} ref={ref} panelStyle={{ ...fit, ...props.panelStyle }} />
      {props.itemTemplate === swatch && <DecorCard option={(props.options as Option[] | undefined)?.find((o) => o.value === props.value)} />}
    </span>
  );
}
