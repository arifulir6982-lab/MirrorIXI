/** Pure, deterministic domain engine. All timestamps are Unix milliseconds. */
export const MATCH_MS = 90 * 60 * 1000;
export type Outcome = 'victory' | 'draw' | 'defeat' | 'inactive';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Task = { id: string; title: string; notes: string; category: string; difficulty?: Difficulty; createdAt: number; completedAt: number | null; matchId: string | null; deleted: boolean; pinned?: boolean; completedDays?: string[] };
export type Match = { id: string; startsAt: number; endsAt: number; before: number; now: number; finalized: boolean; outcome: Outcome | null; delta: number; positionAfter: number | null };
export type Schedule = { start: string; end: string; effectiveDay: string };
export type Data = { version: 1; createdAt: number; schedules: Schedule[]; tasks: Task[]; matches: Match[]; position: number; peak: number; nickname: string };
export const defaultSchedule: Schedule = { start: '09:00', end: '21:00', effectiveDay: '0000-01-01' };
export const dateKey = (timestamp: number) => { const d = new Date(timestamp); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export const hhmm = (s: string) => { const [h,m] = s.split(':').map(Number); return h * 60 + m; };
export function validSchedule(start: string, end: string) { return hhmm(end) > hhmm(start) && (hhmm(end) - hhmm(start)) >= 90 && (hhmm(end) - hhmm(start)) % 90 === 0; }
export function scheduleFor(day: string, schedules: Schedule[]) { return [...schedules].filter(s => s.effectiveDay <= day).sort((a,b) => b.effectiveDay.localeCompare(a.effectiveDay))[0] ?? defaultSchedule; }
export function windowsForDay(dayAt: number, schedule: Schedule) {
  const day = new Date(dayAt); day.setHours(0,0,0,0);
  const base = day.getTime(); const startM = hhmm(schedule.start), endM = hhmm(schedule.end);
  const startsAt = new Date(base); startsAt.setMinutes(startM);
  const windows: { startsAt: number; endsAt: number }[] = [];
  for(let min = startM; min + 90 <= endM; min += 90) {
    const a = new Date(base); a.setMinutes(min);
    const b = new Date(base); b.setMinutes(min + 90);
    windows.push({ startsAt: a.getTime(), endsAt: b.getTime() });
  }
  return windows;
}
export function makeData(now: number): Data { return { version: 1, createdAt: now, schedules: [defaultSchedule], tasks: [], matches: [], position: 0, peak: 0, nickname: 'ARIF' }; }
export function classify(before: number, now: number): { outcome: Outcome; delta: number } {
  if (now === 0) return { outcome: 'inactive', delta: -1 };
  if (now > before) return { outcome: 'victory', delta: 1 };
  if (now === before) return { outcome: 'draw', delta: 0 };
  return { outcome: 'defeat', delta: -1 };
}
export function reconcile(original: Data, now: number): Data {
  const data = structuredClone(original);
  if (now < data.createdAt) return data;
  // Calendar windows are deterministic; do not invent matches prior to account creation.
  const start = new Date(data.createdAt); start.setHours(0,0,0,0);
  const today = new Date(now); today.setHours(0,0,0,0);
  let previous = data.matches.at(-1);
  for (let d = new Date(start); d.getTime() <= today.getTime(); d.setDate(d.getDate() + 1)) {
    const day = dateKey(d.getTime());
    for(const window of windowsForDay(d.getTime(), scheduleFor(day, data.schedules))) {
      if(window.endsAt <= data.createdAt || window.startsAt > now) continue;
      const id = `m-${window.startsAt}`;
      let match = data.matches.find(m => m.id === id);
      if(!match) {
        match = { id, ...window, before: previous?.now ?? 0, now: 0, finalized: false, outcome: null, delta: 0, positionAfter: null };
        data.matches.push(match);
      }
      if (!match.finalized && now >= match.endsAt) {
        const result = classify(match.before, match.now);
        match.outcome = result.outcome;
        match.delta = result.delta;
        data.position += result.delta;
        data.peak = Math.max(data.position, data.peak);
        match.positionAfter = data.position;
        match.finalized = true;
      }
      previous = match;
    }
  }
  return data;
}
export function currentMatch(data: Data, now: number): Match | undefined { return data.matches.find(m => !m.finalized && m.startsAt <= now && m.endsAt > now); }
export function completeTask(original: Data, id: string, now: number): Data {
  const data = reconcile(original, now); const match = currentMatch(data, now);
  const task = data.tasks.find(t => t.id === id);
  const day = dateKey(now);
  if(!match || !task || task.deleted || (task.pinned ? (task.completedDays ?? []).includes(day) : task.completedAt !== null)) return data;
  task.completedAt = now; task.matchId = match.id;
  if(task.pinned) task.completedDays = [...new Set([...(task.completedDays ?? []), day])];
  match.now++;
  return data;
}
export function undoTask(original: Data, id: string, now: number): Data {
  const data = reconcile(original, now); const match = currentMatch(data, now);
  const task = data.tasks.find(t => t.id === id);
  if(!match || !task || task.deleted || task.matchId !== match.id || task.completedAt === null) return data;
  if(task.pinned) task.completedDays = (task.completedDays ?? []).filter(day => day !== dateKey(task.completedAt!));
  task.completedAt = null; task.matchId = null; match.now = Math.max(0, match.now-1);
  return data;
}
export function addTask(original: Data, title: string, notes: string, category: string, now: number, id: string, difficulty: Difficulty = 'medium'): Data {
  const data = reconcile(original, now);
  if (!title.trim()) return data;
  data.tasks.unshift({ id, title: title.trim(), notes: notes.trim(), category: category.trim(), difficulty, createdAt: now, completedAt: null, matchId: null, deleted: false, pinned: false, completedDays: [] });
  return data;
}
export function setTaskPinned(original: Data, id: string, pinned: boolean, now: number): Data {
  const data = reconcile(original, now); const task = data.tasks.find(t => t.id === id);
  if(task && !task.deleted) {
    task.pinned = pinned;
    if(pinned && task.completedAt !== null && dateKey(task.completedAt) === dateKey(now)) task.completedDays = [...new Set([...(task.completedDays ?? []), dateKey(now)])];
  }
  return data;
}
export function taskCompletedOn(task: Task, now: number): boolean {
  return task.pinned ? (task.completedDays ?? []).includes(dateKey(now)) : task.completedAt !== null;
}
export function updateTask(original: Data, id: string, patch: {title: string; notes: string; category: string; difficulty?: Difficulty}, now: number): Data {
  const data = reconcile(original, now); const task = data.tasks.find(t => t.id === id);
  if (task && !task.deleted && patch.title.trim()) Object.assign(task, {title: patch.title.trim(), notes: patch.notes.trim(), category: patch.category.trim(), ...(patch.difficulty ? { difficulty: patch.difficulty } : {})});
  return data;
}
export function deleteTask(original: Data, id: string, now: number): Data {
  const data = reconcile(original, now); const task = data.tasks.find(t => t.id === id);
  if(task) task.deleted = true; // Soft delete keeps completed match audit data and prevents score manipulation.
  return data;
}
export function setSchedule(original: Data, start: string, end: string, now: number): Data {
  const data = reconcile(original, now);
  if(!validSchedule(start, end)) return data;
  // Changes apply from tomorrow; today's matches cannot be erased or changed.
  const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate()+1);
  const day = dateKey(tomorrow.getTime());
  data.schedules = data.schedules.filter(s => s.effectiveDay !== day);
  data.schedules.push({ start, end, effectiveDay: day });
  return data;
}
export function projected(data: Data, now: number) { const match = currentMatch(data, now); return data.position + (match ? classify(match.before, match.now).delta : 0); }
export function statistics(data: Data) {
  const completed = data.matches.filter(m => m.finalized);
  let longest = 0, streak = 0;
  for(const match of completed) { streak = match.outcome === 'victory' ? streak+1 : 0; longest=Math.max(longest,streak); }
  return { total: completed.length, goals: completed.reduce((n,m)=>n+m.now,0), victories: completed.filter(m=>m.outcome==='victory').length, draws: completed.filter(m=>m.outcome==='draw').length, defeats: completed.filter(m=>m.outcome==='defeat').length, inactive: completed.filter(m=>m.outcome==='inactive').length, streak, longest };
}
