/*
  Christmas wish list data.
  To add an item, copy one of the blocks below and edit it.
  - id: short unique slug. It is the key for the "claimed" status, so never
        change it once the item is live (changing it resets the claim).
  - priority: "top" (really want), "high", "nice" (nice to have), or leave out.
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
      details: ["Size: Men's X-Large (11–12)", "Style 302ALTS", "Color: any"],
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
      name: "Reebok Essentials Lightweight Quarter Socks (12-Pack, White)",
      category: "Clothing",
      emoji: "🧦",
      description: "Plain white quarter-length socks. A 12-pack goes a long way.",
      details: ["Size: Large (sock size 10–13)", "Color: White", "Quarter length"],
      stores: [
        { name: "Walmart", price: "~$17.98", note: "Exact item", url: "https://www.walmart.com/ip/2267691668" },
        { name: "Amazon", note: "Search results", url: "https://www.amazon.com/s?k=Reebok+men%27s+lightweight+quarter+socks+12+pack+white" },
        { name: "Target", note: "Similar white quarter socks", url: "https://www.target.com/s?searchTerm=men%27s+white+quarter+socks+10-13" }
      ]
    }
  ]
};
