// Display the two already-rendered parking aprons at walking height. No
// extension to the Map polygon, ownership or accepted upload boundary.
export function ebbaFleet(project,ux,uz,lanes){
  return {
    vehicles:[],
    dock:{x:uz*2.35,z:-ux*2.35,angle:Math.atan2(ux,uz)},
    onApron(x,z){
      const [u,v]=project([x,z])
      for(const lane of lanes){
        let inside=false
        for(let i=0,j=lane.length-1;i<lane.length;j=i++){
          const [a,b]=lane[i],[c,d]=lane[j]
          if((b>v)!==(d>v)&&u<(c-a)*(v-b)/(d-b)+a)inside=!inside
        }
        if(inside)return true
      }
      return false
    }
  }
}
