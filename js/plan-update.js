// «حدّث برنامجي»: rebuilds one suggested program with the rules of its own kind (gym, home dumbbells, no equipment).
// glal, Dec 24: updating never turns the gym program into the home one, or the other way round, whatever the latest answers are. Pure.
import { suggestPlan, PLAN_VERSION } from './plan.js';
import { bwProgram, BW_PLAN_VERSION } from './bw-plan.js';

// The kind a program was built for. Programs saved before this was stored are read from their exercises.
export function programKind(prog, exMap = {}) {
  if (!prog) return null;
  if (['gym', 'home_db', 'bodyweight'].includes(prog.equipment)) return prog.equipment;
  const eq = (prog.days || []).flatMap((d) => d.items || []).map((it) => exMap[it.ex]?.equipment).filter(Boolean);
  return eq.some((e) => ['barbell', 'machine', 'cable'].includes(e)) || !eq.length ? 'gym' : 'home_db';
}
export const versionFor = (kind) => (kind === 'bodyweight' ? BW_PLAN_VERSION : PLAN_VERSION);
export const isOldPlan = (prog, exMap) => !!(prog && prog.suggested && (prog.planVersion || 1) < versionFor(programKind(prog, exMap)));

// The answers to rebuild from: the program's own kind, and when the latest answers were for another kind, the program's own days and length too.
export function planProfile(prog, profile, exMap) {
  const kind = programKind(prog, exMap);
  if (profile.equipment === kind) return { ...profile };
  return { ...profile, equipment: kind, days: prog.made?.days || prog.perWeek || (prog.days || []).length || profile.days, session: prog.made?.session || (kind === 'bodyweight' ? 45 : 60) };
}
// The updated program: same id, same place in the list, new days. The other programs are not touched.
export function updatedProgram(prog, profile, exMap, clone) {
  const p = planProfile(prog, profile, exMap), kind = p.equipment;
  const { program } = kind === 'bodyweight' ? bwProgram(p) : suggestPlan(p);
  return { ...prog, name: program.name, perWeek: program.perWeek, equipment: kind, made: { days: p.days, session: p.session }, planVersion: versionFor(kind), days: clone(program).days };
}
