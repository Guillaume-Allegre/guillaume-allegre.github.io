/* Shared installed-art renderer. It never changes the recorded game state. */
(()=>{
'use strict';
function variant(entity,style,occupied,turn){
  if(style.tiling===1){let mask=0;[[1,0],[0,-1],[-1,0],[0,1]].forEach(([dx,dy],bit)=>{const neighbors=occupied.get(`${entity[2]+dx},${entity[3]+dy}`);if(neighbors&&[entity[1],'edge','level'].some(kind=>neighbors.has(kind)))mask|=1<<bit;});return mask;}
  if([0,2,3,4].includes(style.tiling)){const direction=Math.max(0,['right','up','left','down'].indexOf(entity[4]));return 8*direction+(style.tiling===2?turn%4:0);}
  return 0;
}
function imageKey(entity,style,occupied,turn,phase){
  const shade=entity[5]?(entity[6]?'active':'inactive'):entity[7].includes('red')?'red':entity[7].includes('blue')?'blue':'normal';
  const frames=style.variants[shade]?.[variant(entity,style,occupied,turn)];
  return frames?.[phase%3]||frames?.[0];
}
function draw(canvas,state,playback,images,phase,fallback){
  const ctx=canvas.getContext('2d'),catalog=playback.spriteCatalog,v=playback.viewport,tile=catalog.tile_size;
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle=catalog.background;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;
  let scale=Math.min((canvas.width-30)/(v.w*tile),(canvas.height-30)/(v.h*tile));if(scale>=1)scale=Math.floor(scale);
  const cell=tile*scale,ox=Math.round((canvas.width-cell*v.w)/2),oy=Math.round((canvas.height-cell*v.h)/2),occupied=new Map();
  for(const e of state.entities){const key=`${e[2]},${e[3]}`;if(!occupied.has(key))occupied.set(key,new Set());occupied.get(key).add(e[1]);}
  const name=e=>e[5]?'text_'+e[5]:e[1],layer=e=>catalog.styles[name(e)]?.layer??10;
  const visible=state.entities.filter(e=>e[1]!=='edge').sort((a,b)=>layer(a)-layer(b)||a[0]-b[0]);
  for(const e of visible){
    if(e[2]<v.x||e[2]>=v.x+v.w||e[3]<v.y||e[3]>=v.y+v.h)continue;
    const x=ox+(e[2]-v.x)*cell,y=oy+(e[3]-v.y)*cell,style=catalog.styles[name(e)];
    const image=style&&images[imageKey(e,style,occupied,state.turn,phase)];
    if(image)ctx.drawImage(image,x+(tile-image.width)*scale/2,y+(tile-image.height)*scale/2,image.width*scale,image.height*scale);
    else fallback?.(ctx,e,x,y,cell);
  }
}
const api={variant,imageKey,draw};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else window.BabaReplaySprites=api;
})();
