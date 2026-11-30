import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  School,
  Users,
  CheckCircle2,
  XCircle,
  GraduationCap,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { FlaskMark } from "./AlcheLoader";
import { fetchRole, homeForRole, signUpWithEmail, type User } from "../lib/auth";
import { resolveClassByCode, requestToJoinClass, type ClassInfo } from "../lib/teacher";
import { resolveSchoolCodePublic, type SchoolCodeLookup } from "../lib/schools";
import { AuthLayout } from "./AuthLayout";
import { PasswordStrength } from "./PasswordStrength";

/**
 * The School Door — how a school student registers. THREE steps, in the order
 * the reviewer asked for (2026-11-28: "flow: ask for school code > class
 * code"; "nakakalito ung class code at school code"):
 *
 *   1 · School code  → proves which school you belong to (shows the school).
 *   2 · Class code   → picks your section; it must belong to THAT school.
 *   3 · Account      → email + password; a join request goes to the teacher.
 *
 * Each code is looked up live and labelled with what it is for, so the two
 * six-character codes never read as the same thing. Security story, stated
 * on the page: a leaked class code alone admits no one — the school code
 * must match, both codes expire and can be regenerated, and the teacher
 * approves every request.
 */
type Step = "school" | "class" | "account";

const CODE_RE = /[^A-Z0-9]/g;
const clean = (raw: string) => raw.toUpperCase().replace(CODE_RE, "").slice(0, 6);

export function SchoolDoor({
  initialCode,
  initialSchoolCode,
}: {
  /** Prefilled CLASS code (teachers share /school-signup?code=ABC123). */
  initialCode?: string;
  /** Prefilled SCHOOL code (/school-signup?school=XYZ789&code=ABC123). */
  initialSchoolCode?: string;
}) {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("school");

  // ── Step 1 · school code ──
  const [schoolCode, setSchoolCode] = useState(clean(initialSchoolCode ?? ""));
  const [school, setSchool] = useState<SchoolCodeLookup | null>(null);
  const [schoolState, setSchoolState] = useState<"idle" | "checking" | "found" | "missing" | "error">("idle");

  // ── Step 2 · class code ──
  const [code, setCode] = useState(clean(initialCode ?? ""));
  const [cls, setCls] = useState<ClassInfo | null>(null);
  const [codeState, setCodeState] = useState<
    "idle" | "checking" | "found" | "missing" | "expired" | "wrong-school" | "error"
  >("idle");

  // ── Step 3 · account ──
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const accent = "var(--color-emerald-elixir)";

  // Debounced lookups with a sequence guard so a slow, stale response never
  // overwrites the state of a newer code.
  const schoolSeq = useRef(0);
  const classSeq = useRef(0);
  const schoolTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const classTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (schoolTimer.current) clearTimeout(schoolTimer.current);
      if (classTimer.current) clearTimeout(classTimer.current);
    },
    [],
  );

  const checkSchool = async (value: string) => {
    const seq = ++schoolSeq.current;
    setSchoolState("checking");
    try {
      const res = await resolveSchoolCodePublic(value);
      if (seq !== schoolSeq.current) return;
      setSchool(res);
      setSchoolState(res ? "found" : "missing");
    } catch {
      if (seq !== schoolSeq.current) return;
      setSchool(null);
      setSchoolState("error");
    }
  };

  const checkClass = async (value: string, forSchool: SchoolCodeLookup | null) => {
    const seq = ++classSeq.current;
    setCodeState("checking");
    try {
      const res = await resolveClassByCode(value);
      if (seq !== classSeq.current) return;
      if (res.status === "ok") {
        // The class must belong to the school from step 1. Legacy classes
        // without a schoolId are allowed through (pre-multitenant data).
        if (forSchool && res.cls.schoolId && res.cls.schoolId !== forSchool.schoolId) {
          setCls(null);
          setCodeState("wrong-school");
          return;
        }
        setCls(res.cls);
        setCodeState("found");
      } else if (res.status === "expired") {
        setCls(null);
        setCodeState("expired");
      } else {
        setCls(null);
        setCodeState("missing");
      }
    } catch {
      if (seq !== classSeq.current) return;
      setCls(null);
      setCodeState("error");
    }
  };

  const onSchoolChange = (raw: string) => {
    const value = clean(raw);
    setSchoolCode(value);
    setError("");
    if (schoolTimer.current) clearTimeout(schoolTimer.current);
    if (value.length < 6) {
      schoolSeq.current++;
      setSchool(null);
      setSchoolState("idle");
      return;
    }
    setSchoolState("checking");
    schoolTimer.current = setTimeout(() => void checkSchool(value), 300);
  };

  const onCodeChange = (raw: string) => {
    const value = clean(raw);
    setCode(value);
    setError("");
    if (classTimer.current) clearTimeout(classTimer.current);
    if (value.length < 6) {
      classSeq.current++;
      setCls(null);
      setCodeState("idle");
      return;
    }
    setCodeState("checking");
    classTimer.current = setTimeout(() => void checkClass(value, school), 300);
  };

  // Prefill from a share link: look both codes up once on mount.
  useEffect(() => {
    if (schoolCode.length === 6) void checkSchool(schoolCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Once the school resolves, (re)check a prefilled class code against it.
    if (schoolState === "found" && code.length === 6) void checkClass(code, school);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolState]);

  // ── Step gates ──
  const nextFromSchool = () => {
    setError("");
    if (schoolState === "found" && school) {
      setStep("class");
      return;
    }
    setError(
      schoolState === "missing"
        ? "No school matches that code. Ask your teacher for your school's code."
        : schoolState === "error"
          ? "Couldn't check that code right now. Check your connection and try again."
          : "Enter your 6-character school code first.",
    );
  };

  const nextFromClass = () => {
    setError("");
    if (codeState === "found" && cls) {
      setStep("account");
      return;
    }
    setError(
      codeState === "missing"
        ? "No class matches that code. Double-check it with your teacher."
        : codeState === "expired"
          ? "That class code has expired. Ask your teacher for a fresh one."
          : codeState === "wrong-school"
            ? `That class code belongs to a different school than ${school?.name ?? "the one you entered"}.`
            : codeState === "error"
              ? "Couldn't check that code right now. Check your connection and try again."
              : "Enter your 6-character class code first.",
    );
  };

  const settle = async (user: User) => {
    const role = await fetchRole(user.uid);
    if (role === "student" || role == null) {
      // Request to join — the teacher accepts before enrolment (Phase 4).
      await requestToJoinClass(
        { uid: user.uid, name: user.displayName ?? null, email: user.email ?? null },
        code,
      );
    }
    navigate({ to: homeForRole(role) });
  };

  const handleAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!school || !cls) {
      setStep(!school ? "school" : "class");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      const user = await signUpWithEmail(email, password, "student", {
        schoolId: school.schoolId,
        names: { schoolName: school.name },
      });
      await settle(user);
    } catch (err) {
      setError(friendlyError((err as { code?: string } | null)?.code ?? ""));
    } finally {
      setLoading(false);
    }
  };

  // ── Shared field styling (matches the other doors) ──
  const inputStyle = { background: "color-mix(in oklab, var(--color-mist) 80%, transparent)" };
  const fieldFrame =
    "border border-[color-mix(in_oklab,var(--color-parchment)_22%,transparent)] " +
    "focus:border-[color-mix(in_oklab,var(--color-emerald-elixir)_60%,transparent)] " +
    "focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-emerald-elixir)_24%,transparent)]";
  const codeInput =
    `w-full pl-10 pr-10 py-2.5 rounded-lg text-sm font-semibold tracking-[0.3em] uppercase text-spectral ` +
    `placeholder:font-normal placeholder:tracking-[0.2em] placeholder:text-parchment/30 outline-none transition-all ${fieldFrame}`;
  const okBorder = { borderColor: "color-mix(in oklab, var(--color-emerald-elixir) 60%, transparent)" };
  const badBorder = { borderColor: "color-mix(in oklab, var(--color-crimson) 60%, transparent)" };

  const steps: { key: Step; n: number; label: string }[] = [
    { key: "school", n: 1, label: "School" },
    { key: "class", n: 2, label: "Class" },
    { key: "account", n: 3, label: "Account" },
  ];
  const stepIndex = steps.findIndex((s) => s.key === step);

  return (
    <AuthLayout
      sideTitle="Join your class."
      sideText="Your school code first, then your class code — your teacher gives you both."
    >
      {/* Header */}
      <div className="mb-5 flex items-center gap-3">
        <Link
          to="/"
          aria-label="AlcheMix home"
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full"
          style={{
            background: "color-mix(in oklab, var(--color-slate-sunken) 92%, black 6%)",
            border: `2px solid color-mix(in oklab, ${accent} 55%, transparent)`,
            boxShadow: `0 0 20px -6px color-mix(in oklab, ${accent} 70%, transparent)`,
          }}
        >
          <img src="/images/logo-outline.png" alt="AlcheMix" className="h-6 w-6 object-contain" />
        </Link>
        <div>
          <h1 className="font-display text-2xl leading-none">School Door</h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs tracking-[0.1em] text-parchment/60">
            <School className="h-3.5 w-3.5 text-teal" /> Student sign-up for a school class
          </p>
        </div>
      </div>

      {/* Step rail — the three steps, with the current one lit */}
      <ol className="mb-6 flex items-center gap-2" aria-label="Sign-up steps">
        {steps.map((s, i) => {
          const done = i < stepIndex;
          const current = i === stepIndex;
          return (
            <li key={s.key} className="flex flex-1 items-center gap-2">
              <button
                type="button"
                // You may step BACK to a finished step, never forward past a gate.
                onClick={() => done && setStep(s.key)}
                disabled={!done}
                className="flex items-center gap-2 disabled:cursor-default"
                aria-current={current ? "step" : undefined}
              >
                <span
                  className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full font-ui text-[11px] font-bold"
                  style={{
                    background: done || current ? accent : "color-mix(in oklab, var(--color-parchment) 18%, transparent)",
                    color: done || current ? "var(--color-mist)" : "var(--color-parchment)",
                  }}
                >
                  {done ? "✓" : s.n}
                </span>
                <span
                  className="font-ui text-xs font-semibold"
                  style={{ color: current ? "var(--color-spectral)" : "var(--color-parchment)" }}
                >
                  {s.label}
                </span>
              </button>
              {i < steps.length - 1 && (
                <span
                  className="h-px flex-1"
                  style={{ background: done ? accent : "color-mix(in oklab, var(--color-parchment) 25%, transparent)" }}
                />
              )}
            </li>
          );
        })}
      </ol>

      {/* ── Step 1 · School code ── */}
      {step === "school" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            nextFromSchool();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="school-door-school" className="mb-1.5 block text-xs uppercase tracking-[0.2em] text-parchment/60">
              Step 1 · School code
            </label>
            <div className="relative">
              <School aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                id="school-door-school"
                value={schoolCode}
                onChange={(e) => onSchoolChange(e.target.value)}
                placeholder="SCHOOL"
                maxLength={6}
                autoFocus
                required
                className={codeInput}
                style={{
                  ...inputStyle,
                  ...(schoolState === "found" ? okBorder : {}),
                  ...(schoolState === "missing" ? badBorder : {}),
                }}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {schoolState === "checking" && <FlaskMark size={16} />}
                {schoolState === "found" && <CheckCircle2 className="h-4 w-4 text-teal" />}
                {schoolState === "missing" && <XCircle className="h-4 w-4 text-crimson" />}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-parchment/55">
              The 6-character code of your <span className="text-spectral">school</span> — issued by the school
              admin, given to you by your teacher. It is not the class code.
            </p>
          </div>

          {schoolState === "found" && school && (
            <div
              className="flex items-center gap-3 rounded-lg px-4 py-3"
              style={{
                background: "color-mix(in oklab, var(--color-emerald-elixir) 9%, transparent)",
                border: "1px solid color-mix(in oklab, var(--color-emerald-elixir) 32%, transparent)",
              }}
            >
              {school.logoUrl ? (
                <img src={school.logoUrl} alt="" className="h-9 w-9 flex-shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full" style={{ background: "color-mix(in oklab, var(--color-emerald-elixir) 18%, transparent)" }}>
                  <School className="h-4 w-4 text-teal" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.2em] text-teal">Your school</p>
                <p className="truncate font-ui text-sm font-semibold text-spectral">{school.name}</p>
              </div>
            </div>
          )}
          {schoolState === "missing" && (
            <p className="text-[11px] text-crimson/90">No school matches that code. Ask your teacher for your school's code.</p>
          )}

          {error && <ErrorLine>{error}</ErrorLine>}

          <button type="submit" className="btn-arcane btn-arcane-hover mt-1 w-full justify-center">
            Continue to class code <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      )}

      {/* ── Step 2 · Class code ── */}
      {step === "class" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            nextFromClass();
          }}
          className="space-y-4"
        >
          <SchoolChip school={school} onChange={() => setStep("school")} />
          <div>
            <label htmlFor="school-door-code" className="mb-1.5 block text-xs uppercase tracking-[0.2em] text-parchment/60">
              Step 2 · Class code
            </label>
            <div className="relative">
              <Users aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                id="school-door-code"
                value={code}
                onChange={(e) => onCodeChange(e.target.value)}
                placeholder="CLASS1"
                maxLength={6}
                autoFocus
                required
                className={codeInput}
                style={{
                  ...inputStyle,
                  ...(codeState === "found" ? okBorder : {}),
                  ...(codeState === "missing" || codeState === "expired" || codeState === "wrong-school" ? badBorder : {}),
                }}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {codeState === "checking" && <FlaskMark size={16} />}
                {codeState === "found" && <CheckCircle2 className="h-4 w-4 text-teal" />}
                {(codeState === "missing" || codeState === "wrong-school") && <XCircle className="h-4 w-4 text-crimson" />}
              </span>
            </div>
            {codeState === "found" && cls && (
              <p className="mt-1.5 text-[11px] text-teal">
                <CheckCircle2 aria-hidden className="mr-1 inline-block h-3.5 w-3.5 align-[-2px]" /> You're joining{" "}
                <span className="font-semibold">{cls.name}</span>
                {cls.teacherName ? <> with {cls.teacherName}</> : null}.
              </p>
            )}
            {codeState === "missing" && (
              <p className="mt-1.5 text-[11px] text-crimson/90">No class matches that code. Double-check it with your teacher.</p>
            )}
            {codeState === "expired" && (
              <p className="mt-1.5 text-[11px] text-amber-scry">That code has expired. Ask your teacher to issue a fresh one.</p>
            )}
            {codeState === "wrong-school" && (
              <p className="mt-1.5 text-[11px] text-crimson/90">
                That class is not in {school?.name ?? "your school"}. Check both codes with your teacher.
              </p>
            )}
            {(codeState === "idle" || codeState === "checking") && (
              <p className="mt-1.5 text-[11px] text-parchment/55">
                The 6-character code of your <span className="text-spectral">section</span> — your teacher's class.
              </p>
            )}
          </div>

          {error && <ErrorLine>{error}</ErrorLine>}

          <div className="flex gap-2">
            <button type="button" onClick={() => setStep("school")} className="btn-ghost-arcane justify-center">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button type="submit" className="btn-arcane btn-arcane-hover flex-1 justify-center">
              Continue to account <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* ── Step 3 · Account ── */}
      {step === "account" && (
        <form onSubmit={handleAccount} className="space-y-4">
          <SchoolChip school={school} cls={cls} onChange={() => setStep("class")} />

          <div>
            <label htmlFor="school-door-email" className="mb-1.5 block text-xs uppercase tracking-[0.2em] text-parchment/60">
              Step 3 · Email
            </label>
            <div className="relative">
              <Mail aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                id="school-door-email"
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className={`w-full rounded-lg py-2.5 pl-10 pr-4 text-sm text-spectral placeholder:text-parchment/30 outline-none transition-all ${fieldFrame}`}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label htmlFor="school-door-password" className="mb-1.5 block text-xs uppercase tracking-[0.2em] text-parchment/60">
              Password
            </label>
            <div className="relative">
              <Lock aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                id="school-door-password"
                type={showPw ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className={`w-full rounded-lg py-2.5 pl-10 pr-10 text-sm text-spectral placeholder:text-parchment/30 outline-none transition-all ${fieldFrame}`}
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => setShowPw((p) => !p)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-parchment/40 transition hover:text-parchment"
              >
                {showPw ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
              </button>
            </div>
            <PasswordStrength password={password} />
          </div>

          <div>
            <label htmlFor="school-door-confirm" className="mb-1.5 block text-xs uppercase tracking-[0.2em] text-parchment/60">
              Confirm password
            </label>
            <div className="relative">
              <Lock aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                id="school-door-confirm"
                type={showPw ? "text" : "password"}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat password"
                className={`w-full rounded-lg py-2.5 pl-10 pr-4 text-sm text-spectral placeholder:text-parchment/30 outline-none transition-all ${fieldFrame}`}
                style={{ ...inputStyle, ...(confirm && confirm !== password ? badBorder : {}) }}
              />
            </div>
            {confirm && confirm !== password && <p className="ml-1 mt-1 text-[11px] text-crimson">Passwords don't match</p>}
          </div>

          {error && <ErrorLine>{error}</ErrorLine>}

          <div className="flex gap-2">
            <button type="button" onClick={() => setStep("class")} className="btn-ghost-arcane justify-center">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-arcane btn-arcane-hover flex-1 justify-center disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <FlaskMark size={16} /> Creating account…
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" /> Create account &amp; request to join
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Why two codes — the security story, in plain words */}
      <div
        className="mt-6 flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-[11px] leading-relaxed text-parchment/70"
        style={{ background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)", border: "1px solid var(--color-border)" }}
      >
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-gold" aria-hidden />
        <p>
          <span className="font-semibold text-spectral">Why two codes?</span> The school code proves you belong to the
          school; the class code picks your section. A leaked class code alone admits no one — it must match the
          school, both codes expire and can be regenerated, and your teacher approves every request.
        </p>
      </div>

      {/* Footer links */}
      <p className="mt-6 text-center text-sm text-parchment/60">
        Already have an account?{" "}
        <Link to="/login" className="font-display tracking-wide text-teal transition hover:text-spectral">
          Sign in
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-parchment/60">
        <Link to="/signup" className="text-parchment/60 transition hover:text-spectral">
          No school codes? Use the general sign-up →
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-parchment/60">
        <Link to="/teacher/login" className="inline-flex items-center gap-1.5 text-parchment/60 transition hover:text-gold">
          <GraduationCap className="h-3.5 w-3.5" /> Are you an educator? Enter here
        </Link>
      </p>
    </AuthLayout>
  );
}

/** The confirmed school (and class) carried into later steps, with a Change link. */
function SchoolChip({
  school,
  cls,
  onChange,
}: {
  school: SchoolCodeLookup | null;
  cls?: ClassInfo | null;
  onChange: () => void;
}) {
  if (!school) return null;
  return (
    <div
      className="flex items-center gap-3 rounded-lg px-3.5 py-2.5"
      style={{ background: "color-mix(in oklab, var(--color-slate-sunken) 60%, transparent)", border: "1px solid var(--color-border)" }}
    >
      <School className="h-4 w-4 flex-shrink-0 text-teal" aria-hidden />
      <div className="min-w-0 flex-1 text-xs">
        <p className="truncate">
          <span className="text-parchment/60">School · </span>
          <span className="font-semibold text-spectral">{school.name}</span>
        </p>
        {cls && (
          <p className="truncate">
            <span className="text-parchment/60">Class · </span>
            <span className="font-semibold text-spectral">{cls.name}</span>
            {cls.teacherName ? <span className="text-parchment/60"> with {cls.teacherName}</span> : null}
          </p>
        )}
      </div>
      <button type="button" onClick={onChange} className="flex-shrink-0 text-[11px] font-semibold text-teal transition hover:text-spectral">
        Change
      </button>
    </div>
  );
}

function ErrorLine({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-crimson/30 bg-crimson/10 px-3 py-2 text-xs text-crimson">
      {children}
    </p>
  );
}

function friendlyError(code: string): string {
  const map: Record<string, string> = {
    "auth/email-already-in-use": "An account with that email already exists — sign in instead.",
    "auth/invalid-email": "That doesn't look like a valid email.",
    "auth/weak-password": "Password is too weak. Use at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Please wait and try again.",
    "auth/network-request-failed": "Network error. Check your connection.",
    "auth/unauthorized-domain": "This site's domain isn't authorized for sign-in yet. Contact the site admin.",
  };
  return map[code] ?? `Something went wrong. Please try again. (${code || "unknown error"})`;
}
