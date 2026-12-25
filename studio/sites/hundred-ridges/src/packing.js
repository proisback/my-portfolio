// Builds the packing list text file for one trek and one month.
// Loaded only when someone presses the download button.
// Every conditional line is driven by the trek's own data (snowMonths, crossings,
// hasPass, night temperatures), so the list cannot name a pass or a river the route lacks.
import { MONTHS_LONG, fmtM, fmtDate, highCamp, walkKm } from './treks.js';

export function packingList({ trek, dep, month, group, name }) {
  const low = trek.nightLow[month];
  const snow = trek.snowMonths.includes(month);
  const monsoon = month === 7 || month === 8 || (month === 9 && trek.maxAlt < 4500);
  const high = trek.maxAlt >= 4200;
  const veryCold = low <= -5;
  const bag = low <= -5 ? 'rated to -10 C comfort' : low <= 0 ? 'rated to -5 C comfort' : 'rated to 0 C comfort';
  const bigDay = trek.hasPass ? 'the pass day' : 'the highest day';
  const longDays = trek.days.length >= 6;
  const L = [];
  const h = (t) => { L.push('', t.toUpperCase(), '-'.repeat(t.length)); };
  const i = (t) => L.push(`[ ] ${t}`);

  L.push('HUNDRED RIDGES: PACKING LIST');
  L.push(`${trek.name}, ${fmtDate(dep)}`);
  L.push(`For ${name}${group > 1 ? ` and ${group - 1} more` : ''}. Meet at ${trek.meet}.`);
  L.push('');
  L.push(`Highest point about ${fmtM(trek.maxAlt)}. Highest camp about ${fmtM(highCamp(trek))}.`);
  L.push(`Nights at the high camp in ${MONTHS_LONG[month - 1]}: about ${low} C.`);
  L.push(`${trek.days.length} days, about ${walkKm(trek)} km on foot. Longest day about ${Math.max(...trek.days.map((d) => d.km))} km.`);
  L.push('Distances and heights are approximate and illustrative. This list is not for navigation.');
  L.push('This list was written for that height and that month. It is a demo file from a fictional business.');

  h('Carry');
  i(`Rucksack, ${longDays ? '50 to 60' : '40 to 50'} litres, with a rain cover. You carry it yourself`);
  i('Two 1 litre bottles. No hydration bladders in freezing weather: the tube freezes');
  i('Water treatment: chlorine drops or a filter bottle. Streams are the only source');
  i('Head torch and spare batteries');
  i('Trekking poles, a pair. Your knees will thank you on the way down');
  i(`Trail snacks for ${trek.days.length} days: nuts, dates, chikki. Lunch is provided, the gaps between are yours`);
  i('Power bank. There is no charging after the road ends');

  h('Wear on the trail');
  i('Trekking boots with ankle support, already worn for at least 30 km');
  i(`${longDays ? 'Four' : 'Three'} pairs of walking socks, one pair kept dry for camp`);
  i('Two quick-dry trekking trousers. No jeans');
  i(`${longDays ? 'Three' : 'Two'} quick-dry full-sleeve tees`);
  i('Fleece or light wool mid layer');
  i(veryCold || high ? 'Down or synthetic jacket, warm to -10 C' : 'Padded jacket, warm to -5 C');
  i('Waterproof shell jacket with a hood');
  if (veryCold || high) i(`Thermal base layer, top and bottom, for camp and the morning of ${bigDay}`);
  if (monsoon) {
    i('Waterproof overtrousers. It is monsoon on the south side');
    i('Poncho that covers you and the rucksack');
  }
  if (trek.crossings) i('Sandals with a heel strap. This route wades at least one cold stream, in every month');

  h('Hands, head, eyes');
  i('Sun cap and a warm cap that covers the ears');
  i('Sunglasses, category 3 or 4, with side cover. Snow blindness is real');
  i(high || veryCold ? 'Liner gloves and waterproof outer gloves' : 'One pair of fleece gloves');
  i('Buff or scarf');
  i('Sunscreen SPF 50 and lip balm with SPF');

  h('Sleep');
  L.push(`We provide the tent, mat and a sleeping bag ${bag}.`);
  i(veryCold ? 'Sleeping bag liner, fleece. Nights will be well below freezing' : 'Sleeping bag liner, cotton or silk');
  i('Dry camp clothes kept in a plastic bag');
  if (veryCold) i('A 1 litre metal bottle to fill with hot water for the bag');

  if (snow) {
    h('Snow');
    L.push(`The upper trail is normally under snow in ${MONTHS_LONG[month - 1]}. We issue microspikes and gaiters at the last camp before it.`);
    i('Boots must be waterproof, not just water-resistant');
    i(`One extra pair of warm socks for ${bigDay}`);
  } else if (trek.hasPass && trek.maxAlt >= 4200) {
    h('Snow');
    L.push(`Snow on the pass varies from year to year in ${MONTHS_LONG[month - 1]}. A leader confirms a week before`);
    L.push('the departure whether microspikes and gaiters will be issued.');
    i('Boots must be waterproof, not just water-resistant');
  }
  if (monsoon) {
    h('Wet weather');
    i('Dry bags or bin liners for everything inside the rucksack');
    if (!trek.crossings) i('Sandals with a heel strap for camp and swollen streams');
    if (trek.start < 2500) i('Salt or repellent for leeches below 2,500 m');
  }

  h('Wash kit and waste');
  i('Toothbrush, small soap, small towel, toilet paper, hand sanitiser');
  i('A rubbish bag. Everything you carry up comes down with you, wrappers included');

  h('Health and papers');
  i('Personal medicines for the whole trek plus three spare days');
  i('Blister plasters, crepe bandage, oral rehydration salts');
  i('Government photo ID, original and two copies');
  L.push('Tell the leader on the call about anything you wrote in the request, and anything you did not.');
  if (high) L.push('Do not start any altitude medicine without talking to your own doctor first.');

  h('What we carry for the group');
  L.push('Tents, kitchen, all meals on the trek, first-aid kits, pulse oximeters,');
  L.push('rope and, on snow, microspikes and gaiters.');

  h('Leave behind');
  L.push('Jeans, cotton hoodies, speakers, single-use plastic bottles.');
  L.push('');
  L.push('Pack it a week early and walk 8 km with the full bag. Then take two things out.');
  L.push('');
  return L.join('\n');
}
