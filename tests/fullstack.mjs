import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, rm, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const data=await mkdtemp(join(tmpdir(),'savethewatt-'));
const url='http://127.0.0.1:18080';
let server;
let count=0;
function check(name, condition) {assert.ok(condition,name); console.log('PASS:',name); count++}
async function start() {
  server=spawn('java',['-cp',resolve('backend/out'),'savethewatt.Main'],{env:{...process.env,PORT:'18080',HOST:'127.0.0.1',DATA_DIR:data,STATIC_DIR:resolve('dist'),APP_PASSWORD:'',GOOGLE_WEATHER_API_KEY:'',GEMINI_API_KEY:''},stdio:'ignore'});
  for(let i=0;i<100;i++) {
    try {if((await fetch(url+'/api/health')).ok)return;} catch {}
    await new Promise(r=>setTimeout(r,50));
  }
  throw Error('Java server did not start');
}
async function stop() {if(server && server.exitCode===null) {const done=new Promise(r=>server.once('exit',r)); server.kill(); await done;}}
async function api(path,body,status=200) {
  const r=await fetch(url+'/api/ui/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json(); assert.equal(r.status,status,JSON.stringify(j)); return j;
}
const settings={ratePerKwh:.43,monthlyBudget:180,previousMonthBill:196.4,billingPeriod:'1st – 30th of every month',trackingMethod:'Manual Tracking'};
try {
  await start();
  check('Java serves built React HTML', (await (await fetch(url)).text()).includes('SaveTheWatt'));
  check('New household starts empty', !(await api('dashboard')).settings.onboardingCompleted);
  await api('settings',settings);
  const ac=await api('appliances/add',{name:'Living Room Inverter AC',category:'Air Conditioner',room:'Living Room',watts:1200,qty:1,hours:6});
  const washer=await api('appliances/add',{name:'Front-Load Washing Machine',category:'Washing Machine',room:'Laundry',watts:500,qty:1,hours:1});
  const cooker=await api('appliances/add',{name:'Smart Rice Cooker',category:'Cooking Appliance',room:'Kitchen',watts:700,qty:1,hours:.75});
  await api('onboarding/complete',settings);
  let d=await api('dashboard');
  check('Onboarding settings persisted',d.settings.onboardingCompleted && d.settings.previousMonthBill===196.4);
  check('Appliance estimate matches screenshot inputs',d.prediction.predictedMonthlyBill===106.1 && d.prediction.estimatedMonthlyKwh===246.75);
  check('Device categories and room totals from Java',d.prediction.roomBreakdown.length===3 && d.prediction.appliances[0].category==='Air Conditioner');
  check('Budget and savings computed by Java',d.prediction.budgetUsedPercent===59 && d.prediction.potentialSavingsRm===26.53);
  check('No fake usage history',d.usageLogs.length===0 && d.trends.daily.values.every(x=>x===0));
  const c=await api('advice',{message:'Today I used my AC for 6 hours, washing machine for 45 minutes and rice cooker for 30 minutes.'});
  check('Chat parses three appliance durations for confirmation',c.status==='confirmation' && c.parsedItems.length===3 && c.parsedItems[1].minutes===45);
  check('Parsing never saves before confirmation',(await api('dashboard')).usageLogs.length===0);
  const save=await api('usage',{entries:c.parsedItems});
  check('Java confirms actual usage using registered wattage',save.totalKwh===7.93 && save.totalCost===3.41);
  d=await api('dashboard');
  check('Charts reflect real logged energy',d.usageLogs.length===3 && d.trends.daily.values.at(-1)===7.93);
  await api('usage',{entries:[{applianceId:ac.id,minutes:1440}]},400);
  check('Invalid daily usage rejected without changing data',(await api('dashboard')).usageLogs.length===3);
  const sim=await api('simulate',{adjustments:[{applianceId:ac.id,proposedHours:4.5}]});
  check('Simulator savings calculated in Java',sim.monthlySavingsRm===23.22 && sim.energySavedKwh===54);
  check('Simulation does not mutate baseline',(await api('prediction')).predictedMonthlyBill===106.1);
  check('Report exports actual appliance and usage data',(await api('reports',{})).csvContent.includes('Living Room Inverter AC'));
  check('Unavailable Google Weather labelled',(await api('weather')).status==='NOT_CONFIGURED');
  check('Rule-based assistant fallback labelled',(await api('advice',{message:'How can I save energy?'})).source==='RULE_BASED');
  check('Ambiguous logging requires clarification',(await api('advice',{message:'I used AC'})).status==='clarification');
  await api('appliances/update',{...washer,hours:2});
  check('Updated device recalculates prediction',(await api('prediction')).estimatedMonthlyKwh===261.75);
  await api('appliances/delete',{id:cooker.id});
  check('Deleted device removed, historical logs retained',(await api('dashboard')).usageLogs.length===3 && (await api('appliances')).appliances.length===2);
  await stop(); await start();
  d=await api('dashboard');
  check('Settings, category, devices and logs survive Java restart',d.settings.onboardingCompleted && d.prediction.appliances.length===2 && d.usageLogs.length===3 && d.prediction.appliances[0].category==='Air Conditioner');
  check('Usage file is readable text',(await readFile(join(data,'usage_logs.txt'),'utf8')).includes('Living Room Inverter AC'));
  console.log('ALL '+count+' FULLSTACK CHECKS PASSED.');
} finally {await stop();await rm(data,{recursive:true,force:true});}
