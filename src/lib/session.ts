import { useEffect, useRef } from "react";
import { signOut } from "./auth";

/**
 * Session hygiene (reviewer, 2026-11-28: "NO SESSIONS — LOGOUT, ETC.").
 *
 * Firebase keeps a signed-in user signed in indefinitely on the device. On a
 * shared school computer that means the next student inherits the last one's
 * account. `useIdleSignOut` ends the session after a stretch of inactivity:
 * any pointer, key, scroll or touch resets the timer; when it fires we sign
 * out, remember WHY in sessionStorage, and send the user to the sign-in door,
 * which shows a one-line explanation (see AuthDoor).
 */
export const IDLE_MINUTES = 45;
const IDLE_FLAG = "alchemix.idleSignedOut";
const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  "mousemove",
  "mousedown",
  "keydown",
  "scroll",
  "touchstart",
  "pointerdown",
  "focus",
];

export function useIdleSignOut(onSignedOut: () => void, minutes: number = IDLE_MINUTES) {
  const timer = useRef<number | undefined>(undefined);
  const firedRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ms = minutes * 60_000;

    const fire = async () => {
      if (firedRef.current) return;
      firedRef.current = true;
      try {
        sessionStorage.setItem(IDLE_FLAG, String(Date.now()));
      } catch {
        /* storage may be unavailable */
      }
      try {
        await signOut();
      } finally {
        onSignedOut();
      }
    };

    const arm = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void fire(), ms);
    };
    // Throttle the reset — mousemove fires constantly.
    let last = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - last < 1_000) return;
      last = now;
      arm();
    };

    arm();
    for (const ev of ACTIVITY_EVENTS) window.addEventListener(ev, onActivity, { passive: true });
    return () => {
      window.clearTimeout(timer.current);
      for (const ev of ACTIVITY_EVENTS) window.removeEventListener(ev, onActivity);
    };
  }, [minutes, onSignedOut]);
}

/** Read-and-clear the "signed out for inactivity" flag (the door shows it once). */
export function consumeIdleSignOutFlag(): boolean {
  try {
    const v = sessionStorage.getItem(IDLE_FLAG);
    if (v) sessionStorage.removeItem(IDLE_FLAG);
    return !!v;
  } catch {
    return false;
  }
}
