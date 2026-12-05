INSERT INTO products (
  slug,
  name,
  category,
  description,
  base_image_url,
  variants,
  sort_order,
  is_active
)
VALUES
  ('chocolate-truffle', 'Chocolate Truffle Cake', 'chocolate', 'Rich chocolate sponge layered with smooth chocolate ganache.', 'https://images.pexels.com/photos/34802626/pexels-photo-34802626.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":450}]'::jsonb, 1, true),
  ('black-forest', 'Black Forest Cake', 'chocolate', 'Chocolate sponge layered with whipped cream, cherries, and chocolate shavings.', 'https://images.pexels.com/photos/8802102/pexels-photo-8802102.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":350}]'::jsonb, 2, true),
  ('red-velvet', 'Red Velvet Cake', 'birthday', 'Soft red velvet sponge topped with creamy frosting.', 'https://images.pexels.com/photos/38774006/pexels-photo-38774006.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":450}]'::jsonb, 3, true),
  ('butterscotch', 'Butterscotch Cake', 'birthday', 'Butterscotch cream cake topped with crunchy caramel praline.', 'https://images.pexels.com/photos/2688948/pexels-photo-2688948.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":350}]'::jsonb, 4, true),
  ('pineapple-cream', 'Pineapple Cake', 'fruit-cream', 'Light vanilla sponge with pineapple filling and whipped cream.', 'https://images.pexels.com/photos/13963474/pexels-photo-13963474.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":350}]'::jsonb, 5, true),
  ('vanilla-cream', 'Vanilla Cream Cake', 'fruit-cream', 'Classic vanilla sponge with smooth, light whipped cream.', 'https://images.pexels.com/photos/4110001/pexels-photo-4110001.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":300}]'::jsonb, 6, true),
  ('choco-chip', 'Choco Chip Cake', 'chocolate', 'Chocolate cream cake decorated with chocolate chips.', 'https://images.pexels.com/photos/32789044/pexels-photo-32789044.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":400}]'::jsonb, 7, true),
  ('white-forest', 'White Forest Cake', 'birthday', 'Soft vanilla sponge layered with cream, white chocolate, and cherries.', 'https://images.pexels.com/photos/38908935/pexels-photo-38908935.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":400}]'::jsonb, 8, true),
  ('blueberry', 'Blueberry Cake', 'fruit-cream', 'Creamy cake filled with blueberry sauce and topped with blueberries.', 'https://images.pexels.com/photos/18254197/pexels-photo-18254197.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":400}]'::jsonb, 9, true),
  ('fresh-fruit', 'Fresh Fruit Cake', 'fruit-cream', 'Light sponge cake topped with fresh seasonal fruits and whipped cream.', 'https://images.pexels.com/photos/3913295/pexels-photo-3913295.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":500}]'::jsonb, 10, true),
  ('oreo-cream', 'Oreo Cream Cake', 'chocolate', 'Cookies-and-cream cake topped with crushed Oreo cookies.', 'https://images.pexels.com/photos/14969996/pexels-photo-14969996.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":450}]'::jsonb, 11, true),
  ('chocolate-almond', 'Chocolate Almond Cake', 'chocolate', 'Rich chocolate cake topped with roasted almonds and chocolate ganache.', 'https://images.pexels.com/photos/34427519/pexels-photo-34427519.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":500}]'::jsonb, 12, true),
  ('strawberry', 'Strawberry Cake', 'fruit-cream', 'Soft sponge cake layered with strawberry filling and whipped cream.', 'https://images.pexels.com/photos/11842159/pexels-photo-11842159.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":350}]'::jsonb, 13, true),
  ('death-by-chocolate', 'Death by Chocolate Cake', 'chocolate', 'An indulgent chocolate cake with rich chocolate layers and ganache.', 'https://images.pexels.com/photos/10249461/pexels-photo-10249461.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":500}]'::jsonb, 14, true),
  ('rasmalai', 'Rasmalai Cake', 'birthday', 'Indian-inspired cream cake infused with rasmalai flavours, saffron, and pistachios.', 'https://images.pexels.com/photos/29177190/pexels-photo-29177190.jpeg?auto=compress&cs=tinysrgb&w=900', '[{"label":"500 g","price":550}]'::jsonb, 15, true)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  base_image_url = EXCLUDED.base_image_url,
  variants = EXCLUDED.variants,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active,
  updated_at = now();

UPDATE products
SET sort_order = 16, updated_at = now()
WHERE slug = 'mirror-glaze-chocolate';
