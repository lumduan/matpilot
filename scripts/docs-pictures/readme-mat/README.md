# Harbour Town, an example mat

<img src="harbour-town.svg" width="880" alt="The Harbour Town mat from above: four houses with red, yellow, green and blue delivery pads along the top, white roads with a black line, a garage in the bottom left, a warehouse with four coloured parcels, a pond and a park, and the sea with a pier, boats and a lighthouse on the right.">

MatPilot's own example mat, drawn for the [README](../../../README.md)'s pictures: 2362 × 1143 mm,
the size of a common robot competition table. It is not any competition's mat and uses no outside
pictures, fonts or text.

- `make_mat.py` draws it, from plain shapes, as `harbour-town.svg`, in millimetres.
- `../readme_pictures.py` prints the SVG to `harbour-town.pdf` at its real size. Add that PDF on
  the Mats page like any mat's printing PDF: MatPilot reads its size from the file.
- The site serves that PDF too (`scripts/vendor-assets.mjs` copies it to `/vendor/examples/`):
  an empty Mats page's **Try an example** adds it, with the places below marked
  (`src/lib/mats/example.ts`; its test reads them in `harbour-town.svg`, so move them there too
  when the drawing changes).

What a robot can do on it:

- Leave the garage (bottom left), take a parcel from the warehouse, and deliver it to the house
  of the same colour. The delivery pads are red, yellow, green and blue, colours the colour sensor
  knows.
- Follow the black line (20 mm wide, on a white road 110 mm wide) between the garage, the
  warehouse and the houses.
- Keep out of the pond, and park back in the garage.

It is part of MatPilot and under its [MIT License](../../../LICENSE).
