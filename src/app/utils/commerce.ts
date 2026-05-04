import type { CartItem, UserProfile } from '../store';

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));

export const calculateCartSubtotal = (items: CartItem[]) =>
  items.reduce((total, item) => total + item.price * item.quantity, 0);

export const calculateCartSavings = (items: CartItem[]) =>
  items.reduce((total, item) => {
    if (!item.originalPrice || item.originalPrice <= item.price) {
      return total;
    }

    return total + (item.originalPrice - item.price) * item.quantity;
  }, 0);

export const getCartItemCount = (items: CartItem[]) =>
  items.reduce((total, item) => total + item.quantity, 0);

export const formatOrderDate = (
  value: Date | string,
  options: Intl.DateTimeFormatOptions,
) => new Intl.DateTimeFormat('en-IN', options).format(new Date(value));

export const getPaymentLabel = (paymentMethod: string) => {
  switch (paymentMethod) {
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Card';
    case 'cod':
      return 'Cash on Delivery';
    default:
      return paymentMethod;
  }
};

export const getMemberSinceLabel = (user: UserProfile) => {
  const source = user.joinedAt ?? user.id;
  const joinedDate = new Date(source);

  if (Number.isNaN(joinedDate.getTime())) {
    return 'New member';
  }

  return formatOrderDate(joinedDate, { year: 'numeric', month: 'short' });
};

export const formatAddressSummary = (street: string, city?: string) =>
  [street, city].filter(Boolean).join(', ');
