export interface Category {
  id: number;
  name: string;
  raw: unknown;
}

export interface Product {
  id: number;
  name: string;
  price: number;
  image: string;
  spicy: number;
  hasNuts: boolean;
  isVegetarian: boolean;
  categoryId: number | null;
  raw: unknown;
}

export interface BasketItem {
  id: number;
  quantity: number;
  totalPrice: number;
  price: number;
  product: Product;
  raw: unknown;
}

export interface BasketGroup {
  ids: number[];
  quantity: number;
  totalPrice: number;
  price: number;
  product: Product;
}

export interface ProductFilters {
  categoryId?: number | null;
  spicyCount?: number | null;
  hasNuts?: boolean | null;
  vegetarian?: boolean | null;
}

const PLACEHOLDER_IMAGE = 'assets/placeholder.svg';

function firstString(raw: any, keys: string[]): string {
  for (const key of keys) {
    const value = raw?.[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
}

function firstNumber(raw: any, keys: string[], fallback = 0): number {
  for (const key of keys) {
    const value = raw?.[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;

    if (typeof value === 'string') {
      const cleaned = value.replace(/[^\d.-]/g, '');
      if (cleaned.trim() !== '' && !Number.isNaN(Number(cleaned))) {
        return Number(cleaned);
      }
    }
  }
  return fallback;
}

function firstBoolean(raw: any, keys: string[]): boolean {
  for (const key of keys) {
    const value = raw?.[key];
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['true', '1', 'yes', 'y'].includes(normalized)) return true;
      if (['false', '0', 'no', 'n'].includes(normalized)) return false;
    }
  }
  return false;
}

function firstNullableNumber(raw: any, keys: string[]): number | null {
  for (const key of keys) {
    const value = raw?.[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;

    if (typeof value === 'string') {
      const cleaned = value.replace(/[^\d.-]/g, '');
      if (cleaned.trim() !== '' && !Number.isNaN(Number(cleaned))) {
        return Number(cleaned);
      }
    }
  }
  return null;
}

function parseMoney(raw: any, keys: string[], fallback = 0): number {
  return firstNumber(raw, keys, fallback);
}

export function normalizeCategory(raw: any): Category {
  const id = firstNumber(raw, ['id', 'categoryId', 'CategoryId', 'ID', 'Id']);
  return {
    id,
    name: firstString(raw, ['name', 'title', 'categoryName', 'CategoryName', 'caption']) || `Category ${id}`,
    raw
  };
}

export function normalizeProduct(raw: any): Product {
  const image = firstString(raw, ['image', 'imageUrl', 'photo', 'photoUrl', 'picture', 'pictureUrl', 'img', 'avatar']) || PLACEHOLDER_IMAGE;

  return {
    id: firstNumber(raw, ['id', 'productId', 'ProductId', 'ID', 'Id']),
    name: firstString(raw, ['name', 'title', 'productName', 'ProductName']) || 'Product',
    price: parseMoney(raw, ['price', 'cost', 'amount', 'Price']),
    image,
    spicy: firstNumber(raw, ['spicy', 'spiciness', 'hotLevel', 'heat', 'spiceLevel'], 0),
    hasNuts: firstBoolean(raw, ['hasNuts', 'nuts', 'isNut', 'nigvziani', 'nut']),
    isVegetarian: firstBoolean(raw, ['isVegetarian', 'vegetarian', 'isVeg', 'vegan', 'vegeterian', 'isVegeterian', 'Vegeterian']),
    categoryId: firstNullableNumber(raw, ['categoryId', 'CategoryId', 'categoryID', 'category', 'catId']),
    raw
  };
}

export function normalizeBasketItem(raw: any): BasketItem {
  const directProduct = raw?.product ?? raw?.Product ?? raw?.meal ?? raw?.Meal ?? raw?.dish ?? raw?.Dish ?? raw;
  const product = normalizeProduct(directProduct);

  const quantity = Math.max(1, parseMoney(raw, ['quantity', 'Quantity', 'count', 'Count', 'amount'], 1));
  const price = parseMoney(raw, ['price', 'Price', 'unitPrice', 'UnitPrice', 'productPrice', 'ProductPrice'], product.price);
  const totalPrice = parseMoney(raw, ['totalPrice', 'TotalPrice', 'sum', 'Sum', 'total', 'Total'], price * quantity);

  return {
    id: firstNumber(raw, ['id', 'basketId', 'BasketId', 'idBasketItem', 'itemId', 'productId'], product.id),
    quantity,
    totalPrice,
    price,
    product,
    raw
  };
}

export function groupBasketItems(items: BasketItem[]): BasketGroup[] {
  const groups = new Map<number, BasketItem[]>();

  for (const item of items) {
    const key = item.product.id || item.id;
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }

  return Array.from(groups.values()).map((itemsInGroup) => {
    const first = itemsInGroup[0];
    const quantity = itemsInGroup.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = itemsInGroup.reduce((sum, item) => {
      const itemTotal = item.totalPrice > 0 ? item.totalPrice : item.price * item.quantity;
      return sum + itemTotal;
    }, 0);

    return {
      ids: itemsInGroup.map((item) => item.id),
      quantity,
      totalPrice,
      price: first.price,
      product: first.product
    };
  });
}

export const CATEGORY_ORDER = [
  'Salads',
  'Soups',
  'Chicken-Dishes',
  'Beef-Dishes',
  'Seafood-Dishes',
  'Vegetable-Dishes',
  'Bits&Bites',
  'On-The-Side'
];

export function normalizeCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}