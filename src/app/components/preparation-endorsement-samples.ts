import type { Block } from './preparation-guide-model';
import { publications } from '../official-references';

// FAA AC 61-65K, Appendix A. Sample text reproduced as published.
export const endorsementPdf = publications['ac-61-65'].pdf;

const samples = {
  'A.1': ['Prerequisites for Practical Test', '§ 61.39(a)(6)(i) and (ii)',
    'I certify that [First name, MI, Last name] has received and logged training time within 2 calendar months preceding the month of application in preparation for the practical test and they are prepared for the required practical test for the issuance of [applicable] certificate.'],
  'A.2': ['Review of Deficiencies Identified on Airman Knowledge Test', '§ 61.39(a)(6)(iii)',
    'I certify that [First name, MI, Last name] has demonstrated satisfactory knowledge of the subject areas in which they were deficient on the [applicable] airman knowledge test.'],
  'A.3': ['Pre-solo aeronautical knowledge', '§ 61.87(b)',
    'I certify that [First name, MI, Last name] has satisfactorily completed the pre-solo knowledge test of 14 CFR § 61.87(b) for the [make and model (M/M)] aircraft.'],
  'A.4': ['Pre-Solo Flight Training', '§ 61.87(c)(1) and (2)',
    'I certify that [First name, MI, Last name] has received and logged pre-solo flight training for the maneuvers and procedures that are appropriate to the [M/M] aircraft. I have determined they have demonstrated satisfactory proficiency and safety on the maneuvers and procedures required by 14 CFR § 61.87 in this or similar make and model of aircraft to be flown.'],
  'A.5': ['Pre-solo flight training at night', '§ 61.87(o)',
    'I certify that [First name, MI, Last name] has received flight training at night on night flying procedures that include takeoffs, approaches, landings, and go-arounds at night at the [airport name] airport where the solo flight will be conducted; navigation training at night in the vicinity of the [airport name] airport where the solo flight will be conducted. This endorsement expires 90 calendar days from the date the flight training at night was received.'],
  'A.6': ['Solo flight (first 90-calendar-day period)', '§ 61.87(n)',
    'I certify that [First name, MI, Last name] has received the required training to qualify for solo flying. I have determined they meet the applicable requirements of 14 CFR § 61.87(n) and are proficient to make solo flights in [M/M].'],
  'A.7': ['Solo flight (each additional 90-calendar-day period)', '§ 61.87(p)',
    'I certify that [First name, MI, Last name] has received the required training to qualify for solo flying. I have determined that they meet the applicable requirements of 14 CFR § 61.87(p) and are proficient to make solo flights in [M/M].'],
  'A.8': ['Solo Takeoffs and Landings at Another Airport Within 25 Nautical Miles (NM)', '§ 61.93(b)(1)',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.93(b)(1). I have determined that they are proficient to practice solo takeoffs and landings at [airport name]. The takeoffs and landings at [airport name] are subject to the following conditions: [List any applicable conditions or limitations.]'],
  'A.9': ['Solo cross-country flight', '§ 61.93(c)(1) and (2)',
    'I certify that [First name, MI, Last name] has received the required solo cross-country training. I find they have met the applicable requirements of 14 CFR § 61.93 and are proficient to make solo cross-country flights in a [M/M] aircraft, [aircraft category].'],
  'A.10': ['Solo Cross-Country Flight', '§ 61.93(c)(3)',
    'I have reviewed the cross-country planning of [First name, MI, Last name]. I find the planning and preparation to be correct to make the solo flight from [origination airport] to [origination airport] via [route of flight] with landings at [names of the airports] in a [M/M] aircraft on [date]. [List any applicable conditions or limitations.]'],
  'A.11': ['Repeated Solo Cross-Country Flights Not More Than 50 NM from the Point of Departure', '§ 61.93(b)(2)',
    'I certify that [First name, MI, Last name] has received the required training in both directions between and at both [airport names]. I have determined that they are proficient of 14 CFR § 61.93(b)(2) to conduct repeated solo cross-country flights over that route, subject to the following conditions: [List any applicable conditions or limitations.]'],
  'A.12': ['Solo flight in Class B airspace', '§ 61.95(a)',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.95(a). I have determined they are proficient to conduct solo flights in [name of Class B] airspace. [List any applicable conditions or limitations.]'],
  'A.13': ['Solo Flight to, from, or at an Airport Located in Class B Airspace', '§§ 61.95(b) and 91.131(b)(1)',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.95(b)(1). I have determined that they are proficient to conduct solo flight operations at [name of airport]. [List any applicable conditions or limitations.]'],
  'A.36': ['Aeronautical Knowledge Test', '§§ 61.35(a)(1), 61.103(d), and 61.105',
    'I certify that [First name, MI, Last name] has received the required training in accordance with 14 CFR § 61.105. I have determined they are prepared for the [name of] knowledge test.'],
  'A.37': ['Flight Proficiency/Practical Test', '§§ 61.103(f), 61.107(b), and 61.109',
    'I certify that [First name, MI, Last name] has received the required training in accordance with 14 CFR §§ 61.107 and 61.109. I have determined they are prepared for the [name of] practical test.'],
  'A.38': ['Aeronautical Knowledge Test', '§§ 61.35(a)(1), 61.123(c), and 61.125',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.125. I have determined that they are prepared for the [name of] knowledge test.'],
  'A.39': ['Flight Proficiency/Practical Test', '§§ 61.123(e), 61.127, and 61.129',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR §§ 61.127 and 61.129. I have determined that they are prepared for the [name of] practical test.'],
  'A.42': ['Aeronautical Knowledge Test', '§§ 61.35(a)(1) and 61.65(a) and (b)',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.65(b). I have determined that they are prepared for the Instrument–[airplane, helicopter, or powered-lift] knowledge test.'],
  'A.43': ['Flight Proficiency/Practical Test', '§ 61.65(a)(6)',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.65(c) and (d). I have determined they are prepared for the Instrument–[airplane, helicopter, or powered-lift] practical test.'],
  'A.44': ['Prerequisites for Instrument Practical Tests', '§ 61.39(a)',
    'I certify that [First name, MI, Last name] has received and logged the required flight time/training of 14 CFR § 61.39(a) in preparation for the practical test within 2 calendar months preceding the date of the test and has satisfactory knowledge of the subject areas in which they were shown to be deficient by the FAA Airman Knowledge Test Report. I have determined they are prepared for the Instrument–[airplane, helicopter, or powered-lift] practical test.'],
  'A.72': ['To Act as PIC in a Complex Airplane', '§ 61.31(e)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(e) in a [M/M] complex airplane. I have determined that they are proficient in the operation and systems of a complex airplane.'],
  'A.73': ['To Act as PIC in a High-Performance Airplane', '§ 61.31(f)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(f) in a [M/M] high-performance airplane. I have determined that they are proficient in the operation and systems of a high-performance airplane.'],
  'A.74': ['To Act as PIC in a Pressurized Aircraft Capable of High-Altitude Operations', '§ 61.31(g)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(g) in a [M/M] pressurized aircraft. I have determined that they are proficient in the operation and systems of a pressurized aircraft.'],
  'A.75': ['To Act as PIC in a Tailwheel Airplane', '§ 61.31(i)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(i) in a [M/M] of tailwheel airplane. I have determined that they are proficient in the operation of a tailwheel airplane.'],
  'A.76': ['To Act as PIC of an Aircraft in Solo Operations When the Pilot Does Not Hold an Appropriate Category/Class Rating', '§ 61.31(d)(2)',
    'I certify that [First name, MI, Last name] has received the training as required by 14 CFR § 61.31(d)(2) to serve as a pilot in command in a [specific category and class] of aircraft. I have determined that they are prepared to solo that [M/M] aircraft. Limitations: [optional].'],
  'A.77': ['Retesting After Failure of a Knowledge or Practical Test', '§ 61.49',
    'I certify that [First name, MI, Last name] has received the additional [flight and/or ground, as appropriate] training as required by 14 CFR § 61.49. I have determined that they are proficient to pass the [name of] knowledge/practical test.'],
  'A.78': ['Additional Aircraft Category or Class Rating (Other Than ATP)', '§ 61.63(b) or (c)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training for an additional [aircraft category/class rating]. I have determined that they are prepared for the [name of] practical test for the addition of a [name of specific aircraft category/class/type] type rating.'],
} as const;

export function faaEndorsementHeading(id: string) {
  return Object.prototype.hasOwnProperty.call(samples, id) ? samples[id as keyof typeof samples][0] : undefined;
}

function sample(id: keyof typeof samples, extra: Block[]): Block {
  const [purpose, citation, quotation] = samples[id];
  return { kind: 'supplement', title: purpose, endorsement: { id, purpose, citation }, blocks: [{ kind: 'text', text: `“${quotation}”` }, ...extra] };
}

export function endorsementSample(id: keyof typeof samples, ...extra: Block[]): Block {
  return sample(id, extra);
}

export const aircraftEndorsementSamples: Block[] = [{
  kind: 'supplement', title: 'Aircraft-Specific and Operating Endorsement Examples (if applicable)',
  blocks: (['A.72', 'A.73', 'A.74', 'A.75', 'A.76'] as const).map(id => sample(id, [])),
}];
