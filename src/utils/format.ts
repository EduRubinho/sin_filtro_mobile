/** El precio siempre es en soles; 0 se muestra como «Gratis». */
export function formatPrice(price: number) {
  return price === 0 ? 'Gratis' : `S/ ${price.toFixed(2)}`;
}

/** Distancia en línea recta (haversine) entre dos puntos, en metros. */
export function distanceBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = (deg: number) => deg * Math.PI / 180;
  const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** «a 120 m» o «a 2.4 km». */
export function formatDistance(meters: number) {
  return meters < 1000 ? `a ${Math.round(meters)} m` : `a ${(meters / 1000).toFixed(1)} km`;
}
