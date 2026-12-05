import { getSupabaseServer, type Category, type Product } from '@/lib/supabase';
import { AdminProductsClient } from '@/components/admin/AdminProductsClient';

export default async function AdminProductsPage() {
  let products: Product[] = [];
  let categories: Category[] = [];
  try {
    const supabase = getSupabaseServer();
    const [{ data, error }, { data: categoryData }] = await Promise.all([supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true }), supabase.from('categories').select('*').order('sort_order')]);
    if (!error && data) {
      products = data as Product[];
    }
    if (categoryData) categories = categoryData as Category[];
  } catch {
    // database not yet configured
  }

  return <AdminProductsClient products={products} categories={categories} />;
}
