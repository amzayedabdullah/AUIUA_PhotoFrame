# AUIUA Photo Frame Generator

Official photo frame tool for AUIUA Grand Alumni Reunion 2027. Photos are processed locally in the browser.

The header uses the supplied AUIUA logo at `assets/AUIUA-Logo.png`; the interface accent palette follows the logo's UIU orange, black, and white.

## Run

Serve this folder with any static web server and open `index.html` in a modern browser. The page loads Three.js 0.160.0 from jsDelivr for the decorative intro animation, so an internet connection is needed for that accent. No build step or package install is needed.

## Frame artwork

The original `PhotoFrame*.png` files are kept in the project root. The app uses optimized WebP copies in `assets/frames/` for faster loading. Replace the originals and regenerate the runtime copies when you update the artwork. Frames 3 and 4 use circular photo crops fitted to the inner rim, Frame 5 uses the portrait card opening, and Frames 1 and 2 use square crops.

## Controls

- Upload a JPG, PNG, or other browser supported image.
- Drag the photo in the preview to reposition it and use the scale slider to zoom.
- Choose any of the five frame overlays. Frames 3 and 4 use a circular photo crop, Frame 5 uses a portrait crop, and Frames 1 and 2 use a square crop.
- Export a 4096 px square PNG or high-quality JPG; Frame 5 exports at 4096 × 5120 px. Files are named `UIU Alumni Grand Reunion 2027` with the matching extension.

The Three.js scene in `three-scene.js` adds a UIU orange orbital celebration animation around a graduation cap. It loads when the intro nears the viewport, renders smoothly while visible, pauses off-screen or in hidden tabs, respects reduced motion preferences, and does not enter the downloaded image.

## Loading and privacy

- The optimized 2048px frame copies are about 1–1.2 MB each and load only when selected. Switching frames releases the previous decoded image.
- Photo files are processed in the browser and are not uploaded to a server. Files are limited to 20 MB, 12,000 px per side, and 40 megapixels.
- The Content Security Policy limits scripts to this project and the pinned jsDelivr Three.js module, and restricts image, font, and style sources. Keep the Three.js version pinned when updating it.
