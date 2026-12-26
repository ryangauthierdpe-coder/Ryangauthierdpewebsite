import { COMMERCIAL_ACS, INSTRUMENT_ACS, PRIVATE_ACS, PRIVATE_ACS_TITLE } from '../official-references';
import { guideSections, privatePilotTitle } from './private-pilot-guide-content';
import { PreparationWorkspace, type Guide } from './preparation-workspace';
import { instrumentAcsLabel, instrumentSections, instrumentTitle } from './instrument-guide-content';
import { commercialAcsLabel, commercialSections, commercialTitle } from './commercial-guide-content';

const privatePilot: Guide = { rating: 'private-pilot', short: 'Private Pilot', title: privatePilotTitle, sections: guideSections, acs: PRIVATE_ACS, acsLabel: PRIVATE_ACS_TITLE };
const instrument: Guide = { rating: 'instrument', short: 'Instrument Rating', title: instrumentTitle, sections: instrumentSections, acs: INSTRUMENT_ACS, acsLabel: instrumentAcsLabel };
const commercial: Guide = { rating: 'commercial', short: 'Commercial Pilot', title: commercialTitle, sections: commercialSections, acs: COMMERCIAL_ACS, acsLabel: commercialAcsLabel };

export function PrivatePreparationPage() { return <PreparationWorkspace key="private-pilot" guide={privatePilot} />; }
export function InstrumentPreparationPage() { return <PreparationWorkspace key="instrument" guide={instrument} />; }
export function CommercialPreparationPage() { return <PreparationWorkspace key="commercial" guide={commercial} />; }
