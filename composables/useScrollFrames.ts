import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Secuencia de imágenes en un canvas controlada por el scroll.
 * Carga progresiva: primero solo el frame inicial; el resto espera a que la
 * página termine de cargar y llega de grueso a fino (1 de cada 8, de 4, de 2…),
 * así el scroll funciona enseguida y se afina solo. En móvil se queda en la
 * mitad de los frames, y con ahorro de datos o movimiento reducido, en el primero.
 */
export function useScrollFrames(opts: {
  startFrame: number;
  endFrame: number;
  framePath: (n: string, mobile: boolean) => string;
  videoWidth: number;
  videoHeight: number;
  scrollContainer: Ref<HTMLElement | null>;
}) {
  const { startFrame, endFrame, framePath, videoWidth, videoHeight, scrollContainer } = opts;
  const canvasRef = ref<HTMLCanvasElement | null>(null);
  const isReady = ref(false);

  const frameCount = endFrame - startFrame + 1;
  const images: (HTMLImageElement | undefined)[] = [];
  const playhead = { frame: 0 };
  const PARALLEL = 6;
  let mobile = false;
  let currentIdx = -1;
  let disposed = false;
  let tween: gsap.core.Tween | undefined;

  // Frame cargado más cercano al pedido
  function nearest(idx: number) {
    for (let d = 0; d < frameCount; d++) {
      if (images[idx - d]) return idx - d;
      if (images[idx + d]) return idx + d;
    }
    return -1;
  }

  function draw() {
    const idx = nearest(Math.round(playhead.frame));
    const ctx = canvasRef.value?.getContext("2d");
    if (!ctx || idx < 0 || idx === currentIdx) return;
    ctx.clearRect(0, 0, videoWidth, videoHeight);
    ctx.drawImage(images[idx]!, 0, 0, videoWidth, videoHeight);
    currentIdx = idx;
  }

  async function load(idx: number) {
    if (images[idx]) return;
    const img = new Image();
    img.src = framePath(String(startFrame + idx).padStart(4, "0"), mobile);
    try {
      await img.decode(); // decodifica fuera del hilo principal
    } catch {
      return; // un frame que falla se reemplaza por el más cercano
    }
    if (disposed) return;
    images[idx] = img;
    draw();
  }

  async function loadRest(finest: number) {
    const queue: number[] = [];
    const seen = new Set([0]);
    for (let step = 8; step >= finest; step /= 2)
      for (let i = 0; i < frameCount; i += step)
        if (!seen.has(i)) {
          seen.add(i);
          queue.push(i);
        }
    const worker = async () => {
      while (queue.length && !disposed) await load(queue.shift()!);
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  }

  async function init() {
    mobile = window.matchMedia("(max-width: 767px)").matches;
    await load(0);
    if (disposed) return;
    isReady.value = true;

    const saveData = (navigator as any).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);
    tween = gsap.to(playhead, {
      frame: frameCount - 1,
      ease: "none",
      scrollTrigger: {
        trigger: scrollContainer.value,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
      },
      onUpdate: draw,
    });

    const start = () => !disposed && loadRest(mobile ? 2 : 1);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
  }

  onUnmounted(() => {
    disposed = true;
    tween?.scrollTrigger?.kill();
    tween?.kill();
  });

  return { canvasRef, isReady, init };
}
