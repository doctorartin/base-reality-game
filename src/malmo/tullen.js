// Östra Tullgatan. A former motor showroom, part of the 1930s Husaren
// group and the commercial arcade at Utanverket face Schougens bro.
import {tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {mansion,front,pane} from './heritage.js'
import {frontage,blade} from './retail.js'
import {sconce} from './streetcraft.js'
import {lobby} from './housing.js'
import {nameplate} from './addresses.js'
import {row} from './rows.js'
const {round,max,min,cos,PI}=Math
const black=0x323336,stone=0xb3ada4,cream=0xe6e1d6,metal=0xa9a59f,
  sand=0xe1b754,red=0xad462d,ink='#23272b',milk='#f7f3e8'

function glass(f,u,y,w,h,near,k,j,c,wide=false){
  const l=u-w/2
  f.panel(l-.05,y-.062,w+.1,h+.107,0x353330,.062)
  f.panel(l,y,w,h,0xe7eeed,.076,A.sash,pane(k,j))
  if(near){
    f.lip(u,y-.065,w+.117,.069,.154,c,.018,true)
    f.panel(l+.031,y,.057,h,c,.109)
    f.panel(l+w-.075,y,.054,h,c,.109)
    if(wide)f.panel(l+w*.669,y,.068,h,c,.11)
  }
}

// The old Motorami showroom is on the long number 1–3 footprint.
// Split the folded roof between the piers, including the end returns.
function motor(b,q,near){
  mansion(b,q,near,q.h-.17,0xe7e4dc,A.cast,q.floors,[3,6,0],stone)
  for(const i of [3,6,0]){
    const f=front(b,q,i),w=f.w,n=round(w/3.625),step=w/n
    const base=4.32,dy=(q.h-.26-base)/4
    for(let k=0;k<n;k++){
      const l=k*step,u=l+.5*step,y=q.h-.241
      const top=k%2===0?y+.826:y,side=k%2===0?y:y+.826
      const p=f.at(l,top,.547),t=f.at(l+step,side,.547)
      b.face(f.at(l,y-.194,.181),f.at(l+step,y-.194,.181),t,p,0xc1bbb1)
      b.face(p,t,f.at(l+step,side,-1.194),f.at(l,top,-1.194),metal)
      f.beam(l,top,l+step,side,.149,cream,.588)
      if(near)f.box(l,base+(q.h-base)/2,.172,q.h-base,.293,cream,.071,A.dressed)
      for(let j=0;j<4;j++){
        const Y=base+dy*j
        const hue=[0xdec172,0xa4a79a,0xcdcbc0,0x8e9f9e,0xd3c198][(k*7+Math.floor(j/2))%5]
        f.panel(l+.044,Y+.009,step-.088,1.116,hue,.059,A.cast,[0,0,1.442,.367])
        if(near){
          // Alternating folded pastel spandrel panels.
          b.face(f.at(l+.129,Y+.044,.071),f.at(l+step-.129,Y+.044,.071),
            f.at(u,Y+1.106,.075),null,tint(hue,1.123))
        }
        glass(f,u,Y+1.204,step-.389,dy-1.355,near,k,j,metal,true)
      }
    }
    const shop=(x,h,title,stock='office',tone=black,bg=ink)=>frontage(f,x,h,base-.216,title,near,{
      step:3.37,stock,frame:tone,bg,fg:milk,stone,seed:i*3,labelHeight:.719
    })
    if(i===6){
      shop(.139,19.743,null,'office',0x635d52,'#56504b')
      shop(20.036,10.392,'RAMEN SHACK','counter',0x924335,'#853b29')
      shop(30.513,w-30.634,'MALMÖ HI-FI CENTER','tech')
      if(near){
        blade(b,f,22.633,2.38,.722,.766,'R','#9d392b',milk,true)
        f.box(9.575,4.864,9.834,.759,.178,0x414443,.354)
        f.sign(9.575,4.545,9.421,.638,'AVALANCHE STUDIOS GROUP','#414443',milk,.463,'bold',44)
        f.sign(12.695,2.079,.299,.274,'3',ink,milk,.329,'bold',27)
      }
    }else if(i===3){
      shop(.121,w*.259,'ÖSTRA PROMENADEN 3','office',0x676863,'#5b5f5b')
      shop(.247+w*.259,w*.741-.371,null,'office',0x555956)
    }else{
      for(let k=0;k<n;k++){
        if(k===1||k===n-3)lobby(f,(k+.5)*step,.023,2.355,3.55,{trim:metal},'',k)
        else glass(f,(k+.5)*step,1.204,step-.425,2.469,near,k,2,metal,true)
      }
    }
    f.lip(w*.5,4.187,w,.271,.494,cream,.031,true)
    if(near&&(i===6||i===3)){
      const c=i===6?10.12:6.14,wide=9.33
      const point=(k,v,dy=0)=>{
        const u=(k/24-.5)*wide,y=3.295+.188*cos(k*PI/6)+.025*v
        return f.at(c+u,y+dy,v)
      }
      for(let k=0;k<24;k++){
        b.face(point(k,.13),point(k+1,.13),point(k+1,1.94),point(k,1.94),0x897254)
        b.face(point(k,1.94,.131),point(k+1,1.94,.131),point(k+1,.13,.131),point(k,.13,.131),metal)
        b.face(point(k,1.94),point(k+1,1.94),point(k+1,1.94,.131),point(k,1.94,.131),sand)
      }
      for(const m of [-1,0,1])f.line(c+m*3.574,4.233,.122,c+m*3.574,3.299,1.898,.034,black)
    }
  }
}

function utanverket(b,q,near){
  const edge=q.id===194376
  const sides=edge?[0,1]:[1]
  const wall=0xffdb91
  mansion(b,q,near,q.h,wall,A.lintel,q.floors,sides,0xd5c4a4,3.13)
  for(const i of sides){
    const f=front(b,q,i),w=f.w,n=round(w/2.673),gap=w/n
    const shop=edge&&i===0
    f.lip(w/2,q.h-.16,w,.318,.491,0x555650,.039,true)
    f.lip(w/2,4.066,w,.176,.597,0x7d7a70,.039,true)
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap
      for(let j=1;j<=5;j++){
        const Y=4.168+(j-1)*3.147
        glass(f,u,Y+.712,gap-.706,1.965,near,k,j,0xd4ccbb,near)
      }
      if(near&&k%3===0)f.panel(k*gap+.044,4.191,.062,15.804,0xb19970,.119)
    }
    if(shop){
      frontage(f,.025,w-.05,3.949,'VEDUM',near,{stock:'linen',entry:.18,frame:0x575955,bg:'#565655',
        fg:'#fcf8f2',stone:0x81807c,labelHeight:.747})
      if(near)blade(b,f,1.35,2.671,1.35,.405,'VEDUM',ink,milk,true)
    }else if(edge){
      frontage(f,.034,w-.066,3.911,'VEDUM',near,{stock:'linen',entry:-1,frame:0x525552,bg:'#4d5152',stone,step:3.446})
    }else{
      const share=w*.398
      frontage(f,.035,share-.071,3.878,'Fitness24Seven',near,{stock:'office',labelHeight:.633,
        frame:0x28365b,bg:'#1a2e50',fg:'#ffe039',step:4.67,entry:.251})
      frontage(f,share+.041,w-share-.098,3.878,null,near,{stock:'office',labelHeight:.49,frame:0x51534e})
      for(let j=0;j<3;j++){
        const u=w*(j+.5)/3
        f.box(u,1.775,2.826,3.537,.27,0xbfaa8d,.274,A.dressed)
        f.panel(u-.942,.08,1.884,2.794,red,.421)
        f.panel(u-.816,.322,1.631,2.292,0xe5e2c9,.443,A.sash,pane(j+1))
        f.panel(u-.063,.079,.126,2.79,red,.457)
        f.sign(u,2.948,.496,.293,'7'+['A','B','C'][j],ink,milk,.427,'bold',24)
      }
      f.sign(w*.478,18.922,6.31,1.116,'Östertull','#00000000','#22344a',.268,'bold',54)
    }
    if(near&&edge)nameplate(f,{name:shop?'Östra Tullgatan':'Östra Promenaden',block:'Utanverket',u:shop?1.933:w-1.933,width:2.983},4.329)
  }
}

const tables={
  33751:[[8,8,[[.399,'Open Rice','counter','#70322a'],[.222,'TOBAK','press',ink],[.379,'Alanya','counter','#5c422c']]]],
  940224:[[1,7,[[.987,'Dosirak','counter','#3a5447']]],[6,11,[[.255,'Orient House of Falafel','counter','#8c251b']]]],
  158234:[[1,9,[[.49,'','fashion',ink],[.499,'NOI','counter','#4c4542']]],[8,6,[]]]
}
function corner(b,q,near){
  const side=q.id===33751,sides={}
  for(const [i,n,shops] of tables[q.id]){
    sides[i]={n}
    if(!shops.length)continue
    sides[i].ground=(b,f,w,near)=>{
      let l=.086
      for(const [portion,title,stock,bg] of shops){
        const W=(w-.199)*portion
        frontage(f,l,W,3.809,title,near,{bg,stock,fg:milk,frame:0x403931,step:3.74,seed:i})
        if(title&&near&&W>11)blade(b,f,l+1.02,2.463,1.497,.431,title,bg,milk,true)
        l+=W+.022
      }
      if(l+.9>=w)return
      const n=round((w-l)/3.18),gap=(w-l)/n
      for(let k=0;k<n;k++){
        const u=l+gap*(k+.5)
        if(k%5===1)lobby(f,u,.032,2.06,2.95,{trim:stone},'',k,true)
        else glass(f,u,1.828,gap*.582,1.533,near,k,1,black,true)
      }
    }
  }
  row(b,q,near,{sides,base:4.141,tile:side?A.plaster:A.bond,wall:side?0xf0dda9:0xe9c8b3,
    stone:side?0xeee2ca:0xb99171,cover:side?0x585350:0xc08565,roofTile:A.pantile,style:1,
    width:.587,rise:side?0:.209,balcony:(k,j,n,i)=>j>1&&(k===2||k===n-3)&&i!==6,
    cap(b,f,h,i,near){
      if(near)for(const u of [.513,f.w-.457])sconce(b,f,u,3.289,.427,.126)
    }})
}

export const tullhus={285611:motor,194376:utanverket,827950:utanverket,33751:corner,940224:corner,158234:corner}
