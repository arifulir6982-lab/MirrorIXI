import {describe,it,expect} from 'vitest';
import {addTask,classify,completeTask,competitiveMatches,currentMatch,dateKey,deleteTask,kickoff,makeData,practiceSummary,reconcile,setMode,statistics,taskCompletedOn,setTaskPinned,undoTask,updateTask,MATCH_MS} from '../src/engine';
const at=(day:string,time:string)=>new Date(`${day}T${time}:00`).getTime();
const start=at('2026-12-04','09:00');
const setup=()=>makeData(start);

describe('practice and deliberate competition',()=>{
  it('defaults to practice, never runs a timer, and keeps a week of inactivity penalty-free',()=>{
    const d=setup();
    expect(d.mode).toBe('practice');
    expect(currentMatch(d,start)).toBeUndefined();
    const returned=reconcile(d,at('2026-12-11','18:00'));
    expect(returned.matches).toEqual([]);
    expect(returned.position).toBe(0);
    expect(returned.mode).toBe('practice');
  });
  it('records practice completions once and preserves daily history',()=>{
    let d=addTask(setup(),'Read','','Study',start,'t1');
    d=completeTask(d,'t1',start);
    d=completeTask(d,'t1',start+1000);
    expect(d.practiceRecords).toHaveLength(1);
    expect(d.practiceRecords?.[0].day).toBe(dateKey(start));
    expect(d.practiceRecords?.[0].taskTitle).toBe('Read');
    d=reconcile(d,at('2026-12-05','09:00'));
    expect(d.practiceRecords).toHaveLength(1);
    expect(d.matches).toHaveLength(0);
  });
  it('counts recurring pinned-task completions on separate days',()=>{
    let d=setTaskPinned(addTask(setup(),'Habit','','',start,'habit'),'habit',true,start);
    d=completeTask(d,'habit',start);
    expect(taskCompletedOn(d.tasks[0],start)).toBe(true);
    const tomorrow=at('2026-12-05','09:00');
    d=completeTask(d,'habit',tomorrow);
    expect(d.practiceRecords).toHaveLength(2);
    expect(new Set(d.practiceRecords?.map(x=>x.day)).size).toBe(2);
  });
  it('switching to competition does not start a timer; manual kickoff starts a 90-minute match',()=>{
    let d=setMode(setup(),'competition',start);
    expect(currentMatch(d,start)).toBeUndefined();
    d=reconcile(d,start+MATCH_MS*2);
    expect(d.matches).toHaveLength(0);
    d=kickoff(d,start+MATCH_MS*2,'manual-1');
    expect(currentMatch(d,start+MATCH_MS*2)?.endsAt).toBe(start+MATCH_MS*3);
    expect(currentMatch(d,start+MATCH_MS*2)?.before).toBe(0);
  });
  it('persists an active match through serialization and refresh reconciliation',()=>{
    let d=kickoff(setMode(setup(),'competition',start),start,'persisted');
    d=JSON.parse(JSON.stringify(d));
    d=reconcile(d,start+30*60*1000);
    expect(d.mode).toBe('competition');
    expect(currentMatch(d,start+30*60*1000)?.id).toBe('persisted');
    expect(currentMatch(d,start+30*60*1000)?.endsAt).toBe(start+MATCH_MS);
  });
  it('routes task completions to practice records or the active competitive score',()=>{
    let d=addTask(setup(),'Task','','',start,'task');
    d=completeTask(d,'task',start);
    expect(d.practiceRecords).toHaveLength(1);
    expect(d.matches).toHaveLength(0);
    d=addTask(setMode(d,'competition',start),'Match task','','',start,'match-task');
    d=kickoff(d,start,'m1');
    d=completeTask(d,'match-task',start+1);
    expect(currentMatch(d,start+1)?.now).toBe(1);
    expect(d.practiceRecords).toHaveLength(1);
  });
  it('early termination records an incomplete match without a loss and returns to practice',()=>{
    let d=kickoff(setMode(setup(),'competition',start),start,'m1');
    d=completeTask(addTask(d,'Task','','',start,'task'),'task',start+1);
    d=setMode(d,'practice',start+10*60*1000);
    expect(d.matches[0]).toMatchObject({finalized:true,outcome:'incomplete',delta:0,now:1});
    expect(d.position).toBe(0);
    expect(d.mode).toBe('practice');
    expect(currentMatch(d,start+10*60*1000)).toBeUndefined();
  });
  it('finalizes a deliberately activated match at 90 minutes then returns to practice',()=>{
    let d=kickoff(setMode(setup(),'competition',start),start,'m1');
    d=completeTask(addTask(d,'Task','','',start,'task'),'task',start+1);
    d=reconcile(d,start+MATCH_MS);
    expect(d.matches[0]).toMatchObject({finalized:true,outcome:'victory',delta:1});
    expect(d.position).toBe(1);
    expect(d.mode).toBe('practice');
    d=reconcile(d,start+MATCH_MS*8);
    expect(d.matches).toHaveLength(1);
    expect(d.position).toBe(1);
  });
  it('does not score unfinished legacy scheduled sessions during migration',()=>{
    const d=setup();
    d.matches.push({id:'m-legacy',startsAt:start,endsAt:start+MATCH_MS,before:0,now:0,finalized:false,outcome:null,delta:0,positionAfter:null});
    const migrated=reconcile(d,start+MATCH_MS*2);
    expect(migrated.matches).toHaveLength(1);
    expect(migrated.matches[0]).toMatchObject({finalized:true,outcome:'incomplete',delta:0});
    expect(migrated.position).toBe(0);
  });
  it('preserves finalized historical competitive losses',()=>{
    const d=setup();
    d.matches.push({id:'old-loss',startsAt:start-MATCH_MS,endsAt:start,before:1,now:0,finalized:true,outcome:'inactive',delta:-1,positionAfter:-1});
    d.position=-1;
    const migrated=reconcile(d,start+MATCH_MS*3);
    expect(migrated.matches).toEqual(d.matches);
    expect(migrated.position).toBe(-1);
    expect(statistics(migrated).inactive).toBe(1);
  });
  it('excludes incomplete matches from competitive selectors and all career statistics',()=>{
    const d=setup();
    d.matches=[
      {id:'win',startsAt:start,endsAt:start+MATCH_MS,before:0,now:1,finalized:true,outcome:'victory',delta:1,positionAfter:1,manual:true},
      {id:'early-a',startsAt:start+MATCH_MS,endsAt:start+MATCH_MS*2,before:1,now:0,finalized:true,outcome:'incomplete',delta:0,positionAfter:1,manual:true},
      {id:'early-b',startsAt:start+MATCH_MS*2,endsAt:start+MATCH_MS*3,before:1,now:0,finalized:true,outcome:'incomplete',delta:0,positionAfter:1,manual:true},
      {id:'loss',startsAt:start+MATCH_MS*3,endsAt:start+MATCH_MS*4,before:1,now:0,finalized:true,outcome:'defeat',delta:-1,positionAfter:0,manual:true},
    ];
    expect(competitiveMatches(d).map(match=>match.id)).toEqual(['win','loss']);
    expect(statistics(d)).toMatchObject({total:2,victories:1,draws:0,defeats:1,inactive:0,goals:1});
    expect(d.matches.filter(match=>match.finalized)).toHaveLength(4);
  });
  it('summarizes recorded practice across the last seven days and preserves the all-time daily best',()=>{
    const d=setup();
    d.practiceRecords=[
      ...[1,2,3].map(n=>({id:`old-${n}`,taskId:'t',completedAt:start,day:'2026-12-01'})),
      ...[1,2].map(n=>({id:`week-${n}`,taskId:'t',completedAt:start,day:'2026-12-05'})),
      {id:'today',taskId:'t',completedAt:start,day:'2026-12-10'},
      {id:'today',taskId:'t',completedAt:start+1,day:'2026-12-10'},
    ];
    const summary=practiceSummary(d,at('2026-12-10','18:00'));
    expect(summary).toMatchObject({today:1,week:3,bestDay:3});
    expect(summary.activity).toHaveLength(7);
    expect(summary.activity.map(day=>day.count)).toEqual([0,2,0,0,0,0,1]);
  });
  it('preserves old result on deletion, edit, and late undo',()=>{
    let d=kickoff(setMode(setup(),'competition',start),start,'m1');
    d=completeTask(addTask(d,'A','','',start,'a'),'a',start+1);
    d=reconcile(d,start+MATCH_MS);
    d=deleteTask(d,'a',start+MATCH_MS);
    d=updateTask(d,'a',{title:'Updated',notes:'',category:''},start+MATCH_MS);
    d=undoTask(d,'a',start+MATCH_MS);
    expect(d.matches[0].now).toBe(1);
    expect(d.position).toBe(1);
  });
  it('supports undo in a live competition and pinned completion across days',()=>{
    let d=kickoff(setMode(setup(),'competition',start),start,'m1');
    d=setTaskPinned(addTask(d,'Habit','','',start,'habit'),'habit',true,start);
    d=completeTask(d,'habit',start+1);
    expect(currentMatch(d,start+1)?.now).toBe(1);
    d=undoTask(d,'habit',start+2);
    expect(currentMatch(d,start+2)?.now).toBe(0);
    const nextDay=at('2026-12-05','09:00');
    expect(taskCompletedOn(d.tasks[0],nextDay)).toBe(false);
  });
  it('keeps threat levels and classification rules',()=>{
    let d=addTask(setup(),'Hard task','','',start,'hard','hard');
    expect(d.tasks[0].difficulty).toBe('hard');
    d=updateTask(d,'hard',{title:'Updated',notes:'',category:'',difficulty:'easy'},start);
    expect(d.tasks[0].difficulty).toBe('easy');
    expect(classify(2,2)).toEqual({outcome:'draw',delta:0});
    expect(classify(3,1).delta).toBe(-1);
  });
});
