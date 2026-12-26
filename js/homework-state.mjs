// Local game progress: each Helsinki calendar day offers three of the four
// grade-3 subjects, with new questions. The one left out rotates daily.
// A new obligation starts on the first visit and then on the next whole
// hour after the current obligation is met. Unfinished obligations never
// stack up while the player is away; completed subjects can be prepaid.
export const HOMEWORK_SUBJECT_IDS = ['math','geography','biology','english'];
export const SUBJECTS_PER_DAY = 3;
export const QUESTIONS_PER_SUBJECT = 20;
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Helsinki', year:'numeric', month:'2-digit', day:'2-digit',
});
export function homeworkClock(now = Date.now()) {
  const d = new Date(now), parts = Object.fromEntries(calendar.formatToParts(d).map(p=>[p.type,p.value]));
  return {day:parts.year+'-'+parts.month+'-'+parts.day,hour:Math.floor(d.getTime()/3600000)};
}
// Today's choices. A subject already begun always stays available.
export function dailySubjects(state) {
  const dayNumber=Math.round(Date.parse(state.day+'T00:00:00Z')/86400000);
  const skipped=HOMEWORK_SUBJECT_IDS[(dayNumber+1)%HOMEWORK_SUBJECT_IDS.length];
  const begun=id=>!!state.subjects?.[id];
  const out=begun(skipped)?HOMEWORK_SUBJECT_IDS.findLast(id=>!begun(id)):skipped;
  return HOMEWORK_SUBJECT_IDS.filter(id=>id!==out);
}
const validQuestion = q => q && typeof q.id==='string' && typeof q.question==='string' &&
  Array.isArray(q.choices) && q.choices.length===3 && q.choices.every(c=>typeof c==='string') &&
  new Set(q.choices).size===3 && Number.isInteger(q.correct) && q.correct>=0 && q.correct<3;
export function homeworkProgress(state) {
  return HOMEWORK_SUBJECT_IDS.filter(id=>state?.subjects?.[id]?.index===QUESTIONS_PER_SUBJECT).length;
}
export function normalizeHomework(raw,now=Date.now()) {
  const c=homeworkClock(now);
  if (!raw || typeof raw!=='object' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.day) || raw.day<c.day) {
    return {...c,due:1,subjects:{}};
  }
  const subjects={};
  for(const id of HOMEWORK_SUBJECT_IDS){
    const s=raw.subjects?.[id];
    if(!s || !Array.isArray(s.questions) || s.questions.length!==QUESTIONS_PER_SUBJECT ||
       !s.questions.every(validQuestion) || new Set(s.questions.map(q=>q.id)).size!==QUESTIONS_PER_SUBJECT)continue;
    const index=Math.max(0,Math.min(QUESTIONS_PER_SUBJECT,Math.floor(Number(s.index)||0)));
    const correct=Math.max(0,Math.min(index,Math.floor(Number(s.correct)||0)));
    subjects[id]={questions:s.questions,index,correct,earned:Number.isFinite(s.earned)?s.earned:correct*2-(index-correct)};
  }
  const due=Math.max(1,Math.min(3,Math.floor(Number(raw.due)||1)));
  const hour=Number.isFinite(raw.hour)?Math.floor(raw.hour):c.hour;
  const state={day:raw.day,hour,due,subjects};
  advanceHomework(state,now);
  return state;
}
export function advanceHomework(state,now=Date.now()){
  const c=homeworkClock(now);
  if(c.day>state.day){Object.assign(state,{...c,due:1,subjects:{}});return true;}
  if(c.day!==state.day || c.hour<=state.hour)return false;
  // No double lock after a late answer, missed hours, refreshing or DST.
  // Already completed subjects cover the subsequent hour(s).
  if(homeworkProgress(state)>=state.due)state.due=Math.min(3,state.due+1);
  state.hour=c.hour;
  return true;
}
export const homeworkLocked = state => homeworkProgress(state)<state.due;
export function beginHomework(state,subject,draw,now=Date.now()){
  advanceHomework(state,now);
  if(!dailySubjects(state).includes(subject))return null;
  if(!state.subjects[subject]){
    const questions=draw(subject);
    if(!Array.isArray(questions)||questions.length!==QUESTIONS_PER_SUBJECT||!questions.every(validQuestion)||
       new Set(questions.map(q=>q.id)).size!==QUESTIONS_PER_SUBJECT)throw new Error('Invalid homework question set');
    state.subjects[subject]={questions,index:0,correct:0,earned:0};
  }
  return state.subjects[subject];
}
// Day and index are part of the button's token: a stale button or repeated
// click cannot earn twice or answer a different question after midnight.
export function answerHomework(state,subject,day,index,choice,coins,now=Date.now()){
  advanceHomework(state,now);
  const s=state.subjects[subject];
  if(day!==state.day||!s||s.index!==index||index>=QUESTIONS_PER_SUBJECT||
     !Number.isInteger(choice)||choice<0||choice>2)return null;
  const q=s.questions[index],correct=choice===q.correct;
  const delta=correct?2:-Math.min(1,Math.max(0,coins));
  s.index++;s.correct+=Number(correct);s.earned+=delta;
  return {correct,answer:q.choices[q.correct],delta,coins:coins+delta,done:s.index===QUESTIONS_PER_SUBJECT};
}
