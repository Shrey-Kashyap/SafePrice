// Pure workflow rules shared by the stepper and navigation controls.
export function maxStep({hasFiles,hasReport,selectedCount}){
  return hasReport?(selectedCount>0?4:3):hasFiles?2:1;
}
export function resolveStep(requested,state){
  const max=maxStep(state);
  return Number.isInteger(requested)&&requested>=1&&requested<=max?requested:null;
}
