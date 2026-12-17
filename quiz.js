const $ = selector => document.querySelector(selector);
const icons = {
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.4M3 12h.4M3 18h.4',
  restart:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-4M14 9q2-3 4-3h3m-3-3 3 3-3 3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3c-1 .7-2 .9-2 2.7M12 17h.01',
  check:'M4 12l5 5L20 6', x:'M5 5l14 14M5 19 19 5',
  skip:'M5 5l10 7-10 7Z M19 5v14',fit:'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5'
};
function icon(key){
  return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
}
document.querySelectorAll('i').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const map = $('#map'), land = $('#land'), dialog = $('dialog');
const stateOutline = $('#state-outline');
const names = Object.keys(states), regions = {};
const guides = {
  Massachusetts:[897,170,985,157], 'Rhode Island':[904,184,985,192],
  Connecticut:[885,191,985,227], 'New Jersey':[863,229,985,262],
  Delaware:[853,259,985,297], Maryland:[838,271,985,332]
};
for(const name of names){
  const group = document.createElementNS(map.namespaceURI,'g');
  group.setAttribute('aria-label',name);
  group.innerHTML = `<path d="${states[name]}"/>`;
  if(guides[name]){
    const [x,y,cx,cy]=guides[name];
    group.innerHTML+=`<line x1="${x}" y1="${y}" x2="${cx}" y2="${cy}"/><circle cx="${cx}" cy="${cy}" r="13"/>`;
  }
  group.onclick=()=>{if(!reverse && !dragged) answer(name)};
  group.onkeydown=e=>{
    if(!reverse && ['Enter',' '].includes(e.key)){e.preventDefault();answer(name)}
  };
  regions[name]=group;
  land.insertBefore(group,stateOutline);
}
function paintOutline(){
  const feedback=land.querySelector('.state.reveal,.state.confirmed');
  const focused=map.classList.contains('play')?land.querySelector('.state:focus-visible'):null;
  const region=feedback || focused;
  stateOutline.replaceChildren();
  if(!region)return;
  const kind=region.classList.contains('reveal')?'reveal':region.classList.contains('confirmed')?'confirmed':'focused';
  stateOutline.setAttribute('class',kind);
  // Keep the outline above neighboring states without moving interactive regions.
  for(const shape of region.querySelectorAll('path,circle')){
    stateOutline.append(shape.cloneNode(false));
  }
}
map.addEventListener('focusin',paintOutline);
map.addEventListener('focusout',paintOutline);
const shuffled = array => {
  const result = array.slice();
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
};
let order, index, reverse, results, skipped, answered, timer;
let feedbackDelay=0;
let hard=false, wrongGuesses=0;
const reviewingSkipped = () => index>=order.length;
const currentState = () => reviewingSkipped()?skipped[index-order.length]:order[index];
const hasProgress = () => index>0 || answered || wrongGuesses>0;
function updatePrompt(){
  const showTries=!answered && !reverse && !hard;
  $('#tries').hidden=!showTries;
  if(answered)return;
  const instruction=$('#instruction');
  instruction.classList.remove('correct-feedback');
  instruction.textContent=reverse?'Highlighted state':showTries && wrongGuesses?'Try again':'Find this state';
  if(showTries){
    const remaining=3-wrongGuesses;
    $('#tries-count').textContent=remaining;
    $('#tries-label').textContent=remaining===1?'try left':'tries left';
    $('#tries').classList.toggle('last-try',remaining===1);
  }
}
function paintMap(){
  const target=currentState();
  for(const name of names){
    const region=regions[name];
    const result=results.get(name);
    region.setAttribute('class','state');
    if(reverse || !hard){
      if(result==='correct')region.classList.add('good');
      if(result==='incorrect')region.classList.add('bad');
    }
    if(name===target){
      if(reverse && !answered)region.classList.add('target');
      if(answered && result==='correct')region.classList.add('confirmed');
      if(answered && result==='incorrect')region.classList.add('reveal');
    }
  }
  paintOutline();
}
function changeDifficulty(isHard){
  if(isHard===hard)return;
  const difficulty=isHard?'Hard':'Easy';
  modal(`Switch to ${difficulty} mode?`, 'Your current round will end and your score and progress will reset. You’ll start a shuffled round of all 50 states.', `Switch to ${difficulty}`, ()=>{
    hard=isHard;
    start(false);
  });
}
$('#easy').onclick=()=>changeDifficulty(false);
$('#hard').onclick=()=>changeDifficulty(true);

function start(mode, questions=shuffled(names)){
  clearTimeout(timer);
  feedbackDelay=0;
  reverse=mode;
  index=0;
  results=new Map();
  skipped=[];
  order=questions;
  $('progress').max=order.length;
  $('#find').setAttribute('aria-pressed',!reverse);
  $('#name').setAttribute('aria-pressed',reverse);
  $('#easy').setAttribute('aria-pressed',!hard);
  $('#hard').setAttribute('aria-pressed',hard);
  $('#choices').hidden=!reverse;
  $('#difficulty').hidden=reverse;
  render();
}
function render(){
  answered=false;
  wrongGuesses=0;
  resetMap();
  const target=currentState();
  const onReview=reviewingSkipped();
  map.classList.toggle('play',!reverse);
  paintMap();
  for(const name of names){
    const region=regions[name];
    region.setAttribute('tabindex',reverse?'-1':'0');
    region.setAttribute('role',reverse?'img':'button');
  }
  updatePrompt();
  $('h1').textContent=reverse?'Which state?':target;
  $('.badge i').innerHTML=icon(reverse?'list':'pin');
  $('#question-label').textContent=onReview?'Skipped state':'Question';
  $('#number').textContent=(onReview?index-order.length:index)+1;
  $('#total').textContent=' / '+(onReview?skipped.length:order.length);
  $('#skipped-count').textContent=!onReview && skipped.length?`${skipped.length} saved for later`:'';
  $('#skip').classList.remove('next');
  $('#skip').innerHTML=onReview?'Leave blank':'Skip '+icon('skip');
  $('#skip').title=onReview?'Leave this state unanswered':'Save this state for the end of the round';
  $('#choices').replaceChildren();
  if(reverse){
    const others=shuffled(names.filter(n=>n!==target)).slice(0,4);
    for(const name of shuffled([target,...others])){
      const button=document.createElement('button');
      button.textContent=name;
      button.onclick=()=>answer(name);
      $('#choices').append(button);
    }
  }
  scores();
}
function scores(){
  const outcomes=[...results.values()];
  $('#right').textContent=outcomes.filter(result=>result==='correct').length;
  $('#wrong').textContent=outcomes.filter(result=>result==='incorrect').length;
  $('progress').value=results.size;
}
function answer(choice){
  if(answered)return;
  const target=currentState(), correct=choice===target;
  if(!reverse && !hard && !correct){
    wrongGuesses++;
    if(wrongGuesses<3){
      updatePrompt();
      regions[choice].animate([{fill:'#dc504c'},{offset:0.5,fill:'#dc504c'},{}],450);
      return;
    }
  }
  answered=true;
  updatePrompt();
  results.set(target,correct?'correct':'incorrect');
  map.classList.remove('play');
  paintMap();
  for(const button of $('#choices').children){
    if(button.textContent===target)button.classList.add('good');
    else if(button.textContent===choice)button.classList.add('bad');
  }
  const instruction=$('#instruction');
  if(correct){
    instruction.classList.add('correct-feedback');
    instruction.innerHTML=icon('check')+'<span>Correct! +1 point</span>';
  }else{
    instruction.textContent='Incorrect · Answer';
    $('.badge i').innerHTML=icon('x');
  }
  $('h1').textContent=target;
  $('#skip').textContent=index===order.length+skipped.length-1?'Results':'Next →';
  $('#skip').removeAttribute('title');
  $('#skip').classList.add('next');
  scores();
  if(!correct)resetMap();
  feedbackDelay=correct?1200:1500;
  timer=setTimeout(next,feedbackDelay);
}
function next(){
  clearTimeout(timer);
  feedbackDelay=0;
  if(index===order.length+skipped.length-1){
    const missed=missedStates();
    const unanswered=[...results.values()].filter(result=>result==='unanswered').length;
    let review=missed.length?'<p>Review these states</p><div>'+missed.join(', ')+'</div>':'You matched every state!';
    if(unanswered)review+=`<p>${unanswered} left unanswered.</p>`;
    scores();
    $('#skipped-count').textContent='';
    $('#skip').textContent='Results';
    $('#skip').removeAttribute('title');
    $('#skip').classList.add('next');
    modal(`${order.length-missed.length} out of ${order.length} correct`,review,'Play all 50',()=>start(reverse),missed.length>0);
  }else{
    index++;
    render();
  }
}
function missedStates(){
  return order.filter(name=>results.get(name)!=='correct');
}
function modal(title,description,label,action,allowRetry=false){
  clearTimeout(timer);
  $('h2').textContent=title;
  $('#description').innerHTML=description;
  $('#retry').hidden=!allowRetry;
  $('#cancel').hidden=!action;
  $('#confirm').textContent=label;
  $('#confirm').onclick=()=>{dialog.close();action?.()};
  dialog.showModal();
}
dialog.addEventListener('close',()=>{
  // Resume the feedback interval if the player dismissed a dialog mid-answer.
  if(feedbackDelay && !dialog.open){
    clearTimeout(timer);
    timer=setTimeout(next,feedbackDelay);
  }
});
$('#retry').onclick=()=>{
  dialog.close();
  start(reverse,shuffled(missedStates()));
};
$('#cancel').onclick=()=>dialog.close();
$('#skip').onclick=()=>{
  if(!answered){
    const target=currentState();
    if(reviewingSkipped()){
      results.set(target,'unanswered');
      answered=true;
      updatePrompt();
      map.classList.remove('play');
      paintMap();
      $('#instruction').textContent='Left unanswered';
    }else{
      skipped.push(target);
    }
  }
  next();
};
function newRound(mode){
  if(!hasProgress())return start(mode);
  modal('Start a new round?','This will clear your score and shuffle all 50 states.','Start round',()=>start(mode));
}
$('#restart').onclick=()=>{
  const reset=()=>start(reverse,shuffled(order));
  if(!hasProgress())return reset();
  modal('Restart this round?','This will clear your score and shuffle the states in this round.','Restart',reset);
};
$('#shuffle').onclick=()=>newRound(reverse);
$('#find').onclick=()=>{if(reverse)newRound(false)};
$('#name').onclick=()=>{if(!reverse)newRound(true)};
$('#help').onclick=()=>modal('How to play',`
  <p><b>Find the State</b> – Click the named state on the map. The linked circles also select small states.</p>
  <p><b>Name the State</b> – Choose the highlighted state’s name from five options.</p>
  <p><b>Easy</b> gives you three tries per state. Any correct guess earns the point. Hard and Name the State give you one try.</p>
  <p>The quiz advances automatically after showing the answer.</p>
  <p>When you miss a state, its location is revealed in red. <b>Easy</b> and <b>Name the State</b> keep the result colors on the map between questions. Changing difficulty starts a new round after you confirm.</p>
  <p>Each new round starts in random order. Restart reshuffles the states in your current round. Shuffle starts a new round of all 50 states.</p>
  <p>Use <b>Skip</b> to save a state for the end of the round. On your second pass, <b>Leave blank</b> marks a state as unanswered. Choose <b>Retry Missed States</b> in your results to practice incorrect and unanswered states.</p>
  <p>Scroll over the map or use the + and − buttons to zoom. Drag to move the zoomed map.</p>`,'Got it');

let scale, dx, dy, drag, dragged;
function position(){
  dx=Math.max(-515*(scale-1),Math.min(515*(scale-1),dx));
  dy=Math.max(-310*(scale-1),Math.min(310*(scale-1),dy));
  land.setAttribute('transform',`translate(${dx+497*(1-scale)} ${dy+307*(1-scale)}) scale(${scale})`);
  map.style.touchAction=scale>1?'none':'manipulation';
  $('.plane').style.display=scale>1?"none":"";
  $('.compass').style.display=scale>1?"none":"";
}
function resetMap(){scale=1;dx=dy=0;position()}
function zoom(factor, anchorX=497, anchorY=307){
  const old=scale;
  scale=Math.max(1,Math.min(6,old*factor));
  const ratio=scale/old;
  dx=dx*ratio+(anchorX-497)*(1-ratio);
  dy=dy*ratio+(anchorY-307)*(1-ratio);
  position();
}
$('#plus').onclick=()=>zoom(1.6);
$('#minus').onclick=()=>zoom(1/1.6);
$('#reset').onclick=resetMap;
map.addEventListener('wheel',e=>{
  if(e.ctrlKey || !e.deltaY)return;
  e.preventDefault();
  const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
  const units=e.deltaMode===1?16:e.deltaMode===2?map.clientHeight:1;
  zoom(Math.exp(-e.deltaY*units*0.002),point.x,point.y);
},{passive:false});
map.onpointerdown=e=>{
  dragged=false;
  if(scale>1)drag={x:e.clientX,y:e.clientY,dx,dy};
};
map.onpointermove=e=>{
  if(!drag)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(Math.hypot(x,y)<5&&!dragged)return;
  dragged=true;
  map.setPointerCapture(e.pointerId);
  dx=drag.dx+x/map.getScreenCTM().a;
  dy=drag.dy+y/map.getScreenCTM().a;
  position();
};
map.onpointerup=map.onpointercancel=()=>drag=null;
start(false);
