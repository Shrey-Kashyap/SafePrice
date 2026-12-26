// Pure workflow rules shared by the stepper and navigation controls.
export function maxStep({hasFiles,hasReport,selectedCount}){
  return hasReport?(selectedCount>0?4:3):hasFiles?2:1;
}
export function resolveStep(requested,state){
  const max=maxStep(state);
  return Number.isInteger(requested)&&requested>=1&&requested<=max?requested:null;
}


// Describe existing gates using only current UI state; never grant export access.
export function nextActions(s){
 const uploadNext=!s.hasCatalog&&!s.hasSupplier?'Select both files to continue.':!s.hasCatalog?'Select your Shopify catalogue CSV.':!s.hasSupplier?'Select your supplier CSV or Excel file.':'Both files loaded. Continue to mapping.';
 const mappingNext=!s.coreReady?'Preparing the checker…':!s.validMapping?'Choose two different SKU and value columns.':s.incompatibleTarget?'Choose final value for a cost-only update, or switch the target to selling price.':s.validThreshold===false?'Enter a positive review threshold.':'Confirm the field and mapping, then run the review.';
 const reviewNext=!s.hasReport?'Run a review first.':!s.selectedCount?(s.review?'Inspect flagged changes or adjust the mapping before continuing.':'No changes selected. Review blocked or unchanged rows.'):s.selectedCount+' selected'+(s.review?' · '+s.review+' flagged for review':'')+(s.blocked?' · '+s.blocked+' blocked':'')+'. Only selected eligible changes are exported.';
 const exportNext=s.downloaded?'Update file prepared. Save the matching previous-values CSV. In SafePrice, neither file has been imported.':!s.hasFresh?(s.demo?'Check the sample snapshot first.':'Upload a matching fresh catalogue CSV before downloading.'):!s.confirmed?'Read the import notes and acknowledge the selected changes.':!s.canExport?'Check your export access below.':'Ready to download the reviewed CSV. You control the import.';
 return {uploadNext,mappingNext,reviewNext,exportNext};
}
