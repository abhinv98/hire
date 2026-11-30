// Runs one whole job through the server, playing both the customer and the worker, and checks each step.
//   node scripts/check/flow.mjs [base url, default http://localhost:3210]
const base = process.argv[2] ?? 'http://localhost:3210';
const call = async (path, body) => {
  const r = await fetch(`${base}/api/${path}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
let failed = 0;
const check = (what, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '  ' + detail : ''}`); };

const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
const me = (await call(`me?id=${id}`)).body;
check('a new customer gets a sample history', me.deals.length === 3 && me.record.paidAsAgreed === 3, `${me.deals.length} past jobs`);

const understood = (await call('understand', { text: 'AC thanda nahi kar raha, aaj shaam tak koi chahiye', lang: 'hi', customerId: id })).body;
check('the request is understood and read back', understood.need.trade === 'AC mechanic' && understood.need.when === 'Today, by evening' && /सही है/.test(understood.line.text), understood.line.en);

const asked = (await call('ask', { customerId: id, need: understood.need, lang: 'hi' })).body;
check('five workers are rung, the one hired before first', asked.cards.length === 5 && asked.cards[0].name === 'Ramesh' && asked.cards[0].hiredBefore === 1, asked.cards.map((c) => `${c.name}:${c.call.outcome}`).join(' '));
check('one rings out and one is unclear', asked.cards.some((c) => c.call.outcome === 'none') && asked.cards.some((c) => c.call.outcome === 'unclear'));
check('numbers are masked before a deal', asked.cards.every((c) => c.number.includes('•')));
check('the answers are said back with his record', /Ramesh/.test(asked.answers.en) && /[0-9]+ jobs/.test(asked.answers.en), asked.answers.en);

const notFree = asked.cards.find((c) => c.call.outcome !== 'free');
check('a worker who is not free cannot be hired', (await call('deal', { askId: asked.ask.id, workerId: notFree.id })).status === 400);
let deal = (await call('deal', { askId: asked.ask.id, workerId: 'ramesh' })).body;
check('the deal is offered and the number stays hidden', deal.state.step === 'offered' && deal.worker.phone.includes('•') && deal.address === null && !!deal.token);
const token = deal.token;
const customer = (action) => call('act', { id: deal.id, action });
const worker = (action) => call('act', { token, action });

const seen = (await call(`deal?token=${token}`)).body;
check('the worker opens his link and sees the customer\'s record, not the number', seen.as === 'worker' && seen.customer.record.jobs === 3 && seen.customer.phone.includes('•') && seen.token === undefined);
check('the customer cannot say yes for the worker', (await customer({ do: 'confirm' })).status === 400);
deal = (await worker({ do: 'confirm' })).body;
check('the worker says haan: numbers and address are shared', deal.state.step === 'confirmed' && !deal.customer.phone.includes('•') && !!deal.address);

await worker({ do: 'late', minutes: 30 });
await worker({ do: 'revise', amount: 950, said: 'Gas bhi bharni padegi.' });
deal = (await call(`deal?id=${deal.id}`)).body;
check('a new price waits for the customer', deal.state.price === 300 && deal.state.asked?.amount === 950);
deal = (await customer({ do: 'accept-revise' })).body;
check('the customer says haan to the new price', deal.state.price === 950);

deal = (await customer({ do: 'pay', amount: 950, method: 'upi' })).body;
check('a payment said by the customer does not count yet', deal.state.paid === 0 && deal.state.balance === 950);
const claim = deal.state.payments[0].n;
deal = (await worker({ do: 'confirm-pay', ref: claim })).body;
check('the worker confirms it and the balance clears', deal.state.paid === 950 && deal.state.balance === 0);
await worker({ do: 'done' });
deal = (await customer({ do: 'done' })).body;
check('both say done: the job is closed', deal.state.step === 'closed');
deal = (await customer({ do: 'reference', said: 'Time pe aaya, kaam saaf kiya.', phrase: 'neela pankha' })).body;
check('the record is sealed and complete', deal.intact && deal.entries.length === 10, `${deal.entries.length} entries`);

const profile = (await call('worker?id=ramesh')).body;
check('the job joined his record', profile.jobs >= 24 && profile.menu.some((m) => m.work.startsWith('AC thanda')) && profile.references.some((r) => /saaf kiya/.test(r.said)), `${profile.jobs} jobs, ${profile.customers} customers, ${profile.repeat} hired again, on time ${profile.onTime}`);
const fake = (await call('worker?id=vicky')).body;
check('the faked record is not counted', fake.jobs === 8 && fake.counted === 0 && fake.isNew, fake.why.join(' | '));
const memory = (await call(`memory?customerId=${id}&lang=en&q=${encodeURIComponent('AC pichhle saal kisne theek kiya tha?')}`)).body;
check('the customer can ask their own record', memory.found && memory.worker === 'Ramesh' && memory.price === 950, memory.line.en);

const added = await call('worker', { name: 'Shankar', phone: '9812345678', trade: 'Plumber', area: 'Kamothe' });
const plumb = (await call('ask', { customerId: id, need: { need: 'Nal tapak raha hai', trade: 'Plumber', when: 'Today', area: 'Kamothe' }, lang: 'en' })).body;
check('a worker the tester adds is rung', added.status === 200 && plumb.cards.some((c) => c.name === 'Shankar'), plumb.cards.map((c) => c.name).join(' '));

for (const page of ['/', '/app', '/w?t=' + token, '/p?id=ramesh']) check(`page ${page.split('?')[0]} loads`, (await fetch(base + page)).status === 200);
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
