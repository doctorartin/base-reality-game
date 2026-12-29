import {brakeEdge,reverseEdge} from './drive-feel.js'

// The pointer shows only pedal travel. Actual speed lives in the driving HUD.
function ticks(){
  let marks=''
  for(let i=0;i<=48;i++){
    const angle=i*5-120,major=i%4===0
    marks+='<path transform="rotate('+angle+')" d="M0 -84v'+(major?10:5)+'" stroke-width="'+(major?2.5:1.55)+'" opacity="'+(major?1:.69)+'"/>'
  }
  return marks
}
export function speedRuler($,prefs){
  const scale=$('scale'),btn=$(prefs?'drivingDial':'ruler'),needle=$('needle')
  $('ticks').innerHTML=ticks()
  let visible=prefs?prefs.enabled:new URLSearchParams(location.search).get('ruler')==='1'
  function update(){
    if(prefs)btn.checked=visible
    else btn.setAttribute('aria-pressed',String(visible))
    scale.hidden=true
  }
  btn.onclick=()=>{visible=!visible;prefs?.save(visible);update()}
  update()
  return {get visible(){return visible},draw(left,m,atRest=false){
    scale.hidden=!visible||!(left||atRest)
    if(scale.hidden)return
    // At rest CSS anchors the dial to the home pad, including after a
    // rotation. Never request speed or move the needle for a demo.
    if(!left){
      scale.style.left=scale.style.top=scale.style.width=''
      needle.setAttribute('transform','rotate(-80.0)')
      return
    }
    const reach=m.tune.pedalReach,rev=reach*.65,up=left.sy-left.y
    const angle=up>brakeEdge?-80+200*Math.min(1,(up-brakeEdge)/(reach-brakeEdge)):
      up< -reverseEdge?-80-40*Math.min(1,(-up-reverseEdge)/(rev-reverseEdge)):-80
    const radius=Math.min(reach+18,Math.max(58,left.sx-3),Math.max(58,left.sy-32))
    scale.style.width=radius*2.15+'px'
    scale.style.left=left.sx+'px'
    scale.style.top=left.sy+'px'
    needle.setAttribute('transform','rotate('+angle.toFixed(1)+')')
  }}
}
