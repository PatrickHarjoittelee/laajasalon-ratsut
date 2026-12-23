// Uupunut hevonen ei kanna ratsastajaa. Se suostuu taas, kun energiaa on kertynyt hieman.
export const RECOVERED = 5;
export const isExhausted = (energy, wasExhausted = false) => energy <= 0 || (wasExhausted && energy < RECOVERED);
