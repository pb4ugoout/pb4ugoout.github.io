/*
  Christmas wish list data.
  To add an item, copy one of the blocks below and edit it.
  - id: short unique slug. It is the key for the "claimed" status, so never
        change it once the item is live (changing it resets the claim).
  - priority: leave out by default. "top" shows a "Top pick" ribbon; only use it
              when specifically asked.
  - multiple: true = "the more the merrier" item; claiming is turned off for it.
  - image: product photo URL. Or set emoji: "🧦" to show an emoji instead.
  - details: short facts. Anything starting "Size" is highlighted for shoppers.
  - stores: put the best option first. "price" is shown as-is; leave it out
            for links that open a search instead of a specific listing.
*/
window.WISHLIST = {
  title: "Christmas Wish List",
  subtitle: "A few things I'd love this year. Each gift has a couple of places to buy it. If you buy something, please mark it as claimed so nobody doubles up (I won't peek!).",
  updated: "2026-11-30",
  claimNamespace: "ghostlytech-xmas-2026",
  items: [
    {
      id: "amedei-porcelana",
      name: "Amedei Porcelana 70% Dark Chocolate",
      category: "Treats",
      priority: "top",
      multiple: true,
      image: "https://m.media-amazon.com/images/I/81fujh+RaoL.jpg",
      description: "My favorite chocolate, a rare single-origin Venezuelan bar from Tuscany. I'd rather have a few bars of this than anything else on the list, so more is better!",
      details: ["50g (1.75 oz) bars", "More than one is welcome"],
      stores: [
        { name: "Chocosphere", price: "$21.99", note: "Single bar, US seller", url: "https://www.chocosphere.com/products/amedei-porcelana-70-percent-single-origin-bittersweet-dark-chocolate-bar-50g" },
        { name: "Bar & Cocoa", price: "$22.00", note: "Single bar, US seller", url: "https://barandcocoa.com/products/amedei-porcelana-70" },
        { name: "Amazon", price: "~$39.99", note: "2-pack (exact item)", url: "https://www.amazon.com/dp/B00BG2HNS8" }
      ]
    },
    {
      id: "hyperpixel-round",
      name: "Pimoroni HyperPixel 2.1 Round (Touch)",
      category: "Tech",
      priority: "top",
      image: "https://cdn.shopify.com/s/files/1/0174/1800/products/hyperpixel-round-2.jpg?v=1626443989",
      description: "A 2.1\" round 480×480 touchscreen display for Raspberry Pi. Great for a little smart-home dial or clock project.",
      details: ["Touch version", "Part # PIM579"],
      stores: [
        { name: "Pimoroni", price: "$48.00", note: "Maker's own store, ships from the UK", url: "https://shop.pimoroni.com/en-us/products/hyperpixel-round?variant=39381081882707" },
        { name: "PiShop.us", price: "$62.45", note: "US seller, faster shipping", url: "https://www.pishop.us/product/hyperpixel-2-1-round-hi-res-display-for-raspberry-pi/" },
        { name: "Newegg", price: "~$70", url: "https://www.newegg.com/p/3D0-002H-000A5" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Pimoroni+HyperPixel+2.1+Round+PIM579" }
      ]
    },
    {
      id: "rainbow-sandals",
      name: "Rainbow Sandals Double Layer Premier Leather (Arch Support)",
      category: "Clothing",
      image: "https://prod8rsstorage.blob.core.windows.net/catalog/06815/302ALTS0/302ALTS0-1CAFE.jpg",
      description: "The classic Rainbow leather flip-flop with an extra mid-sole layer for more cushion and arch support. Style 302ALTS.",
      details: ["Size: Men's X-Large (11–12)", "Color: Dark Brown", "Style 302ALTS"],
      stores: [
        { name: "Rainbow Sandals", price: "$79.00", note: "Official store, free shipping over $50", url: "https://www.rainbowsandals.com/product/302ALTS0" },
        { name: "Sports Basement", note: "Same sandal", url: "https://www.sportsbasement.com/products/premier-leather-double-layer" },
        { name: "Zappos", note: "Search results", url: "https://www.zappos.com/search?term=rainbow%20sandals%20double%20layer%20premier%20leather%20men" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Rainbow+Sandals+men%27s+double+layer+premier+leather+302ALTS" }
      ]
    },
    {
      id: "oxford-shirts",
      name: "Oxford Button-Down Shirts (any of these brands)",
      category: "Clothing",
      image: "https://s7d2.scene7.com/is/image/aeo/0153_3290_405_of",
      description: "Classic long-sleeve button-downs. I prefer the thicker oxford cotton. Any solid color or simple stripe works, and any of these brands is great.",
      details: ["Size: Large", "Thick oxford cotton preferred", "Regular / standard fit"],
      stores: [
        { name: "Old Navy", price: "$15.99", note: "Classic Fit Everyday Oxford (sale price)", url: "https://oldnavy.gap.com/browse/product.do?pid=689886022" },
        { name: "Gap", price: "$23.00", note: "Oxford Button-Down Shirt (sale price)", url: "https://www.gap.com/browse/product.do?pid=619568022" },
        { name: "American Eagle", price: "$32.97", note: "AE Standard Fit Oxford (sale price)", url: "https://www.ae.com/us/en/p/men/tops/shirts-flannels/ae-standard-fit-oxford-button-up-shirt/0153_3290_405" }
      ]
    },
    /* ---------- Graphic tees: one card, each design claimable on its own ---------- */
    {
      id: "graphic-tees",
      name: "Nerdy Graphic Tees",
      category: "Clothing",
      description: "Any of these designs would be great, and more than one is welcome. Each design can be claimed separately.",
      details: ["Size: Large", "Style: Premium Tee (on TeePublic)"],
      options: [
        { id: "tee-star-trek-wars-logo", name: "\"Star Trek\" in the Star Wars logo", store: "TeePublic", note: "Pick “Premium Tee”, size L", image: "https://images.teepublic.com/derived/production/designs/88854663_0/1773269274/i_p:c_191919,bnr_1,wmk,s_630,q_90.jpg", url: "https://www.teepublic.com/t-shirt/88854663-star-trek-parody-wars-logo" },
        { id: "tee-star-wars-tng-logo", name: "\"Star Wars\" in the Star Trek: TNG font", store: "TeePublic", note: "Pick “Premium Tee”, size L", image: "https://images.teepublic.com/derived/production/designs/90360025_0/1775795678/i_p:c_191919,bnr_1,wmk,s_630,q_90.jpg", url: "https://www.teepublic.com/t-shirt/90360025-star-wars-parody-trek-tng-logo" },
        { id: "tee-x-wing-targeting", name: "X-Wing Targeting Computer", store: "TeePublic", note: "Pick “Premium Tee”, size L", image: "https://images.teepublic.com/derived/production/designs/34001070_0/1659995469/i_p:c_191919,bnr_1,s_630,q_90.jpg", url: "https://www.teepublic.com/t-shirt/34001070-x-wing-targeting-computer" },
        { id: "tee-explain-it", name: "\"I can explain it to you, but I can't understand it for you\"", store: "TeePublic", note: "Pick “Premium Tee”, size L", image: "https://images.teepublic.com/derived/production/designs/3485507_0/1541994237/i_p:c_191919,bnr_1,s_630,q_90.jpg", url: "https://www.teepublic.com/t-shirt/3485507-funny-science-nerd-geek-i-can-explain-it-to-you-bu" },
        { id: "tee-math-not-mathing", name: "\"The Math Is Not Mathing\"", store: "TeePublic", note: "Pick “Premium Tee”, size L", image: "https://images.teepublic.com/derived/production/designs/59643056_0/1713977461/i_p:c_191919,bnr_1,wmk,s_630,q_90.jpg", url: "https://www.teepublic.com/t-shirt/59643056-the-math-is-not-mathing" },
        { id: "tee-math-funny", name: "Math Funny", store: "TeePublic", note: "Pick “Premium Tee”, size L", image: "https://images.teepublic.com/derived/production/designs/22741603_0/1624669017/i_p:c_191919,bnr_1,bps_fr,s_630,q_90.jpg", url: "https://www.teepublic.com/t-shirt/22741603-math-funny" },
        { id: "tee-element-of-surprise", name: "\"The Element of Surprise\"", store: "TeePublic", note: "Pick “Premium Tee”, size L", image: "https://images.teepublic.com/derived/production/designs/6993_1/1446148668/i_p:c_191919,bnr_1,s_630,q_90.jpg", url: "https://www.teepublic.com/t-shirt/6993-the-element-of-surprise" },
        { id: "tee-127-localhost", name: "\"There's no place like 127.0.0.1\"", store: "Code Culture", price: "$34.95", note: "Comfort Colors tee, size L", image: "https://codeculture.store/cdn/shop/files/189_True_Navy.jpg?v=1792143476&width=400", url: "https://codeculture.store/products/theres-no-place-like-127-0-0-1-premium-shirt" },
        { id: "tee-ript-pick", name: "Giver's choice: any design from RIPT's Nerd collection", store: "RIPT Apparel", price: "from $17.95", note: "Size L", url: "https://riptapparel.com/collection/nerd-graphic-tees/" }
      ]
    },
    {
      id: "jockey-undershirts",
      name: "Jockey Essentials 100% Cotton Crew Neck Undershirts (3-Pack)",
      category: "Clothing",
      image: "https://i5.walmartimages.com/seo/Jockey-Essentials-Men-s-100-Cotton-T-shirt-3-Pack-Undershirts-Comfort-Crew-Neck-Style-Staycool-Technology-Sizes-Small-Medium-Large-Extra-Large-2XL-3X_e4900f06-6734-475b-a2ef-a1504825e6e3.bcdf4a0916da65e0869b493e3bbe58f7.jpeg",
      description: "Soft, longer-length cotton tees with Staycool+ wicking. Can't have too many of these.",
      details: ["Size: Large", "Color: White", "Style # 6803"],
      stores: [
        { name: "Walmart", price: "$17.98", note: "Exact item", url: "https://www.walmart.com/ip/189071169" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Jockey+Essentials+men%27s+100%25+cotton+crew+neck+3+pack+white" },
        { name: "Target", note: "Similar Jockey 3-pack", url: "https://www.target.com/s?searchTerm=jockey+men%27s+crew+neck+undershirt+3+pack" }
      ]
    },
    {
      id: "white-quarter-socks",
      name: "Comfy Quarter Socks (White or Black)",
      category: "Clothing",
      image: "https://underarmour.scene7.com/is/image/Underarmour/1386318-100_PACK_SL?rp=standard-0pad%7CcartFullDesktop&qlt=85&bgc=f0f0f0&wid=600&hei=750",
      description: "Any comfy quarter-length sock multipack from Under Armour, adidas, Hanes, Nike or Reebok works. Here are a couple of good picks.",
      details: ["Size: Large (men's shoe 10–12)", "Color: White or Black", "Quarter length"],
      stores: [
        { name: "Under Armour", price: "$22.00", note: "UA Training Cotton 6-pack (extra 30% off with code CYBER)", url: "https://www.underarmour.com/en-us/p/ua_training_cotton_unisex_6-pack_quarter_socks/1386318.html" },
        { name: "adidas", price: "~$26", note: "Athletic Cushioned 6-pack", url: "https://www.adidas.com/us/athletic-cushioned-quarter-socks-6-pairs/IU9317.html" },
        { name: "Amazon", note: "Search: Hanes men's quarter socks", url: "https://www.amazon.com/s?k=Hanes+men%27s+cushioned+quarter+socks+6+pack" },
        { name: "Target", note: "Search: Hanes men's quarter socks", url: "https://www.target.com/s?searchTerm=hanes+men%27s+quarter+socks" }
      ]
    },

    /* ---------- Tech ---------- */
    {
      id: "anker-prime-160w",
      name: "Anker Prime Charger (160W, 3 Ports, Smart Display)",
      category: "Tech",
      priority: "top",
      image: "https://cdn.shopify.com/s/files/1/0493/9834/9974/files/A2687141_Rich_image_TD01_US_V1_9b15c0e4-305f-4302-b001-50d80a4941d5.png?v=1759128000",
      description: "Tiny 3-port USB-C GaN charger with a little smart display. Powerful enough for a laptop plus a phone.",
      details: ["Model A2687", "160W, 3× USB-C"],
      stores: [
        { name: "Anker", price: "$99.99", note: "Official store (sale price, normally $149.99)", url: "https://www.anker.com/products/a2687-anker-prime-charger-160w-3-ports-gan" },
        { name: "Amazon", note: "Exact item", url: "https://www.amazon.com/dp/B0F9NK4M7Q" },
        { name: "Newegg", note: "Same charger", url: "https://www.newegg.com/p/359-00D8-002T2" }
      ]
    },
    {
      id: "anker-140w-4port",
      name: "Anker Charger (140W, 4 Ports, Smart Display)",
      category: "Tech",
      image: "https://m.media-amazon.com/images/I/71TNYvW23mL.jpg",
      description: "4-port GaN wall charger (3× USB-C + USB-A) with a color display showing live charging stats.",
      details: ["Model A2697", "140W, 4 ports"],
      stores: [
        { name: "Amazon", note: "Exact item", url: "https://www.amazon.com/dp/B0DFCH3C4W" },
        { name: "Target", note: "Same charger", url: "https://www.target.com/p/anker-charger-140w-4-port-with-digital-display/-/A-94599925" },
        { name: "Newegg", note: "Same charger", url: "https://www.newegg.com/anker-a2697-corded-electric-usb/p/16J-01W0-009B4" },
        { name: "B&H Photo", note: "Same charger", url: "https://www.bhphotovideo.com/c/product/1907340-REG/anker_a2697j41_140w_4_port_usb_charger.html" }
      ]
    },

    /* ---------- Movies (4K UHD physical copies) ---------- */
    {
      id: "encanto-4k",
      name: "Encanto (4K Ultra HD)",
      category: "Movies",
      image: "https://images.static-bluray.com/movies/covers/305105_front.jpg",
      description: "Physical 4K UHD disc, please (not digital-only). The 4K + Blu-ray + Digital combo is perfect.",
      details: ["Format: 4K UHD disc"],
      stores: [
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Encanto+4K+Ultra+HD+Blu-ray" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=Encanto+4K+Ultra+HD" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=encanto+4k" },
        { name: "Barnes & Noble", note: "Search results", url: "https://www.barnesandnoble.com/s/encanto%204k" }
      ]
    },
    {
      id: "tron-1982-4k",
      name: "TRON (1982) (4K Ultra HD)",
      category: "Movies",
      image: "https://images.static-bluray.com/movies/covers/395712_front.jpg",
      description: "The original, newly restored in 4K. Released Sept 2025, also as a limited SteelBook.",
      details: ["Format: 4K UHD disc", "SteelBook is a bonus"],
      stores: [
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Tron+1982+4K+Ultra+HD" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=Tron+1982+4K+Ultra+HD" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=tron+4k" },
        { name: "Barnes & Noble", note: "Search results", url: "https://www.barnesandnoble.com/s/tron%204k" }
      ]
    },
    {
      id: "tron-legacy-4k",
      name: "TRON: Legacy (4K Ultra HD)",
      category: "Movies",
      image: "https://images.static-bluray.com/movies/covers/354079_front.jpg",
      description: "The 2010 sequel on 4K UHD. Released Sept 2025, also as a limited SteelBook.",
      details: ["Format: 4K UHD disc", "SteelBook is a bonus"],
      stores: [
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Tron+Legacy+4K+Ultra+HD" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=Tron+Legacy+4K+Ultra+HD" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=tron+legacy+4k" },
        { name: "Barnes & Noble", note: "Search results", url: "https://www.barnesandnoble.com/s/tron%20legacy%204k" }
      ]
    },
    {
      id: "tron-ares-4k",
      name: "TRON: Ares (4K Ultra HD)",
      category: "Movies",
      image: "https://images.static-bluray.com/movies/covers/401611_front.jpg",
      description: "The 2025 film on 4K UHD (released January 2026).",
      details: ["Format: 4K UHD disc"],
      stores: [
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Tron+Ares+4K+Ultra+HD" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=Tron+Ares+4K+Ultra+HD" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=tron+ares+4k" },
        { name: "Barnes & Noble", note: "Search results", url: "https://www.barnesandnoble.com/s/tron%20ares%204k" }
      ]
    },

    /* ---------- LEGO ---------- */
    {
      id: "lego-10295",
      name: "LEGO Icons Porsche 911 (10295)",
      category: "LEGO",
      image: "https://www.lego.com/cdn/cs/set/assets/blt2145af639db324fc/10295_prod.png?fit=bounds&format=jpg&quality=80&width=800&height=800&dpr=1",
      description: "1,458-piece Porsche 911 that builds as either the Turbo or the Targa.",
      details: ["Set 10295"],
      stores: [
        { name: "LEGO", price: "$169.99", note: "Official LEGO store", url: "https://www.lego.com/en-us/product/porsche-911-10295" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=LEGO+10295+Porsche+911" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=LEGO+10295" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=lego+10295" }
      ]
    },
    {
      id: "lego-77984",
      name: "LEGO Jurassic Park Jeep Wrangler (77984)",
      category: "LEGO",
      image: "https://www.lego.com/cdn/cs/set/assets/blt31bfdc5e1390b67b/blta3f06da64c7b7d72-77984_Prod_en-gb.png?fit=bounds&format=jpg&quality=80&width=800&height=800&dpr=1",
      description: "1,924-piece adult build of the iconic Jurassic Park tour Jeep.",
      details: ["Set 77984"],
      stores: [
        { name: "LEGO", price: "$199.99", note: "Official LEGO store", url: "https://www.lego.com/en-us/product/jurassic-park-jeep-wrangler-77984" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=LEGO+77984" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=LEGO+77984" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=lego+77984" }
      ]
    },
    {
      id: "lego-72306",
      name: "LEGO PlayStation (72306)",
      category: "LEGO",
      image: "https://www.lego.com/cdn/cs/set/assets/blt59f8e9c961cb7e14/72306_Prod.png?fit=bounds&format=jpg&quality=80&width=800&height=800&dpr=1",
      description: "1,911-piece original PlayStation with controller, plus hidden Ape Escape and Gran Turismo dioramas.",
      details: ["Set 72306"],
      stores: [
        { name: "LEGO", price: "$179.99", note: "Official LEGO store", url: "https://www.lego.com/en-us/product/playstation-72306" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=LEGO+72306+PlayStation" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=LEGO+72306" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=lego+72306" }
      ]
    },
    {
      id: "lego-76330",
      name: "LEGO Batman Logo (76330)",
      category: "LEGO",
      image: "https://www.lego.com/cdn/cs/set/assets/bltff7d13b0a317c0a6/76330_Prod_en-gb.png?fit=bounds&format=jpg&quality=80&width=800&height=800&dpr=1",
      description: "678-piece Batman logo display with two Batman minifigures (one golden) and an anniversary coin.",
      details: ["Set 76330"],
      stores: [
        { name: "LEGO", price: "$79.99", note: "Official LEGO store", url: "https://www.lego.com/en-us/product/batman-logo-76330" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=LEGO+76330" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=LEGO+76330" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=lego+76330" }
      ]
    },
    {
      id: "lego-76333",
      name: "LEGO Batman & Robin Batmobile (76333)",
      category: "LEGO",
      image: "https://www.lego.com/cdn/cs/set/assets/blt6150ab8fa030acf8/76333_Prod_en-gb.png?fit=bounds&format=jpg&quality=80&width=800&height=800&dpr=1",
      description: "272-piece Batmobile from Batman & Robin, with a Clooney-era Batman minifigure.",
      details: ["Set 76333"],
      stores: [
        { name: "LEGO", price: "$29.99", note: "Official LEGO store", url: "https://www.lego.com/en-us/product/batman-robin-batmobile-76333" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=LEGO+76333" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=LEGO+76333" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=lego+76333" }
      ]
    },
    {
      id: "lego-minifig-cases",
      name: "LEGO Minifigure Display Case 16 (8 Wide, Black or Red)",
      category: "LEGO",
      image: "https://www.lego.com/cdn/cs/set/assets/blt0ef22ec88af0aa54/5005375.jpg?fit=bounds&format=jpg&quality=80&width=800&height=800&dpr=1",
      description: "The large 8-wide case that holds 16 minifigures in two rows of 8. Black or red only, please (not the smaller 4-wide \"Display Case 8\"). More than one is welcome.",
      details: ["Size: Display Case 16 (8 wide)", "Color: Black or Red"],
      stores: [
        { name: "LEGO", price: "$34.99", note: "Minifigure Display Case 16, Black (5005375)", url: "https://www.lego.com/en-us/product/lego-minifigure-display-case-16-5005375" },
        { name: "LEGO", price: "$34.99", note: "Minifigure Display Case 16, Red (5004892)", url: "https://www.lego.com/en-us/product/lego-mf-display-case-16-red-5004892" },
        { name: "Amazon", note: "Search: Display Case 16, black or red", url: "https://www.amazon.com/s?k=LEGO+minifigure+display+case+16" },
        { name: "Target", note: "Search: Display Case 16", url: "https://www.target.com/s?searchTerm=lego+minifigure+display+case+16" }
      ]
    },

    /* ---------- Hobbies ---------- */
    {
      id: "book-nook-magic-academy",
      name: "Book Nook Kit: Magic Academy (DIY Miniature)",
      category: "Hobbies",
      image: "https://m.media-amazon.com/images/I/81593a8md0L.jpg",
      description: "A 3D wooden DIY book nook that slides between books on a shelf, showing a lit-up magic academy scene.",
      details: ["Exact kit linked on Amazon"],
      stores: [
        { name: "Amazon", note: "Exact item", url: "https://www.amazon.com/dp/B0F5GR8DR2" }
      ]
    },

    {
      id: "beam-splitter-cube",
      name: "Optical Glass Beam Splitter Cube (50mm, 50:50)",
      category: "Hobbies",
      priority: "top",
      image: "https://m.media-amazon.com/images/I/41URYYgIPrL.jpg",
      description: "A clear glass cube prism that splits light 50/50, for an optics project. Please get this exact one; substitutes usually aren't the same.",
      details: ["50mm cube", "50:50 split, clear", "Exact item only"],
      stores: [
        { name: "Amazon", price: "~$74.99", note: "Exact item (third-party seller)", url: "https://www.amazon.com/dp/B0B34FV475" }
      ]
    },

    {
      id: "fnirsi-hs02b-kit",
      name: "FNIRSI HS-02B 100W Micro Soldering Iron Kit",
      category: "Hobbies",
      image: "https://m.media-amazon.com/images/I/516C36HwZLL.jpg",
      description: "A compact smart soldering iron kit with fast heat-up, for electronics projects. Please get the exact kit linked (there are similar HS-02 / HS-02B MAX versions).",
      details: ["Model HS-02B (corded kit)", "Exact item only"],
      stores: [
        { name: "Amazon", price: "~$109.99", note: "Exact item", url: "https://www.amazon.com/dp/B0F8HGDHWW" }
      ]
    },
    {
      id: "fanttik-slim-v10-apex",
      name: "Fanttik Slim V10 APEX Cordless Mini Vacuum",
      category: "Tech",
      image: "https://m.media-amazon.com/images/I/61Uo-lK1oJL.jpg",
      description: "A slim 4-in-1 handheld vacuum with a digital display, for the car, desk and keyboards.",
      details: ["Color: Black", "Model: Slim V10 APEX (not Fold V10)"],
      stores: [
        { name: "Amazon", price: "~$68.57", note: "Exact item (recent price)", url: "https://www.amazon.com/dp/B0DXVJ5Y39" }
      ]
    },

    {
      id: "vflex-starter-kit-lite",
      name: "Werewolf VFLEX Starter Kit Lite",
      category: "Tech",
      priority: "top",
      image: "https://werewolf.us/cdn/shop/files/P1010324.jpg?v=1788193776&width=800",
      description: "Three VFLEX units that power almost any DC barrel-jack gadget from a USB-C PD charger or power bank, with the voltage set in an app (3.3V–48V). Comes with 8 barrel-jack adapter cables. Please get this exact kit from Werewolf.",
      details: ["Exact item: VFLEX Starter Kit Lite", "3 VFLEX bases + 8 adapter cables"],
      stores: [
        { name: "Werewolf", price: "$48.00", note: "Official store (maker of VFLEX)", url: "https://werewolf.us/collections/werewolf-products/products/vflex-starter-kit" }
      ]
    },

    {
      id: "vflex-diy-bundle",
      name: "Werewolf VFLEX + DIY Bundle",
      category: "Tech",
      image: "https://werewolf.us/cdn/shop/files/VFLEX_DIY_Bundle.jpg?v=1786738001&width=800",
      description: "One VFLEX base plus a DIY adapter, so a custom power lead can be wired to any device and powered from USB-C PD. More than one is welcome.",
      details: ["Includes: 1 VFLEX base + 1 DIY adapter"],
      stores: [
        { name: "Werewolf", price: "$12.00", note: "Official store (maker of VFLEX)", url: "https://werewolf.us/products/vflex-diy-adapter-bundle" },
        { name: "ameriDroid", price: "$12.00", note: "Ships from the US", url: "https://ameridroid.com/products/vflex-diy-bundle" },
        { name: "Micro Center", note: "Stock varies by store", url: "https://www.microcenter.com/product/709376/werewolf-vflex-diy-bundle" }
      ]
    },

    /* ---------- Treats ---------- */
    {
      id: "mentos-fruit",
      name: "Mentos (fruit flavors only)",
      category: "Treats",
      image: "https://m.media-amazon.com/images/I/51ZBhPQqvAL._SL500_.jpg",
      description: "Chewy Mentos in fruit flavors: strawberry, rainbow fruit, etc. No mint!",
      details: ["Fruit flavors only"],
      stores: [
        { name: "Amazon", note: "Example: strawberry rolls", url: "https://www.amazon.com/dp/B0FBZCQSMP" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=mentos+fruit" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=mentos+fruit" }
      ]
    },
    {
      id: "twizzlers",
      name: "Twizzlers",
      category: "Treats",
      image: "https://s7d1.scene7.com/is/image/hersheyprodcloud/0_34000_56002_8_701_56002_025_Item_Front?fmt=png-alpha&hei=600",
      description: "Classic Twizzlers twists. Always appreciated.",
      details: [],
      stores: [
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Twizzlers+twists" },
        { name: "Walmart", note: "Search results", url: "https://www.walmart.com/search?q=twizzlers" },
        { name: "Target", note: "Search results", url: "https://www.target.com/s?searchTerm=twizzlers" }
      ]
    }
  ]
};
