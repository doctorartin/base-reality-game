// Original canvas drawings. Dimensions are texture pixels, never screen pixels.
import {sample} from './street.js'

export function seeded(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647)
}
export function paint(width,height,draw,grain=0){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const random=seeded(349)
  draw(ctx,random,width,height)
  if(grain){
    const pixels=ctx.getImageData(0,0,width,height)
    for(let i=0;i<pixels.data.length;i+=4){
      const noise=(random()+random()-1)*grain
      for(let j=0;j<3;j++)pixels.data[i+j]+=noise
    }
    ctx.putImageData(pixels,0,0)
  }
  return sample(ctx)
}

function rect(c,color,x,y,w,h){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function path(c,points){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
}
function gradient(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function stone(c,r,points,tone){
  path(c,points)
  const v=Math.floor(tone+r()*27)
  c.fillStyle='rgb('+v+','+(v-2)+','+(v-6)+')'
  c.fill()
  c.lineWidth=2.1
  c.strokeStyle='#49443e'
  c.stroke()
  c.save()
  c.clip()
  c.translate(.8,1.7)
  path(c,points)
  c.strokeStyle='#fffcde87'
  c.lineWidth=2.1
  c.stroke()
  c.restore()
}
export function pave(c,r){
  rect(c,'#6f6455',0,0,512,512)
  // Alternate half-pitch courses lock the two widened ends into the next waist.
  for(let j=-1;j<17;j++)for(let i=-1;i<9;i++){
    const x=i*64+(j%2)*32,y=j*32
    stone(c,r,[[0,-4],[12,-4],[20,4],[44,4],[52,-4],[64,-4],
      [64,36],[52,36],[44,28],[20,28],[12,36],[0,36]].map(([a,b])=>[a+x,b+y]),139)
  }
}
export function setts(c,r){
  rect(c,'#514943',0,0,256,128)
  for(let x=0;x<256;x+=32)for(let y=0;y<128;y+=32){
    const d=r()*3
    stone(c,r,[[x+2,y+d],[x+30,y+1],[x+31,y+29],[x+d,y+31]],118)
  }
}
export function fans(c,r){
  rect(c,'#58504a',0,0,512,512)
  // Nested arches meet at the same spring line on adjacent tiles.
  for(let j=0;j<26;j++)for(let i=0;i<20+j%2;i++){
    const arch=(s,h)=>[s*512/20,j*512/20+h+192-Math.sqrt(320**2-((s-10)*512/20)**2)]
    const a=Math.max(0,i-(j%2)*.5),b=Math.min(20,i+1-(j%2)*.5)
    stone(c,r,[arch(a,r()*2),arch(b,r()),arch(b,25.6-r()),arch(a,25.6-r()*1.8)],103+r()*29)
  }
}
export function sign(c){
  rect(c,'#f0eede',0,0,128,128)
  rect(c,'#1354a2',4,4,120,120)
  rect(c,'#fbf7e9',8,101,112,5)
  for(const [x,y,s] of [[46,32,1],[80,56,.65]]){
    c.save()
    c.translate(x,y)
    c.scale(s,s)
    c.fillStyle=c.strokeStyle='#fff'
    c.beginPath()
    c.arc(0,0,8,0,Math.PI*2)
    c.fill()
    c.lineWidth=7
    c.lineCap='round'
    for(const [a,b,d,e] of [[0,13,-3,39],[-3,39,-17,63],[-3,39,12,64],[0,15,-18,35],[0,15,19,32]]){
      c.beginPath()
      c.moveTo(a,b)
      c.lineTo(d,e)
      c.stroke()
    }
    c.restore()
  }
  path(c,[[4,111],[111,4],[124,4],[124,17],[17,124],[4,124]])
  c.fillStyle='#d33227'
  c.fill()
}

function windowBay(c,r,x,y,w,h,white,panes=2){
  const frame=white?'#e8e4d7':'#3e3330'
  rect(c,'#382c29',x-3,y-3,w+6,h+7)
  rect(c,frame,x,y,w,h)
  for(let i=0;i<panes;i++){
    const l=x+i*w/panes+3,b=w/panes-6
    const tint=r()>.44?['#243039','#62727c','#38403e','#2e2d29']:['#2a2d32','#819399','#485456','#302d29']
    rect(c,gradient(c,y,h,tint),l,y+4,b,h-8)
    if(r()>.5)rect(c,'#ddd5b79a',l,y+4,b,r()*h*.55)
    if(r()>.5)rect(c,'#dec9a866',l,y+h*.36,b*.3,h*.6)
    rect(c,'#18151499',l,y+3,b,4)
    if(white)rect(c,frame,l,y+h*.35,b,3)
  }
  rect(c,'#211a1755',x-6,y+h+5,w+12,8)
  rect(c,white?'#d2c9b5':'#70665e',x-5,y+h+2,w+10,4)
}
function doorway(c){
  c.save()
  c.translate(349,984)
  for(const [radius,col] of [[107,'#6f382c'],[101,'#d7cbbb'],[91,'#eee1d2'],[80,'#34211b'],[72,'#754334']]){
    c.beginPath()
    c.arc(0,-188,radius,Math.PI,2*Math.PI)
    c.lineTo(radius,0)
    c.lineTo(-radius,0)
    c.fillStyle=col
    c.fill()
  }
  for(const x of [-62,6])for(const y of [-183,-95]){
    rect(c,'#462821',x,y,55,78)
    rect(c,'#98533a',x+4,y+5,49,72)
    rect(c,'#70402d',x+6,y+7,44,65)
  }
  rect(c,'#352621',-3,-257,6,257)
  rect(c,'#d2ae65',-17,-90,16,4)
  for(const x of [-112,78])rect(c,'#dcd3bc',x,-195,34,9)
  rect(c,'#dcd3bc',-114,-300,228,10)
  path(c,[[-126,-300],[0,-354],[126,-300]])
  c.fillStyle='#eddfc5'
  c.fill()
  path(c,[[-82,-308],[0,-341],[82,-308]])
  c.fillStyle='#9e5141'
  c.fill()
  c.restore()
}
export function red(c,r){
  rect(c,'#b4513f',0,0,768,1024)
  rect(c,'#625f59',0,853,768,172)
  for(let j=0;j<4;j++)for(let i=-1;i<8;i++)
    rect(c,r()>.5?'#8a8883':'#85817b',i*110+j%2*55,853+j*43,107,41)
  for(const y of [3,22,58,520,541,843]){
    rect(c,'#71392e',0,y,768,19)
    rect(c,'#e6d7bf',0,y,768,12)
  }
  for(const x of [64,290,522])windowBay(c,r,x,176,122,226,true)
  for(const x of [64,522])windowBay(c,r,x,624,122,178,true)
  doorway(c)
  rect(c,'#534941',0,987,768,37)
  rect(c,'#b0a79b',236,984,225,10)
  rect(c,'#888078',226,998,245,10)
}
function bond(c,r,w,h,size){
  rect(c,'#917865',0,0,w,h)
  for(let j=0;j<h/size;j++)for(let i=-1;i<w/size/3;i++){
    const v=Math.floor(102+r()*43)
    rect(c,'rgb('+v+','+Math.floor(v*.58)+','+Math.floor(v*.43)+')',
      i*size*3+j%2*size*1.5,j*size,size*3-1,size-1)
  }
}
export function modern(c,r,w,h){
  bond(c,r,w,h,5)
  rect(c,'#675c54',0,476,w,36)
  rect(c,gradient(c,476,36,['#685e58','#706660','#483e36']),0,476,w,36)
  for(const y of [49,211])for(let i=0;i<4;i++)windowBay(c,r,40+i*505,y,448,94,false,8)
  for(let i=0;i<5;i++){
    const x=322+i*341
    windowBay(c,r,x,370,217,81,false,4)
    if(i%2===0)windowBay(c,r,x+235,361,73,141,false,1)
  }
  rect(c,'#c1aa8c',38,327,252,185)
  rect(c,'#261d19',45,334,238,178)
  for(let i=0;i<22;i++)rect(c,i%2?'#704333':'#85513e',54+10*i,347,8,162)
  rect(c,'#130f0c80',54,347,220,12)
  rect(c,'#2d1c18',161,347,5,162)
  rect(c,'#4c433d',0,0,w,8)
  for(let i=0;i<320;i++)rect(c,'#30241829',r()*w,512-r()*8,2+r()*3,8)
}
export function roast(c,r,w,h){
  bond(c,r,w,h,6)
  for(const x of [45,183,321,459,597,735,873]){
    windowBay(c,r,x,52,93,117,true,2)
    windowBay(c,r,x,248,93,145,true,2)
    windowBay(c,r,x,442,93,145,true,2)
    windowBay(c,r,x,626,93,130,false,3)
  }
  rect(c,'#cfbea3',0,189,w,6)
  rect(c,'#cfbea3',0,233,w,5)
  c.fillStyle='#f1e4c9'
  c.font='bold 32px serif'
  c.textAlign='center'
  c.fillText('N. Å B E R G S    K A F F E R O S T E R I',512,225)
}
export function distant(c,r,w,h){
  rect(c,'#decfba',0,0,w,h)
  for(let j=0;j<4;j++)for(let i=0;i<5;i++)windowBay(c,r,28+98*i,36+123*j,51,73,true)
  rect(c,'#958c7e',0,h-18,w,18)
  rect(c,'#574234',205,398,91,114)
  rect(c,'#30221a',215,407,71,105)
  for(const x of [218,252])rect(c,'#655448',x,417,29,86)
  rect(c,'#c6b59d',194,392,113,9)
  rect(c,'#b9ac9d',0,377,w,9)
  rect(c,'#676054',0,0,w,9)
}
