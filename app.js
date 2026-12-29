import { getState, submitPayment } from './api.js';
const $ = id => document.getElementById(id);
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = value => new Date(value).toLocaleString();
async function refresh() {
  const {accounts,payments,entries,stats} = await getState();
  const names = Object.fromEntries(accounts.map(a=>[a.id,a.name]));
  const rate = stats.total ? Math.round(stats.approved/stats.total*100)+'%' : '—';
  $('metrics').innerHTML = [['Payments',stats.total],['Approval rate',rate],['Approved volume',money(stats.volume)]].map(([label,value])=>'<div class="metric"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
  for (const [id,kind] of [['payer','customer'],['payee','merchant']]) {
    const previous = $(id).value;
    $(id).innerHTML = accounts.filter(a=>a.kind===kind).map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('');
    if(previous) $(id).value = previous;
  }
  $('accounts').innerHTML = accounts.map(a=>'<div class="account"><div class="avatar">'+esc(a.name.split(' ').map(w=>w[0]).join(''))+'</div><div><b>'+esc(a.name)+'</b><small>'+esc(a.kind)+'</small></div><div class="balance">'+money(a.balance)+'</div></div>').join('');
  $('payments').innerHTML = payments.length ? payments.map(p=>'<tr><td>'+esc(date(p.created))+'</td><td>'+esc(names[p.payer])+' → '+esc(names[p.payee])+'</td><td>'+money(p.cents)+'</td><td><span class="status '+esc(p.status)+'">'+esc(p.status)+'</span></td><td>'+esc(p.reason)+'</td></tr>').join('') : '<tr><td colspan="5" class="empty">No payments yet. Submit a demo payment above.</td></tr>';
  $('entries').innerHTML = entries.map(e=>'<tr><td title="'+esc(e.reference)+'">'+esc(e.reference.length>15 ? e.reference.slice(0,8) : e.reference)+'</td><td>'+esc(e.name)+'</td><td>'+(e.debit?money(e.debit):'—')+'</td><td>'+(e.credit?money(e.credit):'—')+'</td></tr>').join('');
}
$('payment-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const button = event.currentTarget.querySelector('button');
  button.disabled=true;
  try {
    const result = await submitPayment({payer:$('payer').value,payee:$('payee').value,cents:Math.round(Number($('amount').value)*100)});
    $('result').textContent = result.status.toUpperCase()+' · '+result.reason;
    await refresh();
  } catch(error) { $('result').textContent=error.message; }
  finally {button.disabled=false;}
});
refresh().catch(error=>{$('result').textContent=error.message;});
