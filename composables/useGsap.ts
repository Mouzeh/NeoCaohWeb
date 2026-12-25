import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/**
 * Registra animaciones GSAP ligadas al ciclo de vida del componente.
 * `setup` recibe un gsap.matchMedia acotado a `scope`; todo lo creado
 * dentro se revierte automáticamente al desmontar.
 */
export function useGsap(
  setup: (mm: gsap.MatchMedia) => void,
  scope?: Ref<HTMLElement | null>,
) {
  let mm: gsap.MatchMedia | undefined;

  onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(scope?.value ?? undefined);
    setup(mm);
  });

  onBeforeUnmount(() => mm?.revert());
}

/**
 * Aparición al entrar en pantalla. Cada elemento se dispara por su propia
 * posición y al terminar se limpian los estilos, para que el hover por CSS
 * (translate, scale…) siga funcionando. Llamar dentro de `mm.add(MOTION_OK, …)`.
 */
export function revealOnScroll(
  targets: gsap.DOMTarget,
  { y = 40, stagger = 0.07, start = "top 90%" } = {},
) {
  const els = gsap.utils.toArray<HTMLElement>(targets);
  if (!els.length) return;
  gsap.set(els, { autoAlpha: 0, y, transition: "none" });
  ScrollTrigger.batch(els, {
    start,
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        duration: 0.7,
        ease: "power3.out",
        stagger,
        overwrite: true,
        clearProps: "transform,opacity,visibility,transition",
      }),
  });
}

/** Animación en bucle que solo corre mientras `trigger` está en pantalla. */
export function playInView(anim: gsap.core.Animation, trigger: gsap.DOMTarget) {
  anim.paused(true);
  // paused() y no play(): play() cambiaría el sentido de una marquesina invertida
  const sync = (self: ScrollTrigger) => void anim.paused(!self.isActive);
  ScrollTrigger.create({
    trigger: trigger as Element,
    start: "top bottom",
    end: "bottom top",
    onToggle: sync,
    onRefresh: sync,
  });
}
