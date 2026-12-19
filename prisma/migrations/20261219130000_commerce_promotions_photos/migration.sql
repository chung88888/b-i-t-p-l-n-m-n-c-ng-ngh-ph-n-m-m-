BEGIN;

CREATE TABLE "FlashSale" (
  "productId" TEXT NOT NULL,
  "price" INTEGER NOT NULL,
  "startsAt" TIMESTAMPTZ(3) NOT NULL,
  "endsAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "FlashSale_pkey" PRIMARY KEY ("productId"),
  CONSTRAINT "FlashSale_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "FlashSale_price_check" CHECK ("price" >= 0),
  CONSTRAINT "FlashSale_window_check" CHECK ("endsAt" > "startsAt")
);

CREATE TABLE "ReviewPhoto" (
  "reviewId" TEXT NOT NULL,
  "bytes" BYTEA NOT NULL,
  CONSTRAINT "ReviewPhoto_pkey" PRIMARY KEY ("reviewId"),
  CONSTRAINT "ReviewPhoto_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ReviewPhoto_size_check" CHECK (octet_length("bytes") BETWEEN 1 AND 1048576)
);

COMMIT;
