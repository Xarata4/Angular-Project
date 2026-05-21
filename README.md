# Step Ordering — Angular

This project uses the API endpoints shown in the Swagger page for baskets, categories, and products.

## Run

```bash
npm install
npm start
```

If the API response fields use different names, adjust the normalizers in:

- `src/app/core/models.ts`
- `src/app/core/restaurant-api.service.ts`
