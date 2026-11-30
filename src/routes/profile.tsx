import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BookMarked,
  Camera,
  CircleUser,
  Flame,
  FlaskConical,
  Loader2,
  LogOut,
  Pencil,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Users,
} from "lucide-react";
import { StudentShell } from "../components/StudentShell";
import { PageHeader } from "../components/PageHeader";
import { RequireRole } from "../components/RequireRole";
import { auth, signOut } from "../lib/auth";
import {
  setProfilePhoto,
  updateNameParts,
  useUserProfile,
  type StudentProfile,
} from "../lib/profile";
import { CRAFTS, TIERS, computeCraft } from "../lib/craft";
import { getSchool } from "../lib/schools";
import { AvatarError, fileToAvatarDataUrl } from "../lib/avatar";

/**
 * My Profile — the apprentice's own page (owner, 2026-11-29: "a dedicated
 * profile page so I can see myself, can also upload images"). Who they are
 * (picture, name, email, school, class, member since), a picture they can
 * change, their name parts they can correct, and the tallies the rest of the
 * app keeps about them — streak, aurum, cards, compounds, trial stars, duels,
 * badges, the Craft rank. Nothing here is a grade; marks live on Home under
 * My Progress.
 */
export const Route = createFileRoute("/profile")({
  component: () => (
    <RequireRole role="student">
      <ProfilePage />
    </RequireRole>
  ),
});

const LABEL = "text-[11px] uppercase tracking-[0.14em] text-parchment/50";
const INPUT =
  "w-full rounded-xl border px-3 py-2 font-ui text-sm text-spectral outline-none transition focus:border-gold/60";
const inputStyle = { background: "var(--color-card)", borderColor: "var(--color-border)" } as const;

const BADGE_META: Record<string, { label: string; desc: string }> = {
  "ar-alchemist": {
    label: "AR Alchemist",
    desc: "Summoned the crystal in AR and aced the quick check",
  },
};

function fmtDate(iso: string | undefined | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

// ── The picture ─────────────────────────────────────────────────────────────
function Avatar({
  profile,
  size = "h-28 w-28",
}: {
  profile: StudentProfile | null;
  size?: string;
}) {
  const name = profile?.displayName ?? profile?.email?.split("@")[0] ?? "Apprentice";
  const initial = (name[0] ?? "A").toUpperCase();
  return (
    <span
      className={`flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full border-2 font-display text-4xl text-teal ${size}`}
      style={{
        borderColor: "color-mix(in oklab, var(--color-gold) 55%, transparent)",
        background: "color-mix(in oklab, var(--color-emerald-elixir) 14%, var(--color-card))",
        boxShadow: "0 0 0 6px color-mix(in oklab, var(--color-gold) 10%, transparent)",
      }}
    >
      {profile?.photoURL ? (
        <img
          src={profile.photoURL}
          alt={`${name}'s picture`}
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        initial
      )}
    </span>
  );
}

function PictureCard({ uid, profile }: { uid: string | null; profile: StudentProfile | null }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setDone(null);
    setBusy(true);
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      await setProfilePhoto(uid, dataUrl);
      setDone("Picture updated.");
    } catch (e) {
      setError(e instanceof AvatarError ? e.message : "Couldn't save the picture — try again.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const onRemove = async () => {
    setError(null);
    setDone(null);
    setBusy(true);
    try {
      await setProfilePhoto(uid, null);
      setDone("Picture removed.");
    } catch {
      setError("Couldn't remove the picture — try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass flex flex-col items-center gap-4 rounded-2xl p-6 text-center sm:flex-row sm:text-left">
      <div className="relative">
        <Avatar profile={profile} />
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/35">
            <Loader2 className="h-6 w-6 animate-spin text-gold" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={LABEL}>Your picture</p>
        <p className="mt-1 text-sm text-parchment/75">
          Shown on your account menu, to your teacher on the class roster, and in duels. It is
          cropped square and shrunk to a small JPEG before it is saved.
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void onPick(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy || !uid}
            className="btn-arcane inline-flex items-center gap-2 text-sm disabled:opacity-50"
          >
            <Camera className="h-4 w-4" />{" "}
            {profile?.photoURL ? "Change picture" : "Upload a picture"}
          </button>
          {profile?.photoURL && (
            <button
              type="button"
              onClick={() => void onRemove()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs text-crimson transition-colors hover:bg-crimson/10 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          )}
        </div>
        {error && <p className="mt-2 text-xs text-crimson">{error}</p>}
        {done && !error && <p className="mt-2 text-xs text-teal">{done}</p>}
      </div>
    </div>
  );
}

// ── The name ────────────────────────────────────────────────────────────────
function NameCard({ uid, profile }: { uid: string | null; profile: StudentProfile | null }) {
  const [editing, setEditing] = useState(false);
  const [first, setFirst] = useState("");
  const [middle, setMiddle] = useState("");
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    // Fall back to splitting displayName for accounts created before name parts existed.
    const guess = (profile?.displayName ?? "").trim().split(/\s+/);
    setFirst(profile?.firstName ?? guess[0] ?? "");
    setMiddle(profile?.middleName ?? "");
    setLast(profile?.lastName ?? (guess.length > 1 ? guess.slice(1).join(" ") : ""));
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await updateNameParts(uid, { firstName: first, middleName: middle, lastName: last });
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your name.");
    } finally {
      setBusy(false);
    }
  };

  const fullName =
    [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ") ||
    profile?.displayName ||
    "—";

  return (
    <div className="glass rounded-2xl p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={LABEL}>Your name</p>
          {!editing && <p className="mt-1 font-display text-2xl text-spectral">{fullName}</p>}
        </div>
        {!editing && (
          <button
            type="button"
            onClick={start}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs text-parchment/70 transition-colors hover:bg-gold/10 hover:text-spectral"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit
          </button>
        )}
      </div>

      {editing && (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className={LABEL}>First name</span>
              <input
                value={first}
                onChange={(e) => setFirst(e.target.value)}
                className={`${INPUT} mt-1`}
                style={inputStyle}
                required
                autoFocus
              />
            </label>
            <label className="block">
              <span className={LABEL}>Middle name</span>
              <input
                value={middle}
                onChange={(e) => setMiddle(e.target.value)}
                className={`${INPUT} mt-1`}
                style={inputStyle}
                placeholder="optional"
              />
            </label>
            <label className="block">
              <span className={LABEL}>Last name</span>
              <input
                value={last}
                onChange={(e) => setLast(e.target.value)}
                className={`${INPUT} mt-1`}
                style={inputStyle}
              />
            </label>
          </div>
          <p className="text-xs text-parchment/55">
            Your teacher sees this name on the roster and the gradebook, so keep it the one on your
            school records.
          </p>
          {error && <p className="text-xs text-crimson">{error}</p>}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="btn-arcane text-sm disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save name"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={busy}
              className="rounded-xl px-3 py-2 text-xs text-parchment/70 hover:text-spectral"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ── Who / where ─────────────────────────────────────────────────────────────
function Fact({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className={LABEL}>{label}</p>
      <p className="mt-0.5 truncate font-ui text-sm text-spectral">{value}</p>
      {hint && <p className="text-[11px] text-parchment/50">{hint}</p>}
    </div>
  );
}

function AccountCard({ profile }: { profile: StudentProfile | null }) {
  const [schoolName, setSchoolName] = useState<string | null>(profile?.schoolName ?? null);
  useEffect(() => {
    let alive = true;
    if (profile?.schoolId) {
      getSchool(profile.schoolId)
        .then((s) => {
          if (alive && s?.name) setSchoolName(s.name);
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [profile?.schoolId]);

  const since = fmtDate(auth.currentUser?.metadata.creationTime);
  const lastSignIn = fmtDate(auth.currentUser?.metadata.lastSignInTime);

  return (
    <div className="glass rounded-2xl p-6">
      <p className={`${LABEL} mb-3`}>Your account</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Fact label="Email" value={profile?.email ?? "—"} />
        <Fact label="Role" value="Apprentice (student)" />
        <Fact
          label="School"
          value={schoolName ?? (profile?.schoolId ? "…" : "Not linked to a school")}
        />
        <Fact
          label="Class"
          value={
            profile?.className ? (
              <Link to="/class" className="inline-flex items-center gap-1 hover:text-gold">
                {profile.className} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : profile?.pendingClassName ? (
              `${profile.pendingClassName} — waiting for your teacher`
            ) : (
              <Link to="/class" className="hover:text-gold">
                Join a class →
              </Link>
            )
          }
        />
        {since && <Fact label="Member since" value={since} />}
        {lastSignIn && <Fact label="Last signed in" value={lastSignIn} />}
      </div>
    </div>
  );
}

// ── The tallies ─────────────────────────────────────────────────────────────
function Tally({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Flame;
  label: string;
  value: React.ReactNode;
  hint?: string;
}) {
  return (
    <div
      className="flex items-center gap-3 rounded-xl px-3.5 py-3"
      style={{
        background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
        border: "1px solid var(--color-border)",
      }}
    >
      <span className="emblem-arcane h-10 w-10 flex-shrink-0">
        <Icon className="relative h-4 w-4 text-gold" />
      </span>
      <div className="min-w-0">
        <p className="font-ui text-base font-semibold leading-tight text-spectral">{value}</p>
        <p className={LABEL}>{label}</p>
        {hint && <p className="text-[11px] text-parchment/50">{hint}</p>}
      </div>
    </div>
  );
}

function TalliesCard({ profile }: { profile: StudentProfile }) {
  const craft = computeCraft(profile);
  const tier = TIERS[craft.tier];
  const next = TIERS[craft.tier + 1];
  const stars = Object.values(profile.trials ?? {}).reduce((s, t) => s + (t.stars ?? 0), 0);
  const duels = Object.values(profile.duelRecord ?? {}).reduce(
    (acc, r) => ({ wins: acc.wins + r.wins, losses: acc.losses + r.losses }),
    { wins: 0, losses: 0 },
  );
  const badges = (profile.badges ?? []).filter((b) => BADGE_META[b]);

  return (
    <div className="glass rounded-2xl p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={LABEL}>Your craft</p>
          <p className="mt-0.5 font-display text-2xl text-gold">{tier.name}</p>
          <p className="text-xs text-parchment/60">
            {craft.count} of {CRAFTS.length} crafts mastered
            {next ? ` · ${next.at - craft.count} more to ${next.name}` : " · the highest rank"}
          </p>
        </div>
        <Link
          to="/app"
          className="inline-flex items-center gap-1 text-xs text-gold hover:underline"
        >
          Back to the hub <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <Tally
          icon={Flame}
          label="Daily Starters streak"
          value={`${profile.starterStreak?.count ?? 0} ${(profile.starterStreak?.count ?? 0) === 1 ? "day" : "days"}`}
          hint={profile.starterStreak?.best ? `best ${profile.starterStreak.best}` : undefined}
        />
        <Tally icon={Sparkles} label="Aurum" value={`⚜ ${profile.aurum ?? 0}`} />
        <Tally
          icon={BookMarked}
          label="Cards in your Grimoire"
          value={profile.grimoire?.length ?? 0}
        />
        <Tally
          icon={FlaskConical}
          label="Compounds forged"
          value={profile.compounds?.length ?? 0}
          hint={profile.forged?.length ? `${profile.forged.length} forged cards` : undefined}
        />
        <Tally
          icon={Star}
          label="Trial stars"
          value={stars}
          hint={`${Object.keys(profile.trials ?? {}).length} trials attempted`}
        />
        <Tally icon={Swords} label="Duel record" value={`${duels.wins} W · ${duels.losses} L`} />
      </div>

      {badges.length > 0 && (
        <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--color-border)" }}>
          <p className={`${LABEL} mb-2`}>Badges</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {badges.map((b) => (
              <span
                key={b}
                title={BADGE_META[b].desc}
                className="inline-flex items-center gap-1 text-xs text-gold"
              >
                <Award className="h-3.5 w-3.5" /> {BADGE_META[b].label}
              </span>
            ))}
          </div>
        </div>
      )}
      <p className="mt-4 text-[11px] text-parchment/50">
        These tallies are your own practice and play. They are not grades — your teacher enters
        those.
      </p>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
function ProfilePage() {
  const { uid, profile, loading } = useUserProfile();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const first =
    profile?.displayName?.split(" ")[0] ?? profile?.email?.split("@")[0] ?? "Apprentice";

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      navigate({ to: "/" });
    }
  };

  return (
    <StudentShell title="My Profile">
      <PageHeader
        eyebrow="Apprentice's Bench"
        title={`This is you, ${first}.`}
        subtitle="Your picture, your name, your account, and the tallies the Grimoire keeps about you."
        icon={CircleUser}
        hideNav
      />

      {loading && !profile ? (
        <div className="flex items-center gap-2 py-10 text-sm text-parchment/60">
          <Loader2 className="h-4 w-4 animate-spin" /> Opening your page…
        </div>
      ) : (
        <div className="space-y-4">
          <PictureCard uid={uid} profile={profile} />
          <div className="grid gap-4 lg:grid-cols-2">
            <NameCard uid={uid} profile={profile} />
            <AccountCard profile={profile} />
          </div>
          {profile && <TalliesCard profile={profile} />}

          <div className="glass flex flex-col items-start gap-3 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className={LABEL}>Session</p>
              <p className="mt-0.5 text-sm text-parchment/75">
                Signed in as {profile?.email ?? "you"}. Sessions also end on their own after 45 idle
                minutes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/class"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs text-parchment/70 hover:text-spectral"
              >
                <Users className="h-3.5 w-3.5" /> My Class
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-crimson transition-colors hover:bg-crimson/10 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" /> {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </StudentShell>
  );
}
