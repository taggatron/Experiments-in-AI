// Each choice contributes six points. The same totals drive both the
// menu meters and the physics. The middle pair retains the original trim.
export const surfers = [
  { name: 'Sol', style: 'All-rounder', handling: 3, air: 3, colour: '#ff623e' },
  { name: 'Reef', style: 'Carver', handling: 5, air: 1, colour: '#ede4ce' },
  { name: 'Jet', style: 'Aerialist', handling: 1, air: 5, colour: '#ffb832' },
];
export const boards = [
  { name: 'Vector', style: 'Thruster', handling: 3, air: 3, colour: '#ff633e' },
  { name: 'Lagoon', style: 'Twin fin', handling: 5, air: 1, colour: '#6de4d0' },
  { name: 'Eclipse', style: 'Air board', handling: 1, air: 5, colour: '#ffb02d' },
];

export function ratings(riderId, boardId) {
  const rider = surfers[riderId] || surfers[0];
  const board = boards[boardId] || boards[0];
  const handling = rider.handling + board.handling;
  const air = rider.air + board.air;
  return {
    handling, air,
    response: 4.2 + .5 * handling,
    rail: .76 + .04 * handling,
    cutTime: 1.83 - .073 * handling,
    lift: .39 + .116 * air,
  };
}
