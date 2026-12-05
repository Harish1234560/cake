'use client';

import { useState } from 'react';
import type { Category, Product } from '@/lib/supabase';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';

export function AdminProductsClient({ products: initial, categories: initialCategories }: { products: Product[]; categories: Category[] }) {
  const [products, setProducts] = useState(initial);
  const [categories, setCategories] = useState(initialCategories);
  const [editing, setEditing] = useState<Product | null>(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [categorySlug, setCategorySlug] = useState('');

  const toggleStock = async (id: string, inStock: boolean) => {
    const response = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, in_stock: !inStock }),
    });
    if (!response.ok) { setMessage('Stock update failed. Refresh and try again.'); return; }
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, in_stock: !inStock } : p)));
  };

  const saveEdit = async (updated: Product) => {
    const response = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: updated.id,
        name: updated.name,
        description: updated.description,
        variants: updated.variants,
        category: updated.category,
        base_image_url: updated.base_image_url,
        is_active: updated.is_active,
        stock_quantity: updated.stock_quantity,
      }),
    });
    const result = await response.json();
    if (!response.ok) { setMessage(result.error || 'Product update failed.'); return; }
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? result.product : p)));
    setEditing(null);
    setMessage('Product saved.');
  };

  return (
    <div className="px-4 md:px-8 pb-12">
      <div className="mx-auto max-w-content">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-display text-2xl">Products ({products.length})</h1>
          <button onClick={() => setCreating(true)} className="pill-btn pill-btn-primary">New product</button>
        </div>
        {message && <p role="status" className="mb-4 text-sm text-accent">{message}</p>}

        <section className="border border-border rounded-card p-4 mb-6" aria-labelledby="categories-heading">
          <h2 id="categories-heading" className="font-display text-lg mb-3">Categories</h2>
          <div className="flex flex-wrap gap-2 mb-4">
            {categories.map((category) => <button key={category.id} className="pill-btn text-xs"
              onClick={async () => {
                const response = await fetch('/api/admin/categories', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ id: category.id, is_active: !category.is_active }) });
                if (response.ok) setCategories((prev) => prev.map((c) => c.id === category.id ? { ...c, is_active: !c.is_active } : c));
                else setMessage('Could not update category.');
              }}>
              {category.name} · {category.is_active ? 'Published' : 'Hidden'}
            </button>)}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input className="input-field" placeholder="Category name" value={categoryName} onChange={(e) => {
              const value = e.target.value; setCategoryName(value);
              setCategorySlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
            }} />
            <button className="pill-btn" disabled={!categoryName || !categorySlug} onClick={async () => {
              const response = await fetch('/api/admin/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: categoryName, slug: categorySlug }) });
              const result = await response.json();
              if (response.ok) { setCategories((prev) => [...prev, result.category]); setCategoryName(''); setCategorySlug(''); setMessage('Category created.'); }
              else setMessage(result.error || 'Could not create category.');
            }}>Add category</button>
          </div>
          <p className="text-xs text-muted mt-2">Categories with products cannot be deleted. Hide a category to remove it from the storefront filters.</p>
        </section>

        <div className="space-y-3">
          {products.map((product) => (
            <div key={product.id} className="border border-border rounded-card p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-display text-base">{product.name}</p>
                  <p className="text-xs text-muted">{product.category}</p>
                  <p className="text-sm tabular-nums mt-1">
                    {product.variants.map((v) => `${v.label}: ${formatINR(v.price)}`).join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setEditing(product)}
                    className="pill-btn text-xs"
                  >
                    Edit
                  </button>
                  <button onClick={async () => {
                    const response = await fetch(`/api/admin/products?id=${product.id}`, { method: 'DELETE' });
                    if (response.ok) setProducts((prev) => prev.filter((p) => p.id !== product.id));
                    else setMessage('Could not archive this product.');
                  }} className="pill-btn text-xs">Archive</button>
                  <button
                    onClick={() => toggleStock(product.id, product.in_stock)}
                    disabled={product.stock_quantity !== null}
                    className={cn(
                      'relative h-7 w-12 rounded-full transition-colors min-w-[48px] disabled:cursor-not-allowed disabled:opacity-40',
                      product.in_stock ? 'bg-accent' : 'bg-foreground/20'
                    )}
                    role="switch"
                    aria-checked={product.in_stock}
                    aria-label={`Toggle ${product.name} stock`}
                  >
                    <span
                      className={cn(
                        'absolute top-1 h-5 w-5 rounded-full bg-foreground transition-transform',
                        product.in_stock ? 'translate-x-6' : 'translate-x-1'
                      )}
                    />
                  </button>
                  <span className={cn('text-xs', product.in_stock ? 'text-success' : 'text-error')}>
                    {product.stock_quantity !== null ? `${product.stock_quantity} tracked` : product.in_stock ? 'In Stock' : 'Sold Out'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {editing && (
          <EditModal product={editing} onSave={saveEdit} onClose={() => setEditing(null)} />
        )}
        {creating && <CreateModal onClose={() => setCreating(false)} onCreated={(product) => {
          setProducts((prev) => [...prev, product]); setCreating(false); setMessage('Product created.');
        }} onError={setMessage} />}
      </div>
    </div>
  );
}

function CreateModal({ onClose, onCreated, onError }: {
  onClose: () => void;
  onCreated: (product: Product) => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('chocolate');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [variantText, setVariantText] = useState('500 g:890');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    const variants = variantText.split(',').map((entry) => {
      const [label, price] = entry.split(':'); return { label: label?.trim(), price: Number(price) };
    });
    setSaving(true);
    const response = await fetch('/api/admin/products', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, name, category, description, base_image_url: image, variants }),
    });
    const result = await response.json(); setSaving(false);
    if (!response.ok) { onError(result.error || 'Could not create product.'); return; }
    onCreated(result.product as Product);
  };
  return <>
    <div className="fixed inset-0 z-[100] bg-background/80" onClick={onClose} />
    <div className="fixed left-1/2 top-1/2 z-[101] -translate-x-1/2 -translate-y-1/2 w-full max-w-lg border border-border rounded-card bg-surface p-6 max-h-[90vh] overflow-y-auto">
      <h2 className="font-display text-lg mb-4">New product</h2>
      <div className="space-y-3">
        <input className="input-field" placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input-field" placeholder="slug, e.g. lemon-cake" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} />
        <input className="input-field" placeholder="Existing category slug" value={category} onChange={(e) => setCategory(e.target.value.toLowerCase())} />
        <input className="input-field" placeholder="Public image URL" value={image} onChange={(e) => setImage(e.target.value)} />
        <ImageUpload onUploaded={setImage} />
        <textarea className="input-field" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <input className="input-field" placeholder="Variants: 500 g:890, 1 kg:1490" value={variantText} onChange={(e) => setVariantText(e.target.value)} />
        <div className="flex gap-2"><button onClick={onClose} className="pill-btn flex-1">Cancel</button>
          <button disabled={saving} onClick={submit} className="pill-btn pill-btn-primary flex-1">{saving ? 'Saving…' : 'Create'}</button></div>
      </div>
    </div>
  </>;
}

function EditModal({
  product,
  onSave,
  onClose,
}: {
  product: Product;
  onSave: (p: Product) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description);
  const [variants, setVariants] = useState(product.variants);
  const [category, setCategory] = useState(product.category);
  const [image, setImage] = useState(product.base_image_url);
  const [active, setActive] = useState(product.is_active);
  const [stock, setStock] = useState<number | null>(product.stock_quantity);

  const handleSave = () => {
    onSave({ ...product, name, description, variants, category, base_image_url: image, is_active: active, stock_quantity: stock });
  };

  return (
    <>
      <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed left-1/2 top-1/2 z-[101] -translate-x-1/2 -translate-y-1/2 w-full max-w-md md:max-w-lg border border-border rounded-card bg-surface p-6 max-h-[90vh] overflow-y-auto no-scrollbar">
        <h2 className="font-display text-lg mb-4">Edit Product</h2>
        <div className="space-y-4">
          <label className="block text-xs uppercase tracking-caption text-accent">Category slug
            <input value={category} onChange={(e) => setCategory(e.target.value.toLowerCase())} className="input-field mt-2" />
          </label>
          <label className="block text-xs uppercase tracking-caption text-accent">Image URL
            <input value={image} onChange={(e) => setImage(e.target.value)} className="input-field mt-2" />
          </label>
          <ImageUpload onUploaded={setImage} />
          <label className="block text-xs uppercase tracking-caption text-accent">Tracked stock quantity (leave blank for untracked)
            <input type="number" min="0" value={stock ?? ''} onChange={(e) => setStock(e.target.value === '' ? null : Number(e.target.value))} className="input-field mt-2" />
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Published</label>
          <div>
            <label className="block text-xs uppercase tracking-caption text-accent mb-2">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-caption text-accent mb-2">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              rows={3} className="input-field resize-none" />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-caption text-accent mb-2">Variants</label>
            <div className="space-y-2">
              {variants.map((v, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    value={v.label}
                    onChange={(e) => setVariants(prev => prev.map((pv, pi) => pi === i ? { ...pv, label: e.target.value } : pv))}
                    className="input-field flex-1"
                  />
                  <input
                    type="number"
                    value={v.price}
                    onChange={(e) => setVariants(prev => prev.map((pv, pi) => pi === i ? { ...pv, price: parseInt(e.target.value) || 0 } : pv))}
                    className="input-field w-28"
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button onClick={onClose} className="pill-btn flex-1">Cancel</button>
            <button onClick={handleSave} className="pill-btn pill-btn-primary flex-1">Save</button>
          </div>
        </div>
      </div>
    </>
  );
}

function ImageUpload({ onUploaded }: { onUploaded: (url: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true); setError('');
    const form = new FormData(); form.set('file', file);
    try {
      const response = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Upload failed.');
      onUploaded(result.url);
    } catch (err) { setError(err instanceof Error ? err.message : 'Upload failed.'); }
    finally { setUploading(false); }
  };
  return <div>
    <label className="block text-xs text-muted">Upload a product image (JPG, PNG, WebP, max 5 MB)
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(e) => void upload(e.target.files?.[0])} className="mt-2 block w-full text-sm" />
    </label>
    {uploading && <p className="text-xs text-muted mt-1">Uploading…</p>}
    {error && <p role="alert" className="text-xs text-error mt-1">{error}</p>}
  </div>;
}
