// Standalone phone test. No visits, network, persistent data or reports.
const skip=()=>{}
export const visit={enabled:false,restart:skip,action:skip,add:skip,selection:skip}
export const reporting=()=>false
export const measure=skip
