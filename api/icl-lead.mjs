const fields={first:['Имя',100],last:['Фамилия',100],email:['Почта для связи',150],company:['Компания',100],industry:['Сфера',100],project:['О проекте',1600]};
export default async function lead(req,res){
  const done=(code,value)=>res.status(code).json(value);
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return done(405,{ok:false});}
  try {
    const source=new URL(req.headers.origin);
    if(source.host!==req.headers.host || !/^https?:$/.test(source.protocol)) return done(403,{ok:false});
  } catch {return done(403,{ok:false});}
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return done(415,{ok:false});
  let data=req.body;
  try {
    if(typeof data==='string'){if(Buffer.byteLength(data)>12000)return done(413,{ok:false});data=JSON.parse(data);}
    if(!data || typeof data!=='object' || Array.isArray(data))return done(400,{ok:false});
    if(Buffer.byteLength(JSON.stringify(data))>12000)return done(413,{ok:false});
  } catch {return done(400,{ok:false});}
  if(data.website)return done(400,{ok:false});
  const email=typeof data.email==='string'?data.email.trim():'';
  if(email.length>150||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.split('@').length!==2)return done(400,{ok:false,error:'email'});
  const token=process.env.ICL_LEADS_BOT_TOKEN;
  const chat=process.env.ICL_LEADS_CHAT_ID;
  if(!token || !/^-?\d+$/.test(chat||''))return done(503,{ok:false});
  const rows=Object.entries(fields).flatMap(([key,[label,max]])=>{
    const v=key==='email'?email:typeof data[key]==='string'?data[key].trim().slice(0,max):'';
    const safe=v.replace(/[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim();
    return safe?[label+': '+safe.replace(/\n/g,'\n  ')]:[];
  });
  const body={chat_id:chat,text:'Новая заявка с сайта iCL\n\n'+rows.join('\n'),link_preview_options:{is_disabled:true}};
  try {
    const tg=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)
    });
    const output=await tg.json();
    if(!tg.ok||output.ok!==true||!Number.isInteger(output.result?.message_id))return done(502,{ok:false});
    return done(200,{ok:true});
  } catch {return done(502,{ok:false});}
}
