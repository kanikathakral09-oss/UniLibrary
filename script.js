var ZONES=[
 {id:"A",name:"Silent Hall",count:36,cols:6,icon:""},
 {id:"B",name:"Study Lounge",count:24,cols:4,icon:""},
 {id:"C",name:"Computer Corner",count:20,cols:4,icon:""},
 {id:"R",name:"Reading Rooms",count:4,cols:2,icon:"",room:true},
 {id:"D",name:"Discussion Rooms",count:6,cols:3,icon:"",room:true}
];
var S,zone="A",sel=null,slotDuration=4,slotKey=null,view="map";

function $(id){return document.getElementById(id)}
function esc(t){var d=document.createElement("div");d.textContent=t;return d.innerHTML}
function load(){try{S=JSON.parse(localStorage.getItem("lib_v1"))}catch(e){S=null}if(!S)S=seed()}
function save(){try{localStorage.setItem("lib_v1",JSON.stringify(S))}catch(e){}}
function ids(z){var a=[];for(var i=1;i<=z.count;i++)a.push(z.id+i);return a}

function seed(){
  var s={user:null,bookings:[],notes:[],blocked:[],nid:1},d=new Date(),i=0;
  var h0=new Date(d).setMinutes(0,0,0);
  ZONES.forEach(function(z){ids(z).forEach(function(id){
    i++;
    if(i%5===0)s.bookings.push({id:s.nid++,seat:id,user:"other",name:"Another student",start:h0,end:h0+3600000,status:"active"});
    if(i%4===0)s.bookings.push({id:s.nid++,seat:id,user:"other",name:"Another student",start:h0+3600000,end:h0+7200000,status:"active"});
  })});
  return s;
}

function getSlot(k){
  if(k==="now"){var n=Date.now();return{start:n,end:n+1}}
  var parts=String(k).split("-"),day=+parts[0],duration=+parts[1],hour=+parts[2];
  var startDate=new Date();startDate.setDate(startDate.getDate()+day);
  var s=startDate.setHours(hour,0,0,0);return{start:s,end:s+duration*3600000};
}
function slotList(duration){
  var n=Date.now(),a=[];
  for(var day=0;day<=1;day++){
    var date=new Date();date.setDate(date.getDate()+day);
    var close=new Date(date).setHours(23,0,0,0);
    for(var h=6;h<=23-duration;h++){
      var st=new Date(date).setHours(h,0,0,0),end=st+duration*3600000;
      if(st>n&&end<=close){
        var key=day+"-"+duration+"-"+h;
        a.push({key:key,label:(day?"Tomorrow · ":"")+fmt(st)+" – "+fmt(end)+" ("+duration+" hours)"});
      }
    }
  }
  return a;
}
function fmt(t){return new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}
function dayLabel(t){
  var d=new Date(t),today=new Date();
  if(d.toDateString()===today.toDateString())return"Today";
  var tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
  return d.toDateString()===tomorrow.toDateString()?"Tomorrow":d.toLocaleDateString([],{weekday:"short",month:"short",day:"numeric"});
}
function fmtBooking(start,end){
  var day=dayLabel(start);
  return(day==="Today"?"":day+" · ")+fmt(start)+" – "+fmt(end);
}
function cd(ms){
  if(ms<0)ms=0;var s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60);s=s%60;
  return(h?h+":":"")+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
}
function me(){return S.user&&S.user.id}
function isAdmin(){return S.user&&S.user.role==="admin"}

function seatState(id,slot){
  if(S.blocked.indexOf(id)>-1)return"blocked";
  var res="free";
  S.bookings.forEach(function(b){
    if(b.status==="active"&&b.seat===id&&b.start<slot.end&&b.end>slot.start){
      if(b.user===me())res="mine";else if(res!=="mine")res="busy";
    }
  });
  return res;
}
function note(txt){
  S.notes.unshift({txt:txt,t:Date.now(),read:false});
  if(S.notes.length>40)S.notes.pop();
  toast(txt);save();
}
function toast(t){
  var d=document.createElement("div");d.textContent=t;$("toast").appendChild(d);
  setTimeout(function(){d.remove()},4500);
}

/* ---------- login ---------- */
function roleChange(){
  var a=$("role").value==="admin";
  $("studentFields").className=a?"hide":"";
  $("adminFields").className=a?"":"hide";
  $("loginErr").textContent="";
}
function login(){
  $("loginErr").textContent="";
  var r=$("role").value,n,i;
  if(r==="admin"){
    if($("adminUser").value.trim()!=="admin"||$("pw").value!=="admin123"){$("loginErr").textContent="Administrator sign-in unsuccessful. Please try again.";return}
    S.user={name:"Administrator",id:"admin",role:r};
  }else{
    n=$("uname").value.trim();i=$("uid").value.trim();
    if(!n||!i){$("loginErr").textContent="Please enter your name and ID.";return}
    S.user={name:n,id:i,role:r};
  }
  view=r==="admin"?"admin":"map";save();start();
}
function logout(){S.user=null;save();start()}

/* ---------- shell ---------- */
function start(){
  if(!S.user){$("loginView").className="login";$("appView").className="hide";return}
  $("loginView").className="login hide";$("appView").className="";
  $("who").textContent=S.user.name+" ("+(isAdmin()?"Admin":S.user.id)+")";
  sel=null;render();
}
function unread(){return S.notes.filter(function(n){return!n.read}).length}
function render(){
  var tabs=[["map","Seat Map"],["res","Availability"],["mine","My Bookings"],["notes","Notifications"]];
  if(isAdmin())tabs.push(["admin","Admin"]);
  $("nav").innerHTML=tabs.map(function(t){
    var u=t[0]==="notes"&&unread()?'<span class="dot">'+unread()+"</span>":"";
    return'<button class="'+(view===t[0]?"on":"")+'" onclick="go(\''+t[0]+'\')">'+t[1]+u+"</button>";
  }).join("");
  var f={map:vMap,res:vRes,mine:vMine,notes:vNotes,admin:vAdmin}[view];
  $("main").innerHTML=f();
}
function go(v){view=v;if(v==="notes"){S.notes.forEach(function(n){n.read=true});save()}render()}

/* ---------- seat map ---------- */
function vMap(){
  var z=ZONES.filter(function(x){return x.id===zone})[0],durations=[4,8,10];
  var available=durations.filter(function(d){return slotList(d).length>0});
  if(available.length&&available.indexOf(slotDuration)<0)slotDuration=available[0];
  var slots=slotList(slotDuration);
  if(!slots.some(function(s){return s.key===slotKey}))slotKey=slots.length?slots[0].key:null;
  var slot=slots.length?getSlot(slotKey):null;
  var h='<div class="grid2"><section class="card"><h2>Choose booking duration</h2><div class="chips">';
  durations.forEach(function(d){
    h+='<button class="chip '+(slotDuration===d?"on":"")+'" '+(available.indexOf(d)<0?"disabled":"")+' onclick="setDuration('+d+')">'+d+" hours</button>";
  });
  h+='</div><h2>Choose a start time</h2><div class="chips">';
  if(!slots.length)h+='<p class="empty">No more slots are available today. Booking hours are 6:00 AM–11:00 PM.</p>';
  slots.forEach(function(s){h+='<button class="chip '+(s.key==slotKey?"on":"")+'" onclick="setSlot(\''+s.key+'\')">'+s.label+"</button>"});
  if(!slots.length)return h+"</div></section></div>";
  h+='</div><h2>Choose a zone</h2><div class="chips">';
  ZONES.forEach(function(x){h+='<button class="chip '+(x.id===zone?"on":"")+'" onclick="setZone(\''+x.id+'\')">'+x.name+"</button>"});
  h+='</div><div class="legend"><span><i class="l-free"></i>Available</span><span><i class="l-busy"></i>Occupied</span><span><i class="l-mine"></i>Your booking</span><span><i class="l-sel"></i>Selected</span><span><i style="background:var(--blk);border-color:var(--mut)"></i>Unavailable</span></div>';
  h+='<div class="seats" style="grid-template-columns:repeat('+z.cols+',1fr)">';
  ids(z).forEach(function(id){
    var st=seatState(id,slot),c=st;if(id===sel&&st==="free")c="sel";
    var label=z.room?"Room "+id.slice(1):id;
    h+='<button class="seat '+c+(z.room?" room":"")+'" '+(st==="free"?'onclick="pick(\''+id+'\')"':"disabled")+">"+label+"</button>";
  });
  h+="</div></section>"+panel(getSlot(slotKey))+"</div>";
  return h;
}
function panel(slot){
  var h='<aside class="card sum"><h2>Your booking</h2>';
  if(!sel)return h+'<p class="empty">Select a green seat on the map to continue.</p></aside>';
  var sl=slotList(slotDuration).filter(function(s){return s.key===slotKey})[0];
  h+='<p><span>Seat / room</span><b class="big">'+sel+"</b></p><p><span>Date</span><b>"+dayLabel(slot.start)+"</b></p><p><span>Slot</span><b>"+sl.label+"</b></p>";
  h+='<p class="hint">The seat is released automatically when the slot ends. Maximum 2 active bookings per student.</p>';
  return h+'<button class="btn" style="width:100%" onclick="book()">Confirm booking</button></aside>';
}
function setSlot(k){slotKey=k;sel=null;render()}
function setDuration(d){slotDuration=d;var slots=slotList(d);slotKey=slots.length?slots[0].key:null;sel=null;render()}
function setZone(z){zone=z;sel=null;render()}
function pick(id){sel=id;render()}
function book(){
  var slot=getSlot(slotKey);
  if(seatState(sel,slot)!=="free"){toast("Sorry, that seat was just taken.");sel=null;render();return}
  var act=S.bookings.filter(function(b){return b.user===me()&&b.status==="active"});
  if(act.length>=2){toast("You already have 2 active bookings.");return}
  if(act.some(function(b){return b.start<slot.end&&b.end>slot.start})){toast("You already have a booking in this time slot.");return}
  S.bookings.push({id:S.nid++,seat:sel,user:me(),name:S.user.name,start:slot.start,end:slot.end,status:"active",created:Date.now()});
  note("Booked "+sel+" for "+fmtBooking(slot.start,slot.end)+".");
  sel=null;view="mine";render();
}

/* ---------- availability ---------- */
function vRes(){
  var slot=getSlot("now"),h='<h2>Live resource availability</h2><div class="stats">';
  var tf=0,tt=0,rows="";
  ZONES.forEach(function(z){
    var f=ids(z).filter(function(id){return seatState(id,slot)==="free"}).length,p=Math.round(f/z.count*100);
    tf+=f;tt+=z.count;
    rows+='<div class="card"><h3>'+z.name+'</h3><span class="big">'+f+'</span> <span class="hint">of '+z.count+' free right now</span><div class="bar"><div style="width:'+p+'%"></div></div><button class="btn sm" onclick="zone=\''+z.id+'\';go(\'map\')">View map</button></div>';
  });
  h+='<div class="stat"><small>Free now</small><span class="big">'+tf+'</span></div><div class="stat"><small>Total resources</small><span class="big">'+tt+'</span></div><div class="stat"><small>Crowding level</small><span class="big">'+Math.round((tt-tf)/tt*100)+"%</span></div></div>";
  return h+'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px">'+rows+"</div>";
}

/* ---------- my bookings ---------- */
function vMine(){
  var mine=S.bookings.filter(function(b){return b.user===me()}).sort(function(a,b){return b.id-a.id});
  var act=mine.filter(function(b){return b.status==="active"});
  var h='<h2>Active bookings</h2>';
  if(!act.length)h+='<div class="card empty">No active bookings. Head to the seat map to reserve one.</div>';
  act.forEach(function(b){
    var running=Date.now()>=b.start;
    h+='<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><span class="big">'+b.seat+'</span><br><span class="hint">'+fmtBooking(b.start,b.end)+'</span></div><div><small class="hint">'+(running?"Auto-release in":"Starts in")+'</small><br><b class="cd" data-t="'+(running?b.end:b.start)+'">'+cd((running?b.end:b.start)-Date.now())+'</b></div><button class="btn red sm" onclick="cancel('+b.id+')">'+(running?"Release seat":"Cancel")+"</button></div>";
  });
  h+='<h2 style="margin-top:20px">Booking history</h2><div class="card tw">';
  if(!mine.length)return h+'<div class="empty">Nothing here yet.</div></div>';
  h+="<table><tr><th>Seat</th><th>Time</th><th>Status</th></tr>";
  mine.forEach(function(b){
    var l={active:"Active",done:"Completed (auto-released)",cancelled:"Cancelled / released"}[b.status];
    h+="<tr><td><b>"+b.seat+"</b></td><td>"+fmtBooking(b.start,b.end)+'</td><td><span class="tag '+b.status+'">'+l+"</span></td></tr>";
  });
  return h+"</table></div>";
}
function cancel(id){
  S.bookings.forEach(function(b){
    if(b.id===id&&b.status==="active"){b.status="cancelled";note("Seat "+b.seat+" has been released.")}
  });render();
}

/* ---------- notifications ---------- */
function vNotes(){
  var h="<h2>Notifications</h2>";
  if(!S.notes.length)return h+'<div class="card empty">You are all caught up.</div>';
  S.notes.forEach(function(n){h+='<div class="note"><b>'+esc(n.txt)+"</b><small>"+new Date(n.t).toLocaleString()+"</small></div>"});
  return h;
}

/* ---------- admin ---------- */
function vAdmin(){
  var slot=getSlot("now"),total=0,busy=0;
  ZONES.forEach(function(z){ids(z).forEach(function(id){total++;if(seatState(id,slot)!=="free")busy++})});
  var act=S.bookings.filter(function(b){return b.status==="active"});
  var done=S.bookings.filter(function(b){return b.status==="done"}).length;
  var h='<h2>Administrator dashboard</h2><div class="stats"><div class="stat"><small>Occupancy now</small><span class="big">'+Math.round(busy/total*100)+'%</span></div><div class="stat"><small>Active bookings</small><span class="big">'+act.length+'</span></div><div class="stat"><small>Auto-released</small><span class="big">'+done+'</span></div><div class="stat"><small>Blocked seats</small><span class="big">'+S.blocked.length+"</span></div></div>";
  h+='<div class="card tw"><h3>All active bookings</h3><table><tr><th>Seat</th><th>Student</th><th>Time</th><th>Left</th><th></th></tr>';
  act.sort(function(a,b){return a.end-b.end}).forEach(function(b){
    h+="<tr><td><b>"+b.seat+"</b></td><td>"+esc(b.name)+"</td><td>"+fmtBooking(b.start,b.end)+'</td><td class="cd" data-t="'+b.end+'">'+cd(b.end-Date.now())+'</td><td><button class="btn red sm" onclick="adminRelease('+b.id+')">Release</button></td></tr>';
  });
  h+='</table></div><div class="card"><h3>Block seats for maintenance</h3><p class="hint">Click a seat to block or unblock it.</p>';
  ZONES.forEach(function(z){
    h+="<p><b>"+z.name+'</b></p><div class="seats" style="grid-template-columns:repeat(auto-fill,minmax(54px,1fr));margin-bottom:12px">';
    ids(z).forEach(function(id){h+='<button class="seat '+(S.blocked.indexOf(id)>-1?"blocked":"")+'" onclick="toggleBlock(\''+id+'\')">'+id+"</button>"});
    h+="</div>";
  });
  return h+'<button class="btn ghost" onclick="resetAll()">Reset demo data</button></div>';
}
function adminRelease(id){
  S.bookings.forEach(function(b){if(b.id===id){b.status="cancelled";toast("Seat "+b.seat+" released by admin.")}});save();render();
}
function toggleBlock(id){
  var i=S.blocked.indexOf(id);if(i>-1)S.blocked.splice(i,1);else S.blocked.push(id);save();render();
}
function resetAll(){S=seed();save();start()}

/* ---------- automatic release timer ---------- */
function tick(){
  if(!S||!S.user)return;
  var now=Date.now(),changed=false;
  S.bookings.forEach(function(b){
    if(b.status!=="active")return;
    if(b.end<=now){
      b.status="done";changed=true;
      if(b.user===me())note("Time is up: seat "+b.seat+" was automatically released.");
    }else if(b.user===me()&&!b.warned&&b.end-now<=((b.end-b.start)<=120000?20000:300000)){
      b.warned=true;note("Reminder: your booking for "+b.seat+" ends soon.");changed=true;
    }
  });
  if(changed){save();render()}
  var els=document.querySelectorAll(".cd");
  for(var i=0;i<els.length;i++)els[i].textContent=cd(+els[i].getAttribute("data-t")-now);
}

load();start();
setInterval(tick,1000);
