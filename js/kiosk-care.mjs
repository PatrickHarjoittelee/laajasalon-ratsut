// Yhteinen juomavesivalinta kaikille kioskeille ja kaupoille, ei rahaveloitusta.
export function kioskWaterOption({ addStat, toast, save, refreshHud }) {
  return { label: 'Juota vettä 💧', note: 'Raikasta vettä hevoselle +60', run: () => {
    addStat('water', 60); toast('Vesi maistui 💧'); save(); refreshHud();
  }};
}

// A small wash stop outside each dog enclosure in the game. A stable still
// offers its paid full grooming (55 cleanliness + mood). No real park rules
// or horse-care facilities are inferred here.
export function parkCareOptions(deps) {
  const {addStat,toast,save,refreshHud}=deps;
  return [
    kioskWaterOption(deps),
    {label:'Huuhtele ja putsaa hevonen 🧽',note:'Pelin ilmainen pesupaikka · puhtaus +35',run:()=>{
      addStat('clean',35);toast('Hevonen on puhtaampi ✨');save();refreshHud();
    }},
  ];
}
