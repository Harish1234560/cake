import { HomeContent } from '@/components/HomeContent';
import { getSupabaseServer, type Category, type Product } from '@/lib/supabase';
import { PRODUCT_IMAGES } from '@/lib/config';

async function getCatalog(): Promise<{ products: Product[]; categories: Category[] }> {
  try {
    const supabase = getSupabaseServer();
    const [productResult, categoryResult] = await Promise.all([
      supabase.from('products').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    ]);
    if (productResult.error || categoryResult.error) return { products: [], categories: [] };
    const products = ((productResult.data || []) as Product[]).map((product) => {
      const localImage = PRODUCT_IMAGES[product.slug as keyof typeof PRODUCT_IMAGES];
      return localImage && product.base_image_url.includes('picsum.photos')
        ? { ...product, base_image_url: localImage }
        : product;
    });
    return { products, categories: (categoryResult.data || []) as Category[] };
  } catch {
    return { products: [], categories: [] };
  }
}

export default async function HomePage() {
  const { products, categories } = await getCatalog();
  return <HomeContent products={products} categories={categories} />;
}
