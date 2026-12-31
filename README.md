# Design your UPPIES

Interactive customiser for the UPPIES tilted, elevated pet bowl stand by MelBry.co.
Served at https://uppies.melbry.co (GitHub Pages) and shown inside the HitPay shop at melbry.co.

- `index.html`: the page. Options, prices and colours are in the `CONFIG` block near the bottom; option names must match the HitPay product add-ons exactly.
- `viewer3d.js`: the 3D viewer (three.js 0.171, vendored in `vendor/`, MIT licence).
- `models/`: the printed parts from `UPPIES_PetBowlStand.3mf`, pre-positioned, as compact meshes (base64 JSON, cm, Y up, front +Z, plate and name plate sit on the 7cm legs).

- `img/`: product photos for the top of the page (from the HitPay product).

On melbry.co/design-you-uppies, the HitPay page's Embed Code section holds `hitpay-page-embed-code.txt`. It shows this page (`?shop`) full screen under the shop menu. Add to cart in here sends the picks to that page, which adds the UPPIES with every add-on filled in, through HitPay's own (undocumented) shop code, then shows a View cart box. If that fails, it lists the picks to choose by hand.
