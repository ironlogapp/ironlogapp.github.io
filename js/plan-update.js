// «حدّث برنامجي»: rebuilds one suggested program with the rules of its own kind (gym, home dumbbells, no equipment).
// glal, Dec 24: updating never turns the gym program into the home one, or the other way round, whatever the latest answers are. Pure.
import { suggestPlan, PLAN_VERSION, planVersionOf } from './plan.js';
import { bwProgram, homePlan, BW_PLAN_VERSION } from './bw-plan.js';
import { BY_ID } from './bw-ladders.js';

// Every exercise is on a no-equipment ladder and at least one exists only there: a home program that lost its mark (shared by code).
export function isHomeProgram(days) {
  const xs = (days || []).flatMap((d) => d.items || []).map((it) => BY_ID[it.ex]);
  return xs.length > 0 && xs.every(Boolean) && xs.some((x) => !x.lib);
}
// The kind a program was built for. Programs saved before this was stored are read from their exercises.
export function programKind(prog, exMap = {}) {
  if (!prog) return null;
  if (['gym', 'home_db', 'bodyweight'].includes(prog.equipment)) return prog.equipment;
  if (isHomeProgram(prog.days)) return 'bodyweight';
  const eq = (prog.days || []).flatMap((d) => d.items || []).map((it) => exMap[it.ex]?.equipment).filter(Boolean);
  return eq.some((e) => ['barbell', 'machine', 'cable'].includes(e)) || !eq.length ? 'gym' : 'home_db';
}
export const versionFor = (kind) => (kind === 'bodyweight' ? BW_PLAN_VERSION : PLAN_VERSION);
export const isOldPlan = (prog, exMap) => !!(prog && prog.suggested && (programKind(prog, exMap) === 'bodyweight' ? prog.planVersion || 1 : planVersionOf(prog)) < versionFor(programKind(prog, exMap)));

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
// The suggested program for a set of answers, whatever the place: gym, home dumbbells, or no equipment.
export const planFor = (profile) => (profile.equipment === 'bodyweight' ? homePlan(profile) : suggestPlan(profile));
