import type { BaeService } from '../supabase/functions/server/bae-services';

export function BaeServiceDetails({ service }: { service: BaeService }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span><strong>Processing Fee:</strong> ${service.fee}</span>
        <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-900">
          {service.appointment}
        </span>
      </div>
      {service.note && <p className="mt-2 text-sm text-gray-700">{service.note}</p>}
    </>
  );
}
