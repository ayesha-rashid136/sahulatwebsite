export const FLOW = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];
export const AREAS = ['Gulshan-e-Iqbal', 'DHA', 'Clifton', 'North Nazimabad', 'Saddar', 'Bahadurabad'];
export const SERVICES = [
  {name: 'Plumbing', group: 'home', icon: '🔧', price: 1200, ur: 'پلمبنگ', d: 'Leaks, geysers, blocked drains'},
  {name: 'Electrician', group: 'home', icon: '💡', price: 1000, ur: 'الیکٹریشن', d: 'Wiring, fans, UPS and switches'},
  {name: 'AC repair', group: 'home', icon: '❄️', price: 2500, ur: 'اے سی مرمت', d: 'Service, gas refill, installation'},
  {name: 'Cleaning', group: 'home', icon: '🧹', price: 3000, ur: 'صفائی', d: 'Deep clean for flats and houses'},
  {name: 'Painting', group: 'home', icon: '🎨', price: 8000, ur: 'رنگ و روغن', d: 'Rooms, walls and touch-ups'},
  {name: 'Doctor visit', group: 'health', icon: '🩺', price: 1500, ur: 'ڈاکٹر اپائنٹمنٹ', d: 'Clinic or video consultation'},
  {name: 'Lab test at home', group: 'health', icon: '🧪', price: 1800, ur: 'گھر پر لیب ٹیسٹ', d: 'Sample pickup, reports online'},
  {name: 'Nurse care', group: 'health', icon: '💉', price: 2500, ur: 'نرس کیئر', d: 'Injections, dressing, elderly care'},
  {name: 'Physiotherapy', group: 'health', icon: '🦴', price: 2200, ur: 'فزیوتھراپی', d: 'Home sessions with a licensed therapist'},
  {name: 'Tutoring', group: 'learn', icon: '📚', price: 1500, ur: 'ٹیوشن', d: 'Matric, O/A Levels, Quran, English'}];
export const CATS = SERVICES.map(s => s.name);
export const DOCTORS = [
  {name: 'Dr. Ayesha Siddiqui', spec: 'General Physician', fee: 1500, area: 'Clifton', slots: ['10:00', '12:30', '17:00']},
  {name: 'Dr. Farhan Qureshi', spec: 'Child Specialist', fee: 2000, area: 'DHA', slots: ['11:00', '15:30', '18:00']},
  {name: 'Dr. Sana Malik', spec: 'Gynaecologist', fee: 2500, area: 'Gulshan-e-Iqbal', slots: ['09:30', '13:00', '16:30']},
  {name: 'Dr. Imran Baig', spec: 'Dermatologist', fee: 2200, area: 'North Nazimabad', slots: ['12:00', '14:30', '19:00']}];
export const T = {
  en: {services: 'Services', health: 'Health', how: 'How it works', contact: 'Contact', login: 'Log in', signup: 'Sign up', dash: 'My dashboard', logout: 'Log out',
    heroH: 'Ghar ki har zaroorat, ek hi jagah.', heroP: 'Book a plumber, a doctor or a tutor in Karachi. Pay from your Sahulat Wallet and watch your booking move live.',
    pickS: 'Service', pickA: 'Your area', book: 'Book now', servicesH: 'Everything your household needs', healthH: 'See a doctor without the queue',
    healthP: 'Pick a doctor and a slot. Pay from your wallet and get a confirmation.', bookVisit: 'Book appointment', howH: 'From request to done in four steps',
    contactH: 'Talk to us', send: 'Send message', home: 'Home services', hlt: 'Health', learn: 'Learning', from: 'from Rs'},
  ur: {services: 'خدمات', health: 'صحت', how: 'طریقہ کار', contact: 'رابطہ', login: 'لاگ اِن', signup: 'سائن اپ', dash: 'میرا ڈیش بورڈ', logout: 'لاگ آؤٹ',
    heroH: 'گھر کی ہر ضرورت، ایک ہی جگہ۔', heroP: 'کراچی میں پلمبر، ڈاکٹر یا ٹیوٹر بُک کریں۔ سہولت والٹ سے ادائیگی کریں اور بکنگ کی لائیو صورتحال دیکھیں۔',
    pickS: 'خدمت', pickA: 'آپ کا علاقہ', book: 'ابھی بُک کریں', servicesH: 'گھر کی ہر ضرورت کی خدمات', healthH: 'قطار کے بغیر ڈاکٹر سے ملیں',
    healthP: 'ڈاکٹر اور وقت چنیں، والٹ سے ادائیگی کریں اور تصدیق پائیں۔', bookVisit: 'اپائنٹمنٹ بُک کریں', howH: 'درخواست سے کام مکمل ہونے تک چار قدم',
    contactH: 'ہم سے بات کریں', send: 'پیغام بھیجیں', home: 'گھریلو خدمات', hlt: 'صحت', learn: 'تعلیم', from: 'شروع Rs'}};
export function Stepper({status}) {
  if (status === 'Cancelled') return <span className="tag bad">Cancelled</span>;
  const i = FLOW.indexOf(status);
  return <div><div className="steps">{FLOW.map((s, k) => <span key={s} style={{display: 'contents'}}>
    <span className={'dot ' + (k <= i ? 'on ' : '') + (k === i ? 'now' : '')}>{k < i ? '✓' : ''}</span>
    {k < FLOW.length - 1 && <span className={'bar ' + (k < i ? 'on' : '')}/>}</span>)}</div><small><b>{status}</b></small></div>;
}
