// يشتغل كل 10 دقايق على GitHub Actions: لو فيه ملخص/أسئلة/فيديو جديد يبعت إشعار للطلاب المناسبين.
const admin = require('firebase-admin');
const { buildMessage, buildDevMessage } = require('./logic');

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
const STATE = db.doc('settings/push_state');
const KINDS = [['summaries', 's'], ['questions', 'q'], ['videos', 'v']];

(async () => {
  const st = await STATE.get();
  if (!st.exists) {                       // أول تشغيل: نبدأ من دلوقتي من غير ما نبعت حاجة قديمة
    await STATE.set({ at: Date.now() });
    console.log('first run, state initialised');
    return;
  }
  const last = st.data().at || 0;

  const items = [];
  for (const [col, kind] of KINDS) {
    const snap = await db.collection(col).where('at', '>', last).orderBy('at').limit(200).get();
    snap.forEach(d => { const x = d.data(); items.push({ id: d.id, kind, grade: x.grade, subject: x.subject, title: x.title, at: x.at }); });
  }
  const reqs = [];
  const tsnap = await db.collection('teachers').where('at', '>', last).orderBy('at').limit(100).get();
  tsnap.forEach(d => { const x = d.data(); if (x.approved === false) reqs.push({ id: d.id, name: x.name, at: x.at }); });
  if (!items.length && !reqs.length) { console.log('nothing new'); return; }
  const newest = Math.max(...items.map(i => i.at), ...tsnap.docs.map(d => d.data().at || 0), 0);
  console.log('new items:', items.length, 'teacher requests:', reqs.length);

  const toks = await db.collection('push_tokens').get();
  const msgs = [], owners = [];
  toks.forEach(d => {
    const t = d.data();
    if (!t.token) return;
    const m = t.role === 'dev' ? buildDevMessage(reqs) : t.role === 'student' ? buildMessage(items, t) : null;
    if (!m) return;
    msgs.push({ token: t.token, data: m, webpush: { headers: { Urgency: 'high', TTL: '86400' } } });
    owners.push(d.id);
  });

  let ok = 0, dead = 0;
  for (let i = 0; i < msgs.length; i += 500) {
    const res = await admin.messaging().sendEach(msgs.slice(i, i + 500));
    for (let j = 0; j < res.responses.length; j++) {
      const r = res.responses[j];
      if (r.success) { ok++; continue; }
      const c = (r.error && r.error.code) || '';
      if (c.includes('registration-token-not-registered') || c.includes('invalid-registration-token') || c.includes('invalid-argument')) {
        dead++; await db.doc('push_tokens/' + owners[i + j]).delete().catch(() => {});
      } else console.log('send error:', c);
    }
  }
  await STATE.set({ at: newest });
  console.log(`sent ${ok}, removed ${dead} dead tokens`);
})().catch(e => { console.error(e); process.exit(1); });
