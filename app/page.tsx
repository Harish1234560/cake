import { HomeContent } from '@/components/HomeContent';
import { getSupabasePublicServer, type Category, type Product } from '@/lib/supabase';
import { PRODUCT_IMAGES } from '@/lib/config';

export const dynamic = 'force-dynamic';

type Catalog = {
  products: Product[];
  categories: Category[];
  status: 'ready' | 'empty' | 'unavailable';
};

const FALLBACK_CATEGORIES: Category[] = [
  { id: 'birthday', slug: 'birthday', name: 'Birthday Cakes', description: 'Celebration cakes for birthdays and special moments.', image_url: null, is_active: true, sort_order: 1 },
  { id: 'chocolate', slug: 'chocolate', name: 'Chocolate Cakes', description: 'Rich chocolate cakes and ganache creations.', image_url: null, is_active: true, sort_order: 2 },
  { id: 'fruit-cream', slug: 'fruit-cream', name: 'Fruit & Cream Cakes', description: 'Light sponge cakes with fruit and whipped cream.', image_url: null, is_active: true, sort_order: 3 },
  { id: 'cupcakes', slug: 'cupcakes', name: 'Cupcakes & Jars', description: 'Individual treats and dessert jars.', image_url: null, is_active: true, sort_order: 4 },
];

const FALLBACK_PRODUCTS: Product[] = ([
  ['chocolate-truffle', 'Chocolate Truffle Cake', 'chocolate', 'Rich chocolate sponge layered with smooth chocolate ganache.', 'https://images.pexels.com/photos/34802626/pexels-photo-34802626.jpeg?auto=compress&cs=tinysrgb&w=900', 1, 450],
  ['black-forest', 'Black Forest Cake', 'chocolate', 'Chocolate sponge layered with whipped cream, cherries, and chocolate shavings.', 'https://images.pexels.com/photos/8802102/pexels-photo-8802102.jpeg?auto=compress&cs=tinysrgb&w=900', 2, 350],
  ['red-velvet', 'Red Velvet Cake', 'birthday', 'Soft red velvet sponge topped with creamy frosting.', 'https://images.pexels.com/photos/38774006/pexels-photo-38774006.jpeg?auto=compress&cs=tinysrgb&w=900', 3, 450],
  ['butterscotch', 'Butterscotch Cake', 'birthday', 'Butterscotch cream cake topped with crunchy caramel praline.', 'https://images.pexels.com/photos/2688948/pexels-photo-2688948.jpeg?auto=compress&cs=tinysrgb&w=900', 4, 350],
  ['pineapple-cream', 'Pineapple Cake', 'fruit-cream', 'Light vanilla sponge with pineapple filling and whipped cream.', 'https://images.pexels.com/photos/13963474/pexels-photo-13963474.jpeg?auto=compress&cs=tinysrgb&w=900', 5, 350],
  ['vanilla-cream', 'Vanilla Cream Cake', 'fruit-cream', 'Classic vanilla sponge with smooth, light whipped cream.', 'https://images.pexels.com/photos/4110001/pexels-photo-4110001.jpeg?auto=compress&cs=tinysrgb&w=900', 6, 300],
  ['choco-chip', 'Choco Chip Cake', 'chocolate', 'Chocolate cream cake decorated with chocolate chips.', 'https://images.pexels.com/photos/32789044/pexels-photo-32789044.jpeg?auto=compress&cs=tinysrgb&w=900', 7, 400],
  ['white-forest', 'White Forest Cake', 'birthday', 'Soft vanilla sponge layered with cream, white chocolate, and cherries.', 'https://images.pexels.com/photos/38908935/pexels-photo-38908935.jpeg?auto=compress&cs=tinysrgb&w=900', 8, 400],
  ['blueberry', 'Blueberry Cake', 'fruit-cream', 'Creamy cake filled with blueberry sauce and topped with blueberries.', 'https://images.pexels.com/photos/18254197/pexels-photo-18254197.jpeg?auto=compress&cs=tinysrgb&w=900', 9, 400],
  ['fresh-fruit', 'Fresh Fruit Cake', 'fruit-cream', 'Light sponge cake topped with fresh seasonal fruits and whipped cream.', 'https://images.pexels.com/photos/3913295/pexels-photo-3913295.jpeg?auto=compress&cs=tinysrgb&w=900', 10, 500],
  ['oreo-cream', 'Oreo Cream Cake', 'chocolate', 'Cookies-and-cream cake topped with crushed Oreo cookies.', 'https://images.pexels.com/photos/14969996/pexels-photo-14969996.jpeg?auto=compress&cs=tinysrgb&w=900', 11, 450],
  ['chocolate-almond', 'Chocolate Almond Cake', 'chocolate', 'Rich chocolate cake topped with roasted almonds and chocolate ganache.', 'https://images.pexels.com/photos/34427519/pexels-photo-34427519.jpeg?auto=compress&cs=tinysrgb&w=900', 12, 500],
  ['strawberry', 'Strawberry Cake', 'fruit-cream', 'Soft sponge cake layered with strawberry filling and whipped cream.', 'https://images.pexels.com/photos/11842159/pexels-photo-11842159.jpeg?auto=compress&cs=tinysrgb&w=900', 13, 350],
  ['death-by-chocolate', 'Death by Chocolate Cake', 'chocolate', 'An indulgent chocolate cake with rich chocolate layers and ganache.', 'https://images.pexels.com/photos/10249461/pexels-photo-10249461.jpeg?auto=compress&cs=tinysrgb&w=900', 14, 500],
  ['rasmalai', 'Rasmalai Cake', 'birthday', 'Indian-inspired cream cake infused with rasmalai flavours, saffron, and pistachios.', 'https://images.pexels.com/photos/29177190/pexels-photo-29177190.jpeg?auto=compress&cs=tinysrgb&w=900', 15, 550],
] as Array<[string, string, string, string, string, number, number]>).map(([slug, name, category, description, baseImageUrl, sortOrder, price]) => ({
  id: slug,
  slug,
  name,
  category,
  description,
  base_image_url: baseImageUrl,
  gallery: null,
  tag: null,
  featured: sortOrder <= 3,
  in_stock: true,
  eggless_available: true,
  eggless_extra_price: 50,
  allows_message: true,
  allows_photo: false,
  lead_time_hours: 6,
  variants: [{ label: '500 g', price }],
  flavours: null,
  sort_order: sortOrder,
  is_active: true,
  stock_quantity: null,
})) as Product[];

function fallbackCatalog(): Catalog {
  return { products: FALLBACK_PRODUCTS, categories: FALLBACK_CATEGORIES, status: 'ready' };
}

async function getCatalog(): Promise<Catalog> {
  if (
    !(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) ||
    !(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  ) {
    return fallbackCatalog();
  }
  try {
    const supabase = getSupabasePublicServer();
    const [productResult, categoryResult] = await Promise.all([
      supabase.from('products').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    ]);
    if (productResult.error) {
      console.warn('Product catalog unavailable; using fallback products.', {
        code: productResult.error.code,
        message: productResult.error.message,
        details: productResult.error.details,
        hint: productResult.error.hint,
      });
      return fallbackCatalog();
    }
    if (categoryResult.error) {
      console.error('Unable to load product categories:', categoryResult.error);
    }
    const products = ((productResult.data || []) as Product[]).map((product) => {
      const localImage = PRODUCT_IMAGES[product.slug as keyof typeof PRODUCT_IMAGES];
      return localImage && product.base_image_url.includes('picsum.photos')
        ? { ...product, base_image_url: localImage }
        : product;
    });
    return {
      products,
      categories: (categoryResult.data || []) as Category[],
      status: products.length ? 'ready' : 'empty',
    };
  } catch (error) {
    console.error('Unable to connect to the product catalog:', error);
    return fallbackCatalog();
  }
}

export default async function HomePage() {
  const { products, categories, status } = await getCatalog();
  return <HomeContent products={products} categories={categories} catalogStatus={status} />;
}
