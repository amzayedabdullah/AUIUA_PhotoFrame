# AUIUA Photo Frame Generator

Official photo frame tool for AUIUA Grand Alumni Reunion 2027. Photos are processed locally in the browser.

The header uses the supplied AUIUA logo at `assets/AUIUA-Logo.png`; the interface accent palette follows the logo's UIU orange, black, and white.

## Run

Serve this folder with any static web server and open `index.html` in a modern browser. The page loads Three.js 0.160.0 from jsDelivr for the decorative intro animation, so an internet connection is needed for that accent. No build step or package install is needed.

## Frame artwork

The frame selector uses `PhotoFrame.png`, `PhotoFrame_v2.png`, `PhotoFrame_v3.png`, and `PhotoFrame_v4.png`. Replace those files to update the choices, or change `FRAME_SOURCES` in `script.js` to use different filenames. The selected frame is rendered over the photo in both preview and download. Frames 3 and 4 crop photos to fit their circular openings; frame sources are center-cropped to a square before compositing so the circles stay round.

## Controls

- Upload a JPG, PNG, or other browser supported image.
- Drag the photo in the preview to reposition it and use the scale slider to zoom.
- Choose any of the four frame overlays. Frames 3 and 4 use a circular photo crop; Frames 1 and 2 use a square crop.
- Export a square PNG at 1200 px or 2048 px, named `UIU Alumni Grand Reunion 2027 - Frame N - SIZEpx.png`.

The Three.js scene in `three-scene.js` is a small UIU orange and black graduation cap accent. It respects reduced motion preferences and does not enter the downloaded image.

## Loading and privacy

- Frame artwork loads only when selected. Switching frames releases the previous decoded image.
- Photo files are processed in the browser and are not uploaded to a server. Files are limited to 20 MB, 12,000 px per side, and 40 megapixels.
- The Content Security Policy limits scripts to this project and the pinned jsDelivr Three.js module, and restricts image, font, and style sources. Keep the Three.js version pinned when updating it.
