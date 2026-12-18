require('dotenv').config();
fetch('https://api.brevo.com/v3/smtp/email',{
  method:'POST',
  headers:{accept:'application/json','content-type':'application/json','api-key':process.env.BREVO_API_KEY},
  body:JSON.stringify({
    sender:{name:'CertiChain',email:process.env.MAIL_FROM},
    to:[{email:process.argv[2]}],
    subject:'Brevo test',
    textContent:'It works'
  })
}).then(async r=>console.log(r.status,await r.text()))
  .catch(e=>console.error('FAILED',e.message));