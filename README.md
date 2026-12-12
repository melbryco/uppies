# Design your UPPIES

Interactive customiser for the UPPIES tilted, elevated pet bowl stand by MelBry.co.
Served at https://design.melbry.co (GitHub Pages) and shown inside the HitPay shop at melbry.co.

- `index.html`: the page. Options, prices and colours are in the `CONFIG` block near the bottom; option names must match the HitPay product add-ons exactly.
- `viewer3d.js`: the 3D viewer (three.js 0.171, vendored in `vendor/`, MIT licence).
- `models/`: the printed parts from `UPPIES_PetBowlStand.3mf`, pre-positioned, as compact meshes (base64 JSON, cm, Y up, front +Z, plate and name plate sit on the 7cm legs).

Embed in a HitPay custom page (Embed Code section):

```html
<iframe id="uppies-designer" src="https://design.melbry.co/" title="Design your UPPIES" style="width:100%;border:0;height:1500px"></iframe>
<script>
window.addEventListener("message", function (e) {
  if (e.origin !== "https://design.melbry.co" || !e.data || !e.data.uppiesHeight) return;
  document.getElementById("uppies-designer").style.height = e.data.uppiesHeight + "px";
});
</script>
```
