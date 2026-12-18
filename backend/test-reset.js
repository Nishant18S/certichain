require('dotenv').config();
const db=require('./config/db');
const nodemailer=require('nodemailer');

(async()=>{
  const email=(process.argv[2]||'').toLowerCase();
  console.log('1. SMTP env:',{
    host:process.env.SMTP_HOST,port:process.env.SMTP_PORT,
    user:process.env.SMTP_USER,passSet:!!process.env.SMTP_PASS,
    from:process.env.MAIL_FROM
  });

  try{
    const [u]=await db.execute("SELECT id,email,role FROM users WHERE email=?",[email]);
    console.log('2. User lookup:',u.length?u[0]:'NO USER FOUND with that email');
    if(u.length&&u[0].role!=='student')console.log('   -> role is not "student", so no mail is ever sent');
  }catch(e){console.log('2. DB lookup FAILED:',e.message);}

  try{
    const [t]=await db.execute("SHOW COLUMNS FROM password_reset_tokens");
    console.log('3. Token table columns:',t.map(c=>c.Field).join(', '));
  }catch(e){console.log('3. Token table FAILED:',e.message);}

  try{
    const tr=nodemailer.createTransport({
      host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),
      secure:String(process.env.SMTP_SECURE).toLowerCase()==='true',
      auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}
    });
    const i=await tr.sendMail({
      from:`"CertiChain" <${process.env.MAIL_FROM||process.env.SMTP_USER}>`,
      to:email,subject:'CertiChain reset test',text:'Test'
    });
    console.log('4. MAIL SENT:',i.response);
  }catch(e){console.log('4. MAIL FAILED:',e.code,e.responseCode,e.message);}
  process.exit();
})();