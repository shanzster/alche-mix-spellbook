import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, CircleUser, LogOut, Users } from "lucide-react";
import { signOut } from "../lib/auth";
import { useUserProfile } from "../lib/profile";

/**
 * The account menu — who is signed in, and the way OUT, on every student page
 * and on every screen size (reviewer, 2026-11-28: "NO SESSIONS — LOGOUT").
 * Before this, sign-out lived only behind an icon at the foot of the desktop
 * rail; phones had no sign-out at all.
 *
 * Avatar + first name opens a small glass sheet: full name, email, role,
 * My Class (students), Sign out.
 */
export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const { profile } = useUserProfile();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = profile?.displayName ?? profile?.email?.split("@")[0] ?? "Apprentice";
  const first = name.split(" ")[0];
  const initial = (name[0] ?? "A").toUpperCase();
  const role = profile?.role ?? "student";
  const roleLabel =
    role === "admin" ? "Super admin" : role === "school_admin" ? "School admin" : role === "teacher" ? "Teacher" : "Apprentice";

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
      setOpen(false);
      navigate({ to: "/" });
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={`glass-strong flex items-center gap-2 rounded-full transition-transform hover:-translate-y-px ${
          compact ? "h-8 pl-1 pr-2" : "h-10 pl-1.5 pr-3"
        }`}
      >
        <span
          className={`flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full border font-ui font-bold text-teal ${
            compact ? "h-6 w-6 text-[10px]" : "h-7 w-7 text-[11px]"
          }`}
          style={{
            borderColor: "color-mix(in oklab, var(--color-emerald-elixir) 55%, transparent)",
            background: "color-mix(in oklab, var(--color-emerald-elixir) 16%, transparent)",
          }}
        >
          {profile?.photoURL ? (
            <img src={profile.photoURL} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            initial
          )}
        </span>
        {!compact && (
          <span className="max-w-[90px] truncate font-ui text-xs font-semibold text-spectral">{first}</span>
        )}
        <ChevronDown className={`h-3.5 w-3.5 text-parchment/60 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="glass-strong flyout-in absolute right-0 top-[calc(100%+0.5rem)] z-50 w-64 rounded-2xl p-2"
        >
          <div className="px-3 pb-2 pt-2">
            <p className="truncate font-ui text-sm font-semibold text-spectral">{name}</p>
            {profile?.email && <p className="truncate text-xs text-parchment/60">{profile.email}</p>}
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-parchment/50">
              {roleLabel}
              {profile?.className ? ` · ${profile.className}` : ""}
            </p>
          </div>
          <div className="my-1 h-px" style={{ background: "var(--color-border)" }} />
          {role === "student" && (
            <>
              <Link
                to="/profile"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-spectral transition-colors hover:bg-teal/8"
              >
                <CircleUser className="h-4 w-4 text-gold" /> My Profile
              </Link>
              <Link
                to="/class"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-spectral transition-colors hover:bg-teal/8"
              >
                <Users className="h-4 w-4 text-gold" /> My Class
              </Link>
            </>
          )}
          <button
            role="menuitem"
            onClick={handleSignOut}
            disabled={busy}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-crimson transition-colors hover:bg-crimson/10 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" /> {busy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
