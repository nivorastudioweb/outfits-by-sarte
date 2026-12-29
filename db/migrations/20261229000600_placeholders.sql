-- Every photograph gives way to a placeholder that says what belongs there. A photograph the owner has already chosen is left alone.
update public.banners b set image = v.next, image_alt = v.alt from (values
  ('feature', 1, '/images/red-ensemble.png', '/images/placeholder-home-feature.png', 'Placeholder. Home page, photo 6 goes here'),
  ('lookbook', 1, '/images/teal-velvet.png', '/images/placeholder-lookbook-1.png', 'Placeholder. Lookbook, photo 2 goes here'),
  ('lookbook', 2, '/images/red-detail.png', '/images/placeholder-lookbook-2.png', 'Placeholder. Lookbook, photo 3 goes here'),
  ('lookbook', 3, '/images/navy-balcony.png', '/images/placeholder-lookbook-3.png', 'Placeholder. Lookbook, photo 4 goes here'),
  ('lookbook', 4, '/images/bridal-detail.jpg', '/images/placeholder-lookbook-4.png', 'Placeholder. Lookbook, photo 5 goes here'),
  ('lookbook', 5, '/images/teal-seated.png', '/images/placeholder-lookbook-5.png', 'Placeholder. Lookbook, photo 6 goes here'),
  ('lookbook', 6, '/images/navy-detail.png', '/images/placeholder-lookbook-6.png', 'Placeholder. Lookbook, photo 7 goes here'),
  ('lookbook', 7, '/images/red-ensemble.png', '/images/placeholder-lookbook-7.png', 'Placeholder. Lookbook, photo 8 goes here'),
  ('lookbook', 8, '/images/silver-blue-embroidery.jpg', '/images/placeholder-lookbook-8.png', 'Placeholder. Lookbook, photo 9 goes here'),
  ('lookbook', 9, '/images/navy-editorial.png', '/images/placeholder-lookbook-9.png', 'Placeholder. Lookbook, photo 10 goes here'),
  ('lookbook', 10, '/images/bridal-veil.jpg', '/images/placeholder-lookbook-10.png', 'Placeholder. Lookbook, photo 11 goes here')
) as v(placement, sort, was, next, alt) where b.placement = v.placement and b.sort = v.sort and b.image = v.was;

update public.collections c set image = v.next, image_alt = v.alt from (values
  ('colour-in-full', '/images/teal-seated.png', '/images/placeholder-collection-1.png', 'Placeholder. Collection pages, photo 1 goes here'),
  ('the-occasion-edit', '/images/bridal-detail.jpg', '/images/placeholder-collection-2.png', 'Placeholder. Collection pages, photo 3 goes here'),
  ('details-worth-a-closer-look', '/images/navy-detail.png', '/images/placeholder-collection-3.png', 'Placeholder. Collection pages, photo 5 goes here')
) as v(slug, was, next, alt) where c.slug = v.slug and c.image = v.was;

update public.collections c set secondary_image = v.next, secondary_alt = v.alt from (values
  ('colour-in-full', '/images/teal-velvet.png', '/images/placeholder-collection-1-second.png', 'Placeholder. Collection pages, photo 2 goes here'),
  ('the-occasion-edit', '/images/bridal-veil.jpg', '/images/placeholder-collection-2-second.png', 'Placeholder. Collection pages, photo 4 goes here'),
  ('details-worth-a-closer-look', '/images/navy-editorial.png', '/images/placeholder-collection-3-second.png', 'Placeholder. Collection pages, photo 6 goes here')
) as v(slug, was, next, alt) where c.slug = v.slug and c.secondary_image = v.was;

update public.categories c set image = v.next from (values
  ('velvet', '/images/teal-seated.png', '/images/placeholder-category-velvet.png'),
  ('embroidered', '/images/navy-detail.png', '/images/placeholder-category-embroidered.png'),
  ('occasion', '/images/bridal-detail.jpg', '/images/placeholder-category-occasion.png')
) as v(slug, was, next) where c.slug = v.slug and c.image = v.was;

update public.product_images i set url = v.next, alt = v.alt from (values
  ('ivory-and-green-ensemble', 0, '/images/bridal-detail.jpg', '/images/placeholder-piece-ivory-and-green-ensemble-1.png', 'Placeholder. Ivory ensemble, main photo goes here'),
  ('ivory-and-green-ensemble', 1, '/images/bridal-veil.jpg', '/images/placeholder-piece-ivory-and-green-ensemble-2.png', 'Placeholder. Ivory ensemble, photo 2 goes here'),
  ('navy-kurta-with-shawl', 0, '/images/navy-balcony.png', '/images/placeholder-piece-navy-kurta-with-shawl-1.png', 'Placeholder. Navy kurta with shawl, main photo goes here'),
  ('navy-kurta-with-shawl', 1, '/images/navy-seated.png', '/images/placeholder-piece-navy-kurta-with-shawl-2.png', 'Placeholder. Navy kurta with shawl, photo 2 goes here'),
  ('navy-kurta-with-shawl', 2, '/images/navy-detail.png', '/images/placeholder-piece-navy-kurta-with-shawl-3.png', 'Placeholder. Navy kurta with shawl, photo 3 goes here'),
  ('navy-kurta-with-shawl', 3, '/images/navy-editorial.png', '/images/placeholder-piece-navy-kurta-with-shawl-4.png', 'Placeholder. Navy kurta with shawl, photo 4 goes here'),
  ('red-embroidered-kurta', 0, '/images/red-ensemble.png', '/images/placeholder-piece-red-embroidered-kurta-1.png', 'Placeholder. Red kurta, main photo goes here'),
  ('red-embroidered-kurta', 1, '/images/red-detail.png', '/images/placeholder-piece-red-embroidered-kurta-2.png', 'Placeholder. Red kurta, photo 2 goes here'),
  ('sage-velvet-kurta-set', 0, '/images/silver-blue-embroidery.jpg', '/images/placeholder-piece-sage-velvet-kurta-set-1.png', 'Placeholder. Sage velvet kurta, main photo goes here'),
  ('teal-velvet-kurta-set', 0, '/images/teal-velvet.png', '/images/placeholder-piece-teal-velvet-kurta-set-1.png', 'Placeholder. Teal velvet kurta, main photo goes here'),
  ('teal-velvet-kurta-set', 1, '/images/teal-seated.png', '/images/placeholder-piece-teal-velvet-kurta-set-2.png', 'Placeholder. Teal velvet kurta, photo 2 goes here')
) as v(slug, sort, was, next, alt), public.products p where p.slug = v.slug and i.product_id = p.id and i.sort = v.sort and i.url = v.was;
