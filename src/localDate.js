// Yerel saat dilimine göre YYYY-AA-GG (toISOString UTC olduğu için gece yanlış gün verir)
export const toLocalDateStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
