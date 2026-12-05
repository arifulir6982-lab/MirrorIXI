import {describe,it,expect} from 'vitest';
import {addTask,classify,completeTask,currentMatch,dateKey,deleteTask,makeData,reconcile,setSchedule,statistics,undoTask,updateTask,MATCH_MS} from '../src/engine';
const at=(day:string,time:string)=>new Date(`${day}T${time}:00`).getTime();
const start=at('2026-12-04','09:00');
const setup=()=>reconcile(makeData(start),start);
describe('90-minute competition engine',()=>{
  it('starts 0-0 with position 0',()=>{const d=setup();expect(currentMatch(d,start)?.before).toBe(0);expect(d.position).toBe(0);expect(currentMatch(d,start)?.now).toBe(0);});
  it('scores exactly once per completed task, and undo removes it',()=>{let d=addTask(setup(),'Read','', 'Study',start,'t1');d=completeTask(d,'t1',start);expect(currentMatch(d,start)?.now).toBe(1);d=completeTask(d,'t1',start);expect(currentMatch(d,start)?.now).toBe(1);d=undoTask(d,'t1',start);expect(currentMatch(d,start)?.now).toBe(0);d=completeTask(d,'t1',start);expect(currentMatch(d,start)?.now).toBe(1);});
  it('wins then inherits previous score, then loses',()=>{let d=addTask(setup(),'A','','',start,'a');d=completeTask(d,'a',start);d=reconcile(d,start+MATCH_MS);expect(d.matches[0].finalized).toBe(true);expect(d.position).toBe(1);expect(currentMatch(d,start+MATCH_MS)?.before).toBe(1);expect(currentMatch(d,start+MATCH_MS)?.now).toBe(0);d=reconcile(d,start+MATCH_MS*2);expect(d.position).toBe(0);expect(d.matches[1].outcome).toBe('inactive');});
  it('penalizes inactive 0–0, but not scheduled rest',()=>{let d=reconcile(setup(),at('2026-12-04','10:30'));expect(d.position).toBe(-1);d=reconcile(d,at('2026-12-04','21:30'));expect(d.matches.length).toBe(8);expect(d.position).toBe(-8);d=reconcile(d,at('2026-12-05','08:59'));expect(d.position).toBe(-8);});
  it('rebuilds elapsed matches after downtime and finalizes once',()=>{let d=reconcile(setup(),at('2026-12-06','11:00'));expect(d.matches.length).toBe(18);expect(d.matches.filter(x=>x.finalized).length).toBe(17);expect(d.position).toBe(-17);expect(reconcile(d,at('2026-12-06','11:00'))).toEqual(d);});
  it('preserves old result on deletion, edit, and late undo',()=>{let d=completeTask(addTask(setup(),'A','','',start,'a'),'a',start);d=reconcile(d,start+MATCH_MS);d=deleteTask(d,'a',start+MATCH_MS);d=updateTask(d,'a',{title:'Updated',notes:'',category:''},start+MATCH_MS);d=undoTask(d,'a',start+MATCH_MS);expect(d.matches[0].now).toBe(1);expect(d.position).toBe(1);});
  it('carries open tasks across matches',()=>{const d=reconcile(addTask(setup(),'A','','',start,'a'),start+MATCH_MS);expect(d.tasks[0].completedAt).toBeNull();expect(d.tasks[0].deleted).toBe(false);});
  it('only applies schedule changes tomorrow',()=>{const d=setSchedule(setup(),'10:00','19:00',start);expect(d.schedules.at(-1)?.effectiveDay).toBe(dateKey(at('2026-12-05','00:00')));expect(d.matches[0].startsAt).toBe(start);});
  it('classifies draw, win, defeat and inactive correctly',()=>{expect(classify(2,2)).toEqual({outcome:'draw',delta:0});expect(classify(0,1).delta).toBe(1);expect(classify(3,1).delta).toBe(-1);expect(classify(0,0).outcome).toBe('inactive');});
  it('keeps all-time peak after a decline',()=>{let d=completeTask(addTask(setup(),'A','','',start,'a'),'a',start);d=reconcile(d,start+MATCH_MS*3);expect(d.peak).toBe(1);expect(d.position).toBe(-1);expect(statistics(d).victories).toBe(1);});
});
