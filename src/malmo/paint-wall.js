// Four original pieces for the changing public walls at Anna. Draw them
// on the same packed sheet as street lettering. No fetched imagery,
// photo cut-outs, new renderer or frame-by-frame texture uploads.
import {random} from '../stockholm/surfaces.js'
const night='#182239',milk='#f3e8c1'
const paint=[
  ['#254255','#427b9d','#d5574a','#c7d777','#9ad8ca','#6865bd'],
  ['#4e204a','#cc4950','#36417d','#ffcd57','#ffdca8','#d94678'],
  ['#235c87','#4099b2','#1b3659','#eb7a35','#f4f3df','#679bd3'],
  ['#453427','#388678','#4c767d','#efb342','#baecad','#58a38b']
]
const text=['SUND','VÅG','MALMÖ','ANNA']
const {PI}=Math
function tag(i){
  return (g,x,y,w,h)=>{
    const pick=random(2207485+i*762)
    const [ground,under,accent,flash,top,base]=paint[i]
    g.translate(x,y)
    g.scale(w/576,h/128)
    g.beginPath();g.rect(0,0,576,128);g.clip()
    const dot=(u,v,r,c)=>{
      g.fillStyle=c
      g.beginPath();g.arc(u,v,r,0,2*PI);g.fill()
    }
    const poly=(p,c,t,close=true)=>{
      g.beginPath();g.moveTo(...p[0])
      for(let j=1;j<p.length;j++)g.lineTo(...p[j])
      if(close)g.closePath()
      if(t){g.lineJoin='round';g.strokeStyle=c;g.lineWidth=t;g.stroke()}
      else {g.fillStyle=c;g.fill()}
    }
    g.fillStyle=ground;g.fillRect(0,0,576,128)
    for(let k=0;k<37;k++){
      const u=pick()*596-10,v=pick()*144-8
      dot(u,v,8+pick()*32,pick()<.5?under:accent)
      if(k%3===0)poly([[u,v],[u+65,v-20],[u+23,v-4],[u+29,v+7]],ground)
    }
    for(let k=0;k<21;k++){
      const u=pick()*576,v=pick()*102
      const c=k%3?under:flash
      dot(u,v,3+pick()*8,c)
      g.fillStyle=c;g.fillRect(u-1,v,.7+pick()*2,pick()*39)
    }
    // A hard offset cast below the piece, inline and double outer key.
    const word=text[i],logo=i===0||i===3,scale=logo?.93:1.04
    g.save()
    g.translate(logo?98:3,0)
    g.transform(scale,-.019+i*.009,-.274,1.016,28,2)
    g.font='900 110px sans-serif';g.textAlign='center';g.textBaseline='middle'
    g.scale((logo?433:493)/g.measureText(word).width,1)
    g.lineJoin='round'
    const center=g.measureText(word).width/2+6
    function edge(w,c,h=67,d=0){
      g.strokeStyle=c;g.lineWidth=w
      g.strokeText(word,center+d,h)
    }
    edge(24,flash,69,2)
    edge(19,night,75,3)
    edge(15,under,67)
    edge(11,night,67)
    edge(3,milk,66)
    const grad=g.createLinearGradient(0,23,0,109)
    grad.addColorStop(0,top);grad.addColorStop(.52,base)
    grad.addColorStop(.55,under);grad.addColorStop(.94,top)
    g.fillStyle=grad;g.fillText(word,center,66)
    g.restore()
    function shape(p,c){
      poly(p,night,6)
      poly(p,c)
    }
    if(i===0){
      // A silver gull on the quay.
      shape([[42,74],[51,42],[46,27],[54,16],[78,13],[89,26],[86,42],[76,43],
        [84,83],[71,106],[40,100],[5,111],[33,84]],milk)
      shape([[77,32],[99,34],[108,42],[81,39]],flash)
      shape([[60,42],[14,14],[32,57],[4,53],[51,93],[74,79]],'#7fabc1')
      dot(73,24,4.7,night);dot(75,22,1.6,milk)
      for(const u of [57,70])poly([[u,101],[u+2,116],[u+19,117]],flash,3,false)
    }else if(i===3){
      // Cylinder and overspray.
      g.save();g.translate(63,68);g.rotate(-.322)
      shape([[-21,-42],[19,-42],[30,-31],[29,46],[-30,46],[-31,-29]],milk)
      shape([[-9,-54],[8,-54],[9,-42],[-14,-42]],flash)
      shape([[-30,-17],[29,-25],[28,19],[-31,31]],under)
      poly([[-17,-2],[20,-14],[4,-1],[17,12],[-12,9],[-21,18]],top)
      poly([[-21,41],[22,40]],base,3,false)
      g.restore()
      for(let a=0;a<39;a++)dot(52+pick()*46,9+pick()*13,pick()*1.9,flash)
    }else{
      const px=i===1?492:476
      poly([[px,33],[px+15,6],[px+30,22],[px+55,4],[px+46,27],[px+68,19],[px+49,39]],flash,4,false)
      poly([[px-8,43],[px+54,48]],milk,3,false)
    }
    for(const dir of [-1,1]){
      const u=dir<0?569:8
      for(let k=0;k<3;k++){
        const X=u+dir*k*3,Y=91+k*9
        poly([[X,Y],[X+dir*6,Y-27],[X+dir*10,Y-2],[X+dir*17,Y-33],[X+dir*20,Y-6],
          [X+dir*38,Y-8],[X+dir*11,Y+2]],k?night:top,k===0?2:1,false)
      }
    }
    // Old paint, concrete grain and chips.
    for(let k=0;k<1168;k++){
      g.fillStyle=k%2?'#140e173a':'#ffffff26'
      g.fillRect(pick()*576,pick()*128,.22+pick()*2.2,.37+pick()*1.6)
    }
    const shade=g.createLinearGradient(0,0,0,128)
    shade.addColorStop(0,'#1a14247e');shade.addColorStop(.17,'#17182600')
    shade.addColorStop(.72,'#1813201a');shade.addColorStop(1,'#0e1225ab')
    g.fillStyle=shade;g.fillRect(0,0,576,128)
  }
}
export const pieces={'@sund':tag(0),'@wave':tag(1),'@malmo':tag(2),'@anna':tag(3)}
