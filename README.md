# AUIUA Photo Frame Generator

A responsive, browser based square photo frame generator for UIU Alumni Day 2027. Photos are processed locally in the browser.

The header uses the supplied AUIUA logo at `assets/AUIUA-Logo.png`; the interface accent palette follows the logo's UIU orange, black, and white.

## Run

Serve this folder with any static web server and open `index.html` in a modern browser. The page loads Three.js 0.160.0 from jsDelivr for the decorative intro animation, so an internet connection is needed for that accent. No build step or package install is needed.

## Replace the official frame artwork

1. Replace `PhotoFrame.png` in this folder with the updated artwork.
2. If you use a different filename or location, update `FRAME_SOURCE` in `script.js` to its relative path.
3. Keep the artwork square and transparent where the uploaded photo should show through. The editor and PNG download both render the artwork over the photo.

## Controls

- Upload a JPG, PNG, or other browser supported image.
- Drag the photo in the preview to reposition it and use the scale slider to zoom.
- Export a square PNG at 1200 px or 2048 px.

The Three.js scene in `three-scene.js` is a small UIU orange and black graduation cap accent. It respects reduced motion preferences and does not enter the downloaded image.
