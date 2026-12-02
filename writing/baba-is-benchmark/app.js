/* Buildless, local-only report. Text in model traces is always rendered as text. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const staticDelivery=document.documentElement.dataset.delivery==='static';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const number=n=>new Intl.NumberFormat('en-US').format(n);
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const pct=(a,b)=>(100*a/b).toFixed(1)+'%';
let data, runs, tasks, currentRun, currentTask, episode, playback, referencePlayback;
let states=[],referenceStates=[],images={},referenceImages={},action=0,referenceAction=0;
let loadSerial=0,referenceSerial=0,timer=null,referenceTimer=null,logNodes=[],selectedSeq=null;
let concepts=new Map();
let installedSprites=false,heroReplay=null;
const spriteCatalogCache=new Map(),imageCache=new WeakMap();
const outcomeCache=new Map();
const colors={baba:'#ededed',keke:'#d78b8b',flag:'#efcf57',wall:'#7a647d',rock:'#b9a18b',water:'#598bdb',lava:'#e66d41',skull:'#c96872',key:'#ead064',door:'#bf985b',love:'#e7a0bc',grass:'#548950',ice:'#8ac4d4',tile:'#282332',ghost:'#b3c1c3'};

async function fetchJSON(path){const r=await fetch(path);let v;try{if(path.endsWith('.gz')){let bytes=new Uint8Array(await r.arrayBuffer());if(bytes[0]===31&&bytes[1]===139){if(typeof DecompressionStream==='undefined')throw new Error('Please use a current browser to open compressed replay data.');bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());}v=JSON.parse(new TextDecoder().decode(bytes));}else v=await r.json();}catch(e){throw new Error(staticDelivery?'Replay data could not be loaded. '+e.message:'The local report server did not return JSON. Launch tools/serve_continuous_report.py to use replay playback.');}if(!r.ok)throw new Error(v.error||'Request failed');return v;}
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toast.timeout);toast.timeout=setTimeout(()=>$('toast').hidden=true,3500);}
function download(value,name,type='application/json'){const blob=new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)],{type});downloadBlob(blob,name);}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function option(value,label){const o=el('option','',label);o.value=value;return o;}
function duration(sec){return sec>=3600?(sec/3600).toFixed(1)+'h':sec>=60?Math.round(sec/60)+'m':Math.round(sec)+'s';}
function outcomes(run,world=''){return run.outcomes.filter(o=>tasks.has(o.task)&&(!world||tasks.get(o.task).world===world));}
function groupRuns(group){return group.runs.map(id=>runs.get(id)).sort((a,b)=>a.rep-b.rep);}
function groupFor(run){return data.groups.find(g=>g.id===run.group);}

const svgNS='http://www.w3.org/2000/svg';
function svgNode(tag,attrs,text){const n=document.createElementNS(svgNS,tag);for(const [k,v]of Object.entries(attrs||{}))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;}
function renderResults(){
  const world=$('world-filter').value,selected=data.tasks.filter(t=>!world||t.world===world),denom=selected.length;
  $('score-axis').textContent='Levels solved out of '+denom;
  const svg=svgNode('svg',{viewBox:'0 0 820 354','aria-hidden':'true'}),left=190,right=735,plotWidth=right-left;
  const sorted=[...data.groups].sort((a,b)=>mean(groupRuns(b).map(r=>outcomes(r,world).filter(o=>o.won).length))-mean(groupRuns(a).map(r=>outcomes(r,world).filter(o=>o.won).length)));
  for(let tick=0;tick<=5;tick++){
    const x=left+plotWidth*tick/5;
    svg.append(svgNode('line',{x1:x,x2:x,y1:13,y2:321,stroke:'#e5e9eb','stroke-dasharray':'3 4'}));
    svg.append(svgNode('text',{x,y:345,fill:'#82898e','font-size':11,'text-anchor':'middle'},Math.round(denom*tick/5)));
  }
  $('score-table').replaceChildren();
  const description=[];
  sorted.forEach((g,i)=>{
    const rr=groupRuns(g),scores=rr.map(r=>outcomes(r,world).filter(o=>o.won).length),avg=mean(scores),y=30+i*45;
    svg.append(svgNode('text',{x:0,y:y+5,fill:'#39434b','font-size':13},g.label));
    svg.append(svgNode('rect',{x:left,y:y-10,width:plotWidth*avg/denom,height:20,fill:g.color,opacity:.22,rx:2}));
    scores.forEach((score,j)=>{
      const circle=svgNode('circle',{cx:left+plotWidth*score/denom,cy:y+(j-1)*6,r:4.5,fill:g.color,stroke:'white','stroke-width':1.6});
      circle.append(svgNode('title',{},`${g.label}, repetition ${j+1}: ${score}/${denom}`));svg.append(circle);
    });
    svg.append(svgNode('text',{x:806,y:y+5,fill:g.color,'font-size':14,'font-weight':650,'text-anchor':'end'},avg.toFixed(1)));
    const tr=el('tr');[g.label,...scores,avg.toFixed(1),pct(avg,denom)].forEach(v=>tr.append(el('td','',v)));$('score-table').append(tr);
    description.push(`${g.label}: ${scores.join(', ')}; mean ${avg.toFixed(1)} of ${denom}`);
  });
  $('score-chart').replaceChildren(svg);$('score-chart').setAttribute('aria-label',description.join('. '));
  renderHeatmap(selected);
}
function renderHeatmap(selected){
  const grid=el('div','heatmap-grid');grid.style.gridTemplateColumns=`155px repeat(${selected.length},minmax(8px,1fr))`;
  grid.style.minWidth=Math.max(450,155+selected.length*10)+'px';grid.append(el('span'));
  selected.forEach(t=>grid.append(el('span','heatmap-number',String(t.ordinal).padStart(2,'0'))));
  data.groups.forEach(g=>{
    grid.append(el('span','heatmap-model',g.label));
    selected.forEach(t=>{
      const won=groupRuns(g).filter(r=>r.outcomes.find(o=>o.task===t.id)?.won).length;
      const b=el('button','heatmap-cell h'+won);b.title=`${g.label} · ${t.ordinal}. ${t.name}: ${won}/3 solved`;
      b.setAttribute('aria-label',b.title);b.addEventListener('click',()=>selectAttempt(g.model,1,t.id,true));grid.append(b);
    });
  });
  $('heatmap').replaceChildren(grid);
}
function renderNotebookChart(){
  $('notebook-chart').replaceChildren();
  const max=Math.max(...data.runs.filter(r=>r.main).map(r=>r.notebook_revisions),1);
  for(const g of data.groups){
    const row=el('div','notebook-row'),track=el('div','note-track'),values=groupRuns(g).map(r=>r.notebook_revisions);
    row.append(el('span','',g.label));
    values.forEach((v,i)=>{const dot=el('span','note-dot');dot.style.left=(4+92*v/max)+'%';dot.style.background=g.color;dot.title=`Repetition ${i+1}: ${v} revisions`;track.append(dot);});
    row.append(track,el('span','note-values',values.join(' / ')));row.setAttribute('aria-label',g.label+': '+values.join(', ')+' notebook revisions');$('notebook-chart').append(row);
  }
}
function renderEfficiency(){
  $('efficiency-table').replaceChildren();
  for(const g of data.groups){const rows=groupRuns(g).flatMap(r=>r.outcomes),wins=rows.filter(o=>o.won),ratios=wins.map(o=>o.actions/o.reference).sort((a,b)=>a-b),middle=Math.floor(ratios.length/2),median=ratios.length%2?ratios[middle]:(ratios[middle-1]+ratios[middle])/2,total=rows.reduce((s,o)=>s+o.actions,0),undos=rows.reduce((s,o)=>s+o.undos,0),restarts=rows.reduce((s,o)=>s+o.restarts,0),tr=el('tr');[g.label,wins.length,median.toFixed(2)+'×',(100*undos/total).toFixed(1),restarts].forEach(v=>tr.append(el('td','',v)));$('efficiency-table').append(tr);}
}
function renderRegister(){
  const filter=$('register-filter').value;
  const included=data.runs.filter(r=>filter==='all'||filter==='other'&&!r.main||filter==='main'&&r.main||filter==='complete'&&r.complete||filter==='partial'&&!r.complete);
  $('register-table').replaceChildren();
  included.forEach(r=>{
    const tr=el('tr'),name=el('td','',r.label);name.append(el('span','run-path',r.path));
    const status=el('td'),badge=el('span','run-state'+(r.complete?' complete':''),r.complete?'complete':r.runner_status);status.append(badge);
    status.title='Last artifact update: '+r.observed;
    const level=r.complete?'All assigned levels committed':r.current?`${r.current} · ${r.level_status||'unknown'}`:'No active level recorded';
    tr.append(name,el('td','',r.effort||'—'),el('td','',`${r.completed} / ${r.total}`),el('td','',`${r.wins}`),status,el('td','',level),el('td','',r.main?'Main cohort':'Status only'));
    $('register-table').append(tr);
  });
  const complete=data.runs.filter(r=>r.complete).length,completeFull=data.runs.filter(r=>r.complete&&r.total===75).length;
  $('register-summary').replaceChildren();
  for(const [n,label]of [[data.runs.length,'recorded campaigns'],[completeFull,'complete 75-level campaigns'],[complete-completeFull,'complete targeted assignments'],[data.runs.length-complete,'incomplete'],[included.length,'shown']]){const s=el('span');s.append(el('strong','',n),' '+label);$('register-summary').append(s);}
}
function initSelectors(){
  for(const g of data.groups)$('model-select').append(option(g.id,g.label));
  const worlds=[...new Set(data.tasks.map(t=>t.world))];
  for(const w of worlds){$('world-filter').append(option(w,w));$('explorer-world').append(option(w,w));}
  renderLevelOptions('puzzle-002');
}
function renderLevelOptions(selected){
  const world=$('explorer-world').value;$('level-select').replaceChildren();
  const ids=data.tasks.filter(t=>!world||t.world===world);
  for(const t of ids)$('level-select').append(option(t.id,`${String(t.ordinal).padStart(2,'0')} · ${t.name}`));
  if(ids.some(t=>t.id===selected))$('level-select').value=selected;
}
function selectedRun(){const g=data.groups.find(g=>g.id===$('model-select').value);return groupRuns(g).find(r=>r.rep===Number($('rep-select').value));}
function linkHash(run,task,at=0,ref=false,refAt=0){const q=new URLSearchParams({run:run.id,level:task,action:String(at),reference:ref?'1':'0'});if(ref&&refAt)q.set('reference_action',String(refAt));return '#replay?'+q.toString();}
function writeHash(){if(currentRun&&currentTask)history.replaceState(null,'',linkHash(currentRun,currentTask.id,action,$('show-reference').checked,referenceAction));}
function hashSelection(){if(!location.hash.startsWith('#replay?'))return null;const q=new URLSearchParams(location.hash.slice(8));const run=runs.get(q.get('run'));return run?.main&&tasks.has(q.get('level'))?{run,task:q.get('level'),at:Math.max(0,Number(q.get('action'))||0),ref:q.get('reference')==='1',refAt:Math.max(0,Number(q.get('reference_action'))||0)}:null;}
async function selectAttempt(model,rep,task,scroll=false,at=0,ref=false,refAt=0){
  const g=data.groups.find(g=>g.model===model)||data.groups[0];$('model-select').value=g.id;$('rep-select').value=String(rep);
  const t=tasks.get(task)||data.tasks[1];
  if($('explorer-world').value&&$('explorer-world').value!==t.world){$('explorer-world').value='';renderLevelOptions(t.id);}else $('level-select').value=t.id;
  $('show-reference').checked=ref;
  if(scroll)$('explorer').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  await loadAttempt(at,scroll);
  if(ref&&referenceStates.length&&currentRun?.model===g.model&&currentRun.rep===rep&&currentTask?.id===t.id){setReferenceAction(refAt,true);}
}
function decodeFrames(p){
  const entities=new Map();
  return p.frames.map(f=>{for(const id of f.removed)entities.delete(id);for(const row of f.changed)entities.set(row[0],row);return {...f,entities:[...entities.values()]};});
}
async function loadImages(atlas){if(!atlas)return null;if(imageCache.has(atlas))return imageCache.get(atlas);const pending=(async()=>{const result={};await Promise.all(Object.entries(atlas).map(([key,src])=>new Promise(resolve=>{const img=new Image();img.onload=()=>{result[key]=img;resolve();};img.onerror=resolve;img.src=src;})));return result;})();imageCache.set(atlas,pending);return pending;}
function viewport(frames,w,h,spriteCatalog){
  let minX=w,minY=h,maxX=0,maxY=0;
  const background=spriteCatalog?['edge']:['edge','tile','grass','flower','foliage'];
  for(const f of frames)for(const e of f.entities){if(background.includes(e[1]))continue;minX=Math.min(minX,e[2]);maxX=Math.max(maxX,e[2]);minY=Math.min(minY,e[3]);maxY=Math.max(maxY,e[3]);}
  if(minX>maxX)return {x:0,y:0,w,h};
  return {x:Math.max(0,minX-1),y:Math.max(0,minY-1),w:Math.min(w,maxX+2)-Math.max(0,minX-1),h:Math.min(h,maxY+2)-Math.max(0,minY-1)};
}
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function drawTile(ctx,entity,x,y,cell){
  const [,kind,,,direction,word,active,properties]=entity;
  const color=colors[word||kind]||'#a79ab2';
  if(!word&&['edge','tile','wall','water','lava','grass','ice','flower','foliage'].includes(kind)&&!properties.includes('you')){
    ctx.fillStyle=kind==='edge'?'#27232f':color;
    ctx.globalAlpha=.6;
    ctx.fillRect(x+1,y+1,cell-2,cell-2);
    ctx.globalAlpha=1;
    return;
  }
  const controlled=!word&&properties.includes('you');
  ctx.fillStyle=colors[word]||({you:'#e997b4',win:'#e8cb69'}[word])||color;
  ctx.globalAlpha = word && !active ? 0.68 : 1;
  rounded(ctx,x+cell*.07,y+cell*.14,cell*.86,cell*.72,word?cell*.05:cell*.22);
  ctx.fill();
  ctx.globalAlpha=1;
  if(controlled){
    ctx.strokeStyle='#f0a9c7';
    ctx.lineWidth=Math.max(1,cell*.055);
    ctx.stroke();
  }
  ctx.fillStyle='#16151b';
  ctx.font=`750 ${cell*.36}px sans-serif`;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText((word||kind).toUpperCase(),x+cell*.5,y+cell*.5,cell*.74);
  const marker=controlled&&{right:[.93,.5],up:[.5,.14],left:[.07,.5],down:[.5,.86]}[direction];
  if(marker){
    ctx.fillStyle='#e997b4';
    ctx.beginPath();
    ctx.arc(x+cell*marker[0],y+cell*marker[1],cell*.075,0,2*Math.PI);
    ctx.fill();
  }
}
function drawBoard(canvas,state,p,img,phase=Math.floor(performance.now()*7/1000)%3){
  if(p.spriteCatalog){
    window.BabaReplaySprites.draw(canvas,state,p,img,phase,drawTile);
    return;
  }
  const ctx=canvas.getContext('2d'),v=p.viewport,w=canvas.width,h=canvas.height,pad=15;
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#111218';ctx.fillRect(0,0,w,h);ctx.imageSmoothingEnabled=false;
  const cell=Math.min((w-2*pad)/v.w,(h-2*pad)/v.h),ox=(w-cell*v.w)/2,oy=(h-cell*v.h)/2;
  ctx.strokeStyle='#ffffff10';ctx.lineWidth=1;
  for(let x=0;x<=v.w;x++){ctx.beginPath();ctx.moveTo(ox+x*cell,oy);ctx.lineTo(ox+x*cell,oy+v.h*cell);ctx.stroke();}
  for(let y=0;y<=v.h;y++){ctx.beginPath();ctx.moveTo(ox,oy+y*cell);ctx.lineTo(ox+v.w*cell,oy+y*cell);ctx.stroke();}
  const layer=e=>e[5]?30:['edge','tile','grass','water','lava'].includes(e[1])?0:e[7].includes('float')?25:15;
  for(const e of [...state.entities].sort((a,b)=>layer(a)-layer(b))){if(e[2]<v.x||e[2]>=v.x+v.w||e[3]<v.y||e[3]>=v.y+v.h)continue;const x=ox+(e[2]-v.x)*cell,y=oy+(e[3]-v.y)*cell;const image=img?.[e[8]];if(image)ctx.drawImage(image,x,y,cell,cell);else drawTile(ctx,e,x,y,cell);}
}
async function getPlayback(run,task,reference=false){
  const p=await fetchJSON(staticDelivery?(reference?`data/references/${task}.json.gz`:`data/playback/${run.id}/${task}.json.gz`):'api/replay?'+new URLSearchParams({run:run.id,task,reference:reference?'1':'0'}));
  if(!staticDelivery)return p;
  if(installedSprites&&window.BabaReplaySprites){
    if(!spriteCatalogCache.has(task)){
      spriteCatalogCache.set(task,fetchJSON(`data/sprites/${task}.json.gz`).catch(()=>{
        spriteCatalogCache.delete(task);
        return null;
      }));
    }
    const spriteCatalog=await spriteCatalogCache.get(task);
    if(spriteCatalog)return {...p,spriteCatalog,atlas:spriteCatalog.images,art:'Installed Baba Is You sprites'};
  }
  return {...p,atlas:null,art:'Schematic replay'};
}
function animateSprites(){
  if(!installedSprites||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  setInterval(()=>{
    if(document.hidden)return;
    const views=[['replay-board',states[action],playback,images],['reference-board',referenceStates[referenceAction],referencePlayback,referenceImages]];
    if(heroReplay)views.push(['hero-board',heroReplay.state,heroReplay.playback,heroReplay.images]);
    for(const [id,state,p,img]of views){
      if(!state||!p?.spriteCatalog)continue;
      const canvas=$(id);
      if(canvas.closest('[hidden]'))continue;
      const box=canvas.getBoundingClientRect();
      if(box.bottom>0&&box.top<innerHeight)drawBoard(canvas,state,p,img);
    }
  },1000/7);
}
function setPlaybackControls(enabled){for(const id of ['play','step-back','step-next','scrubber'])$(id).disabled=!enabled;}
async function loadAttempt(at=0,updateURL=true){
  pause();pauseReference();const serial=++loadSerial;++referenceSerial;referencePlayback=null;referenceStates=[];selectedSeq=null;
  currentRun=selectedRun();currentTask=tasks.get($('level-select').value);const teaching=concepts.get(currentTask.id);if($('learning-tags'))$('learning-tags').textContent=teaching?(teaching.new_concepts.length?'Proposed discovery: '+teaching.takeaway:'Practice or recombination; no new concept tagged.')+' Used mechanics: '+teaching.used_mechanics.map(x=>x.replaceAll('_',' ')).join(', '):'Teaching annotation unavailable.';episode=null;playback=null;states=[];images={};action=0;
  $('reference-panel').hidden=!$('show-reference').checked;$('reference-loading').hidden=false;
  $('replay-error').hidden=true;$('board-loading').hidden=false;setPlaybackControls(false);$('verification').textContent='';$('active-rules').replaceChildren();$('event-log').replaceChildren(el('p','log-empty','Loading the recorded log…'));$('notebook-text').textContent='Loading…';
  $('attempt-title').textContent=currentTask.name;$('attempt-world').textContent=`BENCHMARK ${String(currentTask.ordinal).padStart(3,'0')} · ${currentTask.world} · ORIGINAL ${currentTask.number}`;
  const outcome=currentRun.outcomes.find(o=>o.task===currentTask.id);$('attempt-result').textContent=outcome.won?'SOLVED':'ACTION BUDGET USED';$('attempt-result').className='result-badge'+(outcome.won?' won':'');
  $('attempt-metrics').replaceChildren();
  for(const [value,label]of [[`${outcome.actions} / ${2*outcome.reference}`,'actions'],[outcome.reference,'reference moves'],[outcome.undos,'undos'],[outcome.restarts,'restarts'],[duration(outcome.seconds),'recorded active time']]){const n=el('span');n.append(el('strong','',value),label);$('attempt-metrics').append(n);}
  $('reference-length').textContent=outcome.reference+' moves';
  for(const [id,kind]of [['download-replay','replay'],['download-result','result'],['download-config','config']])$(id).href=staticDelivery?(kind==='config'?`data/configs/${currentRun.id}.json.gz`:kind==='replay'?`data/replays/${currentRun.id}/${currentTask.id}.json.gz`:`data/results/${currentRun.id}/${currentTask.id}.json`):'api/artifact?'+new URLSearchParams({run:currentRun.id,task:currentTask.id,kind});
  $('board-label').textContent=`${currentRun.label} · repetition ${currentRun.rep}`;
  $('action-label').textContent='0 / '+outcome.actions;$('download-message').textContent='';
  const logPromise=fetchJSON(`data/episodes/${currentRun.id}/${currentTask.id}.json${staticDelivery?'.gz':''}`).then(value=>{if(serial!==loadSerial)return;episode=value;renderLog();renderNotebook();}).catch(e=>{if(serial===loadSerial)$('event-log').replaceChildren(el('p','log-empty',e.message));});
  try{
    const p=await getPlayback(currentRun,currentTask.id);const decoded=decodeFrames(p),loaded=await loadImages(p.atlas);
    if(serial!==loadSerial)return;
    playback=p;states=decoded;images=loaded;playback.viewport=viewport(states,p.width,p.height,p.spriteCatalog);
    $('board-loading').hidden=true;$('scrubber').max=String(states.length-1);setPlaybackControls(true);
    $('verification').textContent=staticDelivery?(p.validation_method==='native_reexecution'?`Native trace checked at export · ${p.checked_commands} actions + final outcome`:`Recorded state hashes checked at export · ${p.checked_commands} actions + final outcome`):`Verified on replay · ${p.checked_commands} command hashes + final outcome match`;
    $('board-style').textContent=p.art;
    await logPromise;if(serial!==loadSerial)return;setAction(Math.min(at,states.length-1),updateURL);
    if($('show-reference').checked)await loadReference();
  }catch(error){if(serial!==loadSerial)return;$('board-loading').hidden=true;$('replay-error').hidden=false;$('replay-error').textContent='Playback unavailable: '+error.message+' The saved outcome and decision log remain available.';$('verification').textContent='Playback has not been independently verified in this viewer.';await logPromise;}
}
function setAction(index,updateURL=true){
  if(!states.length)return;action=Math.max(0,Math.min(states.length-1,index));const state=states[action];$('scrubber').value=String(action);$('action-label').textContent=`${action} / ${states.length-1}`;$('command-label').textContent=state.command.toUpperCase();$('state-label').textContent=`Turn ${state.turn}${state.won?' · WON':''} · x ${playback.viewport.x}…${playback.viewport.x+playback.viewport.w-1}, y ${playback.viewport.y}…${playback.viewport.y+playback.viewport.h-1}`;
  drawBoard($('replay-board'),state,playback,images);$('active-rules').replaceChildren(...state.rules.map(r=>el('code','',r)));
  let active=null;for(const n of logNodes){const eligible=n.event.at<=action&&(selectedSeq===null||n.event.seq<=selectedSeq);n.node.classList.remove('active');if(eligible)active=n;}if(active){active.node.classList.add('active');const list=$('event-log');if($('follow-log').checked&&(active.node.offsetTop<list.scrollTop||active.node.offsetTop+active.node.offsetHeight>list.scrollTop+list.clientHeight))list.scrollTop=Math.max(0,active.node.offsetTop-10);}renderNotebook();if(updateURL)writeHash();
}
function pause(){if(timer)clearInterval(timer);timer=null;$('play').textContent='Play';}
function play(){if(!states.length)return;if(timer){pause();return;}if(action===states.length-1)setAction(0);$('play').textContent='Pause';timer=setInterval(()=>{selectedSeq=null;setAction(action+1);if(action===states.length-1)pause();},1000/Number($('speed').value));}
function eventTitle(e){
  if(e.type==='tool.completed'){
    const args=e.arguments||{},r=e.response||{};
    if(e.name==='act')return `act("${args.moves}") · ${(r.executed||[]).length} actions executed`;
    if(e.name==='undo')return `undo(${args.n||1})`;
    if(e.name==='notebook_read')return `Read notebook · revision ${r.revision??'?'}`;
    if(e.name==='notebook_write')return `Write notebook · revision ${r.revision??'?'}`;
    return e.name?.replaceAll('_',' ')||'Game tool';
  }
  return {'agent.message':'Agent commentary','agent.reasoning':'Exposed reasoning','notebook.updated':`Notebook revision ${e.revision}`,'agent.compaction':'Context compaction','agent.error':'Agent error','level.completed':'Level committed'}[e.type]||e.type;
}
function renderLog(){
  if(!episode)return;const filter=$('log-filter').value;
  const events=episode.events.filter(e=>filter==='all'||filter==='commentary'&&['agent.message','agent.reasoning'].includes(e.type)||filter==='tools'&&e.type==='tool.completed'||filter==='notes'&&(e.type==='notebook.updated'||e.type==='agent.compaction'||e.type==='tool.completed'&&e.name.startsWith('notebook')));
  $('event-count').textContent=`${events.length} events`;$('event-log').replaceChildren();logNodes=[];
  if(!events.length){$('event-log').append(el('p','log-empty',filter==='commentary'?'No exposed commentary was recorded for this level.':'No matching events recorded.'));return;}
  for(const event of events){
    const node=el('article','log-entry'+(['agent.message','agent.reasoning'].includes(event.type)?' commentary':'')+(event.type==='notebook.updated'?' note':''));
    const meta=el('div','log-meta');meta.append(el('span','',`ACTION ${event.at}`),el('span','',new Date(event.time).toISOString().slice(11,19)+' UTC'));
    const jump=el('button','',eventTitle(event));jump.addEventListener('click',()=>{pause();selectedSeq=event.seq;setAction(event.at);});node.append(meta,jump);
    if(event.text){const p=el('p','',event.text);node.append(p);}
    if(event.type==='tool.completed'){
      const r=event.response||{},brief=[];
      if(event.name==='next_level')brief.push(r.complete?'Campaign complete':'Advanced to '+r.task_id);else {if(r.status)brief.push(r.status.replaceAll('_',' '));if(r.actions_remaining!==undefined)brief.push(r.actions_remaining+' actions left');}if(r.ok===false)brief.push(r.error||'Tool error');
      if(brief.length)node.append(el('p','',brief.join(' · ')));
      const details=el('details'),summary=el('summary','',event.name?.startsWith('notebook')?'Recorded notebook tool response':'Recorded arguments & response');details.append(summary,el('pre','',JSON.stringify({arguments:event.arguments,response:event.response},null,2)));node.append(details);
    }
    $('event-log').append(node);logNodes.push({node,event});
  }
  if(states.length)setAction(action,false);
}
function renderNotebook(){
  if(!episode)return;const mode=$('notebook-mode').value;$('notebook-diff').hidden=mode!=='changes';$('notebook-text').hidden=mode==='changes';
  const edits=episode.events.filter(e=>e.type==='notebook.updated');
  if(mode==='changes'){
    $('notebook-meta').textContent=`${edits.length} committed revisions on this level · line membership comparison of entry and exit notes`;
    const before=episode.notebook_before.split('\n'),after=episode.notebook_after.split('\n');$('notebook-diff').replaceChildren();
    for(const line of before.filter(l=>!after.includes(l)))$('notebook-diff').append(el('p','removed','− '+line));
    for(const line of after.filter(l=>!before.includes(l)))$('notebook-diff').append(el('p','added','+ '+line));
    if(!$('notebook-diff').children.length)$('notebook-diff').append(el('p','','Entry and exit notes are identical.'));
    return;
  }
  let text=mode==='after'?episode.notebook_after:episode.notebook_before,revision=null;
  if(mode==='cursor')for(const e of edits){if(e.at<=action&&(selectedSeq===null||e.seq<=selectedSeq)){text=e.text;revision=e.revision;}}
  $('notebook-text').textContent=text||'No notebook content recorded.';
  const label=mode==='cursor'?`Last recorded notebook at or before action ${action}${revision!==null?' · revision '+revision:''}`:mode==='before'?'Notebook on entry':'Notebook on exit';
  $('notebook-meta').textContent=`${label} · ${Array.from(text).length.toLocaleString()} / 8,000 characters`;
}
async function loadReference(){
  const serial=++referenceSerial,run=currentRun,task=currentTask.id;$('reference-panel').hidden=false;$('reference-loading').hidden=false;pauseReference();
  try{const p=await getPlayback(run,task,true),decoded=decodeFrames(p),loaded=await loadImages(p.atlas);if(serial!==referenceSerial||!$('show-reference').checked)return;referencePlayback=p;referenceStates=decoded;referenceImages=loaded;p.viewport=viewport(decoded,p.width,p.height,p.spriteCatalog);$('reference-loading').hidden=true;$('reference-scrubber').max=String(decoded.length-1);if(p.reference_moves_recorded>p.checked_commands)$('reference-length').textContent=`${p.checked_commands} moves to win · ${p.reference_moves_recorded} recorded`;
    setReferenceAction(0);}
  catch(e){if(serial===referenceSerial)$('reference-loading').textContent='Reference unavailable: '+e.message;}
}
function setReferenceAction(n,updateURL=false){if(!referenceStates.length)return;referenceAction=Math.max(0,Math.min(referenceStates.length-1,n));$('reference-scrubber').value=String(referenceAction);$('reference-action').textContent=`${referenceAction} / ${referenceStates.length-1}`;drawBoard($('reference-board'),referenceStates[referenceAction],referencePlayback,referenceImages);if(updateURL)writeHash();}
function pauseReference(){if(referenceTimer)clearInterval(referenceTimer);referenceTimer=null;$('reference-play').textContent='Play reference';}
function toggleReferencePlay(){if(!referenceStates.length)return;if(referenceTimer){pauseReference();return;}if(referenceAction===referenceStates.length-1)setReferenceAction(0);$('reference-play').textContent='Pause reference';referenceTimer=setInterval(()=>{setReferenceAction(referenceAction+1);if(referenceAction===referenceStates.length-1)pauseReference();},250);}
async function hero(){
  try{const g=data.groups.find(g=>g.model==='claude-opus-5-5'),run=groupRuns(g)[0],p=await getPlayback(run,'puzzle-002'),decoded=decodeFrames(p),img=await loadImages(p.atlas);p.viewport=viewport(decoded,p.width,p.height,p.spriteCatalog);heroReplay={state:decoded[0],playback:p,images:img};drawBoard($('hero-board'),decoded[0],p,img);$('hero-board').hidden=false;$('hero-fallback')?.setAttribute('hidden','');$('hero-loading').hidden=true;}catch{$('hero-loading').textContent=staticDelivery?'The recorded board could not be loaded. Please refresh to try again.':'Open this report with the local report server to load its recorded board.';}
}
function wire(){
  $('concept-filter')?.addEventListener('change',()=>{for(const row of document.querySelectorAll('[data-concept-row]'))row.hidden=$('concept-filter').value==='intro'&&row.dataset.introduction!=='1';});
  $('world-filter').addEventListener('change',renderResults);$('register-filter').addEventListener('change',renderRegister);
  for(const id of ['model-select','rep-select','level-select'])$(id).addEventListener('change',()=>loadAttempt());
  $('explorer-world').addEventListener('change',()=>{renderLevelOptions(currentTask?.id);loadAttempt();});
  for(const b of document.querySelectorAll('.case-link'))b.addEventListener('click',()=>selectAttempt(b.dataset.model||'claude-opus-5-5',Number(b.dataset.rep)||1,b.dataset.level,true,Number(b.dataset.action)||0,b.dataset.reference==='1',Number(b.dataset.referenceAction)||0));
  $('play').addEventListener('click',play);$('step-back').addEventListener('click',()=>{pause();selectedSeq=null;setAction(action-1);});$('step-next').addEventListener('click',()=>{pause();selectedSeq=null;setAction(action+1);});
  $('scrubber').addEventListener('input',()=>{pause();selectedSeq=null;setAction(Number($('scrubber').value));});$('speed').addEventListener('change',()=>{if(timer){pause();play();}});
  $('replay-board').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();pause();selectedSeq=null;setAction(action+(e.key==='ArrowRight'?1:-1));}});
  $('log-filter').addEventListener('change',renderLog);$('notebook-mode').addEventListener('change',renderNotebook);
  for(const tab of ['log','notes'])$('tab-'+tab).addEventListener('click',()=>{for(const name of ['log','notes']){$('tab-'+name).setAttribute('aria-selected',String(name===tab));$('panel-'+name).hidden=name!==tab;}});
  $('show-reference').addEventListener('change',()=>{referenceAction=0;writeHash();if($('show-reference').checked)loadReference();else{++referenceSerial;pauseReference();$('reference-panel').hidden=true;}});
  $('reference-play').addEventListener('click',toggleReferencePlay);$('reference-scrubber').addEventListener('input',()=>{pauseReference();setReferenceAction(Number($('reference-scrubber').value),true);});
  $('download-log').addEventListener('click',()=>{if(episode)download(episode,`${currentRun.model}-${currentTask.id}-log.json`);});
  if(staticDelivery)for(const id of ['download-replay','download-result','download-config'])$(id).addEventListener('click',async e=>{e.preventDefault();const href=$(id).href,run=currentRun,task=currentTask;try{const value=await fetchJSON(href);download(value,`${run.model}-${task.id}-${id.slice(9)}.json`);}catch(error){toast(error.message);}});
  $('share-link').addEventListener('click',async()=>{writeHash();try{await navigator.clipboard.writeText(location.href);toast('Link copied with this action selected.');}catch{toast('Copy the address bar to share this selected action.');}});
  $('download-video').addEventListener('click',async()=>{
    if(staticDelivery){if(!states.length)return;const run=currentRun,task=currentTask,sourceFrames=states,p=playback,img=images;const cancel=$('cancel-video');$('download-video').disabled=true;cancel.hidden=false;const controller=new AbortController();cancel.onclick=()=>controller.abort();try{const value=await window.BabaReportVideo.record(sourceFrames,p,img,drawBoard,{signal:controller.signal,onProgress:(n,total)=>{$('download-message').textContent=`Recording ${task.name}: ${n} / ${total} actions. Keep this tab visible until the download is ready.`;}});downloadBlob(value.blob,`${run.model}-${task.id}.${value.extension}`);$('download-message').textContent=`${value.extension.toUpperCase()} exported from the recorded replay.`;}catch(error){$('download-message').textContent=controller.signal.aborted?'Video export cancelled.':error.message;}finally{cancel.hidden=true;$('download-video').disabled=false;}return;}
    const run=currentRun,task=currentTask;$('download-video').disabled=true;$('download-message').textContent='Rendering the full command trace to MP4. This can take a little while…';
    try{const response=await fetch('api/video?'+new URLSearchParams({run:run.id,task:task.id}));if(!response.ok){const v=await response.json();throw new Error(v.error||'Video export failed');}downloadBlob(await response.blob(),`${run.model}-${task.id}.mp4`);$('download-message').textContent='MP4 exported from the verified replay.';}catch(e){$('download-message').textContent=e.message;}finally{$('download-video').disabled=false;}
  });
  if(staticDelivery){const format=window.BabaReportVideo?.format();$('download-video').textContent=format?'Export '+format.extension.toUpperCase():'Video export unavailable';$('download-video').disabled=!format;}
  window.addEventListener('hashchange',()=>{const selected=hashSelection();if(selected)selectAttempt(selected.run.model,selected.run.rep,selected.task,true,selected.at,selected.ref,selected.refAt);});
}
async function init(){
  try{
    data=await fetchJSON('data/summary.json');runs=new Map(data.runs.map(r=>[r.id,r]));tasks=new Map(data.tasks.map(t=>[t.id,t]));if($('learning-tags')){const teaching=await fetchJSON('data/level-concepts.json');concepts=new Map(teaching.levels.map(t=>[t.task_id,t]));}
    $('snapshot-date').textContent=new Date(data.generated_at).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});$('snapshot-date').dateTime=data.generated_at;
    if(staticDelivery){const exported=await fetchJSON('data/static-export.json');installedSprites=exported.replay_graphics?.mode==='installed_sprites';$('audit-description').textContent=`All ${number(data.main_outcomes)} saved verification records and recorded snapshot hashes were checked. ${number(exported.native_reexecuted_attempts)} attempt traces with missing discarded-branch snapshots and all ${exported.references} references were independently re-executed in the matching native runtime during export. The other attempts use their recorded snapshots; these checks are distinguished in the inspector.`;}else $('audit-description').textContent=`The exporter checked cohort membership, matching assignments and configuration fingerprints, counters, budgets, and ${number(data.saved_verified)} successful saved verification records. Full re-simulation of all ${number(data.main_outcomes)} outcomes has not been performed by this report.`;
    $('player-prompt').textContent=data.prompt;$('fingerprints').textContent=JSON.stringify({protocol:data.protocol,engine:data.engine,settings:data.settings,code_sha256:data.code_sha256,suite_sha256:data.suite_sha256,reference_sha256:data.reference_sha256,cohort_sha256:data.cohort_sha256,generated_at:data.generated_at},null,2);
    const count=data.runs.filter(r=>r.main).filter(r=>r.outcomes.find(o=>o.task==='puzzle-011')?.won).length;$('hostile-count').textContent=count+' / 21';
    if(data.behavior)$('wait-tail-finding').textContent=`${number(data.behavior.majority_wait_tail_failures)} of ${number(data.behavior.failures)} unsuccessful attempts`;
    initSelectors();renderResults();renderNotebookChart();renderEfficiency();renderRegister();wire();animateSprites();
    const selected=hashSelection();hero();
    if(selected){await selectAttempt(selected.run.model,selected.run.rep,selected.task,false,selected.at,selected.ref,selected.refAt);$('explorer').scrollIntoView();}else await selectAttempt('claude-opus-5-5',1,'puzzle-002');
  }catch(error){$('hero-loading').textContent=staticDelivery?'Results could not be loaded.':'Start the local report server to load results.';const panel=el('div','error-panel',staticDelivery?'Could not load report data. Please refresh to try again. '+error.message:'Could not load report data. Run .venv/bin/python -B tools/serve_continuous_report.py and open http://127.0.0.1:8766. '+error.message);document.querySelector('main').prepend(panel);}
}
init();
})();
