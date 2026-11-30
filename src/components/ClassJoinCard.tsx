import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Users } from "lucide-react";
import type { StudentProfile } from "../lib/profile";
import { requestToJoinClass, cancelJoinRequest } from "../lib/teacher";

const LABEL = "text-[11px] uppercase tracking-[0.14em] text-parchment/50";

/**
 * The student's class card — enrolled / request pending / join by code.
 * Shared by the hub (/app) and My Class (/class). Joining from inside the
 * app only needs the CLASS code: the account already belongs to a school (or
 * the class stamps its school on the student when the teacher accepts).
 */
export function ClassJoinCard({
  uid,
  profile,
  compact = false,
}: {
  uid: string | null;
  profile: StudentProfile | null;
  compact?: boolean;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);
  const width = compact ? "" : "lg:w-80 lg:flex-shrink-0";

  if (profile?.classId) {
    return (
      <Link
        to="/class"
        className={`glass group flex items-center gap-3.5 rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5 ${width}`}
      >
        <span className="orb-rune orb-rune-active h-11 w-11 text-gold">
          <Users className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={LABEL}>Your class</p>
          <p className="mt-0.5 truncate font-ui text-base font-semibold text-spectral">{profile.className}</p>
          <p className="mt-0.5 font-serif text-sm text-parchment/70">Lessons, notices and assignments from your teacher.</p>
        </div>
        <ArrowRight className="h-4 w-4 flex-shrink-0 text-emerald-elixir transition-transform duration-200 group-hover:translate-x-1" />
      </Link>
    );
  }

  // Awaiting the teacher's acceptance.
  if (profile?.pendingClassId) {
    const cancel = async () => {
      if (!uid || !profile.pendingClassId) return;
      await cancelJoinRequest(uid, profile.pendingClassId);
    };
    return (
      <div className={`glass flex flex-col gap-2 rounded-2xl p-5 ${width}`}>
        <div className="flex items-center gap-3.5">
          <span className="orb-rune h-11 w-11 text-gold">
            <Users className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <p className={LABEL}>Request sent</p>
            <p className="mt-0.5 truncate font-ui text-base font-semibold text-spectral">{profile.pendingClassName}</p>
          </div>
        </div>
        <p className="font-serif text-sm text-parchment/70">Waiting for your teacher to accept you into the class.</p>
        <button
          onClick={cancel}
          className="self-start text-[11px] font-semibold uppercase tracking-[0.1em] text-crimson/75 transition hover:text-crimson"
        >
          Cancel request
        </button>
      </div>
    );
  }

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setJoining(true);
    const res = await requestToJoinClass(
      { uid: uid ?? "", name: profile?.displayName ?? null, email: profile?.email ?? null },
      code,
    );
    if (res.status === "invalid") setError("That code doesn't match any class.");
    else if (res.status === "expired") setError("That code has expired — ask your teacher for a fresh one.");
    else setCode("");
    setJoining(false);
  };

  return (
    <div className={`glass flex flex-col justify-center gap-3 rounded-2xl p-5 ${width}`}>
      <div className="flex items-center gap-3.5">
        <span className="orb-rune h-11 w-11 text-gold">
          <Users className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <p className={LABEL}>Join your class</p>
          <p className="mt-0.5 font-serif text-sm text-parchment/70">Enter the 6-character class code from your teacher.</p>
        </div>
      </div>
      <form onSubmit={join} className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="CLASS CODE"
          maxLength={6}
          aria-label="Class code"
          className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-center font-ui text-sm font-semibold uppercase tracking-[0.3em] text-spectral outline-none transition-colors placeholder:font-normal placeholder:tracking-[0.15em] placeholder:text-parchment/35 focus:border-emerald-elixir"
          style={{ background: "color-mix(in oklab, var(--color-mist) 60%, transparent)" }}
        />
        <button type="submit" disabled={joining || code.length < 4} className="btn-arcane btn-arcane-hover flex-shrink-0 text-xs disabled:opacity-60">
          Request
        </button>
      </form>
      {error && <span className="text-xs text-crimson">{error}</span>}
      <p className="text-[11px] text-parchment/50">Your teacher approves every request before you are enrolled.</p>
    </div>
  );
}
