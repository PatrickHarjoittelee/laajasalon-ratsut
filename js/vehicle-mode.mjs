// Display-only choice. The ordinary game save and the selected horse's
// performance profile are deliberately not changed by the launch URL.
export const VEHICLES = Object.freeze({
  scooter: Object.freeze({label:'Sähköskuutti',icon:'🛴',radius:.23,front:.53,rear:-.55}),
  bmx: Object.freeze({label:'E-BMX',icon:'🚲',radius:.31,front:.66,rear:-.59}),
  ebike: Object.freeze({label:'E-bike',icon:'🚲',radius:.37,front:.76,rear:-.70}),
});
export function vehicleMode(search) {
  const values = new URLSearchParams(search).getAll('ajoneuvo');
  return values.length===1 && Object.hasOwn(VEHICLES,values[0]) ? values[0] : null;
}
export const VEHICLE_SPEED_LABELS = ['Eco','Normaali','Sport','Boost'];
export const VEHICLE_SPEED_ICONS = ['▂','▅','▆','█'];
