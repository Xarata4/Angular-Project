import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { CATEGORY_ORDER, Category, Product, ProductFilters, normalizeCategoryName } from '../core/models';
import { RestaurantApiService } from '../core/restaurant-api.service';

type FilterForm = {
  categoryId: FormControl<number | null>;
  spicyCount: FormControl<number | null>;
  hasNuts: FormControl<boolean>;
  vegetarianOnly: FormControl<boolean>;
};

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './home-page.component.html',
  styleUrls: ['./home-page.component.scss']
})
export class HomePageComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  categories: Category[] = [];
  products: Product[] = [];
  orderedCategories: Category[] = [];
  loading = false;

  filters = new FormGroup<FilterForm>({
    categoryId: new FormControl<number | null>(null),
    spicyCount: new FormControl<number | null>(null),
    hasNuts: new FormControl(false, { nonNullable: true }),
    vegetarianOnly: new FormControl(false, { nonNullable: true })
  });

  activeCategoryId: number | null = null;
  dots = Array.from({ length: 4 });

  constructor(private readonly api: RestaurantApiService) {}

  ngOnInit(): void {
    this.api.categories$.pipe(takeUntil(this.destroy$)).subscribe((categories) => {
      this.categories = categories;
      this.orderedCategories = this.sortCategories(categories);
    });

    this.loadProducts();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get spicyLabel(): string {
    const value = this.filters.controls.spicyCount.value;
    return value === null ? 'Not Chosen' : String(value);
  }

  setCategory(id: number | null): void {
    this.activeCategoryId = id;
    this.filters.controls.categoryId.setValue(id);
    this.loadProducts();
  }

  applyFilters(): void {
    this.loadProducts();
  }

  resetFilters(): void {
    this.activeCategoryId = null;
    this.filters.reset({
      categoryId: null,
      spicyCount: null,
      hasNuts: false,
      vegetarianOnly: false
    });
    this.loadProducts();
  }

  addToBasket(product: Product): void {
    this.api.addToBasket(product, 1).subscribe({
      next: () => this.api.refreshBasket(),
      error: () => this.api.refreshBasket()
    });
  }

  trackById(_: number, item: { id: number }): number {
    return item.id;
  }

  private loadProducts(): void {
    this.loading = true;

    this.api.getAllProducts().pipe(takeUntil(this.destroy$)).subscribe({
      next: (products) => {
        this.products = this.applyLocalFilters(products);
        this.loading = false;
      },
      error: () => {
        this.products = [];
        this.loading = false;
      }
    });
  }

  private applyLocalFilters(products: Product[]): Product[] {
    const value = this.filters.getRawValue();

    return products.filter((product) => {
      if (value.categoryId !== null && product.categoryId !== value.categoryId) return false;
      if (value.spicyCount !== null && product.spicy !== value.spicyCount) return false;
      if (value.hasNuts && !product.hasNuts) return false;
      if (value.vegetarianOnly && !product.isVegetarian) return false;
      return true;
    });
  }

  private toQuery(): ProductFilters {
    const value = this.filters.getRawValue();
    return {
      categoryId: value.categoryId,
      spicyCount: value.spicyCount,
      hasNuts: value.hasNuts ? true : null,
      vegetarian: value.vegetarianOnly ? true : null
    };
  }

  private sortCategories(categories: Category[]): Category[] {
    const normalized = new Map<string, Category>();
    for (const category of categories) {
      normalized.set(normalizeCategoryName(category.name), category);
    }

    return CATEGORY_ORDER.map((label, index) => {
      const match = normalized.get(normalizeCategoryName(label));
      if (match) return match;
      return {
        id: index + 1,
        name: label,
        raw: null
      };
    });
  }
}