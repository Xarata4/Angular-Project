import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import {
  BehaviorSubject,
  Observable,
  catchError,
  combineLatest,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  throwError
} from 'rxjs';
import {
  BasketGroup,
  BasketItem,
  Category,
  Product,
  ProductFilters,
  groupBasketItems,
  normalizeBasketItem,
  normalizeCategory,
  normalizeProduct
} from './models';

@Injectable({ providedIn: 'root' })
export class RestaurantApiService {
  private readonly baseUrl = 'https://restaurant.stepprojects.ge';

  private readonly productsRefresh$ = new BehaviorSubject<void>(undefined);
  private readonly basketRefresh$ = new BehaviorSubject<void>(undefined);

  private readonly allProducts$ = this.getAllProducts().pipe(
    shareReplay({ bufferSize: 1, refCount: true })
  );

  constructor(private readonly http: HttpClient) {}

  readonly categories$ = this.http.get<any[]>(`${this.baseUrl}/api/Categories/GetAll`).pipe(
    map((items) => Array.isArray(items) ? items.map(normalizeCategory) : []),
    catchError(() => of([] as Category[]))
  );

  readonly products$ = this.productsRefresh$.pipe(
    switchMap(() => this.getAllProducts().pipe(catchError(() => of([] as Product[]))))
  );

  readonly basket$ = this.basketRefresh$.pipe(
    switchMap(() =>
      combineLatest([this.getBasket(), this.allProducts$]).pipe(
        map(([basketItems, products]) => this.enrichBasketItems(basketItems, products)),
        catchError(() => of([] as BasketGroup[]))
      )
    )
  );

  refreshProducts(): void {
    this.productsRefresh$.next();
  }

  refreshBasket(): void {
    this.basketRefresh$.next();
  }

  getAllProducts(): Observable<Product[]> {
    return this.http.get<any[]>(`${this.baseUrl}/api/Products/GetAll`).pipe(
      map((items) => Array.isArray(items) ? items.map(normalizeProduct) : [])
    );
  }

  getFilteredProducts(filters: ProductFilters): Observable<Product[]> {
    let params = new HttpParams();
    const values: Record<string, string | number | boolean> = {};

    if (filters.categoryId !== undefined && filters.categoryId !== null) {
      values['categoryId'] = filters.categoryId;
      values['CategoryId'] = filters.categoryId;
      values['category'] = filters.categoryId;
      values['catId'] = filters.categoryId;
    }
    if (filters.spicyCount !== undefined && filters.spicyCount !== null) {
      values['spicyCount'] = filters.spicyCount;
      values['SpicyCount'] = filters.spicyCount;
      values['spiciness'] = filters.spicyCount;
      values['spicinessCount'] = filters.spicyCount;
    }
    if (filters.hasNuts !== undefined && filters.hasNuts !== null) {
      values['hasNuts'] = filters.hasNuts;
      values['HasNuts'] = filters.hasNuts;
      values['nuts'] = filters.hasNuts;
    }
    if (filters.vegetarian !== undefined && filters.vegetarian !== null) {
      values['isVegetarian'] = filters.vegetarian;
      values['Vegetarian'] = filters.vegetarian;
      values['vegetarian'] = filters.vegetarian;
    }

    for (const [key, value] of Object.entries(values)) {
      params = params.set(key, String(value));
    }

    return this.http.get<any[]>(`${this.baseUrl}/api/Products/GetFiltered`, { params }).pipe(
      map((items) => Array.isArray(items) ? items.map(normalizeProduct) : []),
      catchError(() =>
        this.getAllProducts().pipe(
          map((items) =>
            items.filter((product) => {
              if (filters.categoryId !== undefined && filters.categoryId !== null && product.categoryId !== filters.categoryId) return false;
              if (filters.spicyCount !== undefined && filters.spicyCount !== null && product.spicy !== filters.spicyCount) return false;
              if (filters.hasNuts !== undefined && filters.hasNuts !== null && product.hasNuts !== filters.hasNuts) return false;
              if (filters.vegetarian !== undefined && filters.vegetarian !== null && product.isVegetarian !== filters.vegetarian) return false;
              return true;
            })
          )
        )
      )
    );
  }

  getBasket(): Observable<BasketItem[]> {
    return this.http.get<any[]>(`${this.baseUrl}/api/Baskets/GetAll`).pipe(
      map((items) => Array.isArray(items) ? items.map(normalizeBasketItem) : [])
    );
  }

  addToBasket(product: Product, quantity = 1): Observable<unknown> {
    return this.getBasket().pipe(
      switchMap((basketItems) => {
        const sameProductItems = basketItems.filter((item) => item.product.id === product.id);

        if (!sameProductItems.length) {
          const body = this.buildBasketBody(product.id, quantity);
          return this.http.post(`${this.baseUrl}/api/Baskets/AddToBasket`, body);
        }

        const primary = sameProductItems[0];
        const nextQuantity = sameProductItems.reduce((sum, item) => sum + item.quantity, 0) + quantity;

        return this.updateBasket(primary.id, nextQuantity).pipe(
          switchMap(() => this.cleanupDuplicateBasketRows(sameProductItems.slice(1)))
        );
      })
    );
  }

  updateBasket(id: number, quantity: number): Observable<unknown> {
    const body = this.buildBasketBody(id, quantity);
    return this.http.put(`${this.baseUrl}/api/Baskets/UpdateBasket`, body);
  }

  deleteBasketProduct(id: number): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/api/Baskets/DeleteProduct/${id}`);
  }

  private enrichBasketItems(items: BasketItem[], products: Product[]): BasketGroup[] {
    const productMap = new Map<number, Product>();
    for (const product of products) {
      productMap.set(product.id, product);
    }

    const fixedItems: BasketItem[] = items.map((item) => {
      const matchedProduct = productMap.get(item.product.id);
      const price = matchedProduct?.price ?? item.price ?? item.product.price ?? 0;
      const quantity = item.quantity || 1;

      return {
        ...item,
        product: matchedProduct ?? item.product,
        price,
        totalPrice: price * quantity
      };
    });

    return groupBasketItems(fixedItems);
  }

  private cleanupDuplicateBasketRows(items: BasketItem[]): Observable<unknown> {
    if (!items.length) return of(null);
    return forkJoin(items.map((item) => this.deleteBasketProduct(item.id)));
  }

  private buildBasketBody(productId: number, quantity: number): Record<string, unknown> {
    return {
      id: productId,
      Id: productId,
      productId,
      ProductId: productId,
      quantity,
      Quantity: quantity,
      count: quantity,
      Count: quantity
    };
  }
}