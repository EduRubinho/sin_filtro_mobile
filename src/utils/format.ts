/** El precio siempre es en soles; 0 se muestra como «Gratis». */
export function formatPrice(price: number) {
  return price === 0 ? 'Gratis' : `S/ ${price.toFixed(2)}`;
}
