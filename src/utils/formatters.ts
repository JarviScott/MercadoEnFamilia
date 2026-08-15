/**
 * Formatea un monto en Dólares Estadounidenses (USD).
 * Ejemplo: 1250.5 -> $1,250.50
 */
export function formatUSD(value: number): string {
  if (isNaN(value)) return '$0.00';
  return `$${value.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,')}`;
}

/**
 * Formatea un monto en Bolívares (Bs.).
 * Ejemplo: 1250.5 -> Bs. 1.250,50
 */
export function formatBs(value: number): string {
  if (isNaN(value)) return 'Bs. 0,00';
  // Formato local con coma decimal y punto de miles
  const fixed = value.toFixed(2);
  const [integers, decimals] = fixed.split('.');
  const formattedIntegers = integers.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Bs. ${formattedIntegers},${decimals}`;
}

/**
 * Formatea una cadena de fecha ISO a un formato amigable local.
 * Ejemplo: 2026-08-14T22:30:00Z -> 14 Ago 2026, 06:30 PM
 */
export function formatDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Fecha inválida';

    const day = date.getDate().toString().padStart(2, '0');
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const month = months[date.getMonth()];
    const year = date.getFullYear();

    let hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // el número '0' debe ser '12'
    const formattedHours = hours.toString().padStart(2, '0');

    return `${day} ${month} ${year}, ${formattedHours}:${minutes} ${ampm}`;
  } catch (e) {
    return dateString;
  }
}
