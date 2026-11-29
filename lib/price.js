// Rate list row = [name, TP, hasTax]. Price = TP + 15%, or TP + 10% for tax items.
export const price = (tp, tax) => Math.round(tp * (tax ? 1.1 : 1.15) * 100) / 100;
export const money = (n) => 'Rs. ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
