-- Starting content. Everything here comes from the existing SARTÉ site or its photographs.
-- Products are unpublished drafts with no price: the owner completes and publishes them.

insert into public.settings (key, value) values
('store', '{"name":"Outfits by SARTÉ","phone":"+91 94693 67861","whatsapp":"919469367861","email":"","address":"Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh, Srinagar, Jammu and Kashmir 190008","hours":"","gstin":"","currency":"INR"}'),
('home', '{"headline":"Dress beyond the expected","intro":"Velvet, zari and hand-finished embroidery from a boutique in Rajbagh, Srinagar.","brand_title":"Come closer","brand_body":"The right piece can change the way a moment feels. SARTÉ brings a considered selection of fashion into one boutique, where you can take your time, look closer and find what speaks to you."}'),
('announcement', '{"text":"","link":"","active":false}'),
('tax', '{"rate_bps":0,"inclusive":true}'),
('checkout', '{"cod_enabled":false}'),
('social', '{"instagram":"","facebook":"","youtube":"","pinterest":""}');

insert into public.categories (slug, name, description, image, sort) values
('velvet', 'Velvet', 'Velvet in deep, saturated colour.', '/images/teal-seated.png', 1),
('embroidered', 'Embroidered', 'Zari and thread work at the neckline, shoulder and cuff.', '/images/navy-detail.png', 2),
('occasion', 'Occasion', 'Layered embellishment for ceremonies and celebrations.', '/images/bridal-detail.jpg', 3);

insert into public.collections (slug, name, note, description, image, image_alt, secondary_image, secondary_alt, featured, sort) values
('colour-in-full', 'Colour, in full', 'A study in jewel-toned blue', 'A richly coloured look, framed by considered embroidery and the soft sheen of velvet.', '/images/teal-seated.png', 'Teal velvet ensemble with gold-toned embroidery, photographed seated', '/images/teal-velvet.png', 'Teal velvet ensemble with gold-toned embroidery, photographed in profile', true, 1),
('the-occasion-edit', 'The occasion edit', 'A closer look at ceremonial dressing', 'Layered embellishment, soft drape and a quiet play of light.', '/images/bridal-detail.jpg', 'Formal ivory ensemble with layered gold-toned embellishment and a sheer veil', '/images/bridal-veil.jpg', 'Embellished green and gold veil over an ivory ensemble beneath a chandelier', true, 2),
('details-worth-a-closer-look', 'Details worth a closer look', 'Embroidery, texture, finish', 'From the line of the neckline to the finish at the cuff, the small details make this look.', '/images/navy-detail.png', 'Gold embroidery and green edging on a dark outfit, photographed up close', '/images/navy-editorial.png', 'Dark ensemble with gold embroidery in a wood-lined interior', true, 3);

insert into public.products (slug, name, summary, category_id, featured) values
('teal-velvet-kurta-set', 'Teal velvet kurta with organza dupatta', 'Teal velvet with a zari neckline and cuffs, shown with a midnight organza dupatta.', (select id from public.categories where slug = 'velvet'), true),
('navy-kurta-with-shawl', 'Navy kurta with embroidered shawl', 'Dark ground with gold embroidery at the shawl border and cuffs, finished with a green edge.', (select id from public.categories where slug = 'embroidered'), true),
('red-embroidered-kurta', 'Red kurta with zari trim', 'Bright red with black and gold trim at the placket, cuffs and pocket.', (select id from public.categories where slug = 'embroidered'), true),
('sage-velvet-kurta-set', 'Sage velvet kurta with blue dupatta', 'Grey-green velvet with turquoise and gold beadwork, shown with a pale blue dupatta.', (select id from public.categories where slug = 'velvet'), false),
('ivory-and-green-ensemble', 'Ivory ensemble with green and gold veil', 'Soft ivory beneath a sheer veil with a green and gold floral border.', (select id from public.categories where slug = 'occasion'), false);

insert into public.product_images (product_id, url, alt, sort)
select p.id, v.url, v.alt, v.sort from (values
('teal-velvet-kurta-set', '/images/teal-velvet.png', 'Teal velvet kurta with a gold embroidered neckline, worn in profile', 0),
('teal-velvet-kurta-set', '/images/teal-seated.png', 'Teal velvet kurta with a midnight organza dupatta, worn seated', 1),
('navy-kurta-with-shawl', '/images/navy-balcony.png', 'Navy kurta and shawl with pale gold embroidery, worn on a wooden balcony', 0),
('navy-kurta-with-shawl', '/images/navy-seated.png', 'Navy kurta and shawl worn seated in a wood-panelled interior', 1),
('navy-kurta-with-shawl', '/images/navy-detail.png', 'Close view of gold embroidery and green edging at the cuffs', 2),
('navy-kurta-with-shawl', '/images/navy-editorial.png', 'Navy kurta and shawl worn seated, looking down', 3),
('red-embroidered-kurta', '/images/red-ensemble.png', 'Red kurta with black and gold trim at the neckline and cuffs', 0),
('red-embroidered-kurta', '/images/red-detail.png', 'Close view of the embroidered cuff on the red kurta', 1),
('sage-velvet-kurta-set', '/images/silver-blue-embroidery.jpg', 'Sage velvet kurta with turquoise beadwork and a pale blue dupatta', 0),
('ivory-and-green-ensemble', '/images/bridal-detail.jpg', 'Ivory ensemble with a green and gold embroidered veil, close view', 0),
('ivory-and-green-ensemble', '/images/bridal-veil.jpg', 'Sheer veil with a green and gold floral border beneath a chandelier', 1)
) as v(slug, url, alt, sort) join public.products p on p.slug = v.slug;

insert into public.collection_products (collection_id, product_id)
select c.id, p.id from (values
('colour-in-full', 'teal-velvet-kurta-set'), ('colour-in-full', 'sage-velvet-kurta-set'),
('the-occasion-edit', 'ivory-and-green-ensemble'),
('details-worth-a-closer-look', 'navy-kurta-with-shawl'), ('details-worth-a-closer-look', 'red-embroidered-kurta')
) as v(c, p) join public.collections c on c.slug = v.c join public.products p on p.slug = v.p;

insert into public.banners (placement, title, body, image, image_alt, link_label, link_url, sort) values
('hero', 'Teal velvet', '', '/images/teal-velvet.png', 'Teal velvet kurta with a gold embroidered neckline', '', '/collections/colour-in-full', 1),
('hero', 'Red and zari', '', '/images/red-ensemble.png', 'Red kurta with black and gold trim', '', '/collections/details-worth-a-closer-look', 2),
('hero', 'Navy and gold', '', '/images/navy-seated.png', 'Navy kurta and shawl with gold embroidery', '', '/collections/details-worth-a-closer-look', 3),
('feature', 'The occasion edit', 'Layered embellishment, soft drape and a quiet play of light.', '/images/bridal-detail.jpg', 'Hennaed hand holding roses against green and gold embroidery', 'See the edit', '/collections/the-occasion-edit', 1);

insert into public.testimonials (author, quote, source, rating) values
('Sumaica Mehraj', 'One stop shop for luxury ensemble. Irresistible collection. Handmade with love.', 'Google review', 5);

insert into public.faqs (question, answer, sort) values
('Where is the boutique?', 'Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh, Srinagar. The contact page has a map and directions.', 1),
('Can I collect my order from the boutique?', 'Yes. In-store pickup is available alongside delivery. Call or message us to arrange a time.', 2),
('How do I ask about a piece I saw in a photograph?', 'Send us a message on WhatsApp or use the contact form and tell us which photograph you mean.', 3);

insert into public.nav_links (placement, label, url, sort) values
('header', 'New in', '/new', 1), ('header', 'Shop', '/shop', 2), ('header', 'Collections', '/collections', 3),
('header', 'Lookbook', '/lookbook', 4), ('header', 'About', '/about', 5),
('footer', 'Contact', '/contact', 1), ('footer', 'Questions', '/faq', 2), ('footer', 'Track an order', '/track', 3),
('footer', 'Size guide', '/size-guide', 4), ('footer', 'Customer reviews', '/reviews', 5);

-- Left empty and unpublished on purpose. These need the owner's decisions.
insert into public.pages (slug, title) values
('shipping', 'Shipping policy'), ('returns', 'Returns and refunds'), ('privacy', 'Privacy policy'),
('terms', 'Terms and conditions'), ('size-guide', 'Size guide');

-- Pickup is a real service of the boutique, but ordering stays closed until the owner switches a method on.
insert into public.shipping_methods (name, description, fee_paise, is_pickup, sort, active) values
('Collect from the boutique', 'Rajbagh, Srinagar', 0, true, 1, false);
