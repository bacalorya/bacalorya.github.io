// منطق اختيار الإشعار المناسب لكل طالب (بدون Firebase عشان نقدر نختبره)
const SUBJECTS = {
  ar:'عربي', en:'إنجليزي', hi:'تاريخ', pr:'برمجة وAI', ch:'كيمياء', ph:'فيزياء', ma:'رياضيات',
  ps:'علم نفس', fr:'لغة أجنبية ثانية', sc:'علوم متكاملة', fp:'فلسفة ومنطق', ac:'محاسبة', bm:'إدارة أعمال'
};
const URLS = { v: '/#videos', s: '/#summaries', q: '/#quiz' };

function matches(item, tok) {
  if (tok.grade && (item.grade || '2') !== tok.grade) return false;
  if (item.subject && Array.isArray(tok.subs) && tok.subs.length && !tok.subs.includes(item.subject)) return false;
  return true;
}

function buildMessage(items, tok) {
  const mine = items.filter(i => matches(i, tok));
  if (!mine.length) return null;
  const top = mine.reduce((a, b) => (b.at > a.at ? b : a));
  const sn = SUBJECTS[top.subject] || '';
  const label = top.kind === 'v' ? 'فيديو جديد' : top.kind === 's' ? 'ملخص جديد' : 'أسئلة جديدة';
  const title = label + (sn ? ' في ' + sn : '');
  const body = mine.length > 1 ? 'وصلك ' + mine.length + ' جديد على المنصة'
    : top.kind === 'q' ? 'اتضافت أسئلة اختبار جديدة' : (top.title || '');
  return { title, body, url: URLS[top.kind] || '/', tag: 'bk-new-' + top.id };
}

// إشعار للمطوّر لما مدرس يعمل حساب جديد ومحتاج موافقة
function buildDevMessage(reqs) {
  if (!reqs.length) return null;
  const top = reqs.reduce((a, b) => (b.at > a.at ? b : a));
  return {
    title: reqs.length > 1 ? reqs.length + ' حسابات مستنية موافقتك' : 'حساب مدرس جديد مستني موافقتك',
    body: reqs.length > 1 ? 'افتح لوحة المطور ← طلبات المدرسين' : (top.name || 'مدرس جديد'),
    url: '/#devpanel', tag: 'bk-req-' + top.id
  };
}

module.exports = { matches, buildMessage, buildDevMessage };
