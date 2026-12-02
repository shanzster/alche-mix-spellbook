import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
// Type-only import (erased at build — never touches `window` during SSR).
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Camera, Loader2, ScanLine, Sparkles, X, AlertTriangle, FlaskConical } from "lucide-react";
import { BohrModel3D } from "./BohrModel3D";
import { cardBySymbol, combine } from "../lib/cards";
import { forgedFromMix, formulaDisplay, type ForgedCard } from "../lib/forged";

/**
 * Image-trigger AR scanner (multi-card).
 *
 * Opens the camera and watches for the AlcheMix element trigger cards
 * (public/image-trigger/image-trigger-<element>.png, compiled together into
 * public/targets.mind). When a card is found, that element's 3D model
 * (public/3d-models/<element>/scene.gltf) rises out of it.
 *
 * MindAR (WebGL + camera) and GLTFLoader are dynamically imported inside start()
 * so nothing touches `window`/`document` during SSR.
 *
 * IMPORTANT: anchor index = position in AR_ELEMENTS = the order the trigger
 * images are passed to `npm run compile:ar`. Keep all three in sync.
 */

const MIND_SRC = "/targets.mind";

// Tuning knobs for how each model sits on its card.
const MODEL_SIZE = 3.0; // longest dimension, in MindAR units (card width = 1) — ~3× the card, deliberately towering
const SPIN_SPEED = 0.012; // radians/frame turntable spin
// A forging takes exactly two cards. Only the first MAX_CARDS cards found get a
// 3D model (each is ~15 MB of textures — three at once stutters/crashes phones);
// any extra card is tracked but drawn as nothing, and a modal asks the student
// to take it away. MindAR must still SEE the extra card to warn about it, hence
// it tracks one more than the cap.
const MAX_CARDS = 2;
// Models load ON DEMAND — the first time a card goes active — and are disposed
// (GPU memory freed) this long after the card leaves the frame. Long enough
// that tracking flicker / a quick re-aim never re-parses; short enough that a
// student flipping through the whole deck never holds more than a few models.
const UNLOAD_AFTER_MS = 10_000;

export interface ARElement {
  key: string; // folder name under public/3d-models/, all lower case
  symbol: string;
  name: string;
  number: number;
  mass: string;
  category: string;
  facts: string[];
  /** The physical card's AR trigger artwork — doubles as the Grimoire card front. */
  image?: string;
  /** Explicit single-model path; defaults to `/3d-models/<key>/scene.gltf`. */
  model?: string;
  /**
   * Two-stage reveal: the `crystal` model rises first; tapping it cross-dissolves
   * it into the `humanoid`. Overrides `model` when present.
   */
  reveal?: { crystal: string; humanoid: string };
}

/** Anchor index = position here = compile order of the trigger images. */
export const AR_ELEMENTS: ARElement[] = [
  {
    key: "alchemix",
    symbol: "Ax",
    name: "Alchemix",
    number: 118,
    mass: "294.21",
    category: "Mythic Metalloid",
    facts: [
      "State: Crystalline solid",
      "Origin: The Grand Grimoire",
      "Glows faintly under moonlight",
    ],
    image: "/image-trigger/image-trigger-alchemix.png",
  },
  {
    key: "helium",
    symbol: "He",
    name: "Helium",
    number: 2,
    mass: "4.003",
    category: "Noble Gas",
    facts: [
      "State: Colorless, odorless gas",
      "Second-lightest element of all",
      "Lighter than air — balloons float",
    ],
    image: "/image-trigger/image-trigger-helium.png",
    reveal: {
      crystal: "/3d-models/helium/helium-crystal.glb",
      humanoid: "/3d-models/helium/helium-humanoid.glb",
    },
  },
  {
    key: "hydrogen",
    symbol: "H",
    name: "Hydrogen",
    number: 1,
    mass: "1.008",
    category: "Reactive Nonmetal",
    facts: [
      "State: Colorless, odorless gas",
      "Lightest and most abundant element",
      "Burns in air to form water (H₂O)",
    ],
    image: "/image-trigger/image-trigger-hydrogen.png",
    reveal: {
      crystal: "/3d-models/hydrogen/hydrogen-crystal.glb",
      humanoid: "/3d-models/hydrogen/hydrogen-humanoid.glb",
    },
  },
  // ── Added 2026-12-02 (Li, B, O). Nitrogen has card art but no model yet.
  {
    key: "lithium",
    symbol: "Li",
    name: "Lithium",
    number: 3,
    mass: "6.94",
    category: "Alkali Metal",
    facts: [
      "State: Soft, silvery metal",
      "Lightest metal — floats on oil",
      "Powers rechargeable batteries",
    ],
    image: "/image-trigger/image-trigger-lithium.png",
    reveal: {
      crystal: "/3d-models/lithium/lithium-crystal.glb",
      humanoid: "/3d-models/lithium/lithium-humanoid.glb",
    },
  },
  {
    key: "boron",
    symbol: "B",
    name: "Boron",
    number: 5,
    mass: "10.81",
    category: "Metalloid",
    facts: [
      "State: Hard, brittle solid",
      "Found in borax and boric acid",
      "Toughens glass — heat-proof labware",
    ],
    image: "/image-trigger/image-trigger-boron.png",
    reveal: {
      crystal: "/3d-models/boron/boron-crystal.glb",
      humanoid: "/3d-models/boron/boron-humanoid.glb",
    },
  },
  {
    key: "oxygen",
    symbol: "O",
    name: "Oxygen",
    number: 8,
    mass: "15.999",
    category: "Reactive Nonmetal",
    facts: [
      "State: Colorless, odorless gas",
      "About 21% of the air we breathe",
      "Every flame needs it to burn",
    ],
    image: "/image-trigger/image-trigger-oxygen.png",
    reveal: {
      crystal: "/3d-models/oxygen/oxygen-crystal.glb",
      humanoid: "/3d-models/oxygen/oxygen-humanoid.glb",
    },
  },
];

/** The element's single/base model, when it doesn't use a two-stage reveal. */
const baseModelSrc = (el: ARElement) => el.model ?? `/3d-models/${el.key}/scene.gltf`;

/**
 * Seats a loaded GLTF scene so its base rests dead-centre on the card and its
 * natural "up" (+Y) points out of the card (+Z). Returns a self-contained
 * holder the caller drops into the spinner. Because each holder seats itself
 * (lifts by half its OWN height), models of different heights — e.g. a short
 * crystal and a taller humanoid sharing one anchor — both rest on the card.
 */
function seatModel(model: THREE.Object3D): THREE.Group {
  const holder = new THREE.Group();
  holder.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  model.position.sub(center); // geometric centre → holder origin
  const scale = MODEL_SIZE / (Math.max(size.x, size.y, size.z) || 1);
  holder.scale.setScalar(scale);
  holder.rotation.x = Math.PI / 2; // model up (+Y) → out of the card (+Z)
  holder.position.z = (size.y * scale) / 2; // lift so the base rests on the card
  return holder;
}

/**
 * Free everything a loaded model holds on the GPU: geometries, materials and
 * every texture hanging off those materials (base colour, normal, metal/rough —
 * each of ours is 2048², ~16 MB decoded). Call AFTER removing it from the scene.
 */
function disposeObject(obj: THREE.Object3D) {
  obj.traverse((n) => {
    const mesh = n as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      Object.values(m as unknown as Record<string, unknown>).forEach((v) => {
        if (v instanceof THREE.Texture) v.dispose();
      });
      m.dispose();
    });
  });
}

/** Fade an entire model (all meshes) to an opacity, toggling transparency. */
function setModelOpacity(obj: THREE.Object3D, o: number) {
  obj.traverse((n) => {
    const mesh = n as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      const mat = m as THREE.Material & { opacity: number };
      mat.transparent = o < 0.99;
      mat.opacity = o;
      mat.depthWrite = o >= 0.99;
    });
  });
}

// Builds the floating info card as a canvas-textured plane that lives in AR
// space (anchored to the card, billboarded toward the camera). Client-only —
// only ever called at runtime from start().
function makeInfoPanel(el: ARElement): THREE.Mesh {
  const W = 512;
  const H = 660;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const round = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  ctx.fillStyle = "rgba(12,18,28,0.93)";
  round(8, 8, W - 16, H - 16, 28);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(52,211,153,0.55)";
  ctx.stroke();

  const pad = 44;
  ctx.textBaseline = "top";

  ctx.fillStyle = "#67e8c3";
  ctx.font = "bold 150px system-ui, sans-serif";
  ctx.fillText(el.symbol, pad, 40);

  ctx.textAlign = "right";
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "bold 40px system-ui, sans-serif";
  ctx.fillText(String(el.number), W - pad, 52);
  ctx.fillStyle = "rgba(232,220,192,0.7)";
  ctx.font = "500 26px system-ui, sans-serif";
  ctx.fillText(el.mass, W - pad, 102);
  ctx.textAlign = "left";

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 54px system-ui, sans-serif";
  ctx.fillText(el.name, pad, 210);

  ctx.fillStyle = "#d4b25a";
  ctx.font = "500 30px system-ui, sans-serif";
  ctx.fillText(el.category, pad, 278);

  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, 340);
  ctx.lineTo(W - pad, 340);
  ctx.stroke();

  ctx.font = "400 28px system-ui, sans-serif";
  el.facts.forEach((f, i) => {
    const y = 372 + i * 54;
    ctx.fillStyle = "#34d399";
    ctx.fillText("•", pad, y);
    ctx.fillStyle = "rgba(232,220,192,0.9)";
    ctx.fillText(f, pad + 30, y);
  });

  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.font = "italic 22px system-ui, sans-serif";
  ctx.fillText("tap to close", pad, H - 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const w = 0.72;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, w * (H / W)),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthTest: false, // always readable, never hidden behind the model
    }),
  );
  mesh.renderOrder = 999;
  mesh.visible = false;
  return mesh;
}

// Synthesized "summon" chime (rising C-major arpeggio) — no audio asset needed.
// The camera's Start click already counts as the user gesture browsers require.
function playChime() {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.05);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 2200);
  } catch {
    /* sound is a garnish — never block the summon */
  }
}

type Status = "idle" | "starting" | "scanning" | "found" | "error";

// The forged card the mythic ceremony reveals. Any pair involving the mythic
// "Ax" card (not a real element) keeps this hardcoded sample reveal; pairs of
// REAL element cards go through the chemistry combiner instead (see startMix).
const MIX_FORGED_ID = "3rd_card";
const MIX_FORGED_IMAGE = "/other_cards/3rd_card.png";
// Shown when a pair refuses to bond (e.g. a noble gas): spins in, then flips to
// explain why the mixture is inert.
const INERT_CARD_IMAGE = "/image-trigger/inert-card.png";

// What the ceremony resolved to — decided when the button is pressed, shown
// when the swirl ends.
type MixOutcome =
  | { kind: "mythic" } // the hardcoded sample card (pairs involving "Ax")
  | { kind: "forged"; card: ForgedCard } // a real compound from combine()
  | { kind: "refused"; reason: string }; // chemically impossible — teach why

/** Why a visible target that ISN'T a combinable element card refuses to mix. */
function refusalFor(el: ARElement): string {
  if (/noble gas/i.test(el.category)) {
    return `${el.name}'s shell is already full — it bonds with nothing.`;
  }
  return `${el.name} doesn't take part in ordinary bonding — it refuses the cauldron.`;
}

export function CrystalAR({
  onFound,
  onMix,
}: {
  onFound?: (elementKey: string) => void;
  /**
   * Fires once the mix reveals a new card, so the host can register it.
   * `formula` is set when the card is a real forged compound (id `mix:<formula>`),
   * so the host can also record the compound itself.
   */
  onMix?: (forgedId: string, formula?: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mindarRef = useRef<any>(null);
  const cleanupRef = useRef<null | (() => void)>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [foundName, setFoundName] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState("");
  // How many element cards are on screen at once — the "Alche-mix them?" button
  // only appears when two or more are visible together.
  const [visibleCount, setVisibleCount] = useState(0);
  // More than MAX_CARDS cards in frame → the "only two cards" modal. It clears
  // itself as soon as a card is taken away; "Dismiss" hides it for this episode.
  const [tooMany, setTooMany] = useState(false);
  const [tooManyDismissed, setTooManyDismissed] = useState(false);
  // Names of active cards whose model is still downloading/parsing — drives the
  // "Summoning X…" pill so an on-demand load reads as ceremony, not lag.
  const [loadingNames, setLoadingNames] = useState<string[]>([]);
  // The mix ceremony: idle → swirling (Bohr atom) → revealed (new card pops up)
  // or refused (the mixture chemically refuses — a teaching moment).
  const [mixPhase, setMixPhase] = useState<"idle" | "swirling" | "revealed" | "refused">("idle");
  const [mixOutcome, setMixOutcome] = useState<MixOutcome>({ kind: "mythic" });
  // The inert reveal shows the card face first; tapping flips it to the reason.
  const [inertFlipped, setInertFlipped] = useState(false);
  const mixTimerRef = useRef<number | null>(null);
  // Symbols of the targets currently on screen — read when the mix starts.
  const visibleSymbolsRef = useRef<Set<string>>(new Set());

  const stop = async () => {
    const mindar = mindarRef.current;
    if (!mindar) return;
    try {
      cleanupRef.current?.(); // remove listeners first so exitFullscreen doesn't loop
      cleanupRef.current = null;
      mindar.renderer.setAnimationLoop(null);
      mindar.stop();
      // Belt-and-suspenders: strip any MindAR-injected overlay (scanning laser /
      // loading spinner) so it can't linger on the page after we stop.
      containerRef.current?.querySelectorAll(".mindar-ui-overlay").forEach((el) => el.remove());
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    } catch {
      /* ignore */
    }
    mindarRef.current = null;
    setInfoOpen(false);
    setFullscreen(false);
    setStatus("idle");
    resetMix();
    setVisibleCount(0);
    visibleSymbolsRef.current.clear();
    setTooMany(false);
    setTooManyDismissed(false);
    setLoadingNames([]);
  };

  // ── Alche-mix ceremony ──────────────────────────────────────────────────────
  // Decide the outcome from the two visible cards, run the swirl for a beat,
  // then reveal it. Three outcomes:
  //   • mythic  — the pair involves the "Ax" card (not a real element): the
  //               original hardcoded sample reveal, unchanged.
  //   • forged  — both symbols are real element cards and combine() succeeds:
  //               the real compound's data card.
  //   • refused — the chemistry says no (noble gas, two metals, …): a shorter
  //               swirl, then a teaching panel with the reason.
  const startMix = () => {
    if (mixPhase !== "idle") return;

    const symbols = [...visibleSymbolsRef.current];
    let outcome: MixOutcome = { kind: "mythic" };
    if (!symbols.includes("Ax") && symbols.length >= 2) {
      const [a, b] = [cardBySymbol(symbols[0]), cardBySymbol(symbols[1])];
      if (a && b) {
        const mix = combine(a, b);
        const card = forgedFromMix(mix);
        outcome = card
          ? { kind: "forged", card }
          : { kind: "refused", reason: mix.reason ?? "No compound forms from this pair." };
      } else {
        // A visible target that isn't a combinable element card (e.g. Helium).
        const stubborn = AR_ELEMENTS.find(
          (e) => symbols.includes(e.symbol) && !cardBySymbol(e.symbol),
        );
        outcome = {
          kind: "refused",
          reason: stubborn ? refusalFor(stubborn) : "These cards refuse to combine.",
        };
      }
    }

    setMixOutcome(outcome);
    setMixPhase("swirling");
    playChime();
    if (mixTimerRef.current) window.clearTimeout(mixTimerRef.current);
    mixTimerRef.current = window.setTimeout(
      () => {
        mixTimerRef.current = null;
        if (outcome.kind === "refused") {
          setMixPhase("refused"); // nothing to register — the lesson IS the reveal
          return;
        }
        setMixPhase("revealed");
        if (outcome.kind === "forged") {
          // Register the compound card AND the formula to the Grimoire.
          onMix?.(outcome.card.id, outcome.card.formula);
        } else {
          onMix?.(MIX_FORGED_ID); // register the new card to the Grimoire
        }
      },
      outcome.kind === "refused" ? 1500 : 2600,
    ); // a refusal fizzles sooner
  };
  const resetMix = () => {
    if (mixTimerRef.current) {
      window.clearTimeout(mixTimerRef.current);
      mixTimerRef.current = null;
    }
    setMixPhase("idle");
    setInertFlipped(false);
  };

  const start = async () => {
    const container = containerRef.current;
    if (!container || mindarRef.current) return;
    setStatus("starting");
    setError("");
    try {
      // MindAR swallows camera errors (it only console.logs them), so pre-flight
      // the camera ourselves to surface a real, actionable message.
      if (!window.isSecureContext) {
        throw new Error(
          "Camera needs a secure page. Open the app at http://localhost (not a LAN IP), or over HTTPS.",
        );
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("This browser can't access the camera here.");
      }
      const probe = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      probe.getTracks().forEach((t) => t.stop()); // release; MindAR reacquires

      // Go immersive BEFORE MindAR measures the container, so the feed fills the
      // whole screen. CSS `fixed inset-0` is the reliable part; native
      // requestFullscreen (best-effort) additionally hides the browser chrome.
      setFullscreen(true);
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      try {
        await container.requestFullscreen?.();
      } catch {
        /* CSS fullscreen still applies */
      }

      const [{ MindARThree }, { GLTFLoader }] = await Promise.all([
        import("mind-ar/dist/mindar-image-three.prod.js"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
      ]);

      const mindar = new MindARThree({
        container,
        imageTargetSrc: MIND_SRC,
        // Track two cards at once (MindAR defaults to 1) so two element models
        // can appear together — which is what unlocks the "Alche-mix" button —
        // plus ONE more so a third card can be detected and refused (see
        // MAX_CARDS / applyCap). Never AR_ELEMENTS.length: every tracked target
        // costs CPU every frame.
        maxTrack: MAX_CARDS + 1,
        // Disable MindAR's own scanning-laser + loading overlays — we render our
        // own status UI, and MindAR's overlay otherwise lingers on the page
        // after the session stops.
        uiScanning: "no",
        uiLoading: "no",
        // Anti-jitter. MindAR smooths pose with a One-Euro filter; its defaults
        // (minCF 0.0001, beta 1000) barely smooth, so the model visibly shakes.
        // A low minCF + near-zero beta heavily damps jitter on a mostly-still
        // card. Trade-off: a touch of lag when the card moves fast — raise beta
        // toward 1 if the model feels like it "drags" behind the card.
        filterMinCF: 0.0001,
        filterBeta: 0.01,
      });
      mindarRef.current = mindar;
      const { renderer, scene, camera } = mindar;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      // Lighting that flatters metallic-roughness textures.
      scene.add(new THREE.HemisphereLight(0xffffff, 0x223355, 1.3));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(1, 2, 3);
      scene.add(key);

      // ── Summon-moment particle burst ─────────────────────────────────────
      // Sparks fly out of a card the instant its model is first found.
      const bursts: { points: THREE.Points; velocities: THREE.Vector3[]; age: number }[] = [];
      const spawnBurst = (group: THREE.Group, color: number, count: number) => {
        const pos = new Float32Array(count * 3);
        const velocities: THREE.Vector3[] = [];
        for (let i = 0; i < count; i++) {
          pos[i * 3] = (Math.random() - 0.5) * 0.15;
          pos[i * 3 + 1] = (Math.random() - 0.5) * 0.15;
          pos[i * 3 + 2] = Math.random() * 0.1;
          const dir = new THREE.Vector3(
            Math.random() - 0.5,
            Math.random() - 0.5,
            0.4 + Math.random() * 0.8, // biased upward, out of the card
          ).normalize();
          velocities.push(dir.multiplyScalar(0.5 + Math.random() * 0.9));
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const points = new THREE.Points(
          geo,
          new THREE.PointsMaterial({
            color,
            size: 0.028,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        group.add(points);
        bursts.push({ points, velocities, age: 0 });
      };
      const BURST_DT = 1 / 60;
      const BURST_LIFE = 1.4; // seconds
      const updateBursts = () => {
        for (let bi = bursts.length - 1; bi >= 0; bi--) {
          const b = bursts[bi];
          b.age += BURST_DT;
          const attr = b.points.geometry.getAttribute("position") as THREE.BufferAttribute;
          for (let i = 0; i < b.velocities.length; i++) {
            const v = b.velocities[i];
            attr.setXYZ(
              i,
              attr.getX(i) + v.x * BURST_DT,
              attr.getY(i) + v.y * BURST_DT,
              attr.getZ(i) + v.z * BURST_DT,
            );
            v.multiplyScalar(0.965); // air drag
            v.z -= 0.5 * BURST_DT; // gentle gravity back toward the card
          }
          attr.needsUpdate = true;
          const mat = b.points.material as THREE.PointsMaterial;
          mat.opacity = Math.max(0, 1 - b.age / BURST_LIFE);
          if (b.age > BURST_LIFE) {
            b.points.parent?.remove(b.points);
            b.points.geometry.dispose();
            mat.dispose();
            bursts.splice(bi, 1);
          }
        }
      };

      // ── One anchor per element card ──────────────────────────────────────
      interface Tracked {
        el: ARElement;
        group: THREE.Group; // the MindAR anchor group (bursts live here)
        spinner: THREE.Group;
        model: THREE.Object3D | null; // the currently-tappable model
        infoPanel: THREE.Mesh | null;
        summoned: boolean; // first-find latch (per scan session)
        // Two-stage reveal (crystal → humanoid). Holders are the seated wrappers
        // so we can show/hide them; `humanoid` is the scene we raycast against
        // once revealed. The dissolve itself runs in the animation loop.
        crystalHolder: THREE.Group | null;
        humanoidHolder: THREE.Group | null;
        humanoid: THREE.Object3D | null;
        revealing: boolean; // dissolve in progress
        revealT: number; // 0..1 dissolve progress
        done: boolean; // humanoid fully shown
        // Skeletal animation (rigged GLBs): one mixer per model that ships clips,
        // ticked every frame in the render loop.
        mixers: THREE.AnimationMixer[];
        // On-demand lifecycle. `gen` bumps on every load/unload so a stale
        // loader callback (card lost, then unloaded, mid-download) is ignored.
        load: "idle" | "loading" | "ready";
        gen: number;
        unloadTimer: number | null;
        ensureLoaded: () => void;
        unload: () => void;
      }
      const REVEAL_DUR = 0.8; // seconds for the crystal → humanoid cross-dissolve
      const loader = new GLTFLoader();
      // Anchor indices currently in frame, in the order they were found. The
      // first MAX_CARDS are "active" (drawn, mixable); the rest are refused.
      const inFrame: number[] = [];
      // First-find ceremony: sparks, chime, and the Grimoire claim. Runs when a
      // card becomes ACTIVE (not merely detected), so a refused third card isn't
      // claimed until it actually gets its model.
      const summon = (t: Tracked) => {
        if (t.summoned) return;
        t.summoned = true;
        spawnBurst(t.group, 0xffd873, 130); // gold sparks
        spawnBurst(t.group, 0x34d399, 70); // emerald sparks
        playChime();
        onFound?.(t.el.key);
        // Two-stage elements wait for a TAP to transform (see onPointerDown).
      };
      // Re-derive who gets drawn from `inFrame`. Called on every found/lost.
      const applyCap = () => {
        inFrame.forEach((idx, pos) => {
          const t = tracked[idx];
          const active = pos < MAX_CARDS;
          t.spinner.visible = active;
          if (active) {
            if (t.unloadTimer) {
              window.clearTimeout(t.unloadTimer);
              t.unloadTimer = null;
            }
            t.ensureLoaded(); // no-op once loaded
            visibleSymbolsRef.current.add(t.el.symbol);
            summon(t);
          } else {
            visibleSymbolsRef.current.delete(t.el.symbol);
            if (t.infoPanel?.visible) {
              t.infoPanel.visible = false;
              setInfoOpen(false);
            }
          }
        });
        setVisibleCount(Math.min(inFrame.length, MAX_CARDS));
        const over = inFrame.length > MAX_CARDS;
        setTooMany(over);
        if (!over) setTooManyDismissed(false);
      };
      const tracked: Tracked[] = AR_ELEMENTS.map((el, i) => {
        const anchor = mindar.addAnchor(i);
        const spinner = new THREE.Group(); // turntable wrapper (spins the model)
        anchor.group.add(spinner);
        const t: Tracked = {
          el,
          group: anchor.group,
          spinner,
          model: null,
          infoPanel: null,
          summoned: false,
          crystalHolder: null,
          humanoidHolder: null,
          humanoid: null,
          revealing: false,
          revealT: 0,
          done: false,
          mixers: [],
          load: "idle",
          gen: 0,
          unloadTimer: null,
          ensureLoaded: () => {},
          unload: () => {}, // assigned below
        };

        // The floating info card is added to the anchor (not the spinner) so it
        // doesn't turntable-spin; it billboards toward the camera. Added once,
        // when the first model seats (its seated height positions the panel).
        const addInfoPanel = (seatedHeight: number) => {
          if (t.infoPanel) return;
          const infoPanel = makeInfoPanel(el);
          infoPanel.position.set(0.6, 0, seatedHeight * 0.9);
          anchor.group.add(infoPanel);
          t.infoPanel = infoPanel;
        };
        // Surface WHICH file failed and WHY — a 404 vs a decode error need
        // different fixes (the humanoid loads right after the crystal, so the
        // failing file isn't necessarily the model you can see).
        const errFor = (path: string) => (err: unknown) => {
          const detail =
            err instanceof Error
              ? err.message
              : ((err as { message?: string })?.message ?? String(err));
          console.error(`[CrystalAR] model load failed: ${path}`, err);
          setError(`Could not load ${path}${detail ? ` — ${detail}` : ""}`);
          setStatus("error");
        };
        // Rigged GLBs ship skeletal clips; spin up a mixer and loop them all.
        const playClips = (model: THREE.Object3D, clips?: THREE.AnimationClip[]) => {
          if (!clips?.length) return;
          const mixer = new THREE.AnimationMixer(model);
          clips.forEach((clip) => mixer.clipAction(clip).play());
          t.mixers.push(mixer);
        };

        // ── On-demand loading ────────────────────────────────────────────
        // Nothing is parsed or uploaded to the GPU until this card goes ACTIVE
        // (applyCap). The bytes are usually already in the HTTP / service-worker
        // cache thanks to prefetchModels() below, so the wait is parse + upload
        // (well under a second per model on a recent phone); on a cold cache the
        // "Summoning…" pill covers the download.
        const stillWanted = (gen: number) => mindarRef.current === mindar && t.gen === gen;
        t.ensureLoaded = () => {
          if (t.load !== "idle") return;
          t.load = "loading";
          const gen = ++t.gen;
          setLoadingNames((n) => (n.includes(el.name) ? n : [...n, el.name]));
          const shown = () => {
            t.load = "ready";
            setLoadingNames((n) => n.filter((x) => x !== el.name));
          };
          const failed = (path: string) => (err: unknown) => {
            if (!stillWanted(gen)) return;
            t.load = "idle"; // let the next find retry
            setLoadingNames((n) => n.filter((x) => x !== el.name));
            errFor(path)(err);
          };
          const reveal = el.reveal; // captured: TS can't narrow `el.reveal` inside the callbacks
          if (reveal) {
            // Stage one: the crystal — shown as soon as it lands.
            loader.load(
              reveal.crystal,
              (gltf: GLTF) => {
                if (!stillWanted(gen)) {
                  disposeObject(gltf.scene);
                  return;
                }
                const holder = seatModel(gltf.scene);
                t.spinner.add(holder);
                t.crystalHolder = holder;
                t.model = gltf.scene;
                playClips(gltf.scene, gltf.animations);
                addInfoPanel(holder.position.z * 2); // position.z === height / 2
                shown();
                // Stage two: the humanoid, fetched right after so it's ready by the
                // time the student taps. Staged hidden until the dissolve begins.
                loader.load(
                  reveal.humanoid,
                  (gltf2: GLTF) => {
                    if (!stillWanted(gen)) {
                      disposeObject(gltf2.scene);
                      return;
                    }
                    const h = seatModel(gltf2.scene);
                    h.visible = false;
                    setModelOpacity(gltf2.scene, 0);
                    t.spinner.add(h);
                    t.humanoidHolder = h;
                    t.humanoid = gltf2.scene;
                    playClips(gltf2.scene, gltf2.animations);
                  },
                  undefined,
                  (err) => {
                    if (stillWanted(gen)) errFor(reveal.humanoid)(err);
                  },
                );
              },
              undefined,
              failed(reveal.crystal),
            );
          } else {
            // Single model (the original behaviour).
            const path = baseModelSrc(el);
            loader.load(
              path,
              (gltf: GLTF) => {
                if (!stillWanted(gen)) {
                  disposeObject(gltf.scene);
                  return;
                }
                const holder = seatModel(gltf.scene);
                t.spinner.add(holder);
                t.model = gltf.scene;
                playClips(gltf.scene, gltf.animations);
                addInfoPanel(holder.position.z * 2);
                shown();
              },
              undefined,
              failed(path),
            );
          }
        };
        // Drop the model(s) and free their GPU memory. The card comes back as
        // a fresh crystal next time (the reveal is a tap away again); the
        // first-find claim (`summoned`) is kept — it's once per session.
        t.unload = () => {
          t.gen++;
          if (t.unloadTimer) {
            window.clearTimeout(t.unloadTimer);
            t.unloadTimer = null;
          }
          [...t.spinner.children].forEach((c) => {
            t.spinner.remove(c);
            disposeObject(c);
          });
          t.mixers.forEach((m) => m.stopAllAction());
          t.mixers = [];
          t.crystalHolder = t.humanoidHolder = t.humanoid = t.model = null;
          t.revealing = false;
          t.revealT = 0;
          t.done = false;
          if (t.infoPanel?.visible) {
            t.infoPanel.visible = false;
            setInfoOpen(false);
          }
          if (t.load === "loading") setLoadingNames((n) => n.filter((x) => x !== el.name));
          t.load = "idle";
        };

        anchor.onTargetFound = () => {
          if (!inFrame.includes(i)) inFrame.push(i);
          applyCap();
          // Name the card only if it actually got a model; a refused third card
          // shouldn't announce itself as "summoned".
          if (inFrame.indexOf(i) < MAX_CARDS) {
            setStatus("found");
            setFoundName(el.name);
          }
        };
        anchor.onTargetLost = () => {
          const at = inFrame.indexOf(i);
          if (at >= 0) inFrame.splice(at, 1);
          applyCap(); // a waiting third card is promoted here, if any
          if (inFrame.length === 0) setStatus("scanning");
          // Free the model if the card stays away (a re-find cancels this).
          if (t.unloadTimer) window.clearTimeout(t.unloadTimer);
          t.unloadTimer = window.setTimeout(() => {
            t.unloadTimer = null;
            if (!inFrame.includes(i)) t.unload();
          }, UNLOAD_AFTER_MS);
        };

        return t;
      });

      // ── Background prefetch ────────────────────────────────────────────
      // Warm the cache while the student is still aiming: crystals first (they
      // show first), then humanoids, ONE AT A TIME so it never competes with
      // the model a student is actually waiting on. Only bytes move — nothing
      // is parsed or uploaded to the GPU until a card is seen (ensureLoaded).
      // Served from /3d-models/, which the service worker also caches, so a
      // return visit skips the network entirely.
      const prefetchAbort = new AbortController();
      void (async () => {
        const urls = [
          ...AR_ELEMENTS.map((e) => e.reveal?.crystal ?? baseModelSrc(e)),
          ...AR_ELEMENTS.flatMap((e) => (e.reveal ? [e.reveal.humanoid] : [])),
        ];
        for (const url of urls) {
          if (prefetchAbort.signal.aborted) return;
          try {
            const res = await fetch(url, {
              signal: prefetchAbort.signal,
              priority: "low",
            } as RequestInit);
            await res.arrayBuffer(); // drain so the browser commits it to cache
          } catch {
            /* best effort — a real load will report its own error */
          }
        }
      })();

      // Tapping, in priority order: close an open info card → transform a
      // not-yet-revealed crystal into its humanoid → toggle a model's info card.
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const onPointerDown = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        for (const t of tracked) {
          if (t.infoPanel?.visible && raycaster.intersectObject(t.infoPanel, false).length) {
            t.infoPanel.visible = false;
            setInfoOpen(false);
            return;
          }
        }
        for (const t of tracked) {
          if (!t.spinner.visible) continue; // refused third card — not tappable
          if (t.model && raycaster.intersectObject(t.model, true).length) {
            // First tap on a two-stage crystal starts the dissolve into the
            // humanoid (the dissolve itself runs in the animation loop); it does
            // NOT open the info card. Info becomes tappable once revealed.
            if (t.el.reveal && !t.done && !t.revealing && t.humanoid) {
              t.revealing = true;
              playChime();
              return;
            }
            const open = !(t.infoPanel?.visible ?? false);
            tracked.forEach((o) => {
              if (o.infoPanel) o.infoPanel.visible = false;
            });
            if (t.infoPanel) t.infoPanel.visible = open;
            setInfoOpen(open);
            return;
          }
        }
      };
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.addEventListener("pointerdown", onPointerDown);

      // If the user leaves native fullscreen (e.g. Esc), end the session too.
      const onFsChange = () => {
        if (!document.fullscreenElement && mindarRef.current) void stop();
      };
      document.addEventListener("fullscreenchange", onFsChange);

      cleanupRef.current = () => {
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        document.removeEventListener("fullscreenchange", onFsChange);
        prefetchAbort.abort();
        tracked.forEach((t) => t.unload()); // give the GPU memory back on stop
      };

      await mindar.start(); // getUserMedia + tracking (needs a user gesture → this runs from a click)

      // MindAR positions its <video> at z-index:-2, which the native-fullscreen
      // backdrop paints over (black screen). Pin the canvas above it.
      const videoEl = (mindar as unknown as { video?: HTMLVideoElement }).video;
      renderer.domElement.style.zIndex = "1";

      // MindAR sizes the <video> with manual pixel math derived from
      // video.videoWidth/Height — which phones (iOS Safari especially) report
      // late or wrong at start, leaving a tiny/offset feed. Don't trust it:
      // pin the video to the container and let object-fit:cover do the
      // cropping/centring. Geometrically identical to MindAR's intended
      // layout, but self-correcting on every size change.
      const coverVideo = () => {
        if (!videoEl) return;
        videoEl.style.zIndex = "0";
        videoEl.style.top = "0px";
        videoEl.style.left = "0px";
        videoEl.style.width = "100%";
        videoEl.style.height = "100%";
        videoEl.style.objectFit = "cover";
      };
      coverVideo();

      // Still run MindAR's resize() (it derives the camera FOV/projection from
      // the container) whenever the viewport or the camera's reported
      // dimensions settle — then re-assert our cover styles, since resize()
      // rewrites the video's inline pixel sizing.
      const nudgeResize = () => {
        if (mindarRef.current === mindar) {
          try {
            mindar.resize();
          } catch {
            /* session ending — ignore */
          }
          coverVideo();
        }
      };
      const resizeTimers = [250, 700, 1500].map((ms) => window.setTimeout(nudgeResize, ms));
      window.addEventListener("orientationchange", nudgeResize);
      document.addEventListener("fullscreenchange", nudgeResize);
      window.visualViewport?.addEventListener("resize", nudgeResize);
      // <video> fires "resize" when videoWidth/videoHeight actually change —
      // the exact moment phones deliver the camera's true dimensions.
      videoEl?.addEventListener("resize", nudgeResize);
      const prevCleanup = cleanupRef.current;
      cleanupRef.current = () => {
        resizeTimers.forEach((t) => window.clearTimeout(t));
        window.removeEventListener("orientationchange", nudgeResize);
        document.removeEventListener("fullscreenchange", nudgeResize);
        window.visualViewport?.removeEventListener("resize", nudgeResize);
        videoEl?.removeEventListener("resize", nudgeResize);
        prevCleanup?.();
      };

      const camWorld = new THREE.Vector3();
      const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => {
        const dt = clock.getDelta();
        tracked.forEach((t) => {
          t.spinner.rotation.z += SPIN_SPEED;
          t.mixers.forEach((m) => m.update(dt)); // advance skeletal animation
        });
        updateBursts();
        // Crystal → humanoid cross-dissolve: fade the crystal out as the
        // humanoid fades in over REVEAL_DUR, then hand tapping over to it.
        tracked.forEach((t) => {
          if (!t.revealing || t.done) return;
          if (t.humanoidHolder && !t.humanoidHolder.visible) t.humanoidHolder.visible = true;
          t.revealT = Math.min(1, t.revealT + dt / REVEAL_DUR);
          const p = t.revealT;
          if (t.crystalHolder) setModelOpacity(t.crystalHolder, 1 - p);
          if (t.humanoid) setModelOpacity(t.humanoid, p);
          if (p >= 1) {
            t.revealing = false;
            t.done = true;
            if (t.crystalHolder) t.crystalHolder.visible = false;
            if (t.humanoid) {
              setModelOpacity(t.humanoid, 1);
              t.model = t.humanoid;
            }
          }
        });
        tracked.forEach((t) => {
          if (t.infoPanel?.visible) {
            t.infoPanel.lookAt(camera.getWorldPosition(camWorld)); // billboard to camera
          }
        });
        renderer.render(scene, camera);
      });
      setStatus("scanning");
    } catch (e: unknown) {
      console.error("[CrystalAR] start failed", e);
      const msg = e instanceof Error ? e.message : String(e);
      setError(
        /permission|denied|notallowed/i.test(msg)
          ? "Camera permission was blocked. Allow camera access and try again."
          : msg || "Could not start the camera.",
      );
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      setFullscreen(false);
      setStatus("error");
    }
  };

  // Tidy up the camera/renderer if the component unmounts mid-scan.
  useEffect(() => () => void stop(), []);

  return (
    <div
      ref={containerRef}
      className={
        fullscreen
          ? // inset-0 alone sizes the fixed box to the *visible* viewport;
            // h-screen (100vh) would overshoot it on phones with dynamic URL bars.
            "fixed inset-0 z-[60] overflow-hidden bg-slate-sunken"
          : "relative w-full overflow-hidden rounded-2xl bg-slate-sunken"
      }
      // `isolation: isolate` gives this panel its own stacking context so MindAR's
      // z-index:-2 <video> renders inside it (above the background), not behind it.
      // Windowed: 16:9 matches typical desktop webcams so the feed fills the width.
      style={
        fullscreen
          ? { isolation: "isolate" }
          : { aspectRatio: "16 / 9", minHeight: 380, isolation: "isolate" }
      }
    >
      {/* Idle: prompt to launch the camera. */}
      {status === "idle" && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <ScanLine className="h-12 w-12 text-emerald-elixir" />
          <div>
            <p className="font-medium text-parchment">Scan an AlcheMix element card</p>
            <p className="mt-1 text-sm text-parchment/60">
              Point your camera at a trigger card to summon its 3D model.
            </p>
          </div>
          <button
            onClick={start}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-elixir px-5 py-2.5 font-medium text-slate-sunken transition hover:brightness-110"
          >
            <Camera className="h-4 w-4" /> Start scanning
          </button>
        </div>
      )}

      {status === "starting" && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-elixir" />
          <p className="text-sm text-parchment/70">Starting camera…</p>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <AlertTriangle className="h-10 w-10 text-crimson" />
          <p className="max-w-xs text-sm text-parchment/80">{error}</p>
          <button
            onClick={() => {
              void stop().then(start);
            }}
            className="rounded-full border border-parchment/25 px-4 py-2 text-sm text-parchment hover:bg-parchment/10"
          >
            Try again
          </button>
        </div>
      )}

      {/* Live overlay while the camera is running. */}
      {(status === "scanning" || status === "found") && (
        <>
          <div className="pointer-events-none absolute left-1/2 top-3 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-sunken/80 px-3 py-1.5 text-xs backdrop-blur">
            {loadingNames.length > 0 ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />
                <span className="text-gold">Summoning {loadingNames[0]}…</span>
              </>
            ) : status === "found" ? (
              <>
                <Sparkles className="h-3.5 w-3.5 text-gold" />
                <span className="text-gold">{foundName || "Element"} summoned</span>
              </>
            ) : (
              <>
                <ScanLine className="h-3.5 w-3.5 animate-pulse text-emerald-elixir" />
                <span className="text-parchment/80">Looking for a card…</span>
              </>
            )}
          </div>
          <button
            onClick={() => void stop()}
            className="absolute right-3 top-3 z-10 rounded-full bg-slate-sunken/80 p-2 text-parchment backdrop-blur hover:bg-slate-sunken"
            aria-label="Stop scanning"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Tap hint — only once a model is on-screen. */}
          {status === "found" && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-slate-sunken/80 px-3 py-1.5 text-xs text-parchment/80 backdrop-blur">
              {infoOpen
                ? "Tap the card to close the info"
                : "Tap the model to inspect · ✕ to claim your discovery"}
            </div>
          )}

          {/* Two cards on screen at once → offer to mix them. */}
          {mixPhase === "idle" && visibleCount >= 2 && !tooMany && (
            <button
              onClick={startMix}
              className="animate-pulse-ring absolute bottom-16 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-gradient-to-r from-wraith to-emerald-elixir px-6 py-3 font-semibold text-white shadow-lg transition hover:brightness-110"
            >
              <FlaskConical className="h-5 w-5" /> Alche-mix them?
            </button>
          )}

          {/* AlcheMix watermark, bottom-right. */}
          <img
            src="/images/logo-outline.png"
            alt="AlcheMix"
            className="pointer-events-none absolute bottom-3 right-3 z-10 h-8 w-auto opacity-70 drop-shadow-lg sm:h-10"
          />
        </>
      )}

      {/* ── Too many cards: a forging takes exactly two ── */}
      {tooMany && !tooManyDismissed && (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="absolute inset-0 z-30 flex items-center justify-center bg-slate-sunken/80 p-6 backdrop-blur-sm"
        >
          <div
            className="animate-card-pop flex w-full max-w-xs flex-col items-center gap-3 rounded-2xl p-6 text-center shadow-2xl"
            style={{
              background:
                "linear-gradient(160deg, color-mix(in oklab, var(--color-crimson) 14%, transparent), color-mix(in oklab, var(--color-slate-sunken) 96%, transparent))",
              border: "1.5px solid color-mix(in oklab, var(--color-crimson) 50%, transparent)",
              boxShadow: "0 0 60px -18px var(--color-crimson)",
            }}
          >
            <span
              className="flex h-12 w-12 items-center justify-center rounded-full"
              style={{
                background: "color-mix(in oklab, var(--color-crimson) 18%, transparent)",
                border: "1px solid color-mix(in oklab, var(--color-crimson) 40%, transparent)",
              }}
            >
              <AlertTriangle className="h-6 w-6 text-crimson" />
            </span>
            <p className="font-ui font-medium text-lg text-parchment">
              Only two cards may be present in the forging
            </p>
            <p className="text-sm text-parchment/70">
              The cauldron takes exactly two elements. Take one card out of the frame to continue —
              the first two you showed stay summoned.
            </p>
            <button
              onClick={() => setTooManyDismissed(true)}
              className="mt-1 rounded-full border border-parchment/25 px-4 py-2 text-sm text-parchment transition hover:bg-parchment/10"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* ── Mix ceremony: swirling Bohr atom ── */}
      {mixPhase === "swirling" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-slate-sunken/85 backdrop-blur-sm">
          <div className="h-64 w-64 sm:h-80 sm:w-80">
            <BohrModel3D electrons="2,8,8,2" color="#c084fc" nucleusColor="#fbbf24" tumble />
          </div>
          <p className="animate-pulse text-lg font-medium text-parchment text-glow-teal">
            Fusing elements…
          </p>
        </div>
      )}

      {/* ── Mix ceremony: the new element card pops up (mythic sample) ── */}
      {mixPhase === "revealed" && mixOutcome.kind === "mythic" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-slate-sunken/90 p-6 backdrop-blur">
          <img
            src={MIX_FORGED_IMAGE}
            alt="A newly forged element card"
            className="animate-card-pop max-h-[60vh] w-auto rounded-2xl shadow-2xl"
          />
          <p className="flex items-center gap-1.5 text-sm text-gold text-glow-teal">
            <Sparkles className="h-4 w-4" /> New element added to your Grimoire
          </p>
          <button
            onClick={resetMix}
            className="inline-flex items-center gap-2 rounded-full border border-parchment/25 bg-slate-sunken/70 px-5 py-2.5 text-parchment transition hover:bg-parchment/10"
          >
            Claim &amp; keep scanning
          </button>
        </div>
      )}

      {/* ── Mix ceremony: a REAL compound forged — its data card pops up ── */}
      {mixPhase === "revealed" && mixOutcome.kind === "forged" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 overflow-y-auto bg-slate-sunken/90 p-6 backdrop-blur">
          {/* A rendered PNG face (public/other_cards/mix) pops like the mythic
              card; compounds without one get the inline data panel. */}
          {!mixOutcome.card.image.startsWith("data:") ? (
            <img
              src={mixOutcome.card.image}
              alt={`${mixOutcome.card.name} — a newly forged compound card`}
              className="animate-card-pop max-h-[60vh] w-auto rounded-2xl shadow-2xl"
            />
          ) : (
            <div
              className="animate-card-pop flex w-full max-w-xs flex-col items-center gap-3 rounded-2xl p-6 text-center shadow-2xl"
              style={{
                background:
                  "linear-gradient(160deg, color-mix(in oklab, var(--color-wraith) 14%, transparent), color-mix(in oklab, var(--color-slate-sunken) 96%, transparent))",
                border: "1.5px solid color-mix(in oklab, var(--color-wraith) 50%, transparent)",
                boxShadow: "0 0 60px -18px var(--color-wraith)",
              }}
            >
              {mixOutcome.card.bond && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] tracking-[0.15em] uppercase"
                  style={{
                    color:
                      mixOutcome.card.bond === "ionic"
                        ? "var(--color-gold)"
                        : "var(--color-emerald-elixir)",
                    background:
                      mixOutcome.card.bond === "ionic"
                        ? "color-mix(in oklab, var(--color-gold) 14%, transparent)"
                        : "color-mix(in oklab, var(--color-emerald-elixir) 14%, transparent)",
                    border:
                      mixOutcome.card.bond === "ionic"
                        ? "1px solid color-mix(in oklab, var(--color-gold) 40%, transparent)"
                        : "1px solid color-mix(in oklab, var(--color-emerald-elixir) 40%, transparent)",
                  }}
                >
                  {mixOutcome.card.bond} bond
                </span>
              )}
              <span className="font-sans text-6xl font-semibold text-spectral">
                {formulaDisplay(mixOutcome.card.formula ?? "")}
              </span>
              <span className="font-display text-lg text-parchment">{mixOutcome.card.name}</span>
              {mixOutcome.card.uses && (
                <span className="text-sm text-parchment/70">{mixOutcome.card.uses}</span>
              )}
              {mixOutcome.card.hazard && (
                <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] text-crimson">
                  <AlertTriangle className="h-3.5 w-3.5" /> {mixOutcome.card.hazard}
                </span>
              )}
            </div>
          )}
          <p className="flex items-center gap-1.5 text-sm text-gold text-glow-teal">
            <Sparkles className="h-4 w-4" /> New compound forged into your Grimoire
          </p>
          <button
            onClick={resetMix}
            className="inline-flex items-center gap-2 rounded-full border border-parchment/25 bg-slate-sunken/70 px-5 py-2.5 text-parchment transition hover:bg-parchment/10"
          >
            Claim &amp; keep scanning
          </button>
        </div>
      )}

      {/* ── Mix ceremony: the mixture refuses — the inert card spins in, then ──
          flips to explain why. A teaching moment, not an error. */}
      {mixPhase === "refused" && mixOutcome.kind === "refused" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-slate-sunken/90 p-6 backdrop-blur">
          {!inertFlipped ? (
            <>
              <button
                onClick={() => setInertFlipped(true)}
                className="appearance-none border-0 bg-transparent p-0"
                aria-label="Reveal why this mixture is inert"
              >
                <img
                  src={INERT_CARD_IMAGE}
                  alt="Inert — this element refuses to bond"
                  className="animate-card-spin-in max-h-[60vh] w-auto rounded-2xl shadow-2xl"
                />
              </button>
              <p className="flex items-center gap-1.5 text-sm text-gold text-glow-teal">
                <Sparkles className="h-4 w-4" /> Inert — tap the card to learn why
              </p>
            </>
          ) : (
            <div
              className="animate-card-pop flex w-full max-w-xs flex-col items-center gap-3 rounded-2xl p-6 text-center"
              style={{
                background: "color-mix(in oklab, var(--color-gold) 8%, transparent)",
                border: "1px solid color-mix(in oklab, var(--color-gold) 35%, transparent)",
              }}
            >
              <FlaskConical className="h-8 w-8 text-gold" />
              <p className="font-display text-lg text-spectral">The mixture refuses</p>
              <p className="text-sm text-parchment/80">{mixOutcome.reason}</p>
            </div>
          )}
          <button
            onClick={resetMix}
            className="inline-flex items-center gap-2 rounded-full border border-parchment/25 bg-slate-sunken/70 px-5 py-2.5 text-parchment transition hover:bg-parchment/10"
          >
            Wise words — keep scanning
          </button>
        </div>
      )}
    </div>
  );
}
