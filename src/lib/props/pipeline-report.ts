/** A successful diagnostic process must not make missing tables or ledger findings appear healthy. */
export function pipelineReportAvailability<T extends {status:string}>(report:T,tableStates:Record<string,string>){
 const unavailable=Object.entries(tableStates).filter(([,state])=>state!=='READ').map(([table,state])=>({table,state}));
 return {...report,status:unavailable.length?'INCOMPLETE':report.status,verificationComplete:unavailable.length===0,unavailable};
}
