// Distinctive large elevations around Sergels torg. A bay contains actual
// returns, spandrels, sills and transoms. Most smaller streets use the
// cheaper continuous elevation in district.js.
import {Batch,from,quad,length,loops,tint,tau} from './geometry.js'
import {M,random} from './surfaces.js'
import {subway} from './plattan.js'
const {abs,PI,atan2,sin,cos,ceil,floor,round,max}=Math
const black=0x202830,gun=0x454a4b,al=0xb3b7b7,silver=0xd4dadb,white=0xf6f5ef
const band=0x30353b, stone=0xbdb7ae
function clock(c,x,y,w,h){
  c.save();c.translate(x+w/2,y+h/2)
  c.lineWidth=.038*w;c.strokeStyle='#e2c283'
  c.beginPath();c.arc(0,0,w*.452,0,tau);c.stroke()
  for(let i=0;i<60;i++){
    c.rotate(PI/30)
    c.fillStyle=i%5?'#bfb5a4':'#f3d09a'
    c.fillRect(-w*.008,-h*.402,w*.016,h*(i%5?.033:.076))
  }
  for(const [a,d] of [[-1.08,.23],[.95,.36]]){
    c.save();c.rotate(a)
    c.fillRect(-w*.016,-d*h,w*.032,d*h+.035*h)
    c.restore()
  }
  c.restore()
}
export function timepiece(b,x,y,z,w,a,bg='#302c28'){
  b.sign(x,y,z,w,w,a,'UR',bg,'#cbad61',clock,160)
}
function poster(text,code){
  return (ctx,x,y,w,h)=>{
    ctx.save();ctx.translate(x,y)
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
    ctx.fillStyle=code%2?'#ea4d33':'#ffb82a'
    ctx.beginPath();ctx.arc(w*.33,h*.216,.616*w,0,tau);ctx.fill()
    ctx.fillStyle=code%2?'#fbc83b':'#dd4d47'
    ctx.beginPath();ctx.moveTo(w*.98,h*.05);ctx.lineTo(w*.21,h*.44);ctx.lineTo(w*.82,h*.77);ctx.fill()
    ctx.font='900 '+Math.floor(h*.12)+'px sans-serif'
    ctx.fillStyle='#fffcf4'
    text.split(' ').forEach((line,i)=>ctx.fillText(line,4,h*(.665+i*.103),w-8))
    ctx.fillRect(4,h*.934,w-8,1.3);ctx.restore()
  }
}
function culture(b,nav){
  // The assembly runs west to east, with the chamfer onto Drottninggatan.
  const body=[[-119.8,41],[40.35,41],[40.35,61.65],[-97.45,62.94],[-119.8,50.2]]
  b.extrude(body,0,20.78,0xb0a398,M.concrete,5.6,0x97918a)
  nav.register([body],-.5,20.78)
  nav.box(-39.7,40.02,160.2,2.4,0,-.6,21)
  const rand=random(37795),left=-119.75,L=160,span=L/40
  const floors=[.08,4.42,8.35,12.44,16.56,20.71]
  for(let i=0;i<5;i++){
    const y=floors[i],h=floors[i+1]-y
    b.panel(-39.75,y,40.96,L,h,PI,white,i?M.room:M.shop,[0,0,13,i?.51:1],.54)
    b.box(-39.75,y+.075,39.43,L,.25,3.35,0x3c3934,0,-1,1,true)
    // Keep repeated floor lines, not a row of flat, opaque blue boxes.
    for(let k=0;k<40;k++){
      const x=left+(k+.5)*span
      if(i){
        const light=rand()
        if(light<.64){
          b.box(x,y+h-.44,39.14,2.75,.081,.19,light<.29?0xffecc5:0xbac7c7,0,-1,1,true)
          if(light<.48)b.box(x,y+.67,39.52,2.8,.87,.82,light<.28?0x704b31:0x81796a)
        }
        if(k%9===3||k%13===1){
          b.box(x,y+h*.45,39.24,2.9,h*.88,.06,0x1f282b)
          for(let t=0;t<6;t++){
            b.box(x,y+.51+t*.49,39.04,2.93,.074,.29,0x9b8161)
            for(let s=0;s<4;s++)b.panel(x+(s-1.5)*.695,y+.55+t*.49,39.008,.62,.34,PI,
              [0x9e4637,0xe4c695,0x37536b,0x556d57,0x9b9686][floor(rand()*5)])
          }
        }
        if((k+i*5)%8===0){
          b.box(x,y+h*.69,38.44,3.88,h*.48,.18,0x939fa1)
          for(let n=0;n<7;n++)b.panel(x,y+h*.5+n*.235,38.332,3.9,.05,PI,0x566367)
        }
      }
      b.box(x-span*.5,y+h/2,38.07,.154,h,.31,0x21292e)
      b.panel(x,y+.175,38.008,span,h-.32,PI,0xbbdbf6,'glass')
      for(const s of [-1,0,1])b.panel(x+s,y+.07,37.98,.067,h,PI,0x121c21)
    }
    b.box(-39.75,y+h-.084,37.95,L,.36,.56,band,0,-1,1,true)
    b.box(-39.75,y+h-.25,37.65,L,.052,.08,0x83827f)
    b.box(-39.75,y+h*.685,37.89,L,.082,.14,0x22292c)
    // Ends of the curtain wall.
    for(const x of [left+.025,left+L-.025]){
      b.box(x,y+h*.5,39.59,.23,h,3.24,black)
    }
  }
  // Brass rail, red lettering, café canopy and translucent lobby doors.
  b.box(-39.75,20.76,39.65,160.2,.37,4.3,gun,0,M.granite,4,true)
  b.box(-39.75,21.08,38.23,160.2,.23,.26,black)
  b.box(-44,22.17,51.25,85,2.74,9.21,0x817c70,0,M.roof)
  b.box(-44,23.61,51.25,85.44,.15,9.33,railMetal)
  for(const x of [-113,-94,-80,-44,-13,15,32]){
    b.box(x,3.19,36.98,7.92,.17,2.28,gun,0,-1,1,true)
    b.box(x,.123,37.66,6.17,.23,.42,0xaaa79f)
    for(const t of [-1,1]){
      b.panel(x+1.33*t,.19,37.85,2.58,2.9,PI,0x628189,M.room,[0,0,.25,.5])
      b.box(x+2.67*t,1.55,37.77,.079,3.1,.14,black)
      b.box(x+.2*t,1.33,37.61,.042,.85,.063,silver)
    }
  }
  b.sign(-44,2.58,37.46,7.02,.52,PI,'KULTURHUSET   •   STADSTEATERN','#171d21')
  b.sign(-80,2.57,37.42,6.26,.55,PI,'BIBLIOTEK    /    CAFÉ','#262a2b')
  // Individual raised letters sit clear of the glass, preserving its depth.
  const word='KULTURHUSET'
  for(let j=0;j<word.length;j++){
    const x=-29.74-j*2.846
    b.box(x,18.48,37.32,.068,3.63,.69,black)
    b.sign(x,16.95,36.955,2.94,3.27,PI,word[j],'rgba(0,0,0,0)','#ef342f','900',113)
  }
  for(const [n,x,t] of [[0,-96,'KONST I STAN'],[1,-89,'PÅ SCEN'],[2,-2,'NU I HUSET'],[3,5,'UNGA KLARA']]){
    b.box(x,9.29,37.34,4.06,9.46,.16,black)
    b.sign(x,4.58,37.24,4,9.35,PI,t,n%2?'#435b93':'#253529','#fff',poster(t,n),208)
  }
  // Roof rails and an exterior stair visible through the north windows.
  for(let i=0;i<27;i++)b.post(-117+i*5.87,20.88,38.23,1.08,.048,black,4)
  b.rail([-117,38.23],[36,38.23],21.89,.083,.077,black)
  for(let i=0;i<4;i++){
    const y=floors[i]+.38,Y=floors[i+1]+.3,x=i%2?-58:-68,X=i%2?-68:-58
    b.face([x,y-.56,38.45],[X,Y-.56,38.45],[X,Y,38.45],[x,y,38.45],0x927c65)
    b.link([x,y+1,38.38],[X,Y+1,38.38],.06,silver)
    for(let k=0;k<=10;k++)b.post(x+(X-x)*k/10,y+(Y-y)*k/10,38.38,1,.028,silver,4)
  }
}
const railMetal=0x767976
function towers(b,nav){
  const blocks=[[-5.47,-73.25,43.93,16.82],[1.24,-117.8,42.96,14.4],[7.96,-159.85,43.88,15.38],[13.07,-202.74,43.56,15.35],[18.79,-245.4,43.29,14.39]]
  for(const [j,[x,z,w,d]] of blocks.entries()){
    // Five individually spaced 19-storey Hötorgshus.
    const a=-.012,h=72,Y=9.6,fw=j===0?0x899aa5:0xb9c3c6
    const front=(u,v)=>from(x,z,a,u,v)
    nav.box(x,z,w,d,a,-.12,h)
    b.box(x,h*.5,z,w-.46,h,d-.39,0xa7a29b,a,M.concrete)
    const bays=[22,20,20,22,22][j],floorH=(h-Y)/17
    for(const s of [-1,1]){
      const [u,v]=front(0,s*d/2),A=s>0?a:a+PI
      b.panel(u,Y,v,w,h-Y,A,j===0?0xdde8ee:white,M.tower,[0,0,bays/8,17/4],.64)
      const [m,n]=front(0,s*(d/2+.065))
      b.panel(m,0,n,w,Y,A,0xd4d8da,M.shop,[0,0,4,2])
      if(j===0){
        const [p,q]=front(0,s*(d/2+.12))
        b.panel(p,4.6,q,w,4.9,A,0x383d40,M.room,[0,0,4,.5])
      }
      for(let f=0;f<=17;f++){
        const [p,q]=front(0,s*(d/2+.122))
        b.panel(p,Y+f*floorH-.12,q,w,.27,A,f===0?gun:fw)
      }
      for(let k=0;k<=bays;k++){
        const [p,q]=front(-w/2+k*w/bays,s*(d/2+.098))
        b.box(p,Y+(h-Y)*.5,q,k%bays===0?.37:.115,h-Y,.22,fw,a)
        if(k%2===0)b.box(p,Y*.5,q,.29,Y,.26,j?al:band,a)
      }
      const [r,t]=front(w*s*.5,0),B=a+s*PI/2
      b.panel(r,.02,t,d,h,B,[0xe9e9eb,0xd0d5d0,0xe2e1d9,0xcacccd,0xd1d1cb][j],M.concrete,[0,0,3.1,13],.78)
      for(let k=-2;k<=2;k++){
        const [u,v]=front(s*(w/2+.032),k*(d/6))
        b.panel(u,Y,v,.11,h-Y,B,0x858788)
      }
    }
    b.box(x,h+.18,z,w+.32,.42,d+.17,fw,a)
    b.box(x,h+.87,z,w*.63,1.36,d*.76,0x7f8182,a,M.roof)
    if(j===0){
      b.sign(x,4.85,z+d/2+.48,19.5,2.22,0,'S P A C E','#0b1115','#ebf5f7','bold',76)
      b.sign(x+10.94,2.99,z+d/2+.4,9.6,1.01,0,'FIVE GUYS','#a63533')
      b.box(x,4.38,z+d/2+1.29,w,.16,2.45,gun,a,-1,1,true)
      for(let k=-3;k<=3;k++)b.post(x+k*5,0,z+d/2+2.05,4.3,.105,al,7)
    }
  }
}
function retail(b,nav){
  // Åhléns City, the large clock and the long shop windows on Klarabergsgatan.
  const left=-226,x=-181,z=-48.33,w=93.4
  const back=[[-209,-87.5],[-132.54,-88.3],[-132.16,-49.04],[-229,-47.72]]
  nav.register([back],-.1,22.15)
  b.extrude(back,.03,20.5,0xb45f44,M.brick,3.8,0x787777)
  b.box(-180,21.48,-65,69,2.22,23,0xa2988e,0,M.office,14)
  b.panel(x,.02,z+1.08,w,5.25,0,white,M.shop,[0,0,9,1])
  b.panel(-131.99,0,-68.5,38.52,5.56,PI/2,white,M.shop,[0,0,4,1])
  for(let i=0;i<32;i++){
    const X=x-w/2+(i+.5)*w/32
    b.box(X,12.92,z+1.07,w/32-.042,15,.52,i%3?0xa35f49:0x9d5842,0,M.brick,3.7)
    b.box(X+w/64,13.07,z+1.35,.044,14.9,.066,0x704638)
  }
  b.box(x,5.33,z+1.77,w,.42,3.32,0x584d40,0,-1,1,true)
  b.box(x,20.54,z+1.02,w+.1,.33,.79,0x6a5648)
  for(const y of [6.71,10.81,15.26,20.01]){
    b.box(x,y,z+1.369,93.49,.182,.171,0xeadcc4)
    b.box(x,y-.175,z+1.376,93.49,.038,.16,0x704638)
  }
  b.sign(-164,11.38,z+1.71,24.5,4.22,0,'ÅHLÉNS CITY','rgba(0,0,0,0)','#ffd89d','bold',105)
  timepiece(b,-145,10,z+1.73,7.42,0,'rgba(0,0,0,0)')
  for(let i=0;i<11;i++)b.box(left+i*8.46,2.59,z+1.26,.41,5.14,.47,0x867663)
  const B=[[-120.8,-91.25],[-38.4,-94.1],[-38.3,-48.3],[-118.36,-47.95]]
  nav.register([B],0,26)
  b.extrude(B,.04,26,0xb6b8b7,M.concrete,5,0x817b77)
  b.box(-81,27.28,-69,64,2.6,29,0x67696b,0,M.roof,3.8)
  b.panel(-78.4,0,-47.7,80.27,8.24,0,white,M.shop,[0,0,7,2])
  for(let i=0;i<5;i++){
    const y=8.24+i*3.55
    b.panel(-78.4,y,-47.68,80.26,3.56,0,0xe7ebeb,M.tower,[0,0,5,.25])
    b.box(-78.4,y+.28,-47.47,80.27,.64,.65,0xc0c1bf,0,M.granite)
    b.box(-78.4,y+.68,-47.67,80.27,.107,.86,0x676d70)
  }
  for(let i=0;i<=26;i++)b.box(-118.47+i*3.083,13,-47.52,.25,26,.42,i%2?0xb3b7b8:0xe1dfd7)
  // Return each facade onto the true skewed footprint. In particular
  // the Drottninggatan side diverges by over two metres over its length.
  for(const i of [0,1,3]){
    const [p,q]=[B[i],B[(i+1)%4]],w=length(p,q)
    const a=-atan2(p[1]-q[1],p[0]-q[0])
    const f=(t,d)=>from(...q,a,t*w,d)
    const [x,z]=f(.5,.072),bays=round(w/3.61),h=i===3?8.23:5.49
    const base=i===3?0xf0f0ec:i===0?0xc2bdb2:0xbdb9ae
    b.panel(x,0,z,w,h,a,white,M.shop,[0,0,bays/4,i===3?2:1])
    const rows=i===3?5:6,fh=(26-h)/rows
    for(let k=0;k<rows;k++){
      const y=h+fh*k
      b.panel(x,y,z,w,fh,a,0xd1d7d4,i===3?M.room:M.office,[0,0,bays/(i===3?4:6),i===3?.5:.25])
      const [u,v]=f(.5,.208)
      b.box(u,y+.19,v,w,.605,.431,base,a,M.granite)
      b.panel(u+.24*sin(a),y+.52,v+.24*cos(a),w,.088,a,gun)
    }
    for(let j=0;j<=bays;j++){
      const [u,v]=f(j/bays,.198)
      b.box(u,13,v,j%3?.172:.354,26,.42,base,a,M.granite)
    }
    for(const [y,t] of [[4.39,.8],[26,.2]]){
      const [u,v]=f(.5,t)
      b.box(u,y,v,w+.088,.19,t*2+.21,gun,a,-1,1,true)
    }
  }
  b.box(-78.4,4.67,-46.5,80.5,.19,2.84,0x484a4b,0,-1,1,true)
  for(const [x,w,text,bg,fg] of [[-111.4,9.67,'UR & PENN','#823a32','#ffffff'],[-96.37,11.98,'WEEKDAY','#272729','#ffffff'],[-78.55,11.6,'LINDEX','#f3f2ef','#131317'],[-61.2,10.96,'Handelsbanken','#12518b','#faffff'],[-46.6,9.7,'H&M','#ffffff','#cc122e']]){
    b.sign(x,3.34,-47.12,w,1.12,0,text,bg,fg)
  }
  b.sign(-45.94,5.04,-47.21,7.1,3.22,0,'H&M','#e9e9e7','#cf1831','italic bold',96)
  b.sign(-37.45,6.03,-54.7,7.1,3.22,PI/2,'H&M','#e9e9e7','#cf1831','italic bold',96)
  subway(b,-32,3.48,-54,0,1.61)
  b.post(-32,0,-54,3.5,.097,railMetal)
}
function sergelhusen(b,nav){
  const S=[[47.64,1.06],[56.9,-70.8],[85.52,-56.95],[66.54,7.25]]
  nav.register([S],0,27)
  b.extrude(S,.07,26.8,stone,M.granite,6.7,0x8c877f)
  loops(S,(a,c,j)=>{
    const A=-atan2(a[1]-c[1],a[0]-c[0]),L=length(a,c)
    const f=(t,d)=>from(...c,A,t*L,d)
    const [x,z]=f(.5,.08)
    b.panel(x,.04,z,L,6.8,A,white,M.shop,[0,0,round(L/3.2)*.25,1])
    const bays=round(L/3.1)
    for(let k=0;k<5;k++){
      const y=6.7+k*4.02
      b.panel(x,y,z,L,4.01,A,white,M.room,[0,0,bays*.25,.5])
      const [u,v]=f(.5,.22)
      b.box(u,y+.45,v,L,.9,.51,j===2?0xb68970:0xc2b7ae,A,M.granite)
    }
    for(let n=0;n<=bays;n++){
      const [u,v]=f(n/bays,.3)
      b.box(u,13.5,v,n%3?.255:.43,27,.56,0xcbc3b9,A,M.granite)
    }
    const [u,v]=f(.5,.68)
    b.box(u,5.38,v,L,.14,1.37,black,A,-1,1,true)
    if(j===0)b.sign(u,4.29,v,12.25,.84,A,'SERGELHUSET','#393535')
  })
  b.box(66,27.64,-32,14,1.94,50,0x89857d,-.202,M.roof)
  const C=[[48.12,6.48],[66.15,12.51],[63.85,18.82],[50.18,14.23],[47.62,11.52]]
  nav.register([C],-.01,10.53)
  b.extrude(C,0,10.43,0x65463d,M.room,10,0x4c3b34)
  loops(C,(p,q)=>{
    const a=-atan2(p[1]-q[1],p[0]-q[0])
    const l=length(p,q)
    b.wall(q,p,.03,10.2,0xf8e8d7,M.room,[0,0,l/10,1])
    for(let k=0;k<l;k+=.84){
      const [x,z]=from(...q,a,k,.102)
      b.box(x,5.24,z,.092,10.48,.21,0x805039,a)
    }
    for(const h of [5,10.3])b.rail(p,q,h,.33,.55,0x694636)
  })
}
export function cityFront(parent,mats,nav){
  const b=new Batch(mats)
  culture(b,nav);b.finish(parent,'Kulturhuset Stadsteatern')
  towers(b,nav);b.finish(parent,'Hötorgshusen')
  retail(b,nav);b.finish(parent,'Klarabergsgatan')
  sergelhusen(b,nav);b.finish(parent,'Sergelhusen')
}
