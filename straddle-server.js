#!/usr/bin/env node
/* Patrick Straddle Shift - 24/7 server bot. Needs Node 22+. No packages.
   Set: DERIV_TOKEN (Personal Access Token), DERIV_APP_ID (ID of your PAT app)
   Optional: ACCOUNT=demo|real  ALLOW_REAL=yes  STAKE MAX_STAKE TAKE_PROFIT STOP_LOSS  SYMBOL
   Stop with Ctrl+C. Delete straddle-state.json to start a new run. */
"use strict";
const fs=require("fs");
/* Straddle Shift rules (same as the Deriv Bot XML) */
const Straddle=(()=>{
const DEFAULTS={stake:0.5,mult:2,martingale:true,target:10,stopLoss:50,maxStake:16,mode:1,confirm:2};
const round=v=>Math.round(v*100)/100;
function create(cfg,saved){const c={...DEFAULTS,...cfg};
 if(!(c.stake>=0.35&&c.mult>=1&&c.target>0&&c.stopLoss>0&&c.maxStake>=c.stake&&[1,3].includes(c.mode)&&[1,2,3].includes(c.confirm)))throw Error("Check the bot settings (stake at least 0.35, max stake not below stake).");
 return {cfg:c,side:"OVER",recovery:false,stake:c.stake,pnl:0,trades:0,...saved}}
/* reason to stop BEFORE the next trade, or "" */
function blocked(s){const c=s.cfg;
 if(s.pnl>=c.target-1e-9)return "take profit reached";
 if(s.stake>c.maxStake+1e-9)return "next stake "+s.stake.toFixed(2)+" is above the maximum stake";
 if(s.stake-s.pnl>c.stopLoss+1e-9)return "next stake could pass the stop loss";
 return ""}
function signal(s,digits){if(digits.length<20)return null;
 const n=s.recovery?s.cfg.confirm:2,last=digits.slice(-n),low=v=>last.every(d=>d<=v),high=v=>last.every(d=>d>=v),over=s.side==="OVER";
 let barrier;
 if(s.recovery){const lowSeen=low(4),highSeen=high(5),m=s.cfg.mode;
  if(over){if(!(m===1?highSeen:lowSeen))return null;barrier=4}else{if(!(m===1?lowSeen:highSeen))return null;barrier=5}
 }else{const w=digits.slice(-20),count=Array(10).fill(0);w.forEach(d=>count[d]++);const top=count.indexOf(Math.max(...count));
  if(over){if(!(low(2)&&(w.filter(d=>d>2).length>=13||top>5)))return null;barrier=2}
  else{if(!(high(7)&&(w.filter(d=>d<7).length>=13||top<4)))return null;barrier=7}}
 return {type:over?"DIGITOVER":"DIGITUNDER",barrier,stake:s.stake}}
function settle(s,profit){const c=s.cfg;s.pnl=round(s.pnl+profit);s.trades++;
 if(profit>0){s.stake=c.stake;s.recovery=false}else{s.recovery=true;s.stake=c.martingale?round(s.stake*c.mult):c.stake}
 s.side=s.side==="OVER"?"UNDER":"OVER";return blocked(s)}
return {DEFAULTS,create,blocked,signal,settle}})();

const env=process.env,API="https://api.derivws.com/trading/v1/options/accounts";
const TYPE=env.ACCOUNT||"demo",SYMBOL=env.SYMBOL||"1HZ25V",FILE=env.STATE_FILE||"straddle-state.json";
const log=t=>console.log(new Date().toISOString()+" "+t);
const end=t=>{log("STOPPED: "+t);process.exit(0)};
if(!env.DERIV_TOKEN||!env.DERIV_APP_ID)end("set DERIV_TOKEN and DERIV_APP_ID");
if(!["demo","real"].includes(TYPE))end("ACCOUNT must be demo or real");
if(TYPE==="real"&&env.ALLOW_REAL!=="yes")end("real money needs ALLOW_REAL=yes");
const cfg={};for(const [k,n] of [["stake","STAKE"],["maxStake","MAX_STAKE"],["target","TAKE_PROFIT"],["stopLoss","STOP_LOSS"]])if(env[n])cfg[k]=Number(env[n]);
let saved={};try{saved=JSON.parse(fs.readFileSync(FILE,"utf8"))}catch(e){if(e.code!=="ENOENT")end("cannot read "+FILE)}
if(saved.account&&saved.account!==TYPE)end(FILE+" belongs to the "+saved.account+" account. Delete it to start again");
const {account,contract=null,buying=false,...run}=saved;
const S=Straddle.create(cfg,run);
let openId=contract,isBuying=buying,ws,digits=[],req=0,pendingReq=null,retry=0,last=Date.now(),currency="USD";
const save=()=>fs.writeFileSync(FILE,JSON.stringify({side:S.side,recovery:S.recovery,stake:S.stake,pnl:S.pnl,trades:S.trades,account:TYPE,contract:openId,buying:isBuying}));
if(isBuying)end("the last run stopped while buying. Check your trades on Deriv, then delete "+FILE);
if(!openId&&Straddle.blocked(S))end(Straddle.blocked(S));
const send=o=>{ws.send(JSON.stringify({...o,req_id:++req}));return req};
const digit=(q,p)=>+Number(q).toFixed(p??2).slice(-1);
async function api(path,method){const r=await fetch(API+path,{method,headers:{Authorization:"Bearer "+env.DERIV_TOKEN,"Deriv-App-ID":env.DERIV_APP_ID}});
 const d=await r.json();if(!r.ok)throw Error(d.errors?.[0]?.message||d.message||"HTTP "+r.status);return d}
function onMessage(d){last=Date.now();
 if(d.error){if(d.msg_type==="ping")return;end(d.error.message||"Deriv error")}
 if(d.msg_type==="history")digits=d.history.prices.map(q=>digit(q,d.pip_size));
 if(d.msg_type==="tick"){digits.push(digit(d.tick.quote,d.tick.pip_size));if(digits.length>500)digits.shift();
  if(openId||pendingReq||digits.length<20)return;if(Straddle.blocked(S))end(Straddle.blocked(S));
  const t=Straddle.signal(S,digits);if(!t)return;
  pendingReq=send({proposal:1,amount:t.stake,basis:"stake",contract_type:t.type,barrier:String(t.barrier),currency,duration:1,duration_unit:"t",underlying_symbol:SYMBOL});
  log("signal "+t.type+" "+t.barrier+" stake "+t.stake)}
 if(d.msg_type==="proposal"&&d.req_id===pendingReq){isBuying=true;save();pendingReq=send({buy:d.proposal.id,price:Number(d.proposal.ask_price)})}
 if(d.msg_type==="buy"&&d.req_id===pendingReq){pendingReq=null;isBuying=false;openId=d.buy.contract_id;save();send({proposal_open_contract:1,contract_id:openId,subscribe:1})}
 if(d.msg_type==="proposal_open_contract"){const c=d.proposal_open_contract;if(!openId||c.contract_id!==openId||!c.is_sold)return;
  openId=null;const p=Number(c.profit||0),why=Straddle.settle(S,p);save();log((p>0?"won ":"lost ")+Math.abs(p).toFixed(2)+" | run P/L "+S.pnl+" after "+S.trades+" trades");if(why)end(why)}}
async function connect(){try{
 const list=(await api("","GET")).data||[],acc=list.find(a=>String(a.account_type).toLowerCase()===TYPE);if(!acc)end("no "+TYPE+" options account found");
 currency=acc.currency||"USD";const url=(await api("/"+encodeURIComponent(acc.account_id)+"/otp","POST")).data.url;
 ws=new WebSocket(url);
 ws.onopen=()=>{retry=0;last=Date.now();log("connected to "+TYPE+" "+acc.account_id+" on "+SYMBOL);
  send({ticks_history:SYMBOL,count:100,end:"latest",style:"ticks"});send({ticks:SYMBOL,subscribe:1});
  if(openId)send({proposal_open_contract:1,contract_id:openId,subscribe:1})};
 ws.onmessage=e=>onMessage(JSON.parse(e.data));
 ws.onerror=()=>{};
 ws.onclose=()=>{if(isBuying)end("connection lost while buying. Check Deriv, then delete "+FILE);pendingReq=null;digits=[];later()};
}catch(e){log("connection failed: "+e.message);later()}}
function later(){const wait=Math.min(60000,1000*2**retry++);log("retrying in "+wait/1000+"s");setTimeout(connect,wait)}
setInterval(()=>{if(!ws||ws.readyState!==1)return;if(Date.now()-last>45000){ws.close();return}send({ping:1})},20000);
log("Straddle Shift bot, "+TYPE.toUpperCase()+" account");connect();
