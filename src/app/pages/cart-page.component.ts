import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subject, forkJoin, of, switchMap, takeUntil } from 'rxjs';
import { BasketGroup } from '../core/models';
import { RestaurantApiService } from '../core/restaurant-api.service';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './cart-page.component.html',
  styleUrls: ['./cart-page.component.scss']
})
export class CartPageComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  items: BasketGroup[] = [];
  total = 0;

  constructor(private readonly api: RestaurantApiService) {}

  ngOnInit(): void {
    this.api.basket$.pipe(takeUntil(this.destroy$)).subscribe((items) => {
      this.items = items.map((item) => {
        const unitPrice = item.product.price || item.price || 0;
        return {
          ...item,
          price: unitPrice,
          totalPrice: unitPrice * item.quantity
        };
      });

      this.total = this.items.reduce((sum, item) => sum + item.totalPrice, 0);
    });

    this.api.refreshBasket();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  trackByIds(_: number, item: BasketGroup): string {
    return item.ids.join('-');
  }

  increase(item: BasketGroup): void {
    this.updateGroupQuantity(item, item.quantity + 1);
  }

  decrease(item: BasketGroup): void {
    if (item.quantity <= 1) {
      this.remove(item);
      return;
    }

    this.updateGroupQuantity(item, item.quantity - 1);
  }

  remove(item: BasketGroup): void {
    const deletions = item.ids.map((id) => this.api.deleteBasketProduct(id));

    forkJoin(deletions.length ? deletions : [of(null)]).subscribe({
      next: () => this.api.refreshBasket(),
      error: () => this.api.refreshBasket()
    });
  }

  private updateGroupQuantity(item: BasketGroup, quantity: number): void {
    const [primaryId, ...restIds] = item.ids;

    this.api.updateBasket(primaryId, quantity).pipe(
      switchMap(() => restIds.length ? forkJoin(restIds.map((id) => this.api.deleteBasketProduct(id))) : of(null))
    ).subscribe({
      next: () => this.api.refreshBasket(),
      error: () => this.api.refreshBasket()
    });
  }
}