// Keep this catalog in sync with src/app/supabase/functions/server/bae-services.ts.
export interface BaeService {
  id: string;
  name: string;
  fee: number;
  appointment: 'In Person' | 'In Person / Remote Available';
  note?: string;
}

export const BAE_SERVICES: readonly BaeService[] = [
  { id: 'sic', name: 'Second-in-Command (SIC) Type Rating', fee: 250, appointment: 'In Person' },
  {
    id: 'soe',
    name: 'Supervised Operating Experience (SOE) Limitation Removal',
    fee: 250,
    appointment: 'In Person / Remote Available',
    note: 'Remote appointments may be accommodated when the application is processed through IACRA and all applicable FAA requirements for the use of Remote Technology are satisfied.',
  },
  { id: 'remote', name: 'Remote Pilot Certificate (per §§ 107.61 and 107.63)', fee: 150, appointment: 'In Person' },
  { id: 'night', name: 'Night Flight Limitation Removal (per § 61.110)', fee: 150, appointment: 'In Person' },
];

export const getBaeService = (id: string) => BAE_SERVICES.find((service) => service.id === id);
