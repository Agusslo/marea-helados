// Encuadre compartido entre el canvas 3D y el poster que lo reemplaza mientras carga
export const POSTER_W = 896;
export const POSTER_H = 1120; // aspecto 0.8: el escenario nunca es más angosto sin zoom

// Escenario angosto: se aleja la cámara con zoom; el poster hace lo mismo con @container en styles.css
export const narrowZoom = (w, h) => (w / h <= 0.8 ? 0.8 : 1);

export const posterUrl = (i) => `${import.meta.env.BASE_URL}posters/${i}.webp`;
