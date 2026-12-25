// Shared by the public site and the booking service. Amounts are in USD.
export const ADMINISTRATIVE_FEES = {
  foreign: 400,
  military: 300,
  'cfi-renewal': 200,
  'ground-instructor': 200,
  sic: 250,
  soe: 250,
  remote: 100,
  night: 200,
} as const;

export interface BaeService {
  id: string;
  name: string;
  fee: number;
}

export const BAE_SERVICES: readonly BaeService[] = [
  { id: 'sic', name: 'Second-in-Command (SIC) Type Rating', fee: ADMINISTRATIVE_FEES.sic },
  {
    id: 'soe',
    name: 'Supervised Operating Experience (SOE) Limitation Removal',
    fee: ADMINISTRATIVE_FEES.soe,
  },
  { id: 'remote', name: 'Remote Pilot Certificate (per §§ 107.61 and 107.63)', fee: ADMINISTRATIVE_FEES.remote },
  { id: 'night', name: 'Night Flight Limitation Removal (per § 61.110)', fee: ADMINISTRATIVE_FEES.night },
];

export const getBaeService = (id: string) => BAE_SERVICES.find((service) => service.id === id);
