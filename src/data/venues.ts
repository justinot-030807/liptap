import type { VenueDef } from '@/types/game';

/** Venue ladder: barangay court → underground bar → club → tent → dome → coliseum. */
export const VENUES: VenueDef[] = [
  { id: 'venue-barangay-court', name: 'Barangay Court', city: 'Tondo, Manila', tier: 1, capacity: 150, description: 'Half-court, one floodlight, tito umpires on Monobloc chairs. Where everyone starts.', unlockFame: 0, bookingCost: 0, ticketPrice: 0, hypeMultiplier: 1.2, chokePressure: 0, basePurse: 500, backdrop: 'court' },
  { id: 'venue-sugbo-skatepark', name: 'Sugbo Skate Park', city: 'Cebu City', tier: 1, capacity: 200, description: 'Ramps for bleachers. Visayan crowd that loves a Bisaya switch-up.', unlockFame: 10, bookingCost: 300, ticketPrice: 50, hypeMultiplier: 1.15, chokePressure: 1, basePurse: 700, backdrop: 'court' },
  { id: 'venue-underground-bar', name: 'The Underground Bar', city: 'Cubao, Quezon City', tier: 2, capacity: 300, description: 'Basement bar, sticky floor, bass you can feel in your teeth.', unlockFame: 30, bookingCost: 1500, ticketPrice: 150, hypeMultiplier: 1.1, chokePressure: 2, basePurse: 2000, backdrop: 'bar' },
  { id: 'venue-davao-bodega', name: 'Bodega Davao', city: 'Davao City', tier: 2, capacity: 400, description: 'A durian warehouse turned venue. The smell is part of the experience.', unlockFame: 60, bookingCost: 2000, ticketPrice: 150, hypeMultiplier: 1.1, chokePressure: 3, basePurse: 2500, backdrop: 'bar' },
  { id: 'venue-b-side', name: 'B-Side Makati', city: 'Makati', tier: 3, capacity: 800, description: 'The scene’s spiritual home. Cameras everywhere, legends in the crowd.', unlockFame: 120, bookingCost: 6000, ticketPrice: 300, hypeMultiplier: 1.05, chokePressure: 5, basePurse: 6000, backdrop: 'club' },
  { id: 'venue-metrotent', name: 'Metrotent', city: 'Pasig', tier: 4, capacity: 3500, description: 'A giant tent, big screens, and the first time your MC hears an echo.', unlockFame: 350, bookingCost: 25000, ticketPrice: 500, hypeMultiplier: 1.0, chokePressure: 8, basePurse: 20000, backdrop: 'tent' },
  { id: 'venue-cuneta-astrodome', name: 'Cuneta Astrodome', city: 'Pasay', tier: 5, capacity: 12000, description: 'Domed arena by the bay. Big-event lights and bigger expectations.', unlockFame: 800, bookingCost: 80000, ticketPrice: 900, hypeMultiplier: 0.95, chokePressure: 12, basePurse: 60000, backdrop: 'dome' },
  { id: 'venue-araneta', name: 'Araneta Coliseum', city: 'Cubao, Quezon City', tier: 6, capacity: 16000, description: 'The Big Dome. Championship nights only. The whole country is watching.', unlockFame: 1500, bookingCost: 200000, ticketPrice: 1500, hypeMultiplier: 0.9, chokePressure: 16, basePurse: 150000, backdrop: 'arena' },
];

export const VENUES_BY_ID: Record<string, VenueDef> = Object.fromEntries(VENUES.map((v) => [v.id, v]));
