/* health-core.js — 排盤與分析核心（ES5，瀏覽器與 node 共用） */
(function(root){
var GAN='甲乙丙丁戊己庚辛壬癸'.split(''),ZHI='子丑寅卯辰巳午未申酉戌亥'.split('');
var GWX='木木火火土土金金水水'.split(''),ZWX='水土木木土火火土金金土水'.split('');
var WX=['木','火','土','金','水'];
var POS=['年','月','日','時'];
function wxOf(c){var i=GAN.indexOf(c);if(i>=0)return GWX[i];i=ZHI.indexOf(c);return i>=0?ZWX[i]:'';}
function gen(a){return WX[(WX.indexOf(a)+1)%5];}      // a 生者
function ke(a){return WX[(WX.indexOf(a)+2)%5];}       // a 剋者
function keBy(a){return WX[(WX.indexOf(a)+3)%5];}     // 剋 a 者
function genBy(a){return WX[(WX.indexOf(a)+4)%5];}    // 生 a 者
/* ---- 曆法：公曆 → 四柱 ---- */
function jd(y,m,d,h){if(m<=2){y--;m+=12;}var A=Math.floor(y/100),B=2-A+Math.floor(A/4);return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+h/24+B-1524.5;}
function sunLon(J){var T=(J-2451545)/36525,L0=280.46646+36000.76983*T+0.0003032*T*T,M=(357.52911+35999.05029*T-0.0001537*T*T)*Math.PI/180;
 var C=(1.914602-0.004817*T-0.000014*T*T)*Math.sin(M)+(0.019993-0.000101*T)*Math.sin(2*M)+0.000289*Math.sin(3*M);
 var om=(125.04-1934.136*T)*Math.PI/180,l=L0+C-0.00569-0.00478*Math.sin(om);l%=360;if(l<0)l+=360;return l;}
/* 出生地經度（東經為正、西經為負）。預設臺北。 */
var CITIES=[['臺北',121.5654],['臺中',120.6736],['高雄',120.3014],['香港',114.1694],['北京',116.4074],['上海',121.4737],['烏魯木齊',87.62],['東京',139.6917],['新加坡',103.8198],['倫敦',-0.1278],['紐約',-74.006],['洛杉磯',-118.2437],['波特蘭',-122.68],['溫哥華',-123.1207],['雪梨',151.2093],['奧克蘭',174.7633]];
var DEFAULT_LON=121.5654;
/* 舊檔只有 tz、沒有 lon 時，以 tz×15 度還原經度；兩者都沒有則用臺北。 */
function lonOf(b){if(b&&b.lon!=null&&b.lon!==''&&!isNaN(+b.lon))return +b.lon;if(b&&b.tz!=null&&b.tz!==''&&!isNaN(+b.tz))return +b.tz*15;return DEFAULT_LON;}
/* y,m,d,hh,mm 為地方平時，照輸入使用（不扣日光節約、不加經度時差）。lon 為出生地經度（度）。
   交節氣：birthUT = 地方平時 − lon×4 分，再與 UT 節氣時刻比較（等價於節氣地方平時 = 節氣 UT + lon×4 分）。年月柱用此比較，不挪動日期。
   日柱於 0:00 換日。lon<70 時只把日柱干支進一位（日期不動），時干再依進位後的日干用五鼠遁。
   00:00–00:59 時干用當日有效日干；23:00–23:59 日柱仍為當日，時干用（有效日干+1）。 */
function fromSolar(y,m,d,hh,mm,lon){if(lon==null||isNaN(+lon))lon=DEFAULT_LON;else lon=+lon;
 var J=jd(y,m,d,(hh+mm/60-lon/15)),L=sunLon(J+69/86400);
 // 年：以立春(315°)為界；月：黃經每 30° 一節
 var yy=y;var mon=Math.floor((((L-315)%360)+360)%360/30); // 0=寅月
 if(m<=2||(m===3&&d<10)){ if(L<315&&L>=270)yy=y-1; else if(m<=1&&L>=240)yy=y-1;}
 var yi=((yy-4)%60+60)%60,ys=yi%10,yb=yi%12;
 var ms=((ys%5)*2+2+mon)%10,mb=(mon+2)%12;
 var dj=Math.floor(jd(y,m,d,12)+0.5);var di=((dj+49)%60+60)%60;
 var west=lon<70;if(west)di=(di+1)%60;
 var ds=di%10,db=di%12;
 var hb=Math.floor((hh+1)/2)%12,late=hh>=23,stem=late?(ds+1)%10:ds,hs=((stem%5)*2+hb)%10;
 var notes=[];if(hh===0)notes.push('早子時（00–01時），日柱用當日');if(late)notes.push('夜子時（23–24時），日柱仍用當日，時干依次日日干');if(west)notes.push('東經 70° 以西日柱干支進一位（日期不動）');
 return {pillars:[GAN[ys]+ZHI[yb],GAN[ms]+ZHI[mb],GAN[ds]+ZHI[db],GAN[hs]+ZHI[hb]],sunLon:L,lon:lon,west:west,note:notes.join('；')};}
/* ---- 分析 ---- */
function analyze(p,D,gender){ // p: ['壬寅','丁未','戊寅','壬子']
 var R={pillars:p,gender:gender,stems:[],branches:[],count:{},chars:[]};
 WX.forEach(function(w){R.count[w]=0;});
 for(var i=0;i<4;i++){var g=p[i].charAt(0),z=p[i].charAt(1);
  var sr=D.stemRule[g][i],br=D.branchRule[z][i];
  R.stems.push({pos:POS[i]+'干',c:g,wx:wxOf(g),text:sr.t,uncertain:!!sr.u,organ:D.stemOrgan[g],body:D.stemBody[g]});
  R.branches.push({pos:POS[i]+'支',c:z,wx:wxOf(z),text:br.t,uncertain:!!br.u,organ:D.branchOrgan[z]});
  R.count[wxOf(g)]++;R.count[wxOf(z)]++;R.chars.push(g,z);}
 R.missing=WX.filter(function(w){return !R.count[w];});
 // 被剋：該五行存在，且剋它的五行數 ≥2 且不少於它（「多」的門檻為本站設定）
 R.keHit=WX.filter(function(w){var k=R.count[keBy(w)];return R.count[w]>0&&k>=2&&k>=R.count[w];}).map(function(w){return{wx:w,by:keBy(w),n:R.count[w],kn:R.count[keBy(w)]};});
 // 日主強弱
 var dm=p[2].charAt(0),dw=wxOf(dm),mw=wxOf(p[1].charAt(1));
 var ling=mw===dw?'旺':(mw===genBy(dw)?'相':'');
 var roots=[0,2,3].filter(function(i){var w=wxOf(p[i].charAt(1));return w===dw||w===genBy(dw);}).map(function(i){return POS[i]+'支'+p[i].charAt(1);});
 var help=0,opp=0;for(var j=0;j<8;j++){if(j===4)continue;var w=wxOf(R.chars[j]);if(w===dw||w===genBy(dw))help++;else opp++;}
 var lv;if(ling&&help>opp)lv='最強';else if(!ling&&help>opp)lv='中強';else if(!ling&&roots.length)lv='次強';else if(ling&&!roots.length)lv='次弱';else if(ling)lv='中弱';else lv='最弱';
 R.dm={c:dm,wx:dw,ling:ling,roots:roots,help:help,opp:opp,level:lv};
 // 沖
 R.chong=[];var CH=[['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']],SC=[['甲','庚'],['乙','辛'],['丙','壬'],['丁','癸']];
 for(var a=0;a<4;a++)for(var b=a+1;b<4;b++){var x=p[a].charAt(1),y=p[b].charAt(1);
  CH.forEach(function(c){if((c[0]===x&&c[1]===y)||(c[1]===x&&c[0]===y))R.chong.push({type:'支',a:POS[a]+'支'+x,b:POS[b]+'支'+y,key:c.join(''),text:D.chong[c.join('')]});});
  x=p[a].charAt(0);y=p[b].charAt(0);
  SC.forEach(function(c){if((c[0]===x&&c[1]===y)||(c[1]===x&&c[0]===y))R.chong.push({type:'干',a:POS[a]+'干'+x,b:POS[b]+'干'+y,key:c.join(''),text:D.stemChong[c.join('')]});});}
 R.hourZhi=p[3].charAt(1);
 return R;}
/* 十干臟腑表（吳俊民式）：天干4＋地支全換藏干 */
var WS=['旺','相','休','囚','死'];
function wsx(w0){var r={};r[w0]='旺';r[gen(w0)]='相';r[genBy(w0)]='休';r[keBy(w0)]='囚';r[ke(w0)]='死';return r;}
var SEASON={寅:'木',卯:'木',辰:'木',巳:'火',午:'火',未:'火',申:'金',酉:'金',戌:'金',亥:'水',子:'水',丑:'水'};
function shigan(p,D){var cnt={},cang=[],i;GAN.forEach(function(g){cnt[g]=0;});
 for(i=0;i<4;i++){cnt[p[i].charAt(0)]++;var cg=D.cang[p[i].charAt(1)];cang.push(cg);for(var j=0;j<cg.length;j++)cnt[cg.charAt(j)]++;}
 var mz=p[1].charAt(1),siji='辰戌丑未'.indexOf(mz)>=0,sea=SEASON[mz];
 var tot=0;for(var k in cnt)tot+=cnt[k];
 return {cnt:cnt,cang:cang,total:tot,siji:siji,seasonWx:sea,tu:siji?wsx('土'):null,season:wsx(sea)};}
/* 儲存八字（localStorage 介面，store 需有 getItem/setItem） */
var SKEY='healthSaved';
function svList(st){try{var a=JSON.parse(st.getItem(SKEY)||'[]');return a&&a.length!=null?a:[];}catch(e){return [];}}
function svFind(a,n){for(var i=0;i<a.length;i++)if(a[i].name===n)return i;return -1;}
function svPut(st,rec){var a=svList(st),i=svFind(a,rec.name);if(i>=0)a[i]=rec;else a.push(rec);st.setItem(SKEY,JSON.stringify(a));return a;}
function svDel(st,n){var a=svList(st),i=svFind(a,n);if(i>=0)a.splice(i,1);st.setItem(SKEY,JSON.stringify(a));return a;}
function svValid(r){return r&&typeof r.name==='string'&&r.name&&r.pillars&&r.pillars.length===4;}
function svMerge(st,arr){var n=0;for(var i=0;i<arr.length;i++)if(svValid(arr[i])){svPut(st,arr[i]);n++;}return n;}
/* 單柱天干＋地支藏干計數（吳俊民式流年／大運表，本站設定） */
function gzCount(gz,D){var r={};GAN.forEach(function(g){r[g]=0;});if(!gz)return r;r[gz.charAt(0)]++;var cg=D.cang[gz.charAt(1)];for(var j=0;j<cg.length;j++)r[cg.charAt(j)]++;return r;}
/* 書中生剋洩配對（由書影例句歸納：同陰陽相配，如甲得壬生、遭庚剋、洩於丙）——推論 */
function bookForce(cnt){var r={};GAN.forEach(function(g,i){r[g]={n:cnt[g],sheng:GAN[(i+8)%10],shengN:cnt[GAN[(i+8)%10]],ke:GAN[(i+6)%10],keN:cnt[GAN[(i+6)%10]],xie:GAN[(i+2)%10],xieN:cnt[GAN[(i+2)%10]]};});return r;}
function mingzi(p,D){var chars=[],i;for(i=0;i<4;i++)chars.push(p[i].charAt(0),p[i].charAt(1));
 return D.mingzi.map(function(m){var g=m[0].replace('寄',''),n=0;chars.forEach(function(c){if(c===m[1]||(m[0]===g&&c===g))n++;});return{g:m[0],z:m[1],organ:m[2],wx:m[3],n:n};});}
function gz60(i){i=((i%60)+60)%60;return GAN[i%10]+ZHI[i%12];}
function gzIdx(s){for(var i=0;i<60;i++)if(gz60(i)===s)return i;return -1;}
function yearGZ(y){return gz60(y-4);}
/* 大運：陽年男、陰年女順行；反之逆行。起運＝出生至下一（或上一）節之日數÷3（年）。 */
function dayun(p,gender,birth){var ys=GAN.indexOf(p[0].charAt(0)),yang=ys%2===0,fwd=(yang&&gender==='男')||(!yang&&gender!=='男');
 var mi=gzIdx(p[1]),list=[];for(var k=1;k<=8;k++)list.push(gz60(mi+(fwd?k:-k)));
 var R={fwd:fwd,list:list,startAge:null,days:null};
 if(birth){var lon=lonOf(birth),J0=jd(birth.y,birth.m,birth.d,birth.h+birth.mi/60-lon/15),step=fwd?1/24:-1/24,J=J0;
  var seg=function(L){return Math.floor((((L-15)%360)+360)%360/30);},s0=seg(sunLon(J0));
  for(var t=0;t<24*40;t++){J+=step;if(seg(sunLon(J))!==s0)break;}
  R.days=Math.abs(J-J0);R.startAge=R.days/3;R.birthYear=birth.y;}
 return R;}
/* 方法一：歌訣法——8明字，天干依表裡歌、地支依流注歌 */
function gejue(p,D){var rows=D.m1Organs.map(function(o){return{organ:o[0],wx:o[1],gan:[],zhi:[],n:0};}),ix={};rows.forEach(function(r,i){ix[r.organ]=i;});
 for(var i=0;i<4;i++){var g=p[i].charAt(0),z=p[i].charAt(1),a=rows[ix[D.ganJing[g]]],b=rows[ix[D.zhiJing[z]]];a.gan.push(POS[i]+g);a.n++;b.zhi.push(POS[i]+z);b.n++;}
 return rows;}
var SAMPLE={pillars:['壬寅','丁未','戊寅','壬子'],expect:{stems:['舌耳朵','心臟血液病','胃不好','難以具體定位'],branches:['頭、頭髮、腦部神經、血脈','膈膜、脊樑、胸肌','大腿','足']}};
function selftest(D){var out=[],ok=true;function chk(n,a,e){var p=a===e;ok=ok&&p;out.push((p?'✔ ':'✘ ')+n+' → '+a+(p?'':'（應為 '+e+'）'));}
 var f=fromSolar(1962,8,8,0,10,120);chk('1962-08-08 00:10 男 四柱',f.pillars.join(' '),'壬寅 丁未 戊寅 壬子');
 var f2=fromSolar(1984,2,4,23,30,120);chk('1984-02-04 23:30（立春後）年柱',f2.pillars[0],'甲子');
 var f3=fromSolar(1984,2,4,10,0,120);chk('1984-02-04 10:00（立春前）年柱',f3.pillars[0],'癸亥');
 chk('1949-10-01 日柱',fromSolar(1949,10,1,12,0,120).pillars[2],'甲子');
 chk('波特蘭 2026-10-07 22:10',fromSolar(2026,10,7,22,10,-122.68).pillars.join(' '),'丙午 丁酉 乙卯 丁亥');
 var ny=fromSolar(1990,5,10,23,30,-74.006);chk('紐約 1990-05-10 23:30 日柱',ny.pillars[2],'丙子');chk('紐約 1990-05-10 23:30 時柱',ny.pillars[3],'庚子');
 var tp=fromSolar(1990,5,10,23,30,121.5654);chk('臺北 1990-05-10 23:30 日柱',tp.pillars[2],'乙亥');chk('臺北 1990-05-10 23:30 時柱',tp.pillars[3],'戊子');
 chk('烏魯木齊 1990-02-04 09:00 年月',fromSolar(1990,2,4,9,0,87.62).pillars.slice(0,2).join(' '),'庚午 戊寅');
 chk('烏魯木齊 1990-02-04 07:00 立春前',fromSolar(1990,2,4,7,0,87.62).pillars.slice(0,2).join(' '),'己巳 丁丑');
 chk('紐約 1990-07-07 04:30 月柱',fromSolar(1990,7,7,4,30,-74.006).pillars[1],'癸未');
 chk('經度 70 日柱不進位',fromSolar(1990,5,10,12,0,70).pillars[2],'乙亥');
 chk('經度 69.9 日柱進一位',fromSolar(1990,5,10,12,0,69.9).pillars[2],'丙子');
 chk('未給經度預設臺北日柱',fromSolar(1990,5,10,23,30).pillars[2],'乙亥');
 var R=analyze(SAMPLE.pillars,D,'男');
 for(var i=0;i<4;i++){chk(R.stems[i].c+' '+R.stems[i].pos,R.stems[i].text,SAMPLE.expect.stems[i]);}
 for(i=0;i<4;i++){chk(R.branches[i].c+' '+R.branches[i].pos,R.branches[i].text,SAMPLE.expect.branches[i]);}
 chk('壬 時干 標示難定位',String(R.stems[3].uncertain),'true');
 var S=shigan(SAMPLE.pillars,D);chk('藏干 時支子/日支寅/月支未/年支寅',S.cang.slice().reverse().join('/'),'癸/甲丙戊/己丁乙/甲丙戊');
 chk('十干數量',GAN.map(function(g){return g+S.cnt[g];}).join(' '),'甲2 乙1 丙2 丁2 戊3 己1 庚0 辛0 壬2 癸1');chk('總字數',String(S.total),'14');
 chk('以土為旺',WX.map(function(w){return w+S.tu[w];}).join(' '),'木囚 火休 土旺 金相 水死');
 chk('以季節為旺（未=夏）',WX.map(function(w){return w+S.season[w];}).join(' '),'木休 火旺 土相 金死 水囚');
 chk('巳藏干（使用者表）',D.cang['巳'],'丙戊庚');
 var M=mingzi(SAMPLE.pillars,D);chk('明字計數',M.map(function(m){return m.g+'/'+m.z+m.n;}).join(' '),'甲/子1 乙/丑0 丙/未1 丁/午1 戊/辰1 己/巳0 庚/卯0 辛/寅2 壬/申2 癸/酉0 寄壬/亥0 寄癸/戌0');
 var F=bookForce(S.cnt);chk('甲 本數/得壬生/遭庚剋/洩丙',[F['甲'].n,F['甲'].shengN,F['甲'].keN,F['甲'].xieN].join('/'),'2/2/0/2');
 chk('2026 流年',yearGZ(2026),'丙午');
 var DY=dayun(SAMPLE.pillars,'男',{y:1962,m:8,d:8,h:0,mi:10,tz:8});chk('大運（壬年男順行）',DY.list.slice(0,3).join(' '),'戊申 己酉 庚戌');
 chk('起運歲數 <1（立秋在出生後數小時）',String(DY.startAge<1),'true');
 var DY2=dayun(SAMPLE.pillars,'男',{y:1962,m:8,d:8,h:0,mi:10,lon:120});chk('大運經度與舊 tz×15 一致',String(Math.abs(DY2.startAge-DY.startAge)<1e-9),'true');
 chk('流注歌 卯/寅/申/酉/亥/戌',['卯','寅','申','酉','亥','戌'].map(function(z){return z+D.zhiJing[z];}).join(' '),'卯大腸 寅肺 申膀胱 酉腎 亥三焦 戌心包');
 chk('流注歌 子/丑/午',D.zhiJing['子']+D.zhiJing['丑']+D.zhiJing['午'],'膽肝心');
 chk('表裡歌 丁/癸 與書對應',D.bookOrgan['丁']+'/'+D.bookOrgan['癸'],'心臟/腎');
 var G=gejue(SAMPLE.pillars,D);chk('方法一 歌訣法計數',G.map(function(r){return r.organ+r.n;}).join(' '),'膽1 肝0 肺2 大腸0 胃1 脾0 心1 小腸1 膀胱2 腎0 心包0 三焦0');
 chk('方法一 膀胱來源',G[8].gan.join(','),'年壬,時壬');chk('方法一 肺來源',G[2].zhi.join(','),'年寅,日寅');
 var LN=gzCount(yearGZ(2026),D),DC=gzCount('戊申',D);
 chk('吳俊民式 流年2026 丙午',GAN.filter(function(g){return LN[g];}).map(function(g){return g+LN[g];}).join(' '),'丙1 丁1 己1');
 chk('吳俊民式 大運戊申',GAN.filter(function(g){return DC[g];}).map(function(g){return g+DC[g];}).join(' '),'戊2 庚1 壬1');
 var mem={},stub={getItem:function(k){return mem.hasOwnProperty(k)?mem[k]:null;},setItem:function(k,v){mem[k]=String(v);}};
 var rec={name:'測試',gender:'男',pillars:SAMPLE.pillars.slice(),birth:{date:'1962-07-20',time:'00:30',lon:121.5654,city:'臺北'}};
 svPut(stub,rec);svPut(stub,{name:'乙',gender:'女',pillars:['甲子','丙寅','戊辰','庚申']});svPut(stub,{name:'測試',gender:'男',pillars:rec.pillars,birth:rec.birth});
 var L=svList(stub);chk('儲存／載入 往返',L.length+'|'+L[0].name+'|'+L[0].pillars.join('')+'|'+L[0].birth.time+'|'+L[0].birth.lon+'|'+L[0].birth.city,'2|測試|壬寅丁未戊寅壬子|00:30|121.5654|臺北');
 svDel(stub,'乙');var m=svMerge(stub,JSON.parse(JSON.stringify([{name:'乙',gender:'女',pillars:['甲子','丙寅','戊辰','庚申']},{bad:1}])));chk('刪除＋匯入合併',svList(stub).map(function(r){return r.name;}).join(',')+'|'+m,'測試,乙|1');
 svPut(stub,{name:'舊檔',gender:'男',pillars:SAMPLE.pillars.slice(),birth:{date:'1990-05-10',time:'23:30',tz:8,lateZi:true}});
 var oldB=null,arr=svList(stub);for(var oi=0;oi<arr.length;oi++)if(arr[oi].name==='舊檔')oldB=arr[oi].birth;
 chk('舊檔無 lon 以 tz×15',oldB&&oldB.lon==null&&String(lonOf(oldB)),'120');
 chk('舊檔可排盤且不拋錯',fromSolar(1990,5,10,23,30,lonOf(oldB)).pillars[2],'乙亥');
 chk('無 lon 無 tz 預設臺北',String(lonOf({date:'1990-05-10'})),String(DEFAULT_LON));
 chk('有 lon 時優先於 tz',String(lonOf({lon:-74.006,tz:8})),'-74.006');
 return {ok:ok,lines:out,R:R,DY:DY};}
var API={GAN:GAN,ZHI:ZHI,WX:WX,POS:POS,wxOf:wxOf,fromSolar:fromSolar,analyze:analyze,selftest:selftest,shigan:shigan,gejue:gejue,svList:svList,svPut:svPut,svDel:svDel,svFind:svFind,svMerge:svMerge,gzCount:gzCount,bookForce:bookForce,mingzi:mingzi,yearGZ:yearGZ,dayun:dayun,SAMPLE:SAMPLE,gen:gen,ke:ke,keBy:keBy,genBy:genBy,CITIES:CITIES,DEFAULT_LON:DEFAULT_LON,lonOf:lonOf};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.HC=API;
})(this);
