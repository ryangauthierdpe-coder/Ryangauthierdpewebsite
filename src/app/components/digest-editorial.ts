import { ACS_DIRECTORY, afhChapterUrl, aimSectionUrl, AMENDMENT_91_385, CFR_APPENDIX, CFR_SECTION, CFR_TITLE_14, COMMERCIAL_ACS, COMMERCIAL_ACS_TITLE, ENDORSEMENTS_EDITION, FAA as site, FAA_AIM, HANDBOOK_PDF as handbook, INOPERATIVE_EQUIPMENT_AC, INOPERATIVE_EQUIPMENT_GUIDANCE, INSTRUMENT_ACS, INSTRUMENT_ACS_TITLE, phakChapterUrl, PRIVATE_ACS, PRIVATE_ACS_TITLE, publicationCode, publicationLink, publications } from '../official-references';
import { general, privateAndCommercial, type TopicDetails } from './digest-topics';

type Reference = { label: string; href: string };
type Source = { name: string; href?: string };
export type Notes = { observation: string; why?: string; focus: string; focusPoints?: readonly string[]; focusDetails?: readonly string[]; references: readonly Reference[]; sources: readonly Source[]; background?: readonly Source[] };

const aim = (chapter: number, section: number): Reference => ({ label: `AIM ${chapter}-${section}`, href: aimSectionUrl(chapter, section) });
const aimParagraph = (chapter: number, section: number, paragraph: number): Reference => ({
  label: `AIM ${chapter}-${section}-${paragraph}`, href: `${aimSectionUrl(chapter, section)}#${chapter}-${section}-${paragraph}`,
});
const phak = (chapter: number, slug: string, title: string): Reference => ({ label: `PHAK ch. ${chapter} · ${title}`, href: phakChapterUrl(`${chapter}-${slug}`) });
const afh = (chapter: number, title: string): Reference => ({ label: `${publications.afh.title} ch. ${chapter} · ${title}`, href: afhChapterUrl(chapter) });
const iph = { label: `${publications.iph.title} ch. 4 · Approaches`, href: `${handbook}/instrument_procedures_handbook/${publications.iph.code}_Chapter_4.pdf` };
const enroute = { label: `${publications.iph.title} ch. 3 · En Route`, href: `${handbook}/instrument_procedures_handbook/${publications.iph.code}_Chapter_3.pdf` };
const rule = (section: string): Reference => ({ label: `14 CFR § ${section}`, href: CFR_SECTION(section) });
const regulation = (...sections: string[]) => sections.map(rule);
const privateAcs = { label: PRIVATE_ACS_TITLE, href: PRIVATE_ACS };
const commercialAcs = { label: COMMERCIAL_ACS_TITLE, href: COMMERCIAL_ACS };
const instrumentAcs = { label: INSTRUMENT_ACS_TITLE, href: INSTRUMENT_ACS };
const standards = { label: 'FAA ACS Directory', href: ACS_DIRECTORY };
const endorsements = publicationLink('ac-61-65');
const adm = phak(2, 'aeronautical-decision-making', 'Aeronautical Decision-Making');
const systems = phak(7, 'aircraft-systems', 'Aircraft Systems');
const instruments = phak(8, 'flight-instruments', 'Flight Instruments');
const manuals = phak(9, 'flight-manuals-and-other-documents', 'Flight Manuals and Other Documents');
const balance = phak(10, 'weight-and-balance', 'Weight and Balance');
const performance = phak(11, 'aircraft-performance', 'Aircraft Performance');
const weather = phak(12, 'weather-theory', 'Weather Theory');
const weatherServices = phak(13, 'aviation-weather-services', 'Aviation Weather Services');
const airport = phak(14, 'airport-operations', 'Airport Operations');
const airspace = phak(15, 'airspace', 'Airspace');
const navigation = phak(16, 'navigation', 'Navigation');
const basic = afh(3, 'Basic Flight Maneuvers');
const energy = afh(4, 'Energy Management');
const stalls = afh(5, 'Loss of Control Prevention and Recovery');
const ground = afh(7, 'Ground Reference Maneuvers');
const landing = afh(9, 'Approaches and Landings');
const multiengine = afh(13, 'Transition to Multiengine Airplanes');
const emergency = afh(18, 'Emergency Procedures');
const chart = { label: 'FAA Aeronautical Chart User’s Guide', href: `${site}/air_traffic/flight_info/aeronav/digital_products/aero_guide/` };
const supplement = { label: 'FAA Chart Supplements', href: `${site}/air_traffic/flight_info/aeronav/digital_products/dafd/` };
const aircraftDocs = { label: 'Aircraft POH/AFM, Supplements and Records · FAA Document Guide', href: manuals.href };
const avionicsDocs = { label: 'Installed Avionics Manuals and Applicable AFM Supplements · FAA Document Guide', href: manuals.href };
const examinerArticle = (name: string, date: string, slug: string): Source => ({
  name, href: `https://www.aopa.org/news-and-media/all-news/${date}/flight-training-magazine/${slug}`,
});
const rohlfing = { name: 'Scott Rohlfing' };
const schmelzer = examinerArticle('Bob Schmelzer', '2020/january', 'checkride-errors');
const schmelzerAirworthiness = examinerArticle('Bob Schmelzer', '2018/july', 'checkride-airworthiness');
const schmelzerEmergency = examinerArticle('Bob Schmelzer', '2019/september', 'checkride-simulated-emergency');
const schmelzerStalls = examinerArticle('Bob Schmelzer', '2018/november', 'checkride-stalls');
const hoover = examinerArticle('Natalie Bingham Hoover', '2021/may', 'checkride-roles');
const hooverLogbook = examinerArticle('Natalie Bingham Hoover', '2023/january', 'checkride-101-logbook-entries');
const verville = { name: 'Ed Verville' };
const modine = { name: 'Modine Aviation', href: 'https://www.modineaviation.com/dpe_examiner_advice' };
function notes(observation: string, focus: string, references: Reference[], ...sources: Source[]): Notes {
  return { observation, focus, references, sources };
}

// Keys are the original public topic fragments. The page keeps them even when the title changes.
export const revisions: Record<string, Notes> = {
  'qualifying-general-endorsements': { ...notes(
    'An endorsement can look current yet apply to a different make and model.',
    `Trace the solo history with your instructor: match each flight’s date and aircraft make and model to the training records and authorization in effect on that date. For a transition such as a Cessna 172 to a PA-28-180, check the applicable pre-solo knowledge and flight-training records. ${ENDORSEMENTS_EDITION} distinguishes pre-solo knowledge (A.3), pre-solo flight training (A.4), pre-solo night training when applicable (A.5), and initial and subsequent solo authorizations (A.6 and A.7). The additional 90-day endorsement does not replace the applicable pre-solo endorsements. Check the current guidance and resolve unclear entries before relying on them for eligibility.`,
    [...regulation('61.39', '61.87'), endorsements]),
    why: 'That matters when the solo flights are being used to establish eligibility, not just when deciding whether today’s solo is authorized.' },
  'qualifying-general-night-takeoffs-and-landings': notes(
    'A lesson that begins in daylight and ends after dark can include more qualifying night landings than night takeoffs. A logbook total can hide that difference.',
    'For Private ASEL under § 61.109(a)(2)(ii), verify the ten night takeoffs and ten full-stop night landings, each landing involving a flight in the traffic pattern. Check the individual entries and the applicable definition of night; do not assume night currency and training use the same time window.',
    [...regulation('61.109', '61.57'), { ...rule('1.1'), label: '14 CFR § 1.1 · Definitions' }]),
  'qualifying-general-supplemental-type-certificate-stc': notes(
    'An installed modification can change operating limitations, performance or loading. Missing supplements or placards, a loose supplement of uncertain applicability, or weight-and-balance figures that predate the installation make it hard to establish what applies to the actual airplane.',
    'Identify relevant STCs in the records, then locate the applicable approved supplement, required placards and current equipment and weight-and-balance records. Show what the modification changes and confirm how the aircraft’s approved documents require that information to be carried or incorporated.',
    [...regulation('91.9'), aircraftDocs]),
  'oral-and-ground-private-pilot-personal-minimums': notes(
    'A written limit is useful only if it still guides the decision under pressure. If the relevant wind limit is 20 knots, treating 22 knots as close enough defeats the point of setting it ahead of time.',
    'Write down specific weather, wind and experience-based limits, and explain which wind component or condition each one describes. Name an alternative plan before departure. Make limits more conservative when conditions or proficiency warrant it, rather than moving the line to justify the flight.',
    [adm, privateAcs]),
  'oral-and-ground-private-pilot-inoperative-equipment': {
    observation: 'Applicants frequently recognize the need to deactivate and placard inoperative equipment but may not fully understand who is authorized to accomplish the deactivation. Pulling a circuit breaker and placing an INOP placard on an instrument does not, by itself, establish that the aircraft is eligible for flight.',
    why: 'Determining whether equipment is required for a particular operation is only one component of evaluating aircraft airworthiness. Pilots must also understand the applicable maintenance requirements, documentation, and safety implications of operating with the equipment inoperative.',
    focus: 'Review the complete decision-making process under § 91.213(d), when applicable, including:',
    focusPoints: [
      'Whether the aircraft and operation qualify to operate without an approved Minimum Equipment List (MEL).',
      'Whether the equipment is required by the aircraft’s certification basis, equipment list, applicable regulations, or an airworthiness directive.',
      'Proper removal or deactivation and placarding.',
      'Whether the action constitutes maintenance and who is authorized to perform it.',
      'Applicable aircraft maintenance record requirements.',
      'Determining whether the inoperative equipment constitutes a hazard to the proposed operation.',
    ],
    focusDetails: [
      `Pay particular attention to ${publicationCode(INOPERATIVE_EQUIPMENT_AC)}, Paragraph 4.2.2. This FAA advisory guidance distinguishes deactivation from preventive maintenance and addresses appropriately authorized personnel and maintenance documentation. The advisory circular explains the requirements; the regulations govern.`,
      'Do not assume that possession of a pilot certificate alone authorizes an individual to deactivate an aircraft system for continued operation with inoperative equipment.',
      'Distinguish preflight airworthiness determinations from emergency or abnormal procedures conducted in accordance with the aircraft’s approved procedures during flight.',
      'Effective January 11, 2027, revised § 91.405 addresses evaluation and correction of discrepancies under Part 43 or appropriate deferral under § 91.213. At required inspections, the owner or operator must address eligible items that remain inoperative so they do not adversely affect continued safe operation. The revised rule retains placarding as required by § 43.11; it does not change who may perform maintenance.',
    ],
    references: [
      { ...rule('91.213'), label: '14 CFR § 91.213 — Inoperative instruments and equipment' },
      { ...rule('43.3'), label: '14 CFR § 43.3 — Persons authorized to perform maintenance, preventive maintenance, rebuilding, and alterations' },
      { ...rule('43.7'), label: '14 CFR § 43.7 — Persons authorized to approve aircraft, airframes, aircraft engines, propellers, appliances, or component parts for return to service' },
      { ...rule('43.9'), label: '14 CFR § 43.9 — Content, form, and disposition of maintenance, preventive maintenance, rebuilding, and alteration records' },
      { label: '14 CFR Part 43, Appendix A', href: CFR_APPENDIX('43', 'C', 'A') },
      { ...rule('91.405'), label: '14 CFR § 91.405 — Maintenance required' },
      AMENDMENT_91_385,
      { label: `${publicationCode(INOPERATIVE_EQUIPMENT_AC)}, Paragraphs 4.2.2 and 4.2.3 (FAA Advisory Guidance)`, href: INOPERATIVE_EQUIPMENT_GUIDANCE[1] },
    ],
    sources: [],
  },
  'oral-and-ground-private-pilot-navigation': notes(
    'An electronic flight bag can produce a convincing route and loading result even when the aircraft, wind, fuel or loading inputs are wrong. The result is not a substitute for understanding the calculation.',
    'Walk through one leg: explain how course, wind, and airspeed produce a heading, groundspeed, time, and fuel estimate. Use aircraft data for climb, cruise, and descent where available, and check which flight phases the app assumes or omits. Verify the aircraft’s current empty weight, moment or arm, equipment and loading against its records and POH/AFM. Make an independent reasonableness check before flight. Set up the electronic flight bag on the ground and defer nonessential display changes when they distract from aircraft control or traffic.',
    [...regulation('91.103'), balance, performance, navigation, aircraftDocs], hoover),
  'oral-and-ground-private-pilot-vfr-flight-plans': notes(
    'Filing a VFR flight plan is not the same as activating it. If the plan is never activated, the pilot cannot rely on the associated overdue-flight alerting process.',
    'With your instructor, practice filing, activating, amending and closing an actual VFR flight plan on ordinary training flights. Know who you will contact, what information to update if the flight changes, and how you will confirm closure after landing.',
    [aim(5, 1), privateAcs]),
  'oral-and-ground-private-pilot-pilot-controlled-lighting-pcl': notes(
    'The frequency and operating sequence for lighting are not always the same as at your home airport. Finding out on final can leave little time to verify runway lighting or choose another option.',
    'Use the chart and Chart Supplement before departure. Recognize the *L notation for lighting limitations, then find the correct frequency, activation sequence and any restrictions. Brief a fallback if the expected lighting is unavailable.',
    [chart, supplement, aim(2, 1)]),
  'oral-and-ground-private-pilot-performance-charts': notes(
    'A POH figure is meaningful only within the assumptions behind the chart. An answer computed for a paved, dry runway or a different configuration may not apply to the planned takeoff.',
    'Use the airplane’s charts for speed, fuel burn and takeoff or landing performance. Identify weight, temperature, pressure altitude, runway condition and configuration assumptions. Use interpolation only as supported by the chart; do not extrapolate beyond published data.',
    [...regulation('91.103'), performance, aircraftDocs]),
  'oral-and-ground-instrument-rating-alternate-airports': notes(
    'An alternate that looks acceptable on a direct-route fuel estimate may not be practical after a missed approach, vectors or an approach at the alternate. Standard alternate minimums are not automatically appropriate for every procedure.',
    'Separate the requirement to file an alternate, alternate eligibility and the fuel requirement. Check standard or published nonstandard alternate minimums, GPS equipment and procedure eligibility, and the § 91.169 conditions for an airport without an instrument approach. Estimate fuel for realistic routing and procedures, then distinguish legal reserves from the extra fuel you would actually plan.',
    [...regulation('91.167', '91.169'), aim(1, 1), enroute, iph, aircraftDocs], rohlfing),
  'oral-and-ground-instrument-rating-gps-navigation-systems': notes(
    'A navigator that shows a position is not necessarily approved for the intended IFR operation. Navaid coverage and marker indications also affect what the pilot can use to verify position.',
    'Find the installation approval and applicable supplement; explain the limits for the planned IFR operation and the approved database update and currency practices for that equipment. Read GPS TESTING NOTAMs for the affected area, altitudes and times; brief a usable alternative if GPS or WAAS is unreliable. Check the applicable VOR service volume and altitude band, including how coverage below 14,500 feet depends on the facility and service volume. Explain where marker beacons fit on procedures that still use them.',
    [aimParagraph(1, 1, 18), aimParagraph(5, 1, 3), avionicsDocs, instrumentAcs]),
  'oral-and-ground-instrument-rating-approaches': notes(
    'Rushed setup, an unclear plan for missed approach or circling, and assumptions about what counts as established can lead to an early descent or improvised maneuvering close to terrain.',
    'Brief the clearance, current chart and NOTAMs. Verify the navigation source, active leg, and indications before relying on them. Trace minimum altitudes, step-down fixes and any procedure-turn or hold-in-lieu entry limits. Plan or request a routing that lets you meet any published “at or below” procedure-turn fix altitude or published minimum and maximum hold-in-lieu entry altitudes. Half-scale CDI is not a universal descent rule. When cold-temperature corrections are needed, advise ATC of the intended corrections and amounts for affected segments on initial contact or as soon as possible; no report is needed for the final segment correction. Check applicable minima, required visual references and landing distance; a computed visual descent point does not authorize descent or override restrictions. For circling, review category and speed, protected-area assumptions and restrictions, including expanded-area notation. Rehearse an unstable approach, loss of required visual references, and missed-approach timing and routing, including an early or circling missed approach.',
    [...regulation('91.175'), aimParagraph(5, 4, 9), aimParagraph(5, 5, 4), iph, chart, instrumentAcs], modine, rohlfing),
  'oral-and-ground-instrument-rating-airport-lighting-equipment': notes(
    'Expected runway lights or equipment can be missing, inoperative, or different from what the pilot pictured. That can affect approach planning, visual identification and where the aircraft may legally operate.',
    'Identify centerline and edge lighting and any sequenced flashers from current airport and approach information. Verify NOTAMs, what visual references may be used under § 91.175 and how the transponder requirements apply to the route and airspace.',
    [aim(2, 1), supplement, ...regulation('91.175', '91.215')]),
  'oral-and-ground-instrument-rating-weather': notes(
    'Freezing levels and icing graphics describe different pieces of the risk. Misreading an icing product or a METAR runway visual range group can produce a poor weather or runway decision.',
    'Compare freezing levels, current icing products such as CIP and pilot reports with aircraft limitations. Explain supercooled large droplets and why advertised icing capabilities are not all the same. Decode runway, reported RVR and any variability in a sample METAR; distinguish runway-specific RVR from prevailing visibility.',
    [weather, weatherServices, aircraftDocs, instrumentAcs]),
  'oral-and-ground-instrument-rating-emergency-procedures': notes(
    'Remembering a route or altitude mnemonic does not solve a communications failure by itself. The clearance, weather, location and timing affect what the pilot should do.',
    'Take a sample ATC clearance and work through § 91.185 from the point of failure. Explain the VFR-conditions provision, the assigned, vectored, expected and filed routing priorities as applicable, the governing altitude, and how the clearance limit and any expected-further-clearance time affect the approach.',
    [...regulation('91.185'), aim(6, 4), instrumentAcs], rohlfing),
  'oral-and-ground-commercial-pilot-privileges-limitations': notes(
    'A commercial certificate and authority to conduct a particular operation are separate questions. Holding out or providing an aircraft and pilot can change the analysis.',
    'Compare examples with your instructor: who supplies the aircraft, who has operational control, who is being offered transportation, and whether an operating certificate or an exception applies. Use the facts of the proposed operation rather than treating a commercial certificate as blanket authority.',
    [...regulation('61.133', '119.1'), { label: 'FAA AC 120-12A · Private Carriage Versus Common Carriage of Persons or Property', href: `${site}/regulations_policies/advisory_circulars/index.cfm/go/document.current/documentNumber/120-12` }, commercialAcs]),
  'oral-and-ground-commercial-pilot-aircraft-systems': notes(
    'Knowing the names of controls is different from understanding what a control or indication means in the airplane. The effect of low oil pressure on a propeller is installation-dependent.',
    'Explain what the throttle controls in the test airplane and how that affects the indications you monitor. Trace oil pressure and governor operation from the airplane’s diagrams and explain the likely propeller response to falling pressure without assuming every propeller moves in the same direction.',
    [systems, aircraftDocs, commercialAcs]),
  'oral-and-ground-commercial-pilot-high-altitude-operations': notes(
    'Mixing up cabin altitude and aircraft altitude can obscure oxygen requirements and pressurization hazards. Knowing the name of an oxygen system does not establish its capability.',
    'Compare § 91.211 for pressurized and unpressurized operations. Explain cabin altitude and differential pressure, how the aircraft signals a malfunction, and basic differences among continuous-flow, demand and pressure-demand oxygen equipment.',
    [...regulation('91.211'), systems, phak(17, 'aeromedical-factors', 'Aeromedical Factors'), aircraftDocs]),
  'flight-private-pilot-flight-deck-pre-takeoff-briefing-acs-required': notes(
    'A rushed or generic departure briefing may leave the crew unclear about who is in command, when to interrupt, or what the pilot plans to do after a malfunction.',
    'Agree on PIC responsibilities for the practical test. Brief restraints, doors, a low-distraction flight deck and realistic departure emergencies using the aircraft checklist. Review runway and traffic pattern, weather and personal minimums, NOTAMs, fuel and performance as applicable. Read the ACS briefing task and treat additional scenario items as good practice, not a fixed FAA script.',
    [...regulation('61.47', '91.107'), privateAcs, aircraftDocs]),
  'flight-private-pilot-taxiing-clearing': notes(
    'Rushing the transition from ramp to runway or from normal flight to a maneuver can put traffic awareness behind aircraft handling.',
    'Use the airport diagram when available, identify hold-short points, verify brakes and position controls for the wind. Avoid riding the brakes. Before a maneuver, clear the area with an appropriate scan and clearing turns consistent with the situation.',
    [airport, afh(2, 'Ground Operations'), privateAcs]),
  'flight-private-pilot-landings-pattern-entry': notes(
    'A familiar pattern or touchdown point is not a reason to continue when wind, spacing, altitude or energy makes the approach unsuitable.',
    'Select a runway with wind, runway characteristics, traffic, and ATC instructions in mind. At a non-towered airport, review the recommended 45° downwind entry and suitable alternatives. If you accept pilot-applied visual separation, keep the traffic in sight, account for its wake and tell ATC promptly if you lose sight or cannot maintain separation. ATC will issue instructions to provide another form of separation if radar targets will merge with less than 500 feet vertically; that safeguard does not replace your responsibility while visual separation applies. Plan pattern geometry and spacing with wind in mind, and adjust speed, configuration, and energy early. Discuss when a forward slip is appropriate and check the aircraft’s instructions and limitations; a slip is not a universal fix for excess energy. Use agreed stabilization criteria and go around promptly if the approach is unsuitable rather than trying to salvage a specified touchdown point.',
    [landing, aim(4, 3), aimParagraph(4, 4, 14), aimParagraph(5, 5, 12), { label: 'FAA AC 90-66C · Non-Towered Airport Flight Operations', href: `${site}/regulations_policies/advisory_circulars/index.cfm/go/document.current/documentNumber/90-66` }, privateAcs]),
  'flight-private-pilot-maneuvers-flight-skills': notes(
    'Maneuvers combine accurate aircraft control with clearing, wind awareness and workload management. Fixating on a number can hide a deteriorating trend, and interpreting a tolerance out of context can produce the wrong maneuver.',
    'Practice ground-reference maneuvers in the applicable ACS entry band of 600–1,000 ft AGL, and practice unusual-attitude recovery by reference to instruments with a view-limiting device and an instructor. Use the linked steep-turn and emergency-descent observations to work on those tasks separately. Compare the task standard with the aircraft procedure instead of treating an evaluation tolerance as a universal operating technique.',
    [ground, basic, emergency, privateAcs, aircraftDocs]),
  'flight-instrument-rating-navigation-procedures': notes(
    'A wrong VOR frequency, GPS leg, navigation source or automation mode can take the airplane off the cleared path even when the pilot knows the route.',
    'Verify ident and frequency, active navigation source and leg, annunciations, sequencing and autopilot modes against the clearance. Practice reroutes, holds, failures, vectors to final and missed-approach activation with the installed equipment. Confirm which actions the system performs and what still requires pilot input.',
    [aim(1, 1), aim(5, 4), instrumentAcs, avionicsDocs], modine, rohlfing),
  'flight-instrument-rating-panel-management': notes(
    'A failed display or instrument can leave a different set of usable indications than expected. Compass and directional gyro presentations can also lead to a wrong turn if read the same way.',
    'Identify realistic failures for the installed panel, including glass and systems without vacuum instruments. Practice the appropriate partial-panel approach with an instructor. Compare the magnetic compass and heading display and practice setting or cross-checking heading indications using the airplane’s procedures.',
    [instruments, instrumentAcs, aircraftDocs]),
  'flight-instrument-rating-flight-techniques': notes(
    'A steady heading can still produce a drifting ground track. Looking only at either one misses part of the picture when hand-flying.',
    'Use attitude and heading to fly the aircraft, and cross-check CDI and ground track to see the effect of wind and your correction. Practice making small corrections to regain and hold the intended course without chasing the display.',
    [navigation, instrumentAcs]),
  'flight-instrument-rating-communication': notes(
    'A second radio can help you hear distress calls or a call intended for your aircraft. Monitoring it can also compete with the primary frequency or add workload at the wrong moment.',
    'Know how the installed audio panel selects and monitors receivers. Review when monitoring 121.5 is appropriate or expected, and keep the assigned frequency and aircraft control primary. Do not treat a second receiver as a universal equipment or test requirement.',
    [aim(6, 2), avionicsDocs]),
  'flight-commercial-pilot-emergency-procedures': notes(
    'Using memory for an entire procedure risks missing items. Looking everything up first in a time-critical situation can also delay initial aircraft control.',
    'Learn the aircraft-specific immediate actions for situations such as engine failure on takeoff or an engine fire during start. Use the POH/AFM checklist for follow-up and non-time-critical tasks when conditions permit. Discuss when an emergency descent is appropriate and demonstrate the power, configuration and limits specified for the airplane, rather than assuming one setup fits every case.',
    [emergency, aircraftDocs, commercialAcs]),
  'flight-commercial-pilot-communication-navigation': notes(
    'A valid frequency left in standby, an unverified VOR, or the wrong NAV receiver selected can create a course error that looks like a tracking problem.',
    'Trace an intercept from the chart or clearance through tuning, ident, active receiver and CDI source, then cross-check the resulting course. If ATIS is broadcast on a VOR, practice receiving the voice through the proper audio selection without losing track of the navigation setup.',
    [aim(1, 1), aim(4, 1), navigation, commercialAcs]),
  'flight-commercial-pilot-flight-techniques': notes(
    'In slow flight and during crosswind landings, pitch, power and coordination interact. Excess yaw at low speed or arriving in a crab unsuitable for the aircraft can compromise control.',
    'Practice coordinated pitch, power and rudder changes rather than memorizing a fixed rudder input. Manage drift and align the aircraft using a crosswind technique appropriate to the airplane and conditions. Review the limits of the specific maneuver and discontinue an unstable approach.',
    [energy, stalls, landing, commercialAcs, aircraftDocs]),
  'flight-commercial-pilot-instrument-management': notes(
    'Misreading the magnetic compass or letting an unslaved directional gyro drift can build a heading error into otherwise precise navigation.',
    'Identify whether the aircraft’s heading indication is slaved or requires manual setting. Practice comparing it with the compass in suitable flight conditions, account for compass behavior and check and reset the indication as called for by the equipment.',
    [instruments, aircraftDocs, commercialAcs]),
  'flight-commercial-pilot-engine-management': notes(
    'A leaning procedure suitable for one engine, power setting or phase of flight may not be appropriate for another.',
    'Find the manufacturer’s ground and airborne leaning procedures. Explain what indications you use and when the POH calls for a different mixture setting or technique based on power, altitude or phase of flight.',
    [systems, aircraftDocs, commercialAcs]),
  'oral-and-ground-private-pilot-elt-inspection-requirements': notes(
    'Knowing that the ELT is installed does not tell you whether its inspection or battery action is current.',
    'Locate the applicable inspection entry and explain the 12-calendar-month interval in § 91.207(d). Check the separate battery replacement or recharge criteria and any applicable exceptions rather than assuming the inspection settles both questions.',
    [...regulation('91.207'), aircraftDocs]),
  'oral-and-ground-private-pilot-effective-use-of-reference-materials': notes(
    'A useful reference is one you can find and interpret in context. Searching for a memorized phrase may not answer a slightly different question.',
    'Say when you are uncertain instead of guessing. Practice using both the FAR/AIM table of contents and index to narrow the question. Check the current eCFR or FAA publication, rather than treating a summary, forum post, or outdated copy as authoritative. Distinguish regulatory text from advisory guidance, confirm the revision and applicability to the aircraft and operation, then explain how the source changes your decision. Finding a paragraph is only the first step.',
    [standards, { label: 'Current 14 CFR', href: CFR_TITLE_14 }, { label: 'Current AIM', href: FAA_AIM }]),
  'oral-and-ground-private-pilot-weather-theory': notes(
    'Recognizing high and low pressure symbols does not by itself explain what the pilot can expect along a route. Circulation, rising or sinking air, and moisture help explain changing conditions.',
    'Use a surface chart and sample forecasts to explain circulation and vertical air motion around a high and a low. Relate them to cloud, visibility and precipitation possibilities, then compare your reasoning with observations rather than treating pressure alone as a forecast.',
    [weather, weatherServices]),
  'oral-and-ground-private-pilot-aviation-weather-advisories': notes(
    'A weather advisory label is only useful when the pilot understands the hazard, area, altitude and valid time. Products and presentation can differ by region.',
    'Use the current Aviation Weather Handbook to compare Sierra, Tango and Zulu hazards and criteria with the graphical products you actually use. Identify where a current advisory intersects the route and describe a realistic change to the flight rather than simply reciting the product name.',
    [weatherServices, { label: 'FAA Aviation Weather Handbook', href: `${site}/regulationspolicies/handbooksmanuals/aviation/faa-h-8083-28b-aviation-weather-handbook` }]),
  'flight-private-pilot-checklist-utilization': notes(
    'A checklist used only on checkride day is not a dependable habit when workload, distraction or stress increases.',
    'Use the aircraft’s approved procedures and applicable checklists consistently in ordinary training. Learn which immediate actions the aircraft procedure calls for from memory, then verify and continue with the checklist as conditions permit. Use the written checklist for non-time-critical procedures rather than relying on recall. Practice handling interruptions: pause deliberately, identify the last verified item, and resume or restart as appropriate instead of assuming the check is complete.',
    [afh(2, 'Ground Operations'), emergency, aircraftDocs, privateAcs]),
  'flight-private-pilot-fuel-management': notes(
    'Fuel planning does not end at takeoff. Unexpected burn or missed tank changes can make the original plan unreliable.',
    'Verify fuel quantity by methods appropriate to the aircraft and reconcile independent indications where available. Follow the POH/AFM for selector positions, tank management and any imbalance limitations; do not assume another airplane’s switching routine applies. Track actual burn and usable fuel by tank as appropriate, and discuss how fuel distribution can affect handling. If the trend threatens your planned reserve, reassess early and change the route, fuel stop, or landing plan rather than waiting for the reserve to disappear.',
    [...regulation('91.103'), systems, aircraftDocs]),
  'flight-private-pilot-trim-management': notes(
    'A change in airspeed, configuration or power can leave control forces that mask a trend or add workload if trim is not revisited.',
    'Set and hold the desired attitude with the primary controls, then trim to relieve sustained pressure. Recheck airspeed and coordination after changes in power or configuration. If an unexpected force persists, consider its cause—such as uncoordinated flight, loading or fuel imbalance, or aircraft configuration—before trimming it away. Resolve discrepancies using the aircraft’s guidance instead of carrying an unexplained control force into the next maneuver.',
    [basic, aircraftDocs, privateAcs]),
  'flight-private-pilot-single-pilot-resource-management-breaking-the-chain': notes(
    'A small mistake need not become a series of mistakes. Dwelling on an earlier error can distract from aircraft control and the next decision.',
    'Practice an error recovery with your instructor: acknowledge what happened, maintain control, reassess what matters now, and correct what can safely be corrected. Defer lower-priority work or use available help if workload is building. Confirm the correction and proceed deliberately. One error need not determine the rest of the flight; dwelling on it can pull attention from the next decision.',
    [adm, privateAcs]),
};

type NewEntry = TopicDetails & { id: string; title: string; notes: Notes };
export const additions: readonly NewEntry[] = [
  { id: 'knowledge-test-deficiencies', title: 'Turn Knowledge-Test Deficiencies into Scenarios', theme: 'eligibility-documentation', appliesTo: general, tags: ['AKTR', 'Airman Knowledge Test Report', 'endorsements', 'pilot development'], notes: notes(
    'Broad oral preparation can leave gaps in the subjects identified on the knowledge-test report. A memorized answer may not transfer to a different flight scenario.',
    'Review each deficiency with your instructor and connect it to a realistic decision. Explain the principle, find the governing reference and verify the applicable instructor endorsement before the practical test.',
    [...regulation('61.39'), standards], rohlfing, schmelzer) },
  { id: 'aeronautical-experience-training-records', title: 'Verify Training and Experience in the Logbook', theme: 'eligibility-documentation', appliesTo: general, tags: ['practical test eligibility', 'training records'], notes: notes(
    'A sufficient total time does not show that each prerequisite was met. It may not identify the correct cross-country distance, night experience, training or endorsement for the certificate or rating sought.',
    'Use the recommending instructor’s review to match each requirement to actual ground or flight entries. Check the applicable cross-country definition and distance, training, night experience and endorsements rather than inferring eligibility from totals.',
    [...regulation('61.1', '61.39', '61.51', '61.65', '61.109', '61.129'), endorsements], rohlfing, hooverLogbook) },
  { id: 'maintenance-records-and-airworthiness-directives', title: 'Establish Airworthiness from the Actual Records', theme: 'airworthiness-systems', appliesTo: general, tags: ['AD', 'Airworthiness Directive', 'inspections', 'maintenance logbooks'], related: ['oral-and-ground-private-pilot-elt-inspection-requirements', 'oral-and-ground-private-pilot-inoperative-equipment'], notes: notes(
    'Reciting inspection acronyms does not establish the status of the airplane. A recurring airworthiness directive can also have its own compliance interval.',
    'Locate the applicable inspection entries and determine what is next due. Review AD applicability and compliance with the owner, operator or maintenance provider. Use the rules in effect before January 11, 2027 until that date. Starting January 11, Amendment 91-385 clarifies applicability and inspection program choices. Check certificate and operating limitations rather than assuming an exception to §§ 91.405 and 91.409 means no inspection is due. A special flight permit still requires compliance with its conditions and an inspection sufficient for safe operation on the intended flight. Airworthiness Limitations Section replacement times remain mandatory when applicable; use alternative inspection intervals or procedures only through a qualifying program. For discrepancies, distinguish evaluation and correction under Part 43 from a lawful § 91.213 deferral; a placard alone does not resolve a discrepancy.',
    [...regulation('91.7', '91.401', '91.403', '91.405', '91.409', '91.417'), AMENDMENT_91_385, { label: 'FAA Airworthiness Directives', href: `${site}/regulations_policies/airworthiness_directives` }, aircraftDocs], schmelzerAirworthiness, hoover, modine) },
  { id: 'apply-airspace-to-a-route', title: 'Apply Airspace Rules to a Route', theme: 'knowledge-regulations', appliesTo: general, tags: ['flight planning', 'sectional chart', 'ADS-B', 'transponder'], notes: notes(
    'Naming an airspace class does not tell you whether a proposed route, altitude or equipment configuration works.',
    'Trace a route on a current chart. Identify lateral and vertical boundaries, communication or clearance requirements and applicable equipment rules. The AIM no longer lists Class C areas by state. Use current FAA charts and NOTAMs for operational planning and FAA Order JO 7400.11 for official designations. Change the altitude or route and explain what would change before entering the airspace.',
    [airspace, aimParagraph(3, 2, 4), aim(3, 3), ...regulation('91.131', '91.215', '91.225')], schmelzer, verville) },
  { id: 'pilotage-and-diversion', title: 'Use Pilotage and Make a Workable Diversion', theme: 'flight-planning-navigation', appliesTo: privateAndCommercial, tags: ['risk management', 'dead reckoning', 'lost procedures'], notes: notes(
    'GPS can make it easy to lose track of visual landmarks or nearby alternatives. Distraction during a diversion can make a reasonable plan unsafe to execute.',
    'Practice pilotage and dead reckoning without relying on the tablet. Review the Private ACS pilotage accuracy criterion (including the 3 NM distance, where applicable). For a diversion, maintain control and estimate course, groundspeed, distance, time or ETA and fuel while assessing airport suitability. Practice identifying a VOR and using the radial on a FROM indication to establish position; review course interception, tracking and lost procedures.',
    [navigation, privateAcs, commercialAcs], schmelzer, rohlfing) },
  { id: 'take-responsibility-for-the-flight', title: 'Make the Safety Decision Without Waiting for a Prompt', theme: 'pilot-development', appliesTo: general, tags: ['pilot in command', 'PIC', 'ADM', 'risk management'], notes: notes(
    'The presence of an examiner can make it tempting to wait for a cue. A delay during a developing traffic conflict or an unstable approach can narrow the safer options.',
    'Agree on PIC responsibilities under § 61.47 before flight. Show the judgment expected of the pilot flying: scan, correct, avoid traffic or go around when appropriate. Maintain control and communicate your decision without waiting for the examiner to make it.',
    [...regulation('61.47', '91.3', '91.113'), adm, standards], hoover) },
  { id: 'simulated-engine-failure-landing-area', title: 'Plan an Emergency Landing You Can Actually Reach', theme: 'emergency-operations', appliesTo: general, tags: ['simulated engine failure', 'forced landing', 'glide planning', 'risk management'], notes: notes(
    'Choosing a field is only the first step. Wind, terrain, obstacles, height and runway or field geometry can turn a promising option into an approach that will not work.',
    'With a qualified instructor, practice choosing a reachable landing area using aircraft glide performance, wind, and height available. Evaluate usable length and surface, slope, terrain, and obstacles on the approach and rollout—not just distance to the field. Allow for turns and realistic energy loss, keep reassessing as conditions change, and prioritize aircraft control while using aircraft-specific immediate actions and checklists as appropriate.',
    [emergency, aircraftDocs, privateAcs, commercialAcs], schmelzerEmergency, rohlfing) },
  { id: 'stall-recognition-and-recovery', title: 'Recognize and Recover from a Stall with Coordination', theme: 'flight-technique', appliesTo: privateAndCommercial, tags: ['angle of attack', 'loss of control', 'slow flight'], notes: notes(
    'Premature recovery, uncoordinated inputs or abrupt control movement can miss the point of the demonstration and make recovery less predictable.',
    'Practice recognizing the cues, managing angle of attack and using coordinated aircraft controls with an instructor. In the Private power-off task, review the stabilized descent and specified heading or bank: if assigned a turning stall, the specified bank is not to exceed 20°, with the task’s published tolerance. For power-on stalls, account for configuration, fuel imbalance and trim. Compare the Private and Commercial ACS before assuming when recovery is expected.',
    [stalls, privateAcs, commercialAcs, aircraftDocs], schmelzerStalls) },
  { id: 'commercial-aeronautical-experience', title: 'Document Commercial-Specific Experience Separately', theme: 'eligibility-documentation', appliesTo: ['commercial'], aircraft: ['ASEL', 'AMEL'], tags: ['logbook', 'training records'], related: ['aeronautical-experience-training-records'], notes: notes(
    'Meeting the total-hours threshold or holding an instrument rating does not establish that the logbook documents each commercial aeronautical experience requirement.',
    'Review § 61.129(a) or (b) for the certificate pathway and class sought. Verify the applicable instrument training, day and night cross-country flights, night takeoffs and landings at an airport with an operating control tower, and the appropriate solo or performing-PIC-duties pathway with the recommending instructor.',
    [...regulation('61.51', '61.129'), commercialAcs], rohlfing) },
  { id: 'power-off-180-accuracy-approach', title: 'Power-Off 180° Accuracy Approach and Landing', theme: 'flight-technique', appliesTo: ['commercial'], aircraft: ['ASEL'], tags: ['accuracy landing', 'energy management', 'CA.IV.M'], notes: notes(
    'A pattern that works in familiar conditions can leave the airplane high, low or poorly positioned when the wind or energy state changes.',
    'With your instructor, vary conditions and practice assessing the glide early, changing the pattern appropriately, and aiming for the selected touchdown point within the applicable ACS. Do not trade safe aircraft control for an attempt to make the point.',
    [energy, landing, commercialAcs, aircraftDocs], rohlfing) },
  { id: 'eights-on-pylons-pivotal-altitude', title: 'Connect Groundspeed and Pivotal Altitude on Eights on Pylons', theme: 'flight-technique', appliesTo: ['commercial'], aircraft: ['ASEL'], tags: ['ground reference maneuvers', 'pivotal altitude'], notes: notes(
    'Confusing AGL with MSL or treating pivotal altitude as fixed can lead to a poor setup as groundspeed changes around the pylon.',
    'Explain how groundspeed affects pivotal altitude above the pylon and relate that to terrain and the altimeter indication. Practice anticipating the wind, maintaining awareness of traffic and terrain, and prioritizing safe aircraft control throughout.',
    [ground, commercialAcs], verville) },
  { id: 'multiengine-directional-control-engine-identification', title: 'Maintain Directional Control and Verify Engine Identification', theme: 'emergency-operations', appliesTo: ['private', 'instrument', 'commercial'], aircraft: ['AMEL'], tags: ['OEI', 'one engine inoperative', 'multiengine engine failure'], related: ['vmc-and-critical-engine', 'single-engine-climb-performance', 'single-engine-instrument-approach-workload'], notes: notes(
    'Rushing a memorized procedure can cost directional control or lead to manipulating the wrong engine’s controls.',
    'Work with a qualified multiengine instructor within aircraft limitations. Prioritize aircraft control, accurately identify and verify the affected engine, and use the aircraft-specific procedure before manipulating critical engine controls. Review the ACS tasks for the multiengine class sought.',
    [multiengine, aircraftDocs, privateAcs, instrumentAcs, commercialAcs], verville) },
];

export { site, handbook, aim, afh, rule, privateAcs, instrumentAcs, commercialAcs, standards, airport, navigation, multiengine, emergency, landing, aircraftDocs, avionicsDocs, supplement, iph, enroute, type Reference, type Source, type NewEntry };
