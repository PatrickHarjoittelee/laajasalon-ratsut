// Vehicle profiles use the same physics and save as horses. Their exact reserved
// look codes fit the existing 14-bit save and multiplayer protocol (invalid horse pat=3).
export const VEHICLES = Object.freeze({
  scooter: Object.freeze({label:'Sähköskuutti',icon:'🛴',radius:.23,front:.53,rear:-.55,look:0x3000,info:'Kevyt ja taloudellinen kaupunkikulkupeli'}),
  bmx: Object.freeze({label:'E-BMX',icon:'🚲',radius:.31,front:.66,rear:-.59,look:0x3008,info:'Sporttinen ja ketterä temppupyörä'}),
  ebike: Object.freeze({label:'E-bike',icon:'🚲',radius:.37,front:.76,rear:-.70,look:0x3010,info:'Tehokas ja nopea sähköpyörä'}),
});
export function vehicleMode(search) {
  const values = new URLSearchParams(search).getAll('ajoneuvo');
  return values.length===1 && Object.hasOwn(VEHICLES,values[0]) ? values[0] : null;
}
// Old horse looks never encode pat=3. Exact matches avoid interpreting other invalid looks as vehicles.
export const vehicleFromLook = look => Object.keys(VEHICLES).find(id => VEHICLES[id].look === look) || null;
export const vehicleLook = id => Object.hasOwn(VEHICLES,id) ? VEHICLES[id].look : null;
export function selectedLook(look, horseLook, search) {
  const values = new URLSearchParams(search).getAll('ajoneuvo');
  if (values.length !== 1) return look;
  if (values[0] === 'horse') return vehicleFromLook(look) ? horseLook : look;
  return vehicleLook(values[0]) ?? look;
}
// Race identity distinguishes the 8 horse breeds and 3 vehicle profiles.
export const mountChoice = (look, breed) => vehicleFromLook(look) || breed;
export const VEHICLE_SPEED_LABELS = ['Eco','Normaali','Sport','Boost'];
export const VEHICLE_SPEED_ICONS = ['▂','▅','▆','█'];
