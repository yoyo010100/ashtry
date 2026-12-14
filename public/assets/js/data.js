/* =========================================================================
   Ashtry — mock data (seed)
   -------------------------------------------------------------------------
   Everything here is the "fake backend". createSeedState() builds the first
   state the app saves into localStorage. When a real API exists, these
   constants are replaced by responses from the endpoints listed in README.md.
   ========================================================================= */

const CURRENCY = 'EGP';
const DAY = 24 * 60 * 60 * 1000;

/* Tiny seeded RNG so generated order history is the same on every reset. */
function seededRandom(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


const CATEGORIES = [
  { id: '7eta',        name: '7eta',              icon: '✦' },
  { id: 'electronics', name: 'Electronics',       icon: '📱' },
  { id: 'gadgets',     name: 'Audio & Gadgets',   icon: '🎧' },
  { id: 'fashion',     name: 'Fashion',           icon: '👕' },
  { id: 'shoes-bags',  name: 'Shoes & Bags',      icon: '👟' },
  { id: 'watches',     name: 'Watches',           icon: '⌚' },
  { id: 'beauty',      name: 'Beauty & Fragrance', icon: '💄' },
  { id: 'home',        name: 'Home & Kitchen',    icon: '🏠' },
  { id: 'grocery',     name: 'Grocery',           icon: '🛒' },
  { id: 'sports',      name: 'Sports',            icon: '⚽' },
];

const VENDORS = [
  { id: 'v1', name: 'Nile Tech',          email: 'niletech@ashtry.com',  password: 'vendor123', status: 'Active',  joined: '2024-03-12', city: 'Cairo' },
  { id: 'v2', name: 'Cairo Threads',      email: 'threads@ashtry.com',   password: 'vendor123', status: 'Active',  joined: '2024-06-02', city: 'Giza' },
  { id: 'v3', name: 'Delta Home',         email: 'deltahome@ashtry.com', password: 'vendor123', status: 'Active',  joined: '2024-01-20', city: 'Mansoura' },
  { id: 'v4', name: 'Glow Lab',           email: 'glowlab@ashtry.com',   password: 'vendor123', status: 'Active',  joined: '2025-02-14', city: 'Alexandria' },
  { id: 'v5', name: 'Pyramid Sports',     email: 'pyramid@ashtry.com',   password: 'vendor123', status: 'Active',  joined: '2024-09-30', city: 'Cairo' },
  { id: 'v6', name: 'Souq Fresh Market',  email: 'souq@ashtry.com',      password: 'vendor123', status: 'Active',  joined: '2025-05-08', city: 'Tanta' },
  { id: 'v7', name: 'Alex Gadgets',       email: 'alexg@ashtry.com',     password: 'vendor123', status: 'Pending', joined: '2026-11-18', city: 'Alexandria' },
  { id: 'v8', name: 'Zamalek Time',       email: 'zamalek@ashtry.com',   password: 'vendor123', status: 'Active',  joined: '2024-11-05', city: 'Cairo' },
];

/* ---------- Product catalog ----------
   Real product photos + names from DummyJSON (https://dummyjson.com/products),
   a free placeholder API for prototyping stores. Photos load from its CDN:
     https://cdn.dummyjson.com/product-images/<source-category>/<slug>/<n>.webp
   Replace with your vendors' own photos before going live.
   Row: [id, title, source category, price USD, discount %, rating, stock, brand, photo count] */
const PHOTO_CDN = 'https://cdn.dummyjson.com/product-images/';
const USD_TO_EGP = 50; // mock conversion for the demo
const CATALOG = [
  [1, 'Essence Mascara Lash Princess', 'beauty', 9.99, 10.48, 2.56, 99, 'Essence', 1],
  [2, 'Eyeshadow Palette with Mirror', 'beauty', 19.99, 18.19, 2.86, 34, 'Glamour Beauty', 1],
  [3, 'Powder Canister', 'beauty', 14.99, 9.84, 4.64, 89, 'Velvet Touch', 1],
  [4, 'Red Lipstick', 'beauty', 12.99, 12.16, 4.36, 91, 'Chic Cosmetics', 1],
  [5, 'Red Nail Polish', 'beauty', 8.99, 11.44, 4.32, 79, 'Nail Couture', 1],
  [6, 'Calvin Klein CK One', 'fragrances', 49.99, 1.89, 4.37, 29, 'Calvin Klein', 3],
  [7, 'Chanel Coco Noir Eau De', 'fragrances', 129.99, 16.51, 4.26, 58, 'Chanel', 3],
  [8, "Dior J'adore", 'fragrances', 89.99, 14.72, 3.8, 98, 'Dior', 3],
  [9, 'Dolce Shine Eau de', 'fragrances', 69.99, 0.62, 3.96, 4, 'Dolce & Gabbana', 3],
  [10, 'Gucci Bloom Eau de', 'fragrances', 79.99, 14.39, 2.74, 91, 'Gucci', 3],
  [11, 'Annibale Colombo Bed', 'furniture', 1899.99, 8.57, 4.77, 88, 'Annibale Colombo', 3],
  [12, 'Annibale Colombo Sofa', 'furniture', 2499.99, 14.4, 3.92, 60, 'Annibale Colombo', 3],
  [13, 'Bedside Table African Cherry', 'furniture', 299.99, 19.09, 2.87, 64, 'Furniture Co.', 3],
  [14, 'Knoll Saarinen Executive Conference Chair', 'furniture', 499.99, 2.01, 4.88, 26, 'Knoll', 3],
  [15, 'Wooden Bathroom Sink With Mirror', 'furniture', 799.99, 8.8, 3.59, 7, 'Bath Trends', 3],
  [16, 'Apple', 'groceries', 1.99, 12.62, 4.19, 8, '', 1],
  [17, 'Beef Steak', 'groceries', 12.99, 9.61, 4.47, 86, '', 1],
  [18, 'Cat Food', 'groceries', 8.99, 9.58, 3.13, 46, '', 1],
  [19, 'Chicken Meat', 'groceries', 9.99, 13.7, 3.19, 97, '', 2],
  [20, 'Cooking Oil', 'groceries', 4.99, 9.33, 4.8, 10, '', 1],
  [21, 'Cucumber', 'groceries', 1.49, 0.16, 4.07, 84, '', 1],
  [22, 'Dog Food', 'groceries', 10.99, 10.27, 4.55, 71, '', 1],
  [23, 'Eggs', 'groceries', 2.99, 11.05, 2.53, 9, '', 1],
  [24, 'Fish Steak', 'groceries', 14.99, 4.23, 3.78, 74, '', 1],
  [25, 'Green Bell Pepper', 'groceries', 1.29, 0.16, 3.25, 33, '', 1],
  [26, 'Green Chili Pepper', 'groceries', 0.99, 1, 3.66, 3, '', 1],
  [27, 'Honey Jar', 'groceries', 6.99, 14.4, 3.97, 34, '', 1],
  [28, 'Ice Cream', 'groceries', 5.49, 8.69, 3.39, 27, '', 4],
  [29, 'Juice', 'groceries', 3.99, 12.06, 3.94, 50, '', 1],
  [30, 'Kiwi', 'groceries', 2.49, 15.22, 4.93, 99, '', 1],
  [31, 'Lemon', 'groceries', 0.79, 9.7, 3.53, 31, '', 1],
  [32, 'Milk', 'groceries', 3.49, 13.74, 2.61, 27, '', 1],
  [33, 'Mulberry', 'groceries', 4.99, 12.87, 4.95, 99, '', 1],
  [34, 'Nescafe Coffee', 'groceries', 7.99, 1.59, 4.82, 57, '', 1],
  [35, 'Potatoes', 'groceries', 2.29, 5.38, 4.81, 13, '', 1],
  [36, 'Protein Powder', 'groceries', 19.99, 7.59, 4.18, 80, '', 1],
  [37, 'Red Onions', 'groceries', 1.99, 9.9, 4.2, 82, '', 1],
  [38, 'Rice', 'groceries', 5.99, 9.29, 3.18, 59, '', 1],
  [39, 'Soft Drinks', 'groceries', 1.99, 17.48, 4.75, 53, '', 1],
  [40, 'Strawberry', 'groceries', 3.99, 1.12, 3.08, 46, '', 1],
  [41, 'Tissue Paper Box', 'groceries', 2.49, 13.28, 2.69, 86, '', 2],
  [42, 'Water', 'groceries', 0.99, 14.92, 4.96, 53, '', 1],
  [43, 'Decoration Swing', 'home-decoration', 59.99, 10.41, 3.16, 47, '', 3],
  [44, 'Family Tree Photo Frame', 'home-decoration', 29.99, 14.87, 4.53, 77, '', 1],
  [45, 'House Showpiece Plant', 'home-decoration', 39.99, 7.46, 4.67, 28, '', 3],
  [46, 'Plant Pot', 'home-decoration', 14.99, 6.84, 3.01, 59, '', 4],
  [47, 'Table Lamp', 'home-decoration', 49.99, 7.09, 3.55, 9, '', 1],
  [48, 'Bamboo Spatula', 'kitchen-accessories', 7.99, 2.84, 3.27, 37, '', 1],
  [49, 'Black Aluminium Cup', 'kitchen-accessories', 5.99, 15.65, 4.46, 75, '', 2],
  [50, 'Black Whisk', 'kitchen-accessories', 9.99, 10.24, 3.9, 73, '', 1],
  [51, 'Boxed Blender', 'kitchen-accessories', 39.99, 7.26, 4.56, 9, '', 4],
  [52, 'Carbon Steel Wok', 'kitchen-accessories', 29.99, 6.53, 4.05, 40, '', 1],
  [53, 'Chopping Board', 'kitchen-accessories', 12.99, 8.03, 3.7, 14, '', 1],
  [54, 'Citrus Squeezer Yellow', 'kitchen-accessories', 8.99, 12.1, 4.63, 22, '', 1],
  [55, 'Egg Slicer', 'kitchen-accessories', 6.99, 14.76, 3.09, 40, '', 1],
  [56, 'Electric Stove', 'kitchen-accessories', 49.99, 14.04, 4.11, 21, '', 4],
  [57, 'Fine Mesh Strainer', 'kitchen-accessories', 9.99, 3.5, 3.04, 85, '', 1],
  [58, 'Fork', 'kitchen-accessories', 3.99, 8.07, 3.11, 7, '', 1],
  [59, 'Glass', 'kitchen-accessories', 4.99, 7.92, 4.02, 46, '', 1],
  [60, 'Grater Black', 'kitchen-accessories', 10.99, 3.56, 3.21, 84, '', 1],
  [61, 'Hand Blender', 'kitchen-accessories', 34.99, 17.02, 3.86, 84, '', 1],
  [62, 'Ice Cube Tray', 'kitchen-accessories', 5.99, 0.63, 4.71, 13, '', 1],
  [63, 'Kitchen Sieve', 'kitchen-accessories', 7.99, 18.91, 3.09, 68, '', 1],
  [64, 'Knife', 'kitchen-accessories', 14.99, 18.86, 3.26, 7, '', 1],
  [65, 'Lunch Box', 'kitchen-accessories', 12.99, 10.34, 4.93, 94, '', 1],
  [66, 'Microwave Oven', 'kitchen-accessories', 89.99, 12.13, 4.82, 59, '', 4],
  [67, 'Mug Tree Stand', 'kitchen-accessories', 15.99, 9.25, 2.64, 88, '', 2],
  [68, 'Pan', 'kitchen-accessories', 24.99, 3, 2.79, 90, '', 1],
  [69, 'Plate', 'kitchen-accessories', 3.99, 7.31, 3.65, 66, '', 1],
  [70, 'Red Tongs', 'kitchen-accessories', 6.99, 14.52, 4.42, 82, '', 1],
  [71, 'Silver Pot With Glass Cap', 'kitchen-accessories', 39.99, 5.7, 3.22, 40, '', 1],
  [72, 'Slotted Turner', 'kitchen-accessories', 8.99, 13.35, 3.4, 88, '', 1],
  [73, 'Spice Rack', 'kitchen-accessories', 19.99, 12.09, 4.87, 79, '', 1],
  [74, 'Spoon', 'kitchen-accessories', 4.99, 1.53, 4.03, 59, '', 1],
  [75, 'Tray', 'kitchen-accessories', 16.99, 7.48, 4.62, 71, '', 1],
  [76, 'Wooden Rolling Pin', 'kitchen-accessories', 11.99, 9.75, 2.92, 80, '', 1],
  [77, 'Yellow Peeler', 'kitchen-accessories', 5.99, 12.48, 4.24, 35, '', 1],
  [78, 'Apple MacBook Pro 14 Inch Space Grey', 'laptops', 1999.99, 4.69, 3.65, 24, 'Apple', 3],
  [79, 'Asus Zenbook Pro Dual Screen Laptop', 'laptops', 1799.99, 11.14, 3.95, 45, 'Asus', 3],
  [80, 'Huawei Matebook X Pro', 'laptops', 1399.99, 9.38, 4.98, 75, 'Huawei', 3],
  [81, 'Lenovo Yoga 920', 'laptops', 1099.99, 6.55, 2.86, 40, 'Lenovo', 3],
  [82, 'New DELL XPS 13 9300 Laptop', 'laptops', 1499.99, 11.89, 2.67, 74, 'Dell', 3],
  [83, 'Blue & Black Check Shirt', 'mens-shirts', 29.99, 15.35, 3.64, 38, 'Fashion Trends', 4],
  [84, 'Gigabyte Aorus Men Tshirt', 'mens-shirts', 24.99, 0.94, 3.18, 90, 'Gigabyte', 4],
  [85, 'Man Plaid Shirt', 'mens-shirts', 34.99, 19.5, 3.46, 82, 'Classic Wear', 4],
  [86, 'Man Short Sleeve Shirt', 'mens-shirts', 19.99, 6.83, 2.9, 2, 'Casual Comfort', 4],
  [87, 'Men Check Shirt', 'mens-shirts', 27.99, 11.38, 2.72, 95, 'Urban Chic', 4],
  [88, 'Nike Air Jordan 1 Red And Black', 'mens-shoes', 149.99, 4.12, 4.77, 7, 'Nike', 4],
  [89, 'Nike Baseball Cleats', 'mens-shoes', 79.99, 18.04, 3.88, 12, 'Nike', 4],
  [90, 'Puma Future Rider Trainers', 'mens-shoes', 89.99, 4.2, 4.9, 90, 'Puma', 4],
  [91, 'Sports Sneakers Off White & Red', 'mens-shoes', 119.99, 4.97, 4.77, 17, 'Off White', 4],
  [92, 'Sports Sneakers Off White Red', 'mens-shoes', 109.99, 0.04, 4.69, 62, 'Off White', 4],
  [93, 'Brown Leather Belt Watch', 'mens-watches', 89.99, 5.99, 4.19, 32, 'Fashion Timepieces', 3],
  [94, 'Longines Master Collection', 'mens-watches', 1499.99, 17.24, 3.87, 100, 'Longines', 3],
  [95, 'Rolex Cellini Date Black Dial', 'mens-watches', 8999.99, 8.88, 4.97, 40, 'Rolex', 3],
  [96, 'Rolex Cellini Moonphase', 'mens-watches', 12999.99, 17.52, 2.58, 36, 'Rolex', 3],
  [97, 'Rolex Datejust', 'mens-watches', 10999.99, 3.73, 3.66, 86, 'Rolex', 3],
  [98, 'Rolex Submariner Watch', 'mens-watches', 13999.99, 5.05, 2.69, 55, 'Rolex', 3],
  [99, 'Amazon Echo Plus', 'mobile-accessories', 99.99, 12.07, 4.99, 61, 'Amazon', 2],
  [100, 'Apple Airpods', 'mobile-accessories', 129.99, 15.54, 4.15, 67, 'Apple', 3],
  [101, 'Apple AirPods Max Silver', 'mobile-accessories', 549.99, 13.67, 3.47, 59, 'Apple', 1],
  [102, 'Apple Airpower Wireless Charger', 'mobile-accessories', 79.99, 4.48, 3.68, 1, 'Apple', 1],
  [103, 'Apple HomePod Mini Cosmic Grey', 'mobile-accessories', 99.99, 18.1, 4.62, 27, 'Apple', 1],
  [104, 'Apple iPhone Charger', 'mobile-accessories', 19.99, 18.52, 4.15, 31, 'Apple', 2],
  [105, 'Apple MagSafe Battery Pack', 'mobile-accessories', 99.99, 17.17, 3.62, 1, 'Apple', 2],
  [106, 'Apple Watch Series 4 Gold', 'mobile-accessories', 349.99, 12.02, 2.74, 33, 'Apple', 3],
  [107, 'Beats Flex Wireless Earphones', 'mobile-accessories', 49.99, 5.73, 4.24, 50, 'Beats', 1],
  [108, 'iPhone 12 Silicone Case with MagSafe Plum', 'mobile-accessories', 29.99, 13.85, 3.62, 69, 'Apple', 4],
  [109, 'Monopod', 'mobile-accessories', 19.99, 8.58, 4.43, 48, 'TechGear', 2],
  [110, 'Selfie Lamp with iPhone', 'mobile-accessories', 14.99, 19.4, 3.55, 58, 'GadgetMaster', 1],
  [111, 'Selfie Stick Monopod', 'mobile-accessories', 12.99, 19.12, 3.88, 11, 'SnapTech', 1],
  [112, 'TV Studio Camera Pedestal', 'mobile-accessories', 499.99, 8.31, 2.78, 15, 'ProVision', 1],
  [118, 'Attitude Super Leaves Hand Soap', 'skin-care', 8.99, 18.49, 3.19, 94, 'Attitude', 3],
  [119, 'Olay Ultra Moisture Shea Butter Body Wash', 'skin-care', 12.99, 16.39, 4.51, 34, 'Olay', 3],
  [120, 'Vaseline Men Body and Face Lotion', 'skin-care', 9.99, 13.39, 3.16, 95, 'Vaseline', 3],
  [121, 'iPhone 5s', 'smartphones', 199.99, 12.91, 2.83, 25, 'Apple', 3],
  [122, 'iPhone 6', 'smartphones', 299.99, 6.69, 3.41, 60, 'Apple', 3],
  [123, 'iPhone 13 Pro', 'smartphones', 1099.99, 9.37, 4.12, 56, 'Apple', 3],
  [124, 'iPhone X', 'smartphones', 899.99, 19.59, 2.51, 37, 'Apple', 3],
  [125, 'Oppo A57', 'smartphones', 249.99, 2.43, 3.94, 19, 'Oppo', 3],
  [126, 'Oppo F19 Pro Plus', 'smartphones', 399.99, 18.64, 3.51, 78, 'Oppo', 3],
  [127, 'Oppo K1', 'smartphones', 299.99, 18.29, 4.25, 55, 'Oppo', 4],
  [128, 'Realme C35', 'smartphones', 149.99, 15.3, 4.2, 48, 'Realme', 3],
  [129, 'Realme X', 'smartphones', 299.99, 6.95, 3.7, 12, 'Realme', 3],
  [130, 'Realme XT', 'smartphones', 349.99, 11.51, 4.58, 80, 'Realme', 3],
  [131, 'Samsung Galaxy S7', 'smartphones', 299.99, 19.55, 3.3, 67, 'Samsung', 3],
  [132, 'Samsung Galaxy S8', 'smartphones', 499.99, 19.45, 4.4, 0, 'Samsung', 3],
  [133, 'Samsung Galaxy S10', 'smartphones', 699.99, 5.59, 3.06, 19, 'Samsung', 3],
  [134, 'Vivo S1', 'smartphones', 249.99, 10.17, 3.5, 50, 'Vivo', 3],
  [135, 'Vivo V9', 'smartphones', 299.99, 17.67, 3.6, 82, 'Vivo', 3],
  [136, 'Vivo X21', 'smartphones', 499.99, 17.41, 4.26, 7, 'Vivo', 3],
  [137, 'American Football', 'sports-accessories', 19.99, 4.93, 4.91, 53, '', 1],
  [138, 'Baseball Ball', 'sports-accessories', 8.99, 1.71, 2.57, 100, '', 1],
  [139, 'Baseball Glove', 'sports-accessories', 24.99, 2.9, 3.96, 22, '', 3],
  [140, 'Basketball', 'sports-accessories', 14.99, 7.44, 4.66, 75, '', 1],
  [141, 'Basketball Rim', 'sports-accessories', 39.99, 7.74, 4.6, 43, '', 1],
  [142, 'Cricket Ball', 'sports-accessories', 12.99, 8.63, 3.53, 30, '', 1],
  [143, 'Cricket Bat', 'sports-accessories', 29.99, 3.29, 3.17, 98, '', 1],
  [144, 'Cricket Helmet', 'sports-accessories', 44.99, 9.64, 4.69, 10, '', 4],
  [145, 'Cricket Wicket', 'sports-accessories', 29.99, 16.93, 4.73, 25, '', 1],
  [146, 'Feather Shuttlecock', 'sports-accessories', 5.99, 2.95, 2.85, 95, '', 1],
  [147, 'Football', 'sports-accessories', 17.99, 5.15, 3.28, 96, '', 1],
  [148, 'Golf Ball', 'sports-accessories', 9.99, 17.37, 4.3, 84, '', 1],
  [149, 'Iron Golf', 'sports-accessories', 49.99, 6.53, 4.41, 90, '', 1],
  [150, 'Metal Baseball Bat', 'sports-accessories', 29.99, 19.51, 4.66, 16, '', 1],
  [151, 'Tennis Ball', 'sports-accessories', 6.99, 11.76, 4.06, 28, '', 1],
  [152, 'Tennis Racket', 'sports-accessories', 49.99, 19.61, 4.03, 6, '', 1],
  [153, 'Volleyball', 'sports-accessories', 11.99, 12.25, 3.84, 0, '', 1],
  [154, 'Black Sun Glasses', 'sunglasses', 29.99, 4.94, 4.41, 60, 'Fashion Shades', 3],
  [155, 'Classic Sun Glasses', 'sunglasses', 24.99, 4.94, 3.86, 1, 'Fashion Shades', 3],
  [156, 'Green and Black Glasses', 'sunglasses', 34.99, 1.01, 4.55, 24, 'Fashion Shades', 3],
  [157, 'Party Glasses', 'sunglasses', 19.99, 11.22, 2.79, 86, 'Fashion Fun', 3],
  [158, 'Sunglasses', 'sunglasses', 22.99, 1.51, 3.02, 27, 'Fashion Shades', 3],
  [159, 'iPad Mini 2021 Starlight', 'tablets', 499.99, 3.64, 3.18, 47, 'Apple', 4],
  [160, 'Samsung Galaxy Tab S8 Plus Grey', 'tablets', 599.99, 13.31, 4.68, 62, 'Samsung', 4],
  [161, 'Samsung Galaxy Tab White', 'tablets', 349.99, 18.2, 3.72, 92, 'Samsung', 4],
  [162, 'Blue Frock', 'tops', 29.99, 12.13, 4.17, 52, '', 4],
  [163, 'Girl Summer Dress', 'tops', 19.99, 19.2, 4.77, 43, '', 4],
  [164, 'Gray Dress', 'tops', 34.99, 14.28, 2.72, 55, '', 4],
  [165, 'Short Frock', 'tops', 24.99, 13.45, 3.23, 22, '', 4],
  [166, 'Tartan Dress', 'tops', 39.99, 12.95, 4.05, 73, '', 4],
  [172, "Blue Women's Handbag", 'womens-bags', 49.99, 17.88, 2.92, 76, 'Fashionista', 3],
  [173, "Heshe Women's Leather Bag", 'womens-bags', 129.99, 3.87, 4.92, 99, 'Heshe', 3],
  [174, 'Prada Women Bag', 'womens-bags', 599.99, 14.09, 2.71, 75, 'Prada', 3],
  [175, 'White Faux Leather Backpack', 'womens-bags', 39.99, 15.2, 3.36, 39, 'Urban Chic', 3],
  [176, 'Women Handbag Black', 'womens-bags', 59.99, 11.63, 2.89, 11, 'Elegance Collection', 3],
  [177, "Black Women's Gown", 'womens-dresses', 129.99, 10.48, 3.64, 25, '', 4],
  [178, 'Corset Leather With Skirt', 'womens-dresses', 89.99, 16.26, 3.05, 30, '', 4],
  [179, 'Corset With Black Skirt', 'womens-dresses', 79.99, 15.06, 4.52, 33, '', 4],
  [180, 'Dress Pea', 'womens-dresses', 49.99, 17.68, 4.88, 6, '', 4],
  [181, 'Marni Red & Black Suit', 'womens-dresses', 179.99, 19.02, 4.48, 62, '', 4],
  [182, 'Green Crystal Earring', 'womens-jewellery', 29.99, 15.24, 3.96, 54, '', 3],
  [183, 'Green Oval Earring', 'womens-jewellery', 24.99, 15.18, 3.57, 73, '', 3],
  [184, 'Tropical Earring', 'womens-jewellery', 19.99, 0.76, 4.4, 1, '', 3],
  [185, 'Black & Brown Slipper', 'womens-shoes', 19.99, 3.33, 2.53, 3, 'Comfort Trends', 4],
  [186, 'Calvin Klein Heel Shoes', 'womens-shoes', 79.99, 3.19, 4.92, 93, 'Calvin Klein', 4],
  [187, 'Golden Shoes Woman', 'womens-shoes', 49.99, 13.93, 3.26, 88, 'Fashion Diva', 4],
  [188, 'Pampi Shoes', 'womens-shoes', 29.99, 14.14, 3.05, 49, 'Pampi', 4],
  [189, 'Red Shoes', 'womens-shoes', 34.99, 17.69, 3.25, 7, 'Fashion Express', 4],
  [190, 'IWC Ingenieur Automatic Steel', 'womens-watches', 4999.99, 9.45, 2.93, 90, 'IWC', 3],
  [191, 'Rolex Cellini Moonphase', 'womens-watches', 15999.99, 4.11, 3.83, 52, 'Rolex', 3],
  [192, 'Rolex Datejust Women', 'womens-watches', 10999.99, 15.94, 2.86, 4, 'Rolex', 3],
  [193, 'Watch Gold for Women', 'womens-watches', 799.99, 18.34, 4.24, 0, 'Fashion Gold', 3],
  [194, "Women's Wrist Watch", 'womens-watches', 129.99, 12.6, 3.52, 12, 'Fashion Co.', 3],
];

// Source category → Ashtry department, vendor, margin and fallback look
const DEPARTMENTS = {
  beauty:               { cat: 'beauty',      vendor: 'v4', label: 'Makeup',            margin: 0.55, tone: 340, emoji: '💄' },
  fragrances:           { cat: 'beauty',      vendor: 'v4', label: 'Fragrances',        margin: 0.45, tone: 30,  emoji: '🧴' },
  'skin-care':          { cat: 'beauty',      vendor: 'v4', label: 'Skin care',         margin: 0.5,  tone: 150, emoji: '🧴' },
  furniture:            { cat: 'home',        vendor: 'v3', label: 'Furniture',         margin: 0.35, tone: 30,  emoji: '🛋️' },
  'kitchen-accessories':{ cat: 'home',        vendor: 'v3', label: 'Kitchen',           margin: 0.45, tone: 200, emoji: '🍳' },
  'home-decoration':    { cat: '7eta',        vendor: 'v3', label: 'Home décor',        margin: 0.5,  tone: 40,  emoji: '🪴' },
  sunglasses:           { cat: '7eta',        vendor: 'v8', label: 'Sunglasses',        margin: 0.55, tone: 220, emoji: '🕶️' },
  'womens-jewellery':   { cat: '7eta',        vendor: 'v8', label: 'Jewellery',         margin: 0.6,  tone: 150, emoji: '💍' },
  groceries:            { cat: 'grocery',     vendor: 'v6', label: 'Fresh & pantry',    margin: 0.25, tone: 100, emoji: '🛒' },
  laptops:              { cat: 'electronics', vendor: 'v1', label: 'Laptops',           margin: 0.15, tone: 220, emoji: '💻' },
  smartphones:          { cat: 'electronics', vendor: 'v1', label: 'Smartphones',       margin: 0.18, tone: 210, emoji: '📱' },
  tablets:              { cat: 'electronics', vendor: 'v1', label: 'Tablets',           margin: 0.18, tone: 230, emoji: '📱' },
  'mobile-accessories': { cat: 'gadgets',     vendor: 'v1', label: 'Audio & accessories', margin: 0.32, tone: 260, emoji: '🎧' },
  'mens-shirts':        { cat: 'fashion',     vendor: 'v2', label: 'Men’s clothing',    margin: 0.55, tone: 210, emoji: '👕' },
  tops:                 { cat: 'fashion',     vendor: 'v2', label: 'Women’s tops',      margin: 0.55, tone: 330, emoji: '👗' },
  'womens-dresses':     { cat: 'fashion',     vendor: 'v2', label: 'Dresses',           margin: 0.55, tone: 350, emoji: '👗' },
  'mens-shoes':         { cat: 'shoes-bags',  vendor: 'v2', label: 'Men’s shoes',       margin: 0.4,  tone: 0,   emoji: '👟' },
  'womens-shoes':       { cat: 'shoes-bags',  vendor: 'v2', label: 'Women’s shoes',     margin: 0.45, tone: 20,  emoji: '👠' },
  'womens-bags':        { cat: 'shoes-bags',  vendor: 'v2', label: 'Bags',              margin: 0.45, tone: 30,  emoji: '👜' },
  'mens-watches':       { cat: 'watches',     vendor: 'v8', label: 'Men’s watches',     margin: 0.3,  tone: 40,  emoji: '⌚' },
  'womens-watches':     { cat: 'watches',     vendor: 'v8', label: 'Women’s watches',   margin: 0.3,  tone: 45,  emoji: '⌚' },
  'sports-accessories': { cat: 'sports',      vendor: 'v5', label: 'Sports equipment',  margin: 0.45, tone: 120, emoji: '⚽' },
};

// Shelf-style EGP prices (49, 1,299, 54,999 …)
function nicePrice(egp) {
  if (egp < 100) return Math.max(9, Math.round(egp / 5) * 5 - 1);
  if (egp < 10000) return Math.round(egp / 10) * 10 - 1;
  return Math.round(egp / 100) * 100 - 1;
}

function buildCatalog() {
  const rand = seededRandom(194);
  return CATALOG.map(([id, title, source, usd, discount, rating, stock, brand, photos]) => {
    const dept = DEPARTMENTS[source];
    const price = nicePrice(usd * USD_TO_EGP);
    return {
      id: 'p' + id,
      title, brand, category: dept.cat, department: dept.label, vendorId: dept.vendor,
      price,
      oldPrice: discount >= 8 ? nicePrice(price / (1 - discount / 100)) : null,
      cost: Math.round(price * (1 - dept.margin)),
      rating: Math.round((3.6 + ((rating - 2.5) / 2.5) * 1.3) * 10) / 10,   // remap 2.5–5 → 3.6–4.9
      reviews: Math.round(24 + Math.pow(rand(), 2) * 2400),
      stock,
      img: `${source}/${title.toLowerCase().replace(/ /g, '-')}`,          // CDN folder for this product
      photos,
      emoji: dept.emoji, tone: dept.tone,
    };
  });
}
const PRODUCTS = buildCatalog();

// Cover photo for each department (category tiles, mega menu)
const CATEGORY_COVERS = {
  '7eta': 'p45', electronics: 'p123', gadgets: 'p101', fashion: 'p163', 'shoes-bags': 'p90',
  watches: 'p94', beauty: 'p7', home: 'p12', grocery: 'p34', sports: 'p140',
};

const PRODUCT_BLURBS = {
  '7eta': 'A small, considered piece for everyday life — picked by Ashtry curators for quality and value.',
  electronics: 'Genuine product with a one-year local warranty and fast delivery across Egypt.',
  gadgets: 'Original accessory, tested for compatibility, with a one-year local warranty.',
  fashion: 'Comfortable, durable fabric with a clean, timeless cut. Free size exchange.',
  'shoes-bags': 'Quality materials and finishing, made for everyday wear.',
  watches: 'Authentic timepiece, delivered in original packaging with warranty card.',
  beauty: 'Authentic product, sealed for freshness and suitable for everyday routines.',
  home: 'Built for daily use at home, easy to clean and made to last.',
  grocery: 'Fresh stock, sealed packaging and delivered fast.',
  sports: 'Training-grade equipment for the club, the court or the backyard.',
};

const DEMO_CUSTOMER = {
  name: 'Mariam Adel', email: 'demo@ashtry.com', password: 'demo1234',
  phone: '+20 100 555 0192', address: '14 El-Nasr St, Nasr City', city: 'Cairo',
};

const CUSTOMER_NAMES = ['Ahmed Samir', 'Nada Hassan', 'Karim Mostafa', 'Laila Fawzy', 'Hany Ibrahim', 'Rana Tarek',
  'Mostafa Ali', 'Yasmin Gamal', 'Tamer Nabil', 'Dina Magdy', 'Sherif Lotfy', 'Hana Ezzat'];
const CITIES = ['Cairo', 'Giza', 'Alexandria', 'Mansoura', 'Tanta', 'Assiut', 'Hurghada'];

// Granular admin permission keys. Super Admin toggles these per admin.
const ADMIN_PERMISSIONS = [
  { key: 'orders',     label: 'Orders & Tracking' },
  { key: 'vendors',    label: 'Vendors' },
  { key: 'vouchers',   label: 'Vouchers & Offers' },
  { key: 'promotions', label: 'Main Page Sales' },
  { key: 'finances',   label: 'Finances' },
  { key: 'staff',      label: 'Staff' },
  { key: 'products',   label: 'Products & Editing' },
];

const ADMINS = [
  { id: 'a1', name: 'Hassan Rashad', email: 'super@ashtry.com',   password: 'super123',   role: 'super', active: true,
    perms: { orders: true, vendors: true, vouchers: true, promotions: true, finances: true, staff: true, products: true } },
  { id: 'a2', name: 'Nour Khaled',   email: 'admin@ashtry.com',   password: 'admin123',   role: 'admin', active: true,
    perms: { orders: true, vendors: true, vouchers: true, promotions: true, finances: true, staff: true, products: true } },
  { id: 'a3', name: 'Omar Saeed',    email: 'ops@ashtry.com',     password: 'ops123',     role: 'admin', active: true,
    perms: { orders: true, vendors: true, vouchers: false, promotions: false, finances: false, staff: false, products: false } },
  { id: 'a4', name: 'Salma Fathy',   email: 'finance@ashtry.com', password: 'finance123', role: 'admin', active: true,
    perms: { orders: false, vendors: false, vouchers: true, promotions: false, finances: true, staff: true, products: false } },
];

const STAFF = [
  { id: 's1', name: 'Hassan Rashad',  role: 'Head of Operations',  dept: 'Operations', salary: 42000, status: 'Active' },
  { id: 's2', name: 'Nour Khaled',    role: 'Marketplace Manager', dept: 'Marketplace', salary: 31000, status: 'Active' },
  { id: 's3', name: 'Omar Saeed',     role: 'Logistics Lead',      dept: 'Operations', salary: 24000, status: 'Active' },
  { id: 's4', name: 'Salma Fathy',    role: 'Finance Analyst',     dept: 'Finance',    salary: 22000, status: 'Active' },
  { id: 's5', name: 'Youssef Hany',   role: 'Growth & Offers',     dept: 'Marketing',  salary: 26000, status: 'Active' },
  { id: 's6', name: 'Mona Adel',      role: 'Customer Support',    dept: 'Support',    salary: 12500, status: 'Active' },
  { id: 's7', name: 'Ali Hamdy',      role: 'Customer Support',    dept: 'Support',    salary: 12500, status: 'On leave' },
  { id: 's8', name: 'Farida Sobhy',   role: 'Front-end Engineer',  dept: 'Tech',       salary: 33000, status: 'Active' },
];

function createVouchers(now) {
  return [
    { code: 'WELCOME10', type: 'percent', value: 10, minSpend: 0,   scope: 'all',         maxDiscount: 300, limit: 1000, used: 312, expires: new Date(now + 60 * DAY).toISOString().slice(0, 10), active: true },
    { code: 'ASHTRY50',  type: 'fixed',   value: 50, minSpend: 500, scope: 'all',         maxDiscount: null, limit: 500, used: 141, expires: new Date(now + 30 * DAY).toISOString().slice(0, 10), active: true },
    { code: 'ELEC15',    type: 'percent', value: 15, minSpend: 1000, scope: 'electronics', maxDiscount: 750, limit: 200, used: 88, expires: new Date(now + 14 * DAY).toISOString().slice(0, 10), active: true },
    { code: 'SUMMER25',  type: 'percent', value: 25, minSpend: 0,   scope: 'fashion',     maxDiscount: 400, limit: 300, used: 300, expires: new Date(now - 40 * DAY).toISOString().slice(0, 10), active: false },
  ];
}

function createPromotions(now) {
  return {
    hero: {
      visible: true,
      eyebrow: 'Red Friday',
      title: 'Biggest sale of the year',
      subtitle: '19 – 30 Nov · up to 50% off across every department',
      cta: 'Shop the sale',
      ctaCategory: 'all',
      productId: 'p90',
    },
    flash: { enabled: true, title: 'Flash Sale', percent: 20, endsAt: now + 9 * 60 * 60 * 1000, productIds: ['p100', 'p90', 'p7', 'p51', 'p186', 'p107'] },
    deals: [
      { productId: 'p123', percent: 10, enabled: true },
      { productId: 'p66',  percent: 15, enabled: true },
      { productId: 'p173', percent: 12, enabled: true },
      { productId: 'p160', percent: 18, enabled: true },
      { productId: 'p14',  percent: 12, enabled: true },
      { productId: 'p34',  percent: 8,  enabled: false },
    ],
    spotlight: ['electronics', 'fashion', 'home', 'beauty'],
  };
}

/* Builds ~12 months of realistic order history so every chart has real data. */
function generateOrders(now) {
  const rand = seededRandom(2026);
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  // Cheaper items sell more often
  const weighted = [];
  PRODUCTS.forEach(p => {
    const weight = p.stock === 0 ? 0 : p.price < 500 ? 6 : p.price < 2000 ? 4 : p.price < 8000 ? 2 : p.price < 40000 ? 1 : 0;
    for (let i = 0; i < weight; i++) weighted.push(p);
  });

  const orders = [];
  const total = 260;
  for (let i = 0; i < total; i++) {
    // more orders recently (growth curve)
    const ageDays = Math.floor(Math.pow(rand(), 1.35) * 360);
    const date = now - ageDays * DAY - Math.floor(rand() * DAY * 0.8);
    const items = [];
    const lineCount = 1 + Math.floor(rand() * 2.4);
    for (let j = 0; j < lineCount; j++) {
      const p = pick(weighted);
      if (items.find(it => it.productId === p.id)) continue;
      items.push({ productId: p.id, title: p.title, emoji: p.emoji, vendorId: p.vendorId, qty: 1 + Math.floor(rand() * (p.price < 600 ? 3 : 1.4)), price: p.price, cost: p.cost });
    }
    const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
    const discount = rand() < 0.18 ? Math.round(subtotal * 0.1) : 0;
    const shipping = subtotal >= 1000 ? 0 : 45;

    let status = 'Delivered';
    if (ageDays <= 1) status = 'Processing';
    else if (ageDays <= 3) status = rand() < 0.5 ? 'Shipped' : 'Processing';
    else if (ageDays <= 5) status = rand() < 0.5 ? 'Out for delivery' : 'Shipped';
    else if (rand() < 0.05) status = 'Cancelled';

    const isDemo = i % 37 === 0 || (ageDays <= 4 && i % 5 === 0);
    const name = isDemo ? DEMO_CUSTOMER.name : pick(CUSTOMER_NAMES);
    orders.push({
      id: 'ASH-' + (10000 + i),
      customerEmail: isDemo ? DEMO_CUSTOMER.email : name.toLowerCase().replace(' ', '.') + '@mail.com',
      customerName: name,
      city: isDemo ? DEMO_CUSTOMER.city : pick(CITIES),
      date: new Date(date).toISOString(),
      items, subtotal, discount, shipping,
      total: subtotal - discount + shipping,
      voucher: discount ? 'WELCOME10' : null,
      payment: rand() < 0.6 ? 'Cash on delivery' : 'Card',
      status,
      tracking: buildTracking(status, date),
    });
  }
  return orders.sort((a, b) => new Date(b.date) - new Date(a.date));
}

const ORDER_FLOW = ['Processing', 'Shipped', 'Out for delivery', 'Delivered'];

function buildTracking(status, start) {
  if (status === 'Cancelled') return [{ status: 'Processing', at: new Date(start).toISOString() }, { status: 'Cancelled', at: new Date(start + DAY).toISOString() }];
  const steps = ORDER_FLOW.slice(0, ORDER_FLOW.indexOf(status) + 1);
  return steps.map((s, i) => ({ status: s, at: new Date(start + i * DAY * 1.2).toISOString() }));
}

/* The full first-run state. Store.reset() calls this again. */
function createSeedState() {
  const now = Date.now();
  const products = PRODUCTS.map(p => ({
    ...p,
    description: PRODUCT_BLURBS[p.category],
    published: true,
    createdAt: new Date(now - 200 * DAY).toISOString(),
  }));
  return {
    version: 1,
    products,
    vendors: VENDORS.map(v => ({ ...v })),
    users: [{ ...DEMO_CUSTOMER }],
    admins: ADMINS.map(a => ({ ...a, perms: { ...a.perms } })),
    staff: STAFF.map(s => ({ ...s })),
    vouchers: createVouchers(now),
    promotions: createPromotions(now),
    orders: generateOrders(now),
    settings: { allowSignup: true, minPasswordLength: 8, allowVendorLogin: true, adminSessionHours: 8 },
    cart: [],            // [{ productId, qty }]
    appliedVoucher: null,
    wishlist: [],
    recent: [],          // recently visited product ids, newest first
    session: { customer: null, vendor: null, admin: null, superAdmin: null },
  };
}
