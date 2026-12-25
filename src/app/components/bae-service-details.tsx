import type { BaeService } from '../supabase/functions/server/bae-services';
import { appointmentOptions, getService, RT_REQUIREMENTS } from '../supabase/functions/server/scheduling';

export function BaeServiceDetails({ service }: { service: BaeService }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span><strong>Processing Fee:</strong> ${service.fee}</span>
        <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-900">
          {appointmentOptions(service.id)}
        </span>
      </div>
      {getService(service.id)?.remote && <p className="mt-2 text-sm text-gray-700">{RT_REQUIREMENTS}</p>}
    </>
  );
}
