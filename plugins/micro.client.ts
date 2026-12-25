import gsap from "gsap";

/**
 * Microinteracciones de toda la web con un solo juego de listeners delegados
 * (sirven también para lo que se pinta después, sin registrar nada por botón):
 *  - Botones (.btn-* y [data-magnetic]): siguen un poco al cursor y se hunden al pulsar.
 *  - Tarjetas .spot: luz suave que sigue al cursor (el dibujo está en main.css).
 * Solo se mueve `transform`; con "reducir movimiento" no se activa nada.
 */
const BUTTONS =
  ".btn-base, .btn-primary, .btn-gold, .btn-dark, .btn-indigo, .btn-outline, .btn-outline-dark, [data-magnetic]";
const PULL = 0.18; // cuánto acompaña el botón al cursor
const LIMIT = 7; // px máximos

type Magnet = { x: gsap.QuickToFunc; y: gsap.QuickToFunc; icons: Element[] };

export default defineNuxtPlugin((nuxtApp) => {
  gsap.config({ nullTargetWarn: false }); // hay páginas sin todos los elementos de la entrada común
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const closest = (e: Event, sel: string) =>
    e.target instanceof Element ? e.target.closest<HTMLElement>(sel) : null;
  const enabled = (el: HTMLElement | null) => (el && !el.matches(":disabled") ? el : null);

  // ── Pulsación (ratón y táctil) ──
  let pressed: HTMLElement | null = null;
  const release = () => {
    if (!pressed) return;
    gsap.to(pressed, { scale: 1, duration: 0.45, ease: "back.out(3)", overwrite: "auto" });
    pressed = null;
  };
  document.addEventListener(
    "pointerdown",
    (e) => {
      pressed = enabled(closest(e, BUTTONS));
      if (pressed) gsap.to(pressed, { scale: 0.95, duration: 0.12, ease: "power2.out", overwrite: "auto" });
    },
    { passive: true },
  );
  window.addEventListener("pointerup", release, { passive: true });
  window.addEventListener("pointercancel", release, { passive: true });

  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  // ── Imán + luz (solo con ratón) ──
  const magnets = new WeakMap<HTMLElement, Magnet>();
  let button: HTMLElement | null = null;
  let center = { x: 0, y: 0 };
  let spot: HTMLElement | null = null;

  function magnetOf(el: HTMLElement) {
    let m = magnets.get(el);
    if (!m) {
      m = {
        x: gsap.quickTo(el, "x", { duration: 0.4, ease: "power3.out" }),
        y: gsap.quickTo(el, "y", { duration: 0.4, ease: "power3.out" }),
        icons: [...el.querySelectorAll(":scope > svg")],
      };
      magnets.set(el, m);
    }
    return m;
  }

  function leaveButton() {
    if (!button) return;
    const m = magnetOf(button);
    m.x(0);
    m.y(0);
    if (m.icons.length) gsap.to(m.icons, { x: 0, scale: 1, duration: 0.35, ease: "power3.out", overwrite: true });
    button = null;
  }

  document.addEventListener(
    "pointerover",
    (e) => {
      if (e.pointerType !== "mouse") return;
      spot = closest(e, ".spot");
      const next = enabled(closest(e, BUTTONS));
      if (next === button) return;
      leaveButton();
      if (!next) return;
      button = next;
      const r = next.getBoundingClientRect();
      center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const { icons } = magnetOf(next);
      if (icons.length) gsap.to(icons, { x: 3, scale: 1.12, duration: 0.35, ease: "back.out(2.5)", overwrite: true });
    },
    { passive: true },
  );

  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      if (button) {
        const clamp = gsap.utils.clamp(-LIMIT, LIMIT);
        const m = magnetOf(button);
        m.x(clamp((e.clientX - center.x) * PULL));
        m.y(clamp((e.clientY - center.y) * PULL) - 2);
      }
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--sx", `${e.clientX - r.left}px`);
        spot.style.setProperty("--sy", `${e.clientY - r.top}px`);
      }
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", leaveButton);

  // Al cambiar de página los elementos desaparecen: soltar referencias
  nuxtApp.hook("page:finish", () => {
    if (button && !button.isConnected) button = null;
    if (spot && !spot.isConnected) spot = null;
  });
});
