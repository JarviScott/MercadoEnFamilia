export const formatUSD = (value) => {
  if (value === undefined || value === null) return '$0.00';
  return `$${parseFloat(value).toFixed(2)}`;
};

export const formatBs = (value) => {
  if (value === undefined || value === null) return '0.00 Bs';
  return `${parseFloat(value).toFixed(2)} Bs`;
};

export const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};
