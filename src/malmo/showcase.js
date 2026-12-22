// Artwork for visible shop displays, fabric, street reflections and
// weathering. 1,024² including gutters. No photo assets or extra draws.
import {sample} from '../street.js'
import {random} from '../stockholm/surfaces.js'
const {cos,sin,PI,floor}=Math

// Match the broad type of stock to the mapped shop or café. A seed
// chooses the layout, not the name or the position of a business.
export function displayTile(name='',food=false,seed=0){
  if(/blom|florist|trädgård|plant/i.test(name))return 44
  if(/pressbyrån|bokhand|böcker|antikvariat|bibliotek|akademi|paper/i.test(name))return 40
  if(/konditori|bake|bageri|bröd|bagar|patisseri/i.test(name))return 41
  if(/frukt|grönt|market|grocery|livs|ica\b|coop|hemköp/i.test(name))return 43
  if(/apotek|dropp|parfym|normal|hälsa|kjell|clas ohlson/i.test(name))return 45
  if(food||/coffee|kök|espresso|pizza|restaurang|kaffe|sushi|caf[eé]|bier|burger|bistro|bar\b|fika/i.test(name))return 38+seed%2
  if(/salong|optik|frisör|hår|studio|galleri|hair|cut|mäkl|gallery/i.test(name))return 42
  if(/bank|kontor|byrå|försäkring|hotel|entré|reception|office/i.test(name))return 46
  if(/stadium|fashion|dress|wear|sko|stil|jean|butik|mode|kapp|kläd|outfit/i.test(name))return 35+seed%3
  return 35+[0,1,7,2,11,0,10,7,11,1,11,5][seed%12]
}

// Position contiguous panes along a single lit display, or vary the
// crop on isolated windows. No printed lettering is baked into the stock.
export function displayCrop(i,count,seed=0){
  if(count===1){
    const l=.017+(seed%7)*.025
    return [l,.019,.99-(seed%3)*.033,.987]
  }
  const odd=count%2===1&&i===count-1
  if(odd)return [.153,.049,.987,.966]
  const x=i%2?.482:.014
  return [x,.013,x+.496,.982]
}

function paper(n){
  const c=document.createElement('canvas')
  c.width=c.height=n
  return c.getContext('2d',{willReadFrequently:true})
}
const timber=['#59402f','#8b593b','#d9af7a','#6a422d','#3c2618']
const fabric=['#784130','#c3c0ae','#4e5969','#9b5952','#343841','#c59862','#979e91','#28384a','#9f7370','#323433','#92a2a4']
const forest=['#42442b','#4a5a2c','#778344','#2a3927','#64773b','#738157']
const book=['#dfd2ad','#a94c37','#343644','#6a7377','#8d583e','#445060','#b7ab95','#9a993f','#602d22']
export function displays(){
  const pages=paper(1024)
  for(let id=0;id<16;id++){
    const c=paper(224),r=random(12718116+101*id),pick=a=>a[floor(r()*a.length)]
    function rect(ink,x,y,w,h){c.fillStyle=ink;c.fillRect(x,y,w,h)}
    function circle(ink,x,y,w,h=w,rot=0){
      c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,rot,0,PI*2);c.fill()
    }
    function wash(x,y,w,h,colors,horiz=false){
      const gr=c.createLinearGradient(x,y,x+(horiz?w:0),y+(horiz?0:h))
      colors.forEach((v,i)=>gr.addColorStop(i/(colors.length-1),v))
      rect(gr,x,y,w,h)
    }
    function bloom(x,y,k,t='#ffbc6661'){
      const g=c.createRadialGradient(x,y,0,x,y,k)
      g.addColorStop(0,t);g.addColorStop(1,'#fdc17400')
      rect(g,x-k,y-k,2*k,2*k)
    }
    function shape(ink,...path){
      c.fillStyle=ink;c.beginPath();c.moveTo(path[0],path[1])
      for(let j=2;j<path.length;j+=2)c.lineTo(path[j],path[j+1])
      c.closePath();c.fill()
    }
    function line(ink,x,y,u,v,s=1){
      c.strokeStyle=ink;c.lineWidth=s;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    }
    function pot(x,y,h,flowers=false){
      c.save();c.translate(x,y);c.scale(h/64,h/64)
      circle('#150e0b56',0,0,14,3)
      shape(pick(timber),-12,-19,12,-19,9,0,-9,0)
      wash(-9,-17,18,17,['#1f170db6','#eab7874b','#a5867400','#261810af'],true)
      rect('#7a5243',-12,-20,24,3)
      for(let j=0;j<39;j++){
        const w=r()*34-17,v=-19-r()*(42-Math.abs(w)*1.12)
        line('#46502b',0,-20,w,v,.82)
        circle(pick(forest),w,v,3,7,-.064*w)
        if(flowers&&j%3===0)circle(pick(['#e9ad5e','#f2dfc6','#b83832','#dc6855']),w,v-3,3,2)
      }
      c.restore()
    }
    function lamp(x,y,w,round=false){
      rect('#30261f',x-.5,0,1,y)
      rect('#3d3123',x-3,y-w*.63,6,6)
      if(round)circle('#ffdb98',x,y,w*.55)
      else{
        shape('#3b3834',x-w*.5,y,x-w*.16,y-w*.52,x+w*.16,y-w*.52,x+w*.5,y)
        circle('#fff1bd',x,y,w*.48,w*.093)
      }
      bloom(x,y,w*1.485,'#ffb3437d')
      bloom(x,y,w*2.7,'#ffb34335')
    }
    function desk(x,y,w,h,tall=false){
      rect('#32271f',x,y,w,h)
      wash(x+2,y,w-4,h,['#251914','#76523d','#583524'])
      for(let a=1;a<w-1;a+=tall?5:13)rect('#271b1659',x+a,y,1,h)
      rect('#120d0b',x-3,y-1,w+6,3)
      rect('#ccb98d',x-3,y-4,w+6,3)
    }
    function books(x,base,w,h,jars=false){
      rect('#2b211ab3',x,base-h,w,h)
      for(let s=1;s<w-6;){
        const bw=jars?5+r()*4:1.75+r()*3.5,bh=(.39+r()*.55)*h
        const baseInk=pick(book)
        if(jars){
          rect(baseInk,x+s,base-bh,bw-1,bh)
          rect('#191819',x+s+.55,base-bh-2,bw-2,2)
          rect('#fff7c87a',x+s,base-bh*.72,bw-1,bh*.46)
          rect('#fffced46',x+s+.5,base-bh,.79,bh)
        }else{
          rect(baseInk,x+s,base-bh,bw-.37,bh)
          rect('#f3e7d79c',x+s,base-bh*.83,bw-.5,.81)
          if(r()>.63)rect('#f3e7d793',x+s,base-3,bw-.5,.61)
        }
        s+=bw+(r()<.12?3:0)
      }
      rect('#a08360',x-.75,base,w+1.5,2)
      rect('#0b0706a6',x-.75,base+2,w+1.5,2)
    }
    function cafe(x,y){
      circle('#1e110cbf',x,y,37,5)
      function chair(u,side){
        const ink='#4c3220'
        for(let i of [-1,1])line(ink,u+i*10,y-.5,u+i*7,y-23,2)
        rect('#342117',u-10,y-23,21,3)
        rect(ink,u+9*side-1,y-39,2,18)
        rect('#986345',u+8*side-7,y-45,14,12)
      }
      chair(x-30,-1)
      rect('#251f1c',x-2,y-37,4,36)
      circle('#39281e',x,y-2,14,2)
      circle('#653d26',x,y-36,29,4)
      circle('#c6a579',x,y-39,29,3)
      rect('#e8d7b3',x+8,y-45,7,7)
      circle('#eedbb4',x+11,y-44,3.8,1)
      pot(x-11,y-40,22)
      chair(x+28,1)
    }
    function rail(x,y,w,h){
      const steel='#272422'
      for(const s of [-1,1])rect(steel,x+w/2+(w*.5-3)*s,y,2,h)
      rect('#bda482',x,y,w,1.3)
      for(let a=6;a<w-15;){
        const width=7+r()*8,height=h*(.57+r()*.29)
        shape(pick(fabric),x+a-2,y+7,x+a+width*.45,y+3,x+a+width,y+9,x+a+width-1,y+height,x+a,y+height+1)
        shape('#17100e65',x+a+width*.57,y+4,x+a+width,y+9,x+a+width-1,y+height,x+a+width*.7,y+height+1)
        line('#deb66e',x+a+width*.45,y-1,x+a+width*.45,y+4,.91)
        a+=width*.78
      }
    }
    function figure(x,y,h,k){
      c.save();c.translate(x,y);c.scale(h/105,h/105)
      const tan='#b5a796',dress=pick(fabric)
      circle('#121815d2',0,0,17,3)
      circle(tan,0,-99,5.3,7.3)
      rect(tan,-3,-95,6,7)
      for(const s of [-1,1]){
        shape('#2d2828',s*9,-53,s,-54,s*5,-3,s*10,-3)
        circle('#161b1f',s*8,-3,4,2)
        shape(tan,s*12,-85,s*14,-80,s*16,-46,s*13,-47)
      }
      shape(dress,-15,-84,-4,-90,4,-90,15,-84,12,-61,11,k?-25:-50,-11,k?-25:-50,-11,-64)
      shape('#171a1d9e',-14,-83,-9,-83,-7,-66,-7,k?-26:-50,-11,k?-26:-50)
      shape('#251716a0',-4,-90,0,-78,5,-90)
      line('#c4b99e',0,-77,0,-53,.71)
      c.restore()
    }
    if(id<12){
      const bakery=id===6,restaurant=id===3||id===4||bakery
      const light=id===7||id===10||id===11
      const behind=light?'#a29e8d':restaurant?'#785039':pick(['#7d7565','#655950','#79746e'])
      rect(behind,0,0,224,224)
      // Ceiling tracks converge into the display. Sharper objects near
      // the glass keep the camera-dependent rear-wall shift legible.
      const offset=80+r()*64
      shape('#332d27',0,0,224,0,204,49,20,49)
      wash(0,0,224,54,['#141416','#252424b9','#7255367d'])
      for(let j=0;j<5;j++){
        const x=14+49*j
        line('#272125',x,0,offset+(x-offset)*.48,49,1.3)
        for(let a=0;a<3;a++){
          const u=1-a*.22,v=offset+(x-offset)*u
          rect('#edd1a4',v-6*u,8+a*17,12*u,1.8)
          bloom(v,8+a*17,12*u,'#ffe7a975')
        }
        rect('#1a181548',x,48,.81,99)
      }
      wash(0,47,224,72,['#1c130d91','#e1b38025','#40363100'])
      rect('#423b34',0,148,224,3)
      wash(0,151,224,73,['#544333','#87735c','#544a40'])
      for(let u=-4;u<=8;u++)line('#322d2947',u*44,224,(u-2)*17+offset,151,.9)
      for(let u=0;u<7;u++)rect('#201b192f',0,151+5*u+u*u*.81,224,.8)
      for(const x of [18,84,157,208])bloom(x,61,55,'#ffb47347')
      if(id<3){
        if(id===1)books(0,123,73,30,true)
        rail(id===1?73:9,72,131,82)
        if(id===2)rail(142,68,76,88)
        else {rect('#ddd1bb',156,60,37,63);circle('#c28461',174,82,12)}
        rect('#b5a58d',26,180,148,9)
        for(let i=0;i<2;i++)figure(65+46*i,181,125-i*4,id===1||i===0&&id===0)
        if(id===2)pot(30,178,53)
        else pot(175,154,70)
        for(let i=0;i<2;i++)lamp(50+i*101,43,17,true)
      }else if(restaurant){
        for(let j=0;j<4;j++)books(6,76+j*19,87,16,true)
        rect('#302d27',108,57,79,46)
        for(let i=0;i<6;i++)for(let j=0;j<3;j++)rect('#f3e2be97',111+j*24,61+i*6,7+r()*11,.91)
        for(let i=0;i<3;i++){rect('#322c23',116+i*17,97,12,16);rect('#9b8366',115+i*17,95,14,4)}
        desk(24,118,171,47,true)
        if(bakery){
          desk(37,148,157,42)
          for(let j=0;j<3;j++){
            rect('#251913',40,100+j*17,149,16)
            for(let i=0;i<12;i++){
              const x=48+i*12,y=110+j*17
              circle(pick(['#c78240','#a46025','#c5995a','#ab703c']),x,y,5.35,3.8,r()-.5)
              line('#efc283',x-3,y-.81,x+3,y-2,.94)
            }
            rect('#ffeec0',41,100+j*17,147,1.44)
          }
          wash(40,100,148,51,['#d5e7ee2e','#fffdea00','#f7f5eb1c'])
        }else{
          pot(31,158,78)
          if(id===4)pot(165,168,96)
          cafe(id===4?86:135,193)
          if(id===3)cafe(38,175)
        }
        for(const x of [44,110,180])lamp(x,59+r()*13,21,id===4)
      }else if(id===5||id===10){
        for(let i=0;i<3;i++)for(let j=0;j<5;j++)books(3+74*i,72+j*19,67,17,id===10)
        desk(21,137,156,52,true)
        for(let i=0;i<6;i++){
          const x=43+i*21,y=112+r()*7
          rect(pick(book),x,y,16,134-y)
          rect('#fff5d5a5',x+2,y+3,11,2)
          rect('#efe5c483',x+3,y+8,8,2)
        }
        pot(194,174,70)
        for(const x of [52,144])lamp(x,57,15,true)
      }else if(id===8||id===9){
        for(let j=0;j<3;j++)for(let i=0;i<2;i++){
          rect('#352317',i*114,61+j*38,106,38)
          books(i*114+10,99+j*38,87,34,true)
        }
        if(id===9){
          for(let j=0;j<12;j++)pot(10+j*17,151+r()*42,27+r()*83,true)
        }else for(let j=0;j<2;j++)for(let i=0;i<4;i++){
          const x=30+i*46,y=128+j*39
          rect('#71442a',x-2,y,47,33)
          rect('#281f1b',x,y,42,19)
          for(let n=0;n<27;n++)circle(['#b54423','#dba134','#768539','#8c3423'][(j*3+i)%4],
            x+3+r()*36,y+3+r()*13,2.95+r()*1.34)
          rect('#decfb7',x+11,y+20,14,7)
        }
        for(const x of [52,144])lamp(x,59,18)
      }else{
        for(let j=0;j<3;j++){
          const u=20+j*65
          rect('#3c3a31',u,56,47,65)
          wash(u+3,59,41,59,['#879da3','#625e52','#424445'])
          rect('#3c3735',u+6,91,15,32)
          lamp(u+18,51,13,true)
        }
        desk(67,116,95,42,true)
        pot(33,162,94)
        pot(177,160,63)
        if(id===7)cafe(88,189)
      }
      wash(0,0,224,224,['#151f2488','#21212416','#12171636','#161b1f7e'],true)
      wash(0,0,224,224,['#1d252e82','#27343904','#21221827','#121616a1'])
    }else if(id===12){
      // A low frequency reflection strip, used only inside near glazing.
      wash(0,0,224,224,['#add4f4','#c3d3de','#acb6b6','#79828a'])
      let x=-6
      while(x<224){
        const w=floor(29+r()*36),y=58+r()*37
        rect(pick(['#bd856e','#bec2bb','#c6b8a5','#aa9078','#968884']),x,y,w,188-y)
        rect('#343f46',x,y,w,4)
        shape('#575d60',x,y,x+8,y-14,x+w-7,y-14,x+w,y)
        rect('#464c4e',x+w*.57,y-21,6,16)
        const cols=floor((w-3)/10)
        for(let j=0;j<3;j++)for(let i=0;i<cols;i++){
          const h=(148-y)/3,at=x+3+(w-3)*i/cols
          rect('#48535a',at,y+6+j*h,6,h*.68)
          rect('#d5c9b9',at,y+6+j*h,.9,h*.68)
        }
        rect('#555b5e',x,153,w,33)
        for(let u=0;u<w;u+=10)rect('#ac9684',x+u,153,2,34)
        x+=w
      }
      for(const x of [42,188]){
        rect('#414842',x,119,3,75)
        for(let j=0;j<63;j++)circle(pick(forest),x+r()*35-17,108+r()*46,3+r()*6)
      }
    }else if(id===15){
      // Three street details in one guttered tile. The symbol is worn
      // white road paint on bitumen. The remaining quadrants hold a
      // cast tree grate and a field of bevelled tactile paving studs.
      rect('#4b4644',0,0,224,224)
      const white='#edeade'
      for(const x of [51,173]){
        circle(white,x,68,31,28)
        circle('#4b4644',x,68,23,20)
      }
      for(const [x,y,u,v] of [[51,68,79,29],[79,29,106,68],[106,68,51,68],
        [106,68,147,29],[147,29,79,29],[142,15,173,68],
        [129,15,163,15],[81,29,69,14],[57,14,89,14]])line(white,x,y,u,v,7)
      circle(white,106,68,7)
      for(let j=0;j<6205;j++)circle(r()>.44?'#3635325a':'#e4d8c824',r()*224,r()*108,r()*.916+.263)
      rect('#83827c',0,112,112,112)
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const x=i*28,y=112+j*28
        rect('#c2b9a2',x+.6,y+.6,26.8,26.8)
        for(let l=0;l<4;l++)for(let k=0;k<4;k++){
          circle('#443c349b',x+3.5+l*7,y+3.8+k*7,2.4)
          circle('#f1e7d0',x+3.3+l*7,y+3.1+k*7,1.9)
        }
      }
      rect('#444440',112,112,112,112)
      rect('#77736c',115,115,106,106)
      rect('#282725',117,117,102,102)
      c.strokeStyle='#555451'
      c.lineWidth=3.1
      for(let n=0;n<6;n++){
        c.beginPath();c.arc(168,168,16+6*n,0,2*PI);c.stroke()
      }
      for(let i=0;i<20;i++){
        const a=i/20*2*PI,x=cos(a),y=sin(a)
        line('#6c675e',168+x*14,168+y*14,168+x*51,168+y*51,2.2)
      }
      for(const x of [112,166,221])rect('#87867b',x,114,2,108)
      for(const y of [112,166,221])rect('#87867b',114,y,108,2)
      for(let n=0;n<4714;n++)circle(pick(['#e6ddc632','#181a1961']),r()*224,112+r()*112,r()*.62+.24)
    }else{
      // Seamless low frequency weather and wear. Each octave wraps at
      // 224. A few finer marks live in the source texel, not geometry.
      const p=c.createImageData(224,224),d=p.data
      const grids=[3,6,12,24,48,96].map(n=>({n,a:Float32Array.from({length:n*n},r)}))
      for(let y=0;y<224;y++)for(let x=0;x<224;x++){
        let v=0
        for(let j=0;j<grids.length;j++){
          const {n,a}=grids[j],u=x*n/224,w=y*n/224
          const h=floor(u),k=floor(w),s=u-h,t=w-k
          const A=k*n+h,B=k*n+(h+1)%n,C=(k+1)%n*n+h,D=(k+1)%n*n+(h+1)%n
          v+=((1-t)*((1-s)*a[A]+s*a[B])+t*((1-s)*a[C]+s*a[D])-.5)/(1+j*.87)
        }
        const i=(224*y+x)*4,g=172+v*87+(r()-.5)*(id===13?24:48)
        d[i]=g;d[i+1]=g*1.018;d[i+2]=g*1.023;d[i+3]=255
      }
      // Preserve the weathering channel. Pack individual grass blades
      // into the unused green / blue channels for the park material.
      if(id===13){
        const seed=random(398522)
        for(let i=0;i<22661;i++){
          const x=seed()*224,y=seed()*224,t=seed()*2.9+.759
          const length=3.111+seed()*5.277,light=47+seed()*151
          for(let j=0;j<length;j++){
            const l=j/length,u=Math.floor(224+x+Math.cos(t)*j)%224,v=Math.floor(224+y+Math.sin(t)*j)%224
            const k=(u+224*v)*4
            d[k+1]=.266*d[k+1]+.734*light+24*l
            d[k+2]=.568*d[k+2]+.432*light+(l>.713?23:-12)
          }
        }
      }
      c.putImageData(p,0,0)
      if(id===14){
        for(let j=0;j<4;j++){
          let x=40+r()*108,y=48+r()*96
          for(let t=0;t<42;t++){
            const u=x+r()*5.4,v=y+6.6*r()-3.4
            line('#181c1d58',x,y,u,v,.68)
            if(r()>.91)line('#0f17181d',x,y,x+3,y-7,.63)
            x=u;y=v
          }
        }
        for(let j=0;j<214;j++)circle(r()>.5?'#413f384d':'#ffeeed49',r()*224,r()*224,r()*.99+.45,.62,r()*6.2)
      }
    }
    pages.save();pages.translate(id%4*256,floor(id/4)*256)
    pages.beginPath();pages.rect(0,0,256,256);pages.clip()
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)pages.drawImage(c.canvas,16+224*i,16+224*j)
    pages.restore()
  }
  return sample(pages)
}
