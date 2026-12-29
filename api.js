// GitHub Pages edition. Each browser maintains its own fictional ledger.
const database = new Promise((resolve,reject) => {
  const request = indexedDB.open('payment-lab-research',1);
  request.onupgradeneeded = () => request.result.createObjectStore('workspace');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const timestamp = () => new Date().toISOString();
function seed() {
  const accounts = [
    {id:'ada',name:'Ada Morgan',kind:'customer'},
    {id:'leo',name:'Leo Chen',kind:'customer'},
    {id:'nova',name:'Nova Market',kind:'merchant'},
    {id:'orbit',name:'Orbit Studio',kind:'merchant'}
  ];
  const entries = [];
  for (const [id,name,cents] of [['ada','Ada Morgan',125000],['leo','Leo Chen',84000],['nova','Nova Market',42000],['orbit','Orbit Studio',21000]]) {
    const reference = 'OPEN-'+id, created = timestamp();
    entries.push({id:entries.length+1,reference,account:'reserve',name:'Opening equity',debit:cents,credit:0,created});
    entries.push({id:entries.length+1,reference,account:id,name,debit:0,credit:cents,created});
  }
  return {accounts,entries,payments:[]};
}
function balance(state,id) {
  return state.entries.filter(e=>e.account===id).reduce((n,e)=>n+e.credit-e.debit,0);
}
async function transact(change) {
  const db = await database;
  return new Promise((resolve,reject)=>{
    const tx = db.transaction('workspace','readwrite');
    const store = tx.objectStore('workspace');
    const read = store.get('state');
    let result, error;
    read.onsuccess = () => {
      try {
        const state = read.result || seed();
        result = change(state);
        store.put(state,'state');
      } catch(e) { error=e; tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = tx.onerror = () => reject(error || tx.error || new Error('Could not save the demo ledger.'));
  });
}
export function getState() {
  return transact(state=>({
    accounts:state.accounts.map(a=>({...a,balance:balance(state,a.id)})).sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name)),
    payments:state.payments.slice().reverse().slice(0,200),
    entries:state.entries.slice().reverse().slice(0,300),
    stats:{
      total:state.payments.length,
      approved:state.payments.filter(p=>p.status==='approved').length,
      volume:state.payments.filter(p=>p.status==='approved').reduce((n,p)=>n+p.cents,0)
    }
  }));
}
export function submitPayment({payer,payee,cents}) {
  return transact(state=>{
    const a = state.accounts.find(x=>x.id===payer && x.kind==='customer');
    const b = state.accounts.find(x=>x.id===payee && x.kind==='merchant');
    if (!a || !b || !Number.isSafeInteger(cents) || cents<=0 || cents>100000000) throw new Error('Choose a customer, a merchant and a valid amount.');
    const reason = cents>50000 ? 'Above demo bank limit' : cents>balance(state,a.id) ? 'Insufficient funds' : 'Bank approved';
    const status = reason==='Bank approved' ? 'approved' : 'declined';
    const id = crypto.randomUUID(), created = timestamp();
    state.payments.push({id,payer,payee,cents,status,reason,created});
    if(status==='approved') {
      state.entries.push({id:state.entries.length+1,reference:id,account:a.id,name:a.name,debit:cents,credit:0,created});
      state.entries.push({id:state.entries.length+1,reference:id,account:b.id,name:b.name,debit:0,credit:cents,created});
    }
    return {id,status,reason};
  });
}
