-- The home page opens with the craft film. This picture is its first frame. A picture the owner has chosen is left alone.
update public.banners set image = '/images/craft-film-still.jpg',
  image_alt = 'An elderly craftsman sewing burgundy cloth at a hand-turned machine, in a room of carved wood and embroidered shawls'
  where placement = 'hero' and image = '/images/teal-velvet.png';
