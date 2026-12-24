import type { ReactNode } from 'react';
import { ENDORSEMENTS_AC } from '../official-references';

export const ratings = ['Private Pilot', 'Instrument Rating', 'Commercial Pilot', 'General'] as const;
export const digestThemes = [
  ['preparation', 'Preparation & Documents'],
  ['knowledge', 'Knowledge & Application'],
  ['planning', 'Flight Planning & Decision-Making'],
  ['flight', 'Flight Technique & Airmanship'],
  ['instrument', 'Instrument Procedures'],
] as const;

type DigestObservation = {
  id: string; // Original topic anchor, retained even if the heading changes.
  title: string;
  theme: (typeof digestThemes)[number][0];
  rating: (typeof ratings)[number];
  added?: string;
  body: ReactNode;
};

const landingAdditions = [
  'Consider prevailing wind conditions, runway characteristics, and applicable traffic or ATC requirements when selecting the most favorable runway.',
  'Plan the traffic pattern to manage altitude and airspeed and establish a suitable approach profile. A forward slip is a tool for managing excess altitude, not a substitute for proper pattern planning. Go around when a safe landing within the applicable standards cannot reasonably be accomplished.',
];

const maneuverAdditions = [
  {
    label: 'VOR navigation',
    text: 'Establish a consistent process for identifying the facility, determining the radial using a FROM indication, and using radial information to establish aircraft position, either on a sectional chart or using appropriate electronic navigation tools.',
  },
  {
    label: 'Steep turns',
    text: 'Maintain a consistent bank angle, coordinated flight, and smooth, deliberate control inputs throughout the maneuver.',
  },
  {
    label: 'Power-on stalls',
    text: 'Maintain coordinated flight throughout stall entry, recognition, and recovery. Be aware of how aircraft configuration, fuel imbalance, and trim settings can influence aircraft handling.',
  },
  {
    label: 'Emergency procedures',
    text: 'Develop familiarity with aircraft-specific emergency procedures, particularly engine fires. Complete immediate-action items when appropriate and utilize the applicable emergency checklist as conditions permit.',
  },
];

export const digestObservations: readonly DigestObservation[] = [
  {
    id: 'qualifying-general-endorsements',
    title: "Endorsements",
    theme: 'preparation', rating: 'General',
    body: (<>
      <ul>
      <li>
      <span>Following the latest <a className="font-bold underline" href={ENDORSEMENTS_AC}>AC 61-65K</a> for required endorsements.</span>
      </li>
      <li>
      <span>Ensuring all endorsements are current and properly worded, <strong>IAW the latest AC 61-65</strong>.</span>
      </li>
      <li>
      <span>Solo flights that were conducted without the necessary endorsement(s) will not be credited towards the required aeronautical experience.</span>
      </li>
      <li>
      <div>
        <span><strong>Pre-solo Aeronautical Knowledge</strong> is make/model specific – reissue if initial solo was in a different aircraft.</span>
        <div>
          <p>This continues to be a recurring issue when qualifying applicants for practical tests. The pre-solo aeronautical knowledge and flight training endorsements identified in AC 61-65K, A.4 and A.5 are specific to the make and model of aircraft to be flown.</p>
          <p>For example, if an applicant initially solos in a CE-172, but later transitions to a PA-28-180 and completes some or all of the remaining solo aeronautical experience in that aircraft, the applicant must receive the required pre-solo training and endorsements applicable to the PA-28-180 before conducting solo flight in that aircraft.</p>
          <p>I frequently see instructors issue A.7, authorizing an additional 90-day period of solo flight, after an applicant has transitioned to a different make/model aircraft. However, A.7 does not replace the make/model-specific requirements of A.4 and A.5. Those endorsements must also be completed for the aircraft in which the applicant will conduct solo flight.</p>
          <p>This is more than an endorsement technicality. Solo flight conducted without the required § 61.87 endorsements may not constitute qualifying aeronautical experience toward the certificate sought. As a result, an applicant may arrive for a practical test without meeting the applicable aeronautical experience requirements, even though the required flight time appears in the logbook.</p>
          <p>Before recommending an applicant for a practical test, review the applicant's solo history and ensure that A.4 and A.5 were properly completed for each make/model aircraft in which qualifying solo aeronautical experience was obtained.</p>
        </div>
      </div>
      </li>
      </ul>
      </>),
  },
  {
    id: 'qualifying-general-night-takeoffs-and-landings',
    title: "Night Takeoffs and Landings",
    theme: 'preparation', rating: 'General',
    body: (<>
      <ul>
      <li>
      <div>
        <strong>Requirement:</strong> 10 TAKEOFFS and 10 LANDINGS to a full stop at night, with each landing involving a flight in the traffic pattern <span>(61.109(a)(2)(ii))</span>.
      </div>
      </li>
      <li>
      <span>Checking logbooks carefully; watch for flights starting during the day and ending at night (could leave TAKEOFF count short).</span>
      </li>
      </ul>
      </>),
  },
  {
    id: 'qualifying-general-supplemental-type-certificate-stc',
    title: "Supplemental Type Certificate (STC)",
    theme: 'preparation', rating: 'General',
    body: (<>
      <p>
      If the aircraft has any STC's, it may affect aircraft operation, performance, or limitations, the AFM/POH must contain the Flight Manual Supplement (FMS).
      </p>
      
      <div>
      <p>What I'm seeing:</p>
      <ul>
      <li>
        <span>Missing AFM supplement</span>
      </li>
      <li>
        <span>Old weight & balance not reflecting changes</span>
      </li>
      <li>
        <span>Applicants unaware equipment is installed via STC</span>
      </li>
      <li>
        <span>Placards missing</span>
      </li>
      <li>
        <span>POH supplements stuffed loose instead of incorporated</span>
      </li>
      </ul>
      </div>
      
      <div>
      <p>
      Takeaway: If a modification changes how the aircraft is operated, the AFM supplement must be in the POH and the applicant should know it.
      </p>
      </div>
      </>),
  },
  {
    id: 'oral-and-ground-private-pilot-personal-minimums',
    title: "Personal minimums and the go/no-go decision",
    theme: 'planning', rating: 'Private Pilot',
    body: (<>
      <p>Documenting in writing to support go/no-go decisions.</p>
      <div>
        <p><strong>Personal Minimums Are Limits, Not Suggestions</strong> – If you establish a personal minimum of 20 knots, but are willing to fly at 22 knots simply because the conditions "seem okay," then 20 knots was never truly your minimum. Personal minimums are intended to establish objective decision-making boundaries before external pressures or circumstances influence the decision. Conditions may justify making your minimums more conservative, but routinely rationalizing exceeding them defeats their purpose.</p>
      </div>
      </>),
  },
  {
    id: 'oral-and-ground-private-pilot-inoperative-equipment',
    title: "Deciding what to do with inoperative equipment",
    theme: 'knowledge', rating: 'Private Pilot',
    body: (<>
      <p>Appropriate procedures for operating with inoperative equipment and the requirements of <strong>§ 91.213</strong>.</p>
      <p>Pilot-performed preventive maintenance.</p>
      <div>
        <p>Understand the relationship between § 91.213 and Part 43, particularly when inoperative equipment must be removed or deactivated, placarded, and maintenance documented as applicable.</p>
      </div>
      </>),
  },
  {
    id: 'oral-and-ground-private-pilot-navigation',
    title: "Explain the numbers behind your route",
    theme: 'planning', rating: 'Private Pilot',
    body: (<>
      <p>If using ForeFlight, be prepared to explain how times, speeds, headings, and other calculations are determined, supported by the appropriate POH charts.</p>
      </>),
  },
  {
    id: 'oral-and-ground-private-pilot-vfr-flight-plans',
    title: "VFR Flight Plans",
    theme: 'planning', rating: 'Private Pilot',
    body: (<>
      <p>Knowing how to file, open, close, and amend.</p>
      <div>
        <p><strong>What I’m seeing:</strong> "I've never actually filed one" continues to be a common response during practical tests. Why not?</p>
        <p><strong>Takeaway:</strong> Filing a VFR flight plan should not be something you experience for the first time while preparing for a checkride. Use them throughout your training. Actually filing, opening, amending, and closing flight plans develops familiarity with the process and, more importantly, helps you understand their purpose and the search-and-rescue benefits they provide.</p>
        <p>Understand that filing a VFR flight plan does not activate it. The pilot must ensure it is activated for the associated search-and-rescue protection to be initiated, and closed upon completion.</p>
      </div>
      </>),
  },
  {
    id: 'oral-and-ground-private-pilot-pilot-controlled-lighting-pcl',
    title: "Pilot-Controlled Lighting (PCL)",
    theme: 'knowledge', rating: 'Private Pilot',
    body: (<>
      <p>Checking chart & Chart Supplement; frequencies may vary.</p>
      <div>
        <p>Recognize the *L designation on a sectional chart as indicating lighting limitations exist. Consult the Chart Supplement to determine the applicable limitations and operating procedures.</p>
      </div>
      </>),
  },
  {
    id: 'oral-and-ground-private-pilot-performance-charts',
    title: "Performance Charts",
    theme: 'planning', rating: 'Private Pilot',
    body: (<>
      <p>Understanding how to properly use the charts in the aircraft POH, (TAS, Fuel Burn, Engine Performance, etc.) to include what assumptions are made (flaps, runway, conditions). <strong>Do not extrapolate beyond provided data.</strong></p>
      </>),
  },
  {
    id: 'oral-and-ground-instrument-rating-alternate-airports',
    title: "Alternate Airports",
    theme: 'planning', rating: 'Instrument Rating',
    body: (<>
      <p>Weather required at alternate (when non-standard?), GPS approaches and alternates.</p>
      <p>Can you use an airport without an IAP for an alternate?</p>
      </>),
  },
  {
    id: 'oral-and-ground-instrument-rating-gps-navigation-systems',
    title: "GPS & Navigation Systems",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p>How to know if GPS is legal for IFR in an airplane?</p>
      <p>Can GPS database be updated by pilot?</p>
      <p>VOR range below 14,500'</p>
      <p><strong>Marker beacons:</strong> Locations and relevance</p>
      </>),
  },
  {
    id: 'oral-and-ground-instrument-rating-approaches',
    title: "Reading and flying the approach",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p><strong>Circling approaches:</strong> Maximum speed for category, protected area, expanded circling area</p>
      <p>Knowing when an aircraft is "established" on a course (when the CDI is at half scale)</p>
      <p>The symbol for declared distances on approach chart</p>
      <p><strong>VDPs (Visual Descent Points):</strong> Understanding VDPs and when they apply; how to build a VDP if not present on approach chart</p>
      <p>Stabilized approach criteria</p>
      </>),
  },
  {
    id: 'oral-and-ground-instrument-rating-airport-lighting-equipment',
    title: "Airport Lighting & Equipment",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p>Knowing what lights (e.g., centerline, runway edge, "rabbit") will be present for a given runway</p>
      <p>Transponder required where?</p>
      </>),
  },
  {
    id: 'oral-and-ground-instrument-rating-weather',
    title: "Icing forecasts and runway visual range",
    theme: 'planning', rating: 'Instrument Rating',
    body: (<>
      <p>Reading freezing level chart, CIP chart, general icing forecasting, what is SLD (Supercooled Large Droplets)</p>
      <p>Unable to interpret RVR report on METAR</p>
      </>),
  },
  {
    id: 'oral-and-ground-instrument-rating-emergency-procedures',
    title: "Lost communications",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p>Lost communication procedures</p>
      </>),
  },
  {
    id: 'oral-and-ground-commercial-pilot-privileges-limitations',
    title: "Holding out and commercial privileges",
    theme: 'knowledge', rating: 'Commercial Pilot',
    body: (<>
      <p><strong>Holding out:</strong> What constitutes holding out, what a commercial pilot can/cannot do</p>
      </>),
  },
  {
    id: 'oral-and-ground-commercial-pilot-aircraft-systems',
    title: "Aircraft Systems",
    theme: 'knowledge', rating: 'Commercial Pilot',
    body: (<>
      <p><strong>Throttle operation:</strong> What does the throttle do?</p>
      <p><strong>Declining oil pressure:</strong> Effect on propeller operation</p>
      </>),
  },
  {
    id: 'oral-and-ground-commercial-pilot-high-altitude-operations',
    title: "High-Altitude Operations",
    theme: 'knowledge', rating: 'Commercial Pilot',
    body: (<>
      <p><strong>Oxygen requirements:</strong> FARs for unpressurized flight</p>
      <p><strong>Oxygen requirements:</strong> FARs for pressurized flight</p>
      <p><strong>Oxygen systems:</strong> Continuous flow vs. demand vs. pressure-demand</p>
      <p><strong>Pressurization:</strong> Basics of pressurization systems and associated hazards</p>
      </>),
  },
  {
    id: 'flight-private-pilot-flight-deck-pre-takeoff-briefing-acs-required',
    title: "Flight Deck & Pre-Takeoff Briefing (ACS-required)",
    theme: 'flight', rating: 'Private Pilot',
    body: (<>
      <p>The applicant must brief on:</p>
      <ul>
        <li>
          <span><strong>PIC Identification</strong> – Who is in command.</span>
        </li>
        <li>
          <span><strong>Safety Belts & Harnesses</strong> – Ensure all occupants are restrained.</span>
        </li>
        <li>
          <span><strong>Doors</strong> – Confirm secured.</span>
        </li>
        <li>
          <span><strong>Sterile Flight Deck</strong> – Minimize distractions during takeoff, landing, and maneuvers.</span>
        </li>
        <li>
          <span><strong>Emergency Procedures</strong> – Engine failure, system malfunctions, emergency landing options, checklist use.</span>
        </li>
      </ul>
      
      <div>
        <p>Good Practice <span>(ACS-referenced)</span>:</p>
        <ul>
          <li>
            <span>Weather and personal minimums</span>
          </li>
          <li>
            <span>Departure/arrival runways, traffic pattern, NOTAMs</span>
          </li>
          <li>
            <span>Fuel requirements and performance considerations</span>
          </li>
        </ul>
      </div>
      </>),
  },
  {
    id: 'flight-private-pilot-taxiing-clearing',
    title: "Taxiing & Clearing",
    theme: 'flight', rating: 'Private Pilot',
    body: (<>
      <ul>
        <li>
          <span>Using airport diagram if available</span>
        </li>
        <li>
          <span>Proper control positioning, brake checks, avoid taxing against brakes</span>
        </li>
        <li>
          <span>Performing clearing turns before maneuvers</span>
        </li>
      </ul>
      </>),
  },
  {
    id: 'flight-private-pilot-landings-pattern-entry',
    title: "Setting up the pattern and landing",
    theme: 'flight', rating: 'Private Pilot',
    body: (<>
      <ul>
        <li>
          <span>Identifying a specified touchdown point; go around if necessary.</span>
        </li>
        <li>
          <div>
            <span>Pattern entry <span>(AC 90-66C / AIM)</span>:</span>
            <ul>
              <li>
                <span><strong>Standard:</strong> 45° to downwind</span>
              </li>
              <li>
                <span><strong>Alternate:</strong> Midfield crosswind</span>
              </li>
            </ul>
          </div>
        </li>
        <li>
          <span>Maintaining pattern altitude, following proper sequencing, communicating intentions</span>
        </li>
        {landingAdditions.map((text) => (
          <li key={text}>
            <span>{text}</span>
          </li>
        ))}
      </ul>
      </>),
  },
  {
    id: 'flight-private-pilot-maneuvers-flight-skills',
    title: "Maneuvers & Flight Skills",
    theme: 'flight', rating: 'Private Pilot',
    body: (<>
      <ul>
        <li>
          <div>
            <strong>Ground reference maneuvers:</strong> 600–1,000' AGL
          </div>
        </li>
        <li>
          <div>
            <strong>Pilotage & dead reckoning:</strong> Navigating without GPS/ForeFlight; within 3 NM accuracy
          </div>
        </li>
        <li>
          <div>
            <strong>Navigation systems & lost procedures:</strong> Intercepting and tracking courses, identifying NAVAIDs, tracking to station
          </div>
        </li>
        <li>
          <div>
            <strong>Diversion:</strong> Estimating heading, GS, arrival time, fuel; using available resources
          </div>
        </li>
        <li>
          <div>
            <strong>Power-off stalls:</strong> Stabilized descent, maintaining heading/angle of bank ≤20°
          </div>
        </li>
        <li>
          <div>
            <strong>Recovery from unusual attitudes:</strong> Solely by reference to instruments, requires the use of a view-limiting device
          </div>
        </li>
        <li>
          <div>
            <strong>Emergency descent:</strong> 30–45° bank; following checklist; recognizing depressurization, smoke, engine fire
          </div>
        </li>
        <li>
          <div>
            <strong>Emergency approach & landing:</strong> Choosing safe landing area, considering altitude, wind, terrain, obstacles, glide distance
          </div>
        </li>
        {maneuverAdditions.map(({ label, text }) => (
          <li key={label}>
            <div><strong>{label}:</strong> {text}</div>
          </li>
        ))}
      </ul>
      </>),
  },
  {
    id: 'flight-instrument-rating-navigation-procedures',
    title: "Managing the active leg and missed approach",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p>Tuning wrong frequency on VOR when trying to intercept</p>
      <p>Not activating "vectors to final" appropriately</p>
      <p>Having wrong leg active in GPS; not activating missed approach properly via GPS</p>
      </>),
  },
  {
    id: 'flight-instrument-rating-panel-management',
    title: "Panel Management",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p><strong>Partial panel IAPs:</strong> Both glass and/or no vacuum systems</p>
      <p>Forgetting that DG and compass "look" backwards; misreading compass when setting DG/flying compass heading</p>
      </>),
  },
  {
    id: 'flight-instrument-rating-flight-techniques',
    title: "Using ground track when hand-flying",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p>Not using ground track information to control aircraft when hand-flying</p>
      </>),
  },
  {
    id: 'flight-instrument-rating-communication',
    title: "Monitoring the second radio",
    theme: 'instrument', rating: 'Instrument Rating',
    body: (<>
      <p>Not monitoring 121.5 on second radio while flying</p>
      </>),
  },
  {
    id: 'flight-commercial-pilot-emergency-procedures',
    title: "Memory items and the emergency checklist",
    theme: 'flight', rating: 'Commercial Pilot',
    body: (<>
      <p>Not using POH for non-time critical emergency procedures, relying on memory alone</p>
      <p>Conversely, not memorizing time-sensitive procedures (engine failure on takeoff, engine fire during start, etc.)</p>
      <p>When to execute emergency descent, executing improperly (e.g., without power at idle)</p>
      </>),
  },
  {
    id: 'flight-commercial-pilot-communication-navigation',
    title: "Communication & Navigation",
    theme: 'flight', rating: 'Commercial Pilot',
    body: (<>
      <p>Listening to ATIS on a VOR frequency</p>
      <p><strong>VOR tracking errors:</strong> Not putting frequency in active (leave in standby), confusing NAV 1 vs NAV 2, not identifying VOR</p>
      </>),
  },
  {
    id: 'flight-commercial-pilot-flight-techniques',
    title: "Slow flight and crosswind correction",
    theme: 'flight', rating: 'Commercial Pilot',
    body: (<>
      <p><strong>Pitch and power in slow flight:</strong> Understanding proper relationship</p>
      <p>Inadequate right rudder in slow flight and stalls</p>
      <p>Crosswind correction; landing with crab remaining</p>
      </>),
  },
  {
    id: 'flight-commercial-pilot-instrument-management',
    title: "Instrument Management",
    theme: 'instrument', rating: 'Commercial Pilot',
    body: (<>
      <p>Forgetting that DG and compass "look" backwards; misreading compass when setting DG/flying compass heading; not resetting DG enough or at all</p>
      </>),
  },
  {
    id: 'flight-commercial-pilot-engine-management',
    title: "Engine Management",
    theme: 'flight', rating: 'Commercial Pilot',
    body: (<>
      <p><strong>Leaning procedures:</strong> Proper leaning on the ground and airborne</p>
      </>),
  },
  {
    id: 'oral-and-ground-private-pilot-elt-inspection-requirements',
    title: "ELT Inspection Requirements",
    theme: 'preparation', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p>{"Understand the inspection requirements of § 91.207, including the 12-calendar-month inspection interval, and know where to locate the applicable regulation."}</p>),
  },
  {
    id: 'oral-and-ground-private-pilot-effective-use-of-reference-materials',
    title: "Effective Use of Reference Materials",
    theme: 'knowledge', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p>{"Develop familiarity with the alphabetical index and table of contents in the FAR/AIM to efficiently locate applicable regulations. Knowing where to find information is just as important as knowing the information itself."}</p>),
  },
  {
    id: 'oral-and-ground-private-pilot-weather-theory',
    title: "Weather Theory",
    theme: 'knowledge', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p>{"Understand the differences between high- and low-pressure systems, including atmospheric circulation, rising and sinking air, and how these processes contribute to the associated weather conditions."}</p>),
  },
  {
    id: 'oral-and-ground-private-pilot-aviation-weather-advisories',
    title: "Aviation Weather Advisories",
    theme: 'planning', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p>{"Understand the hazards and issuance criteria associated with Sierra, Tango, and Zulu AIRMETs and their graphical equivalents, and know where to locate this information in the FAA Aviation Weather Handbook."}</p>),
  },
  {
    id: 'flight-private-pilot-checklist-utilization',
    title: "Checklist Utilization",
    theme: 'flight', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p><strong>Takeaway:</strong> Develop consistent habits of utilizing normal checklists throughout all phases of flight. Checklist usage should be ingrained in everyday flying, not something reserved for a practical test. Consistent checklist usage becomes particularly valuable during periods of increased workload, stress, or distraction.</p>),
  },
  {
    id: 'flight-private-pilot-fuel-management',
    title: "Fuel Management",
    theme: 'planning', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p><strong>Takeaway:</strong> Develop a consistent, repeatable procedure for monitoring fuel quantities and managing fuel tank selection in accordance with the aircraft POH. Consider incorporating fuel management into a periodic cruise checklist or utilizing a timer or recurring reminder, as appropriate.</p>),
  },
  {
    id: 'flight-private-pilot-trim-management',
    title: "Trim Management",
    theme: 'flight', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p>{"Develop awareness of trim settings and their effect on aircraft handling. Reassess and adjust trim as necessary throughout the various phases of flight to maintain appropriate aircraft control and coordination."}</p>),
  },
  {
    id: 'flight-private-pilot-single-pilot-resource-management-breaking-the-chain',
    title: "Single-Pilot Resource Management – Breaking the Chain",
    theme: 'planning', rating: 'Private Pilot', added: '2026-12-23',
    body: (<p>{"Mistakes are inevitable, regardless of a pilot's experience. What matters is how we respond to them. When a mistake occurs, recognize it, make the necessary corrections, put it behind you, and redirect your attention to the task at hand. In aviation, we often get ourselves into trouble not because of a single mistake, but because we allow a series of mistakes to compound. Developing the ability to recognize and interrupt that progression is an important part of becoming a safe and proficient pilot."}</p>),
  },
];
