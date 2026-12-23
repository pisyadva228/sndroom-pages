alter table public.listings
  drop constraint listings_price_check,
  add constraint listings_price_check check (price between 1 and 1000000);
