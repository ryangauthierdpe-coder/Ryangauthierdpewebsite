import { Link } from 'react-router';
import { getService } from '../supabase/functions/server/scheduling';
import { airplaneClasses, appointmentTypes, certificates, qualifyingRatings, trainingPaths, type Progress } from './preparation-progress';
import { FOREIGN_CHECKLIST, FOREIGN_DOCUMENTS, PRACTICAL_TEST_PAYMENT, USAS_GUIDANCE, USAS_PORTAL } from './preparation-shared';
import { classSought, isAdditional, knowledgeTest } from './private-pilot-applicability';
import { fieldClass, useWorkspace } from './preparation-worksheets';
import { textLink } from './site-ui';

export function pathwaySummary(data: Pick<Progress, 'certificate' | 'airplaneClass' | 'training' | 'appointment'>, certificateLabel: string, showClass: boolean) {
  return [certificateLabel, showClass && airplaneClasses[classSought(data)], trainingPaths[data.training], appointmentTypes[data.appointment]]
    .filter(Boolean).join(' · ');
}

export function pathwayEdition(data: Progress, certificateLabel: string, showClass: boolean) {
  const summary = pathwaySummary(data, certificateLabel, showClass);
  return data.date ? `${summary} · Practical test: ${data.date}` : summary;
}

const qualifyingExplanation = 'Under § 61.63(b)(4), a rating at the same pilot certificate level in airplane, rotorcraft, powered-lift, weight-shift-control aircraft, powered parachute, or airship qualifies for the knowledge test exception.';
export const knowledgeTestMessage: Record<ReturnType<typeof knowledgeTest>, string> = {
  required: 'A knowledge test is required based on the ratings you indicated.',
  exempt: 'An additional knowledge test is not required based on the rating you indicated.',
  verify: 'Verify knowledge test applicability with your instructor. Knowledge test items stay visible until you confirm.',
};
export const UNSURE_TRAINING_GUIDANCE = 'Confirm your training basis with your instructor. Review the § 61.109 experience audit where shown. If relying on approved Part 141 course credit, select Part 141 to review the graduation period and required course records.';

export function ApplicantPathwayControls({ certificateLabel, privatePilot }: { certificateLabel: string; privatePilot: boolean }) {
  const { data, setData } = useWorkspace();
  function set<K extends keyof Progress>(key: K, value: Progress[K]) {
    setData(previous => ({ ...previous, [key]: value }));
  }
  function selector<K extends 'certificate' | 'airplaneClass' | 'training' | 'appointment' | 'qualifyingRating'>(key: K, label: string, options: Record<Progress[K], string>, help?: string) {
    return <label className="block min-w-0 text-sm font-semibold">{label}
      <select className={fieldClass} value={data[key]} onChange={event => set(key, event.target.value as Progress[K])} aria-describedby={help}>
        {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text as string}</option>)}
      </select>
    </label>;
  }
  return <>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {privatePilot ? selector('certificate', 'Certificate or rating sought', certificates)
        : <div className="text-sm font-semibold">Certificate or rating sought<p className="mt-1 min-h-11 rounded-md bg-stone-100 px-3 py-2">{certificateLabel}</p></div>}
      {privatePilot && isAdditional(data) && selector('airplaneClass', 'Airplane class sought', airplaneClasses)}
      {selector('training', 'Training / certification pathway', trainingPaths)}
      {selector('appointment', 'Appointment type', appointmentTypes)}
      <label className="block min-w-0 text-sm font-semibold">Practical test date (optional)
        <input className={fieldClass} type="date" value={data.date} onChange={event => set('date', event.target.value)} />
      </label>
    </div>
    {privatePilot && data.certificate === 'category' && <div className="mt-3 space-y-2 rounded-md border border-stone-300 p-3">
      {selector('qualifyingRating', 'Do you already hold a rating that qualifies for the knowledge test exception?', qualifyingRatings, 'prep-knowledge-basis')}
      <p id="prep-knowledge-basis" className="text-sm">{qualifyingExplanation}</p>
      <p className="text-sm font-medium" role="status">{knowledgeTestMessage[knowledgeTest(data)]}</p>
    </div>}
    {privatePilot && <details className="mt-3 rounded-md border border-stone-300 px-3">
      <summary className="min-h-11 cursor-pointer rounded py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-800">Special Circumstances (optional)</summary>
      <div className="space-y-1 border-t border-stone-200 py-2 text-sm">
        <p>These choices depend on your certification basis and FAA address of record, not citizenship. Do not enter or upload personal documents here.</p>
        {([
          ['foreignLicense', 'My application involves a foreign pilot license or foreign-based FAA pilot certificate.'],
          ['foreignAddress', 'I have a foreign address and no U.S. physical address of record with the FAA.'],
        ] as const).map(([key, label]) => <div key={key}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
            <input type="checkbox" checked={data[key]} onChange={event => set(key, event.target.checked)}
              className="size-5 shrink-0 accent-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" />
            {label}
          </label>
          {data[key] && (key === 'foreignLicense'
            ? <p className="mb-2">{FOREIGN_DOCUMENTS} For administrative issuance under § 61.75, use the <Link className={textLink} to={FOREIGN_CHECKLIST}>Foreign Pilot administrative service checklist</Link> instead of this practical test guide.</p>
            : <p className="mb-2">{USAS_GUIDANCE} <a className={textLink} href={USAS_PORTAL}>FAA USAS portal</a></p>)}
        </div>)}
      </div>
    </details>}
  </>;
}

const feePolicy = '/faq#booking-policies';
const privateFeeService: Record<Progress['certificate'], string> = {
  asel: 'pp-initial-asel', amel: 'pp-initial-amel', class: 'pp-added-class', category: 'pp-added-class',
};
const formatFee = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
const publishedPrice = (id: string) => {
  const amount = getService(id)?.fee;
  return amount === undefined ? 'see fee policy' : formatFee(amount);
};

export function PracticalTestFee({ serviceId, confirmFee, allPathwayServices }: { serviceId?: string; confirmFee?: boolean; allPathwayServices?: readonly (readonly [string, string])[] }) {
  const { data } = useWorkspace();
  const fee = data.appointment === 'initial' && !confirmFee ? getService(serviceId ?? privateFeeService[data.certificate])?.fee : undefined;
  return <div className="space-y-1">
    <p data-print-not-all>{fee !== undefined
      ? <>Practical test fee: <strong>{formatFee(fee)}</strong>. Payable before the test begins.</>
      : <>See the <Link className={textLink} to={feePolicy}>published fee policy</Link> for {data.appointment === 'retest' ? 'retests' : data.appointment === 'continuation' ? 'continuations' : 'your appointment'}.{confirmFee && data.appointment === 'initial' && ' Confirm the applicable fee with Ryan in advance.'}</>}</p>
    <p data-print-all hidden>{allPathwayServices ? <>First attempt: {allPathwayServices.map(([label, id]) => `${label} ${publishedPrice(id)}`).join('; ')}.</> : serviceId ? <>Standard first attempt: {publishedPrice(serviceId)}.</> : <>First attempt: Initial ASEL {publishedPrice(privateFeeService.asel)}; Initial AMEL {publishedPrice(privateFeeService.amel)}; additional category or class {publishedPrice(privateFeeService.class)}.</>} For retests, continuations or other circumstances, see the <Link className={textLink} to={feePolicy}>published fee policy</Link>.</p>
    <p>{PRACTICAL_TEST_PAYMENT}</p>
  </div>;
}
