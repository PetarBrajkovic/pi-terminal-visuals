# Terminal Visuals for Pi

See PNGs and data structures directly in your [Pi](https://pi.dev/) conversation. Keep the figure next to the explanation without opening a separate viewer.

![Pi displaying a PNG of sine and cosine over one cycle in Windows Terminal](https://raw.githubusercontent.com/PetarBrajkovic/pi-terminal-visuals/2b00433f0775e7b8047a1198e037674b051b5d9c/assets/screenshots/inline-png.png)

## Installation

With [Pi](https://pi.dev/) installed, run this command in your terminal:

```sh
pi install npm:pi-terminal-visuals
```

This installs both the extension and the `terminal-visuals` skill. No separate skill installation is needed.

Start Pi, or run `/reload` in an existing session. Type `/pixels status` to check the image setting. To try a diagram without an image file, ask Pi:

> Show me a linked list containing 10, 20 and 30 using Terminal Visuals.

## Show an inline PNG

Terminal Visuals **displays existing PNG files**. The plot above was created separately. You can use a chart exported by your own script, a diagram or another still image.

1. In the project where you start Pi, create a `viz` folder.
2. Copy a PNG into it as `viz-waves-1700000000000.png`.
3. Paste the line below into Pi as a paragraph on its own, without a code fence. You can also ask Pi to show that file inline.

```text
![[viz-waves-1700000000000.png]]
```

Use `viz-`, a lowercase slug (letters, digits and hyphens), a hyphen and a 13-digit timestamp followed by `.png`. Keep the file in that project's `viz/` folder so restored conversations can display it too.

![Pi displaying a unit circle PNG with the sine and cosine of 60 degrees](https://raw.githubusercontent.com/PetarBrajkovic/pi-terminal-visuals/2b00433f0775e7b8047a1198e037674b051b5d9c/assets/screenshots/unit-circle.png)

### Image controls

| Command | Effect |
| --- | --- |
| `/pixels status` | Check whether inline images are enabled. |
| `/pixels off` | Show image references as text. Native diagrams still work. |
| `/pixels on` | Enable image rendering on a Sixel-capable terminal. |

Images default to **on in local Windows Terminal**. Other terminals may require `/pixels on` and must support Sixel. Turning pixels on cannot add Sixel support to a terminal. On local Windows installations, the extension attempts to save the setting in `pixels-mode.txt` beside the extension. An update may reset it.

If the reference stays visible, check `/pixels status`, the filename and the project directory. Use a regular, still PNG up to 4,000,000 bytes and 12 million pixels, with neither dimension above 8,192 pixels. Symlinked files and `viz` directories are rejected.

## Ask for a diagram

The bundled skill tells Pi how to write a short `viz` block. After the message finishes streaming, the extension renders it using Unicode and your Pi theme. These diagrams need no image support.

### Binary search

![Pi showing four eliminated array cells and left, middle and right pointers at indices 4, 5 and 6](https://raw.githubusercontent.com/PetarBrajkovic/pi-terminal-visuals/2b00433f0775e7b8047a1198e037674b051b5d9c/assets/screenshots/binary-search.png)

To reproduce the array, paste this whole block into Pi, including the backticks:

````markdown
```viz
native array 2 5 8 12 16 23 38
pointers L:4 M:5 R:6
eliminate 0:3
```
````

### B+ tree

![Pi showing a B+ tree with root keys 20 and 40 and three linked leaves](https://raw.githubusercontent.com/PetarBrajkovic/pi-terminal-visuals/2b00433f0775e7b8047a1198e037674b051b5d9c/assets/screenshots/bplus-tree.png)

````markdown
```viz
native bplus 20|40
5|10 20|30 40|50
```
````

### Stack and heap

![Stack pointers p and q pointing to heap values 42 and 87, with x stored directly on the stack](https://raw.githubusercontent.com/PetarBrajkovic/pi-terminal-visuals/2b00433f0775e7b8047a1198e037674b051b5d9c/assets/screenshots/stack-heap.png)

### Floating-point bit layout

![A 32-bit float split into a sign bit, eight exponent bits and 23 fraction bits](https://raw.githubusercontent.com/PetarBrajkovic/pi-terminal-visuals/2b00433f0775e7b8047a1198e037674b051b5d9c/assets/screenshots/float32.png)

See the [diagram guide](programming.md) for linked lists, stack and heap layouts, queues, hash chains, grids, records and bit fields. If a diagram cannot fit, Pi keeps the original block readable. Mermaid diagrams use Pi's own renderer.

## How it works

The extension transforms Markdown in user and assistant messages. It reads supported images from the local project, uses `@resvg/resvg-js` to scale them and writes Sixel graphics through Pi's terminal output. It does not send images to a rendering service or execute diagram text as code. Pi and your selected model provider still handle chat messages as usual.

Screenshots are cropped from sample conversations opened in Pi 1.10.0 in Windows Terminal. To run the checks after `npm ci`, use `npm test`. On Windows the tests also exercise the main and alternate screens with a recording terminal.

## Security

Use `/pixels off` to keep PNG references as text when working with unfamiliar images. If you suspect a security issue, follow the [private reporting instructions](https://github.com/PetarBrajkovic/pi-terminal-visuals/blob/main/SECURITY.md).

## License

[MIT](LICENSE)
