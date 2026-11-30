import { createFileRoute } from "@tanstack/react-router";
import { SchoolDoor } from "../components/SchoolDoor";

/**
 * School-code signup — the three-step School Door (school code → class code →
 * account). A teacher's share link prefills both codes:
 * `/school-signup?school=LSBTST&code=ABC123`.
 */
export const Route = createFileRoute("/school-signup")({
  validateSearch: (s: Record<string, unknown>): { code?: string; school?: string } => ({
    ...(typeof s.code === "string" && s.code.length > 0 ? { code: s.code } : {}),
    ...(typeof s.school === "string" && s.school.length > 0 ? { school: s.school } : {}),
  }),
  component: SchoolSignupPage,
});

function SchoolSignupPage() {
  const { code, school } = Route.useSearch();
  return <SchoolDoor initialCode={code} initialSchoolCode={school} />;
}
