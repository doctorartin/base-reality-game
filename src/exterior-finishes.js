// Original procedural finishes, baked once at import. Each texture belongs to
// its staged block. Seeded variation never advances the shared city's RNG.
import {sample} from './street.js'

function paint(name,width,height,draw,grain){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  let seed=9131
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  draw(ctx,random)
  const pixels=ctx.getImageData(0,0,width,height)
  for(let i=0;i<pixels.data.length;i+=4){
    const delta=(random()+random()-1)*grain
    for(let j=0;j<3;j++)pixels.data[i+j]+=delta
  }
  ctx.putImageData(pixels,0,0)
  const map=sample(ctx)
  map.name='Exterior finish '+name
  return map
}

function fill(ctx,color,x,y,w,h){
  ctx.fillStyle=color
  ctx.fillRect(x,y,w,h)
}

function ramp(ctx,x,y,w,h,...colors){
  const gradient=ctx.createLinearGradient(x,y,x+w,y+h)
  colors.forEach((color,index)=>gradient.addColorStop(index/(colors.length-1),color))
  return gradient
}

function clay(ctx,random,moss){
  fill(ctx,'#40281c',0,0,512,512)
  for(let row=0;row<16;row++){
    for(let col=0;col<16;col++){
      const x=col*32,y=row*32
      const shade=random()
      const green=moss&&Math.sin(col*.74+row*.42)+Math.cos(row*.8)+shade>1.15
      const colors=green?['#594632','#917041','#63502b','#382c1c','#594632']:
        ['#75422c','#d38852','#9a4a29','#532819','#75422c']
      fill(ctx,ramp(ctx,x,0,32,0,...colors),x,y,32,31)
      fill(ctx,'rgba(39,22,12,'+(shade*.43)+')',x,y,32,31)
      fill(ctx,'#301a1099',x,y,32,3)
      fill(ctx,'#efb17a88',x+1,y+28,23,1.6)
      if(moss){
        for(let k=0;k<(green?45:9);k++){
          const size=random()*3.8
          fill(ctx,random()>.4?'#494425ac':'#b3a663a8',x+random()*30,y+random()*29,size,size)
        }
      }
    }
  }
}

function plaster(ctx,random){
  fill(ctx,ramp(ctx,0,0,0,512,'#a97536','#efbc52','#eab14d','#deb05a','#a48250'),0,0,512,512)
  for(let i=0;i<1500;i++){
    const x=random()*512,y=random()*512,r=2+random()*25
    const stain=ctx.createRadialGradient(x,y,0,x,y,r)
    stain.addColorStop(0,random()>.45?'#7d381213':'#fff1bf20')
    stain.addColorStop(1,'#b88f4700')
    fill(ctx,stain,x-r,y-r,2*r,2*r)
  }
  for(let i=0;i<3500;i++){
    const h=random()**4*63
    fill(ctx,random()>.65?'#ded0a460':'#46341b44',random()*512,511-h,random()*4,random()*5)
  }
  fill(ctx,'#4c3d2f77',0,505,512,7)
}

function setts(ctx,random){
  fill(ctx,'#413c36',0,0,512,512)
  const colors=['#8f8980','#847e70','#736d63','#99958c','#746d69','#8b8073']
  for(let row=0;row<24;row++){
    const step=512/24
    for(let col=-1;col<18;col++){
      const x=(col+(row%2)/2)*512/18,y=row*step
      const shade=colors[Math.floor(random()*colors.length)]
      ctx.fillStyle=ramp(ctx,x,y,3,step,'#bbb1a0',shade,shade,'#605b54')
      ctx.beginPath()
      ctx.roundRect(x+random()*1.3,y+random()*1.5,27,19.7,2+random()*3)
      ctx.fill()
    }
  }
}

function opening(ctx,style){
  const linen=style==='linen',amber=style==='amber'
  fill(ctx,'#211f19',0,0,128,256)
  fill(ctx,ramp(ctx,0,0,0,250,'#485453','#708080','#292824','#151d21'),6,9,116,237)
  if(linen||amber){
    for(let x=8;x<120;x+=2){
      const light=Math.round(135+33*Math.cos(x*.52)+15*Math.cos(x*.18))
      const height=118+Math.sin(x*.18)*5
      const cloth=amber?'rgb('+light+','+(.72*light)+','+(.48*light)+')':
        'rgb('+light+','+(light-6)+','+(light-20)+')'
      fill(ctx,cloth,x,241-height,2,height)
      if(x<25||x>104)fill(ctx,cloth,x,14,2,215)
    }
    fill(ctx,'#efe3c585',8,122,112,5)
  }
  fill(ctx,'#b4d1d321',11,17,38,210)
  fill(ctx,'#d9f8ff1f',75,18,23,207)
  const trim=linen||amber?'#193323':'#47352a'
  for(const y of [0,83,164,244]){
    fill(ctx,trim,1,y,126,8)
    fill(ctx,'#b9b3959c',4,y+7,120,1)
  }
  for(const x of [0,60,119]){
    fill(ctx,trim,x,0,9,256)
    fill(ctx,'#748269',x+7,2,1,249)
  }
  fill(ctx,'#15141377',0,0,128,12)
}

function door(ctx){
  fill(ctx,'#18392a',0,0,128,256)
  for(const x of [10,68]){
    for(const [y,h] of [[11,48],[69,98],[178,64]]){
      fill(ctx,'#547059',x,y,49,h)
      fill(ctx,'#0a1c12',x,y,47,h-3)
      fill(ctx,ramp(ctx,0,y,0,h,'#203e2b','#335337','#163622'),x+5,y+5,39,h-11)
      fill(ctx,'#41604a',x+6,y+6,37,2)
    }
  }
  fill(ctx,'#806130',109,125,7,23)
  fill(ctx,'#d4af6b',97,129,19,5)
  fill(ctx,'#101811',111,139,3,4)
  fill(ctx,'#080d09',0,247,128,9)
}

function garage(ctx){
  fill(ctx,'#332e28',0,0,128,256)
  for(let y=10;y<250;y+=20){
    fill(ctx,ramp(ctx,0,y,0,20,'#6f6d68','#9e9a8f','#999589','#56534c'),5,y,118,19)
  }
  for(const x of [12,48,84]){
    fill(ctx,'#342d27',x,60,30,31)
    fill(ctx,'#535957',x+2,63,26,24)
  }
  fill(ctx,'#17181580',0,0,128,12)
}

const slots=['panelled','linen','amber','garage','bay','pipe','plinth','brown','light','gutter','shade','sill']
export function detailUV(slot){
  const k=typeof slot==='number'?12+slot:slots.indexOf(slot)
  const u=(k%8)/8,v=1-Math.floor(k/8)/2
  return [[u+.002,v-.496],[u+.123,v-.496],[u+.123,v-.004],[u+.002,v-.004]]
}

function drawAtlas(ctx,details){
  fill(ctx,'#27221d',0,0,1024,512)
  for(const [index,style] of slots.entries()){
    ctx.save()
    ctx.translate(index%8*128,Math.floor(index/8)*256)
    if(style==='panelled')door(ctx)
    if(['linen','amber','bay','light'].includes(style))opening(ctx,style)
    if(style==='garage')garage(ctx)
    if(style==='pipe'){
      fill(ctx,ramp(ctx,0,0,128,0,'#231e1a','#88786b','#a29380','#473e38','#151718'),0,0,128,256)
      for(const y of [55,170])fill(ctx,'#2c211a',0,y,128,6)
    }
    if(style==='shade')fill(ctx,'#241d14',0,0,128,256)
    if(style==='plinth'||style==='brown'){
      fill(ctx,style==='brown'?'#68402e':'#7a736a',0,0,128,256)
      fill(ctx,'#30261965',0,195,128,61)
      fill(ctx,'#cfc1ab',0,0,128,8)
    }
    if(style==='sill'||style==='gutter'){
      const colors=style==='sill'?['#d3cbb8','#ada28c','#736d60']:['#503c2b','#826347','#31271f']
      fill(ctx,ramp(ctx,0,0,0,256,...colors),0,0,128,256)
    }
    ctx.restore()
  }
  for(const [i,mark] of (details.marks||[]).entries()){
    const x=512+i*128
    fill(ctx,'#242223',x,256,128,256)
    fill(ctx,'#c0a976',x+4,266,120,236)
    fill(ctx,'#232d34',x+9,273,110,222)
    if(mark.artwork){
      const inks=['#1c2e38','#f5e9c8','#b48c44','#507556']
      mark.artwork.rows.forEach((row,j)=>{
        for(let k=0;k<8;k++)fill(ctx,inks[row[k]],x+12+k*13,276+j*18,13,18)
      })
    }else if(mark.type==='number'){
      ctx.save()
      ctx.translate(x+64,388)
      ctx.scale(1,2.65)
      ctx.fillStyle='#f7f3db'
      ctx.font='bold 74px serif'
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.fillText(mark.text,0,0,104)
      ctx.restore()
    }else{
      for(let j=0;j<7;j++)fill(ctx,'#beaa7d',x+21,312+j*21,86,6)
    }
  }
}

export function bakeFinishes(details){
  const maps={}
  if(details.roof?.finish)maps.clay=paint('clay',512,512,(c,r)=>clay(c,r,details.roof.finish==='moss-clay'),20)
  if(details.render)maps.plaster=paint('plaster',512,512,plaster,12)
  if(details.paving)maps.setts=paint('setts',512,512,setts,29)
  if(details.openings?.length||details.marks?.length||details.fronts?.length||details.roof)
    maps.atlas=paint('joinery',1024,512,c=>drawAtlas(c,details),8)
  return maps
}
