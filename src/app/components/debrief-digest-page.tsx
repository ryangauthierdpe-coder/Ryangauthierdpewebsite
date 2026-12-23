import { ImageWithFallback } from './figma/ImageWithFallback';
import { FileText, CheckSquare, ClipboardList, Plane, AlertTriangle } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ENDORSEMENTS_AC } from '../official-references';

const privatePilotOralAdditions = [
  {
    title: 'ELT Inspection Requirements',
    text: 'Understand the inspection requirements of § 91.207, including the 12-calendar-month inspection interval, and know where to locate the applicable regulation.',
  },
  {
    title: 'Effective Use of Reference Materials',
    text: 'Develop familiarity with the alphabetical index and table of contents in the FAR/AIM to efficiently locate applicable regulations. Knowing where to find information is just as important as knowing the information itself.',
  },
  {
    title: 'Weather Theory',
    text: 'Understand the differences between high- and low-pressure systems, including atmospheric circulation, rising and sinking air, and how these processes contribute to the associated weather conditions.',
  },
  {
    title: 'Aviation Weather Advisories',
    text: 'Understand the hazards and issuance criteria associated with Sierra, Tango, and Zulu AIRMETs and their graphical equivalents, and know where to locate this information in the FAA Aviation Weather Handbook.',
  },
];

const privatePilotFlightAdditions = [
  {
    title: 'Checklist Utilization',
    text: 'Develop consistent habits of utilizing normal checklists throughout all phases of flight. Checklist usage should be ingrained in everyday flying, not something reserved for a practical test. Consistent checklist usage becomes particularly valuable during periods of increased workload, stress, or distraction.',
  },
  {
    title: 'Fuel Management',
    text: 'Develop a consistent, repeatable procedure for monitoring fuel quantities and managing fuel tank selection in accordance with the aircraft POH. Consider incorporating fuel management into a periodic cruise checklist or utilizing a timer or recurring reminder, as appropriate.',
  },
  {
    title: 'Trim Management',
    text: 'Develop awareness of trim settings and their effect on aircraft handling. Reassess and adjust trim as necessary throughout the various phases of flight to maintain appropriate aircraft control and coordination.',
  },
  {
    title: 'Single-Pilot Resource Management – Breaking the Chain',
    text: "Mistakes are inevitable, regardless of a pilot's experience. What matters is how we respond to them. When a mistake occurs, recognize it, make the necessary corrections, put it behind you, and redirect your attention to the task at hand. In aviation, we often get ourselves into trouble not because of a single mistake, but because we allow a series of mistakes to compound. Developing the ability to recognize and interrupt that progression is an important part of becoming a safe and proficient pilot.",
  },
];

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

export function DebriefDigestPage() {
  const observations = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState('');
  const [jumps, setJumps] = useState<{ id: string; label: string }[]>([]);

  useLayoutEffect(() => {
    if (!observations.current) return;
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const nextJumps: { id: string; label: string }[] = [];
    for (const section of observations.current.querySelectorAll<HTMLElement>('[data-digest-section]')) {
      const topic = section.dataset.digestSection!;
      let sectionMatches = false;
      for (const group of section.querySelectorAll<HTMLElement>('[data-digest-rating]')) {
        const groupRating = group.dataset.digestRating!;
        const ratingMatches = !rating || groupRating === rating || groupRating === 'General';
        let groupMatches = false;
        const headings = group.querySelectorAll<HTMLElement>(groupRating === 'General' ? 'h4' : 'h5');
        for (const heading of headings) {
          const card = heading.parentElement!;
          const label = heading.textContent?.trim() ?? '';
          const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
          const id = `${slug(topic)}-${slug(groupRating)}-${slug(label)}`;
          card.id = id;
          card.classList.add('scroll-mt-20');
          const searchable = `${topic} ${groupRating} ${card.textContent}`.toLowerCase();
          card.hidden = !ratingMatches || !terms.every(term => searchable.includes(term));
          if (!card.hidden) {
            groupMatches = true;
            nextJumps.push({ id, label: `${topic} · ${groupRating} · ${label}` });
          }
        }
        group.hidden = !groupMatches;
        sectionMatches ||= groupMatches;
      }
      section.hidden = !sectionMatches;
    }
    setJumps(nextJumps);
  }, [query, rating]);

  return (
    <div className="bg-slate-100 min-h-screen">
      {/* Header Section */}
      <section className="relative h-[300px] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          <ImageWithFallback
            src="https://images.unsplash.com/photo-1436491865332-7a61a109cc05?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxhdmlhdGlvbiUyMGRlYnJpZWZ8ZW58MXx8fHwxNzM5NDA3NTg1fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral"
            alt="Aviation debrief"
            className="w-full h-full object-cover transition-opacity duration-700"
          />
          <div className="absolute inset-0 bg-slate-900/70"></div>
        </div>
        <div className="relative z-10 text-center text-white px-4">
          <FileText className="w-12 h-12 mx-auto mb-4" />
          <h1 className="text-4xl font-bold">Debrief Digest</h1>
          <p className="text-xl text-gray-200 mt-2">
            Observations and feedback from recent practical tests
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        
        {/* Introduction */}
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-400 rounded-lg p-8 mb-12 shadow-lg">
          <div className="flex items-start gap-4">
            <AlertTriangle className="w-8 h-8 text-blue-600 flex-shrink-0 mt-1" />
            <div>
              <h2 className="text-2xl font-bold mb-3 text-blue-900">Purpose of This Page</h2>
              <p className="text-lg text-blue-800 mb-3">
                Here is a summary of observations and feedback from recent practical tests. This list is updated regularly to highlight trends and recurring areas of focus observed during practical tests.
              </p>
              <p className="text-base text-blue-800 font-semibold">
                These are intended as focused points only; please consult the relevant references to gain a complete understanding of the expectations.
              </p>
            </div>
          </div>
        </div>

        {/* Main Title */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-center text-gray-900">Debrief Digest</h2>
          <p className="text-sm text-center text-gray-600 mt-2">(Updated December 2026)</p>
        </div>

        <div className="mb-8 space-y-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block text-sm font-semibold">Search observations
              <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try weather or landings" className="mt-2 block min-h-11 w-full rounded-lg border border-gray-400 px-3 focus-visible:outline-2 focus-visible:outline-emerald-700" />
            </label>
            <label className="block text-sm font-semibold">Certificate or rating
              <select value={rating} onChange={event => setRating(event.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-gray-400 bg-white px-3 focus-visible:outline-2 focus-visible:outline-emerald-700">
                <option value="">All certificates and ratings</option><option>Private Pilot</option><option>Instrument Rating</option><option>Commercial Pilot</option><option>General</option>
              </select>
            </label>
            <label className="block text-sm font-semibold">Jump to a topic
              <select value="" disabled={!jumps.length} onChange={event => { if (event.target.value) window.location.hash = event.target.value; }} className="mt-2 block min-h-11 w-full rounded-lg border border-gray-400 bg-white px-3 focus-visible:outline-2 focus-visible:outline-emerald-700">
                <option value="">Select a topic</option>{jumps.map(jump => <option value={jump.id} key={jump.id}>{jump.label}</option>)}
              </select>
            </label>
          </div>
          <p role="status" className="text-sm text-gray-700">{jumps.length ? `${jumps.length} topics match. General qualification notes are included with each rating.` : 'No topics match these filters.'}</p>
          <div className="flex flex-wrap gap-x-4 text-sm font-semibold text-emerald-800">
            <Link className="inline-flex min-h-11 items-center underline" to="/preparation">Preparation Guide</Link>
            <Link className="inline-flex min-h-11 items-center underline" to="/faq">FAQ</Link>
            <Link className="inline-flex min-h-11 items-center underline" to="/references">FAA References</Link>
            <Link className="inline-flex min-h-11 items-center underline" to="/schedule">Schedule</Link>
          </div>
        </div>

        <div ref={observations}>
        {/* Section 1: Qualifying the Applicant */}
        <div className="mb-12" data-digest-section="Qualifying">
          <div className="flex items-center mb-6">
            <CheckSquare className="w-8 h-8 text-emerald-600 mr-3" />
            <h3 className="text-2xl font-bold text-emerald-900">1. Qualifying the Applicant</h3>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6 shadow">
            <div className="space-y-8" data-digest-rating="General">
              {/* Endorsements */}
              <div className="border-l-4 border-emerald-500 pl-4">
                <h4 className="text-xl font-bold text-emerald-900 mb-4">Endorsements</h4>
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <span className="text-emerald-600 mr-3 font-bold text-lg">•</span>
                    <span className="text-gray-800">Following the latest <a className="font-bold underline" href={ENDORSEMENTS_AC}>AC 61-65K</a> for required endorsements.</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-emerald-600 mr-3 font-bold text-lg">•</span>
                    <span className="text-gray-800">Ensuring all endorsements are current and properly worded, <strong>IAW the latest AC 61-65</strong>.</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-emerald-600 mr-3 font-bold text-lg">•</span>
                    <span className="text-gray-800">Solo flights that were conducted without the necessary endorsement(s) will not be credited towards the required aeronautical experience.</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-emerald-600 mr-3 font-bold text-lg">•</span>
                    <div className="flex-1">
                      <span className="text-gray-800"><strong>Pre-solo Aeronautical Knowledge</strong> is make/model specific – reissue if initial solo was in a different aircraft.</span>
                      <div className="mt-2 ml-3 pl-3 border-l-2 border-emerald-200 space-y-2 text-sm text-gray-600 leading-relaxed">
                        <p>This continues to be a recurring issue when qualifying applicants for practical tests. The pre-solo aeronautical knowledge and flight training endorsements identified in AC 61-65K, A.4 and A.5 are specific to the make and model of aircraft to be flown.</p>
                        <p>For example, if an applicant initially solos in a CE-172, but later transitions to a PA-28-180 and completes some or all of the remaining solo aeronautical experience in that aircraft, the applicant must receive the required pre-solo training and endorsements applicable to the PA-28-180 before conducting solo flight in that aircraft.</p>
                        <p>I frequently see instructors issue A.7, authorizing an additional 90-day period of solo flight, after an applicant has transitioned to a different make/model aircraft. However, A.7 does not replace the make/model-specific requirements of A.4 and A.5. Those endorsements must also be completed for the aircraft in which the applicant will conduct solo flight.</p>
                        <p>This is more than an endorsement technicality. Solo flight conducted without the required § 61.87 endorsements may not constitute qualifying aeronautical experience toward the certificate sought. As a result, an applicant may arrive for a practical test without meeting the applicable aeronautical experience requirements, even though the required flight time appears in the logbook.</p>
                        <p>Before recommending an applicant for a practical test, review the applicant's solo history and ensure that A.4 and A.5 were properly completed for each make/model aircraft in which qualifying solo aeronautical experience was obtained.</p>
                      </div>
                    </div>
                  </li>
                </ul>
              </div>

              {/* Night Takeoffs and Landings */}
              <div className="border-l-4 border-indigo-500 pl-4">
                <h4 className="text-xl font-bold text-indigo-900 mb-4">Night Takeoffs and Landings</h4>
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <span className="text-indigo-600 mr-3 font-bold text-lg">•</span>
                    <div className="text-gray-800">
                      <strong>Requirement:</strong> 10 TAKEOFFS and 10 LANDINGS to a full stop at night, with each landing involving a flight in the traffic pattern <span className="text-sm">(61.109(a)(2)(ii))</span>.
                    </div>
                  </li>
                  <li className="flex items-start">
                    <span className="text-indigo-600 mr-3 font-bold text-lg">•</span>
                    <span className="text-gray-800">Checking logbooks carefully; watch for flights starting during the day and ending at night (could leave TAKEOFF count short).</span>
                  </li>
                </ul>
              </div>

              {/* Supplemental Type Certificate (STC) */}
              <div className="border-l-4 border-amber-500 pl-4">
                <h4 className="text-xl font-bold text-amber-900 mb-4">Supplemental Type Certificate (STC)</h4>
                <p className="text-gray-800 mb-4">
                  If the aircraft has any STC's, it may affect aircraft operation, performance, or limitations, the AFM/POH must contain the Flight Manual Supplement (FMS).
                </p>
                
                <div className="mb-4">
                  <p className="font-semibold text-gray-800 mb-2">Common issues:</p>
                  <ul className="space-y-2 ml-4">
                    <li className="flex items-start">
                      <span className="text-amber-600 mr-3 font-bold text-lg">•</span>
                      <span className="text-gray-800">Missing AFM supplement</span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-amber-600 mr-3 font-bold text-lg">•</span>
                      <span className="text-gray-800">Old weight & balance not reflecting changes</span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-amber-600 mr-3 font-bold text-lg">•</span>
                      <span className="text-gray-800">Applicants unaware equipment is installed via STC</span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-amber-600 mr-3 font-bold text-lg">•</span>
                      <span className="text-gray-800">Placards missing</span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-amber-600 mr-3 font-bold text-lg">•</span>
                      <span className="text-gray-800">POH supplements stuffed loose instead of incorporated</span>
                    </li>
                  </ul>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded p-4">
                  <p className="text-gray-800 font-bold">
                    If a modification changes how the aircraft is operated, the AFM supplement must be in the POH and the applicant should know it.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Oral/Ground Portion */}
        <div className="mb-12" data-digest-section="Oral and Ground">
          <div className="flex items-center mb-6">
            <ClipboardList className="w-8 h-8 text-blue-600 mr-3" />
            <h3 className="text-2xl font-bold text-blue-900">2. Oral/Ground Portion</h3>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6 shadow">
            <div className="space-y-8">
              {/* Private Pilot Oral Topics */}
              <div data-digest-rating="Private Pilot">
                <h4 className="text-xl font-bold text-emerald-900 mb-4 pb-2 border-b-2 border-emerald-500">Private Pilot</h4>
                <div className="space-y-6 mt-4">
                  {/* Personal Minimums */}
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h5 className="text-lg font-bold text-blue-900 mb-2">Personal Minimums</h5>
                    <p className="text-gray-800">Documenting in writing to support go/no-go decisions.</p>
                    <div className="mt-2 ml-3 pl-3 border-l-2 border-blue-200 space-y-2 text-sm text-gray-600 leading-relaxed">
                      <p><strong>Personal Minimums Are Limits, Not Suggestions</strong> – If you establish a personal minimum of 20 knots, but are willing to fly at 22 knots simply because the conditions "seem okay," then 20 knots was never truly your minimum. Personal minimums are intended to establish objective decision-making boundaries before external pressures or circumstances influence the decision. Conditions may justify making your minimums more conservative, but routinely rationalizing exceeding them defeats their purpose.</p>
                    </div>
                  </div>

                  {/* Inoperative Equipment */}
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h5 className="text-lg font-bold text-blue-900 mb-2">Inoperative Equipment</h5>
                    <p className="text-gray-800 font-bold">Appropriate procedures for operating with inoperative equipment and the requirements of <strong>§ 91.213</strong>.</p>
                    <p className="text-gray-800 font-bold mt-2">Pilot-performed preventive maintenance.</p>
                    <div className="mt-2 ml-3 pl-3 border-l-2 border-blue-200 space-y-2 text-sm text-gray-600 leading-relaxed">
                      <p>Understand the relationship between § 91.213 and Part 43, particularly when inoperative equipment must be removed or deactivated, placarded, and maintenance documented as applicable.</p>
                    </div>
                  </div>

                  {/* Navigation */}
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h5 className="text-lg font-bold text-blue-900 mb-2">Navigation</h5>
                    <p className="text-gray-800">If using ForeFlight, be prepared to explain how times, speeds, headings, and other calculations are determined, supported by the appropriate POH charts.</p>
                  </div>

                  {/* VFR Flight Plans */}
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h5 className="text-lg font-bold text-blue-900 mb-2">VFR Flight Plans</h5>
                    <p className="text-gray-800">Knowing how to file, open, close, and amend.</p>
                    <div className="mt-2 ml-3 pl-3 border-l-2 border-blue-200 space-y-2 text-sm text-gray-600 leading-relaxed">
                      <p><strong>Know How to File, Open, Amend, and Close a VFR Flight Plan</strong> – "I've never actually filed one" continues to be a common response during practical tests. Why not? Filing a VFR flight plan should not be something you experience for the first time while preparing for a checkride. Use them throughout your training. Actually filing, opening, amending, and closing flight plans develops familiarity with the process and, more importantly, helps you understand their purpose and the search-and-rescue benefits they provide.</p>
                      <p>Understand that filing a VFR flight plan does not activate it. The pilot must ensure it is activated for the associated search-and-rescue protection to be initiated, and closed upon completion.</p>
                    </div>
                  </div>

                  {/* Pilot-Controlled Lighting */}
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h5 className="text-lg font-bold text-blue-900 mb-2">Pilot-Controlled Lighting (PCL)</h5>
                    <p className="text-gray-800">Checking chart & Chart Supplement; frequencies may vary.</p>
                    <div className="mt-2 ml-3 pl-3 border-l-2 border-blue-200 space-y-2 text-sm text-gray-600 leading-relaxed">
                      <p>Recognize the *L designation on a sectional chart as indicating lighting limitations exist. Consult the Chart Supplement to determine the applicable limitations and operating procedures.</p>
                    </div>
                  </div>

                  {/* Performance Charts */}
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h5 className="text-lg font-bold text-blue-900 mb-2">Performance Charts</h5>
                    <p className="text-gray-800">Understanding how to properly use the charts in the aircraft POH, (TAS, Fuel Burn, Engine Performance, etc.) to include what assumptions are made (flaps, runway, conditions). <strong>Do not extrapolate beyond provided data.</strong></p>
                  </div>

                  {privatePilotOralAdditions.map(({ title, text }) => (
                    <div key={title} className="border-l-4 border-blue-500 pl-4">
                      <h5 className="text-lg font-bold text-blue-900 mb-2">{title}</h5>
                      <ul className="list-disc pl-5 text-gray-800 marker:text-blue-600">
                        <li>{text}</li>
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* Instrument Rating Oral Topics */}
              <div data-digest-rating="Instrument Rating">
                <h4 className="text-xl font-bold text-violet-900 mb-4 pb-2 border-b-2 border-violet-500">Instrument Rating</h4>
                <div className="space-y-6 mt-4">
                  {/* Alternate Airports */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Alternate Airports</h5>
                    <p className="text-gray-800">Weather required at alternate (when non-standard?), GPS approaches and alternates.</p>
                    <p className="text-gray-800 mt-2">Can you use an airport without an IAP for an alternate?</p>
                  </div>

                  {/* GPS & Navigation Systems */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">GPS & Navigation Systems</h5>
                    <p className="text-gray-800">How to know if GPS is legal for IFR in an airplane?</p>
                    <p className="text-gray-800 mt-2">Can GPS database be updated by pilot?</p>
                    <p className="text-gray-800 mt-2">VOR range below 14,500'</p>
                    <p className="text-gray-800 mt-2"><strong>Marker beacons:</strong> Locations and relevance</p>
                  </div>

                  {/* Approaches */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Approaches</h5>
                    <p className="text-gray-800"><strong>Circling approaches:</strong> Maximum speed for category, protected area, expanded circling area</p>
                    <p className="text-gray-800 mt-2">Knowing when an aircraft is "established" on a course (when the CDI is at half scale)</p>
                    <p className="text-gray-800 mt-2">The symbol for declared distances on approach chart</p>
                    <p className="text-gray-800 mt-2"><strong>VDPs (Visual Descent Points):</strong> Understanding VDPs and when they apply; how to build a VDP if not present on approach chart</p>
                    <p className="text-gray-800 mt-2">Stabilized approach criteria</p>
                  </div>

                  {/* Airport Lighting & Equipment */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Airport Lighting & Equipment</h5>
                    <p className="text-gray-800">Knowing what lights (e.g., centerline, runway edge, "rabbit") will be present for a given runway</p>
                    <p className="text-gray-800 mt-2">Transponder required where?</p>
                  </div>

                  {/* Weather */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Weather</h5>
                    <p className="text-gray-800">Reading freezing level chart, CIP chart, general icing forecasting, what is SLD (Supercooled Large Droplets)</p>
                    <p className="text-gray-800 mt-2">Unable to interpret RVR report on METAR</p>
                  </div>

                  {/* Emergency Procedures */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Emergency Procedures</h5>
                    <p className="text-gray-800">Lost communication procedures</p>
                  </div>
                </div>
              </div>

              {/* Commercial Pilot Oral Topics */}
              <div data-digest-rating="Commercial Pilot">
                <h4 className="text-xl font-bold text-sky-900 mb-4 pb-2 border-b-2 border-sky-500">Commercial Pilot</h4>
                <div className="space-y-6 mt-4">
                  {/* Privileges & Limitations */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">Privileges & Limitations</h5>
                    <p className="text-gray-800"><strong>Holding out:</strong> What constitutes holding out, what a commercial pilot can/cannot do</p>
                  </div>

                  {/* Aircraft Systems */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">Aircraft Systems</h5>
                    <p className="text-gray-800"><strong>Throttle operation:</strong> What does the throttle do?</p>
                    <p className="text-gray-800 mt-2"><strong>Declining oil pressure:</strong> Effect on propeller operation</p>
                  </div>

                  {/* High-Altitude Operations */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">High-Altitude Operations</h5>
                    <p className="text-gray-800"><strong>Oxygen requirements:</strong> FARs for unpressurized flight</p>
                    <p className="text-gray-800 mt-2"><strong>Oxygen requirements:</strong> FARs for pressurized flight</p>
                    <p className="text-gray-800 mt-2"><strong>Oxygen systems:</strong> Continuous flow vs. demand vs. pressure-demand</p>
                    <p className="text-gray-800 mt-2"><strong>Pressurization:</strong> Basics of pressurization systems and associated hazards</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Flight Portion */}
        <div className="mb-12" data-digest-section="Flight">
          <div className="flex items-center mb-6">
            <Plane className="w-8 h-8 text-orange-600 mr-3" />
            <h3 className="text-2xl font-bold text-orange-900">3. Flight Portion</h3>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6 shadow">
            <div className="space-y-8">
              {/* Private Pilot Flight Topics */}
              <div data-digest-rating="Private Pilot">
                <h4 className="text-xl font-bold text-emerald-900 mb-4 pb-2 border-b-2 border-emerald-500">Private Pilot</h4>
                <div className="space-y-6 mt-4">
                  {/* Flight Deck & Pre-Takeoff Briefing */}
                  <div className="border-l-4 border-orange-500 pl-4">
                    <h5 className="text-lg font-bold text-orange-900 mb-3">Flight Deck & Pre-Takeoff Briefing <span className="text-base font-normal">(ACS-required)</span></h5>
                    <p className="text-gray-800 mb-3 font-semibold">The applicant must brief on:</p>
                    <ul className="space-y-2 mb-4">
                      <li className="flex items-start">
                        <span className="text-orange-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800"><strong>PIC Identification</strong> – Who is in command.</span>
                      </li>
                      <li className="flex items-start">
                        <span className="text-orange-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800"><strong>Safety Belts & Harnesses</strong> – Ensure all occupants are restrained.</span>
                      </li>
                      <li className="flex items-start">
                        <span className="text-orange-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800"><strong>Doors</strong> – Confirm secured.</span>
                      </li>
                      <li className="flex items-start">
                        <span className="text-orange-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800"><strong>Sterile Flight Deck</strong> – Minimize distractions during takeoff, landing, and maneuvers.</span>
                      </li>
                      <li className="flex items-start">
                        <span className="text-orange-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800"><strong>Emergency Procedures</strong> – Engine failure, system malfunctions, emergency landing options, checklist use.</span>
                      </li>
                    </ul>

                    <div className="bg-orange-50 border border-orange-200 rounded p-4 mt-4">
                      <p className="text-gray-800 mb-2 font-semibold">Good Practice <span className="text-sm font-normal">(ACS-referenced)</span>:</p>
                      <ul className="space-y-1 text-sm">
                        <li className="flex items-start">
                          <span className="text-orange-500 mr-2">•</span>
                          <span className="text-gray-700">Weather and personal minimums</span>
                        </li>
                        <li className="flex items-start">
                          <span className="text-orange-500 mr-2">•</span>
                          <span className="text-gray-700">Departure/arrival runways, traffic pattern, NOTAMs</span>
                        </li>
                        <li className="flex items-start">
                          <span className="text-orange-500 mr-2">•</span>
                          <span className="text-gray-700">Fuel requirements and performance considerations</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Taxiing & Clearing */}
                  <div className="border-l-4 border-purple-500 pl-4">
                    <h5 className="text-lg font-bold text-purple-900 mb-3">Taxiing & Clearing</h5>
                    <ul className="space-y-2">
                      <li className="flex items-start">
                        <span className="text-purple-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800">Using airport diagram if available</span>
                      </li>
                      <li className="flex items-start">
                        <span className="text-purple-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800">Proper control positioning, brake checks, avoid taxing against brakes</span>
                      </li>
                      <li className="flex items-start">
                        <span className="text-purple-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800">Performing clearing turns before maneuvers</span>
                      </li>
                    </ul>
                  </div>

                  {/* Landings & Pattern Entry */}
                  <div className="border-l-4 border-teal-500 pl-4">
                    <h5 className="text-lg font-bold text-teal-900 mb-3">Landings & Pattern Entry</h5>
                    <ul className="space-y-2 mb-4">
                      <li className="flex items-start">
                        <span className="text-teal-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800">Identifying a specified touchdown point; go around if necessary.</span>
                      </li>
                      <li className="flex items-start">
                        <span className="text-teal-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <span className="font-semibold">Pattern entry <span className="text-sm font-normal">(AC 90-66C / AIM)</span>:</span>
                          <ul className="ml-6 mt-2 space-y-1">
                            <li className="flex items-start">
                              <span className="text-teal-500 mr-2">◦</span>
                              <span><strong>Standard:</strong> 45° to downwind</span>
                            </li>
                            <li className="flex items-start">
                              <span className="text-teal-500 mr-2">◦</span>
                              <span><strong>Alternate:</strong> Midfield crosswind</span>
                            </li>
                          </ul>
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-teal-600 mr-3 font-bold">•</span>
                        <span className="text-gray-800">Maintaining pattern altitude, following proper sequencing, communicating intentions</span>
                      </li>
                      {landingAdditions.map((text) => (
                        <li key={text} className="flex items-start">
                          <span aria-hidden="true" className="text-teal-600 mr-3 font-bold">•</span>
                          <span className="text-gray-800">{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Maneuvers & Flight Skills */}
                  <div className="border-l-4 border-rose-500 pl-4">
                    <h5 className="text-lg font-bold text-rose-900 mb-3">Maneuvers & Flight Skills</h5>
                    <ul className="space-y-3">
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Ground reference maneuvers:</strong> 600–1,000' AGL
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Pilotage & dead reckoning:</strong> Navigating without GPS/ForeFlight; within 3 NM accuracy
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Navigation systems & lost procedures:</strong> Intercepting and tracking courses, identifying NAVAIDs, tracking to station
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Diversion:</strong> Estimating heading, GS, arrival time, fuel; using available resources
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Power-off stalls:</strong> Stabilized descent, maintaining heading/angle of bank ≤20°
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Recovery from unusual attitudes:</strong> Solely by reference to instruments, requires the use of a view-limiting device
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Emergency descent:</strong> 30–45° bank; following checklist; recognizing depressurization, smoke, engine fire
                        </div>
                      </li>
                      <li className="flex items-start">
                        <span className="text-rose-600 mr-3 font-bold">•</span>
                        <div className="text-gray-800">
                          <strong>Emergency approach & landing:</strong> Choosing safe landing area, considering altitude, wind, terrain, obstacles, glide distance
                        </div>
                      </li>
                      {maneuverAdditions.map(({ label, text }) => (
                        <li key={label} className="flex items-start">
                          <span aria-hidden="true" className="text-rose-600 mr-3 font-bold">•</span>
                          <div className="text-gray-800"><strong>{label}:</strong> {text}</div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {privatePilotFlightAdditions.map(({ title, text }) => (
                    <div key={title} className="border-l-4 border-orange-500 pl-4">
                      <h5 className="text-lg font-bold text-orange-900 mb-3">{title}</h5>
                      <ul className="list-disc pl-5 text-gray-800 marker:text-orange-600">
                        <li>{text}</li>
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* Instrument Rating Flight Topics */}
              <div data-digest-rating="Instrument Rating">
                <h4 className="text-xl font-bold text-violet-900 mb-4 pb-2 border-b-2 border-violet-500">Instrument Rating</h4>
                <div className="space-y-6 mt-4">
                  {/* Navigation & Procedures */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Navigation & Procedures</h5>
                    <p className="text-gray-800">Tuning wrong frequency on VOR when trying to intercept</p>
                    <p className="text-gray-800 mt-2">Not activating "vectors to final" appropriately</p>
                    <p className="text-gray-800 mt-2">Having wrong leg active in GPS; not activating missed approach properly via GPS</p>
                  </div>

                  {/* Panel Management */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Panel Management</h5>
                    <p className="text-gray-800"><strong>Partial panel IAPs:</strong> Both glass and/or no vacuum systems</p>
                    <p className="text-gray-800 mt-2">Forgetting that DG and compass "look" backwards; misreading compass when setting DG/flying compass heading</p>
                  </div>

                  {/* Flight Techniques */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Flight Techniques</h5>
                    <p className="text-gray-800">Not using ground track information to control aircraft when hand-flying</p>
                  </div>

                  {/* Communication */}
                  <div className="border-l-4 border-violet-500 pl-4">
                    <h5 className="text-lg font-bold text-violet-900 mb-2">Communication</h5>
                    <p className="text-gray-800">Not monitoring 121.5 on second radio while flying</p>
                  </div>
                </div>
              </div>

              {/* Commercial Pilot Flight Topics */}
              <div data-digest-rating="Commercial Pilot">
                <h4 className="text-xl font-bold text-sky-900 mb-4 pb-2 border-b-2 border-sky-500">Commercial Pilot</h4>
                <div className="space-y-6 mt-4">
                  {/* Emergency Procedures */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">Emergency Procedures</h5>
                    <p className="text-gray-800">Not using POH for non-time critical emergency procedures, relying on memory alone</p>
                    <p className="text-gray-800 mt-2">Conversely, not memorizing time-sensitive procedures (engine failure on takeoff, engine fire during start, etc.)</p>
                    <p className="text-gray-800 mt-2">When to execute emergency descent, executing improperly (e.g., without power at idle)</p>
                  </div>

                  {/* Communication & Navigation */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">Communication & Navigation</h5>
                    <p className="text-gray-800">Listening to ATIS on a VOR frequency</p>
                    <p className="text-gray-800 mt-2"><strong>VOR tracking errors:</strong> Not putting frequency in active (leave in standby), confusing NAV 1 vs NAV 2, not identifying VOR</p>
                  </div>

                  {/* Flight Techniques */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">Flight Techniques</h5>
                    <p className="text-gray-800"><strong>Pitch and power in slow flight:</strong> Understanding proper relationship</p>
                    <p className="text-gray-800 mt-2">Inadequate right rudder in slow flight and stalls</p>
                    <p className="text-gray-800 mt-2">Crosswind correction; landing with crab remaining</p>
                  </div>

                  {/* Instrument Management */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">Instrument Management</h5>
                    <p className="text-gray-800">Forgetting that DG and compass "look" backwards; misreading compass when setting DG/flying compass heading; not resetting DG enough or at all</p>
                  </div>

                  {/* Engine Management */}
                  <div className="border-l-4 border-sky-500 pl-4">
                    <h5 className="text-lg font-bold text-sky-900 mb-2">Engine Management</h5>
                    <p className="text-gray-800"><strong>Leaning procedures:</strong> Proper leaning on the ground and airborne</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        </div>
        {/* Footer Note */}
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-lg p-6 text-center">
          <p className="text-gray-800 font-semibold">
            This page is updated regularly based on observations from recent practical tests.
          </p>
          <p className="text-gray-700 mt-2">
            Always consult the current ACS, FAR/AIM, and relevant Advisory Circulars for complete guidance.
          </p>
        </div>

      </section>
    </div>
  );
}
