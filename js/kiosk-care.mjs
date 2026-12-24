// Yhteinen juomavesivalinta kaikille kioskeille ja kaupoille, ei rahaveloitusta.
export function kioskWaterOption({ addStat, toast, save, refreshHud }) {
  return { label: 'Juota vettä 💧', note: 'Raikasta vettä hevoselle +60', run: () => {
    addStat('water', 60); toast('Vesi maistui 💧'); save(); refreshHud();
  }};
}
