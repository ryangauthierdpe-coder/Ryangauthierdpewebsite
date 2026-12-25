import { PageHeading, readingWidth, ResourceLinks, textLink } from './site-ui';
import { ExternalLink, AlertCircle } from 'lucide-react';
import { Link } from 'react-router';
import { referenceCategories, referenceCategory } from '../applicant-links';
import { ACS_DIRECTORY, COMMERCIAL_ACS, COMMERCIAL_ACS_TITLE, ENDORSEMENTS_AC, FAA_DESIGNEE_LOCATOR, FAA_HANDBOOKS, IACRA, INSTRUMENT_ACS, INSTRUMENT_ACS_TITLE, PART_61, PRIVATE_ACS, PRIVATE_ACS_TITLE } from '../official-references';

export function ReferencesPage() {
  return (
    <div className="bg-[#faf9f5] min-h-screen">
      <PageHeading eyebrow="Applicant Resources" title="FAA References" description="Official standards, handbooks, regulations, and tools for practical test preparation." />
      <div className={`${readingWidth} py-7 sm:py-10`}>
        <nav aria-label="Reference Library categories" className="mb-4 flex flex-wrap gap-x-5">
          <Link className={textLink} to={referenceCategory('tools')}>FAA Tools & IACRA</Link>
          <Link className={textLink} to={referenceCategory('standards')}>Standards & Regulations</Link>
          <Link className={textLink} to={referenceCategory('weather')}>Weather Resources</Link>
          <Link className={textLink} to={referenceCategory('navigation')}>Charts & Navigation</Link>
          <Link className={textLink} to={referenceCategory('additional')}>Additional Resources</Link>
        </nav>
        <div className="space-y-6 [&_a]:min-h-11 [&_a]:gap-2 [&_a]:text-emerald-800 [&_a]:underline [&_a]:underline-offset-4 [&_a_svg]:shrink-0 [&_h2]:font-display [&_h2]:text-slate-950 [&_section]:border-t [&_section]:border-stone-200 [&_section]:pt-5">
          {/* FAA Resources */}
          <section id={referenceCategories.tools} className="scroll-mt-24">
            <h2 className="text-2xl font-semibold mb-4 text-emerald-700">FAA Resources</h2>
            <ul className="space-y-3">
              <li>
                <a
                  href={FAA_HANDBOOKS}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  FAA Handbooks & Manuals
                </a>
              </li>
              <li>
                <a
                  href={ACS_DIRECTORY}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Airman Certification Standards (ACS)
                </a>
              </li>
              <li>
                <a
                  href="https://www.faa.gov/regulations_policies/faa_regulations"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Federal Aviation Regulations (FARs)
                </a>
              </li>
              <li>
                <a
                  href={IACRA}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  IACRA (Integrated Airman Certification and Rating Application)
                </a>
              </li>
            </ul>
          </section>

          {/* Required Documents */}
          <section id={referenceCategories.standards} className="scroll-mt-24">
            <h2 className="text-2xl font-semibold mb-4 text-emerald-700">Certification Standards and Regulations</h2>
            <p className="text-gray-700 mb-4">
              Review the following documents before your checkride:
            </p>
            <ul className="space-y-3">
              <li><a className={textLink} href={PART_61} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />14 CFR Part 61 — Certification</a></li>
              <li>
                <a
                  href={PRIVATE_ACS}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  {PRIVATE_ACS_TITLE}
                </a>
              </li>
              <li>
                <a
                  href={INSTRUMENT_ACS}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  {INSTRUMENT_ACS_TITLE}
                </a>
              </li>
              <li>
                <a
                  href={COMMERCIAL_ACS}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  {COMMERCIAL_ACS_TITLE}
                </a>
              </li>
              <li>
                <a
                  href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Pilot's Handbook of Aeronautical Knowledge (PHAK)
                </a>
              </li>
              <li>
                <a
                  href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Airplane Flying Handbook (AFH)
                </a>
              </li>
              <li>
                <a
                  href={FAA_HANDBOOKS}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Instrument Flying Handbook (FAA Aviation Handbook Directory)
                </a>
              </li>
              <li>
                <a
                  href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/instrument_procedures_handbook"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Instrument Procedures Handbook (IPH)
                </a>
              </li>
              <li>
                <a
                  href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Airplane Flying Handbook - Current Multiengine Chapters
                </a>
              </li>
              <li>
                <a
                  href={ENDORSEMENTS_AC}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  AC 61-65K — Certification: Pilots and Flight and Ground Instructors
                </a>
              </li>
            </ul>
          </section>

          {/* Weather Resources */}
          <section id={referenceCategories.weather} className="scroll-mt-24">
            <h2 className="text-2xl font-semibold mb-4 text-emerald-700">Weather Resources</h2>
            <ul className="space-y-3">
              <li>
                <a
                  href="https://www.aviationweather.gov"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Aviation Weather Center
                </a>
              </li>
              <li>
                <a
                  href="https://www.weather.gov"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  National Weather Service
                </a>
              </li>
              <li>
                <a
                  href="https://www.1800wxbrief.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  1800WXBrief (FlightService)
                </a>
              </li>
            </ul>
          </section>

          {/* Charts & Navigation */}
          <section id={referenceCategories.navigation} className="scroll-mt-24">
            <h2 className="text-2xl font-semibold mb-4 text-emerald-700">Charts & Navigation</h2>
            <ul className="space-y-3">
              <li>
                <a
                  href="https://skyvector.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  SkyVector - Flight Planning & Aeronautical Charts
                </a>
              </li>
              <li>
                <a
                  href="https://www.faa.gov/air_traffic/flight_info/aeronav"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  FAA Aeronautical Charts
                </a>
              </li>
              <li>
                <a
                  href="https://notams.aim.faa.gov/notamSearch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  NOTAM Search
                </a>
              </li>
            </ul>
          </section>

          {/* Additional Resources */}
          <section id={referenceCategories.additional} className="scroll-mt-24">
            <h2 className="text-2xl font-semibold mb-4 text-emerald-700">Additional Resources</h2>
            <ul className="space-y-3">
              <li>
                <a
                  href="https://www.aopa.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Aircraft Owners and Pilots Association (AOPA)
                </a>
              </li>
              <li>
                <a
                  href="https://www.faa.gov/training_testing/testing/test_standards"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Practical Test Standards & ACS Documents
                </a>
              </li>
              <li>
                <a
                  href={FAA_DESIGNEE_LOCATOR}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-emerald-600 hover:text-emerald-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  FAA Designee Locator
                </a>
              </li>
            </ul>
          </section>

          {/* Important Note */}
          <div className="bg-yellow-50 border-l-4 border-yellow-500 p-6">
            <div className="flex items-start">
              <AlertCircle className="w-6 h-6 text-yellow-600 mr-3 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-yellow-900 mb-2">Important Note</h3>
                <p className="text-yellow-800">
                  This list provides general references for pilot certification. Always ensure you're 
                  using the most current versions of all documents and publications. Check with your 
                  flight instructor for specific study materials and requirements for your checkride.
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-6"><ResourceLinks /></div>
      </div>
    </div>
  );
}
