# AUIUA Photo Frame Generator

Official photo frame tool for AUIUA Grand Alumni Reunion 2027. Photos are processed locally in the browser.

The header uses the supplied AUIUA logo at `assets/AUIUA-Logo.png`; the interface accent palette follows the logo's UIU orange, black, and white.

## Run

Serve this folder with any static web server and open `index.html` in a modern browser. The page loads Three.js 0.160.0 from jsDelivr for the decorative intro animation, so an internet connection is needed for that accent. No build step or package install is needed.

## Frame artwork

The frame selector uses `PhotoFrame.png`, `PhotoFrame_v2.png`, `PhotoFrame_v3.png`, and `PhotoFrame_v4.png`. Replace those files to update the choices, or change `FRAME_SOURCES` in `script.js` to use different filenames. Keep the artwork square and transparent where the uploaded photo should show through. Only the selected frame is decoded, then it is rendered over the photo in both preview and download.

## Controls

- Upload a JPG, PNG, or other browser supported image.
- Drag the photo in the preview to reposition it and use the scale slider to zoom.
- Choose any of the four frame overlays. Frame 3 uses a circular photo crop; the other frames use a square crop.
- Export a square PNG at 1200 px or 2048 px.

The Three.js scene in `three-scene.js` is a small UIU orange and black graduation cap accent. It respects reduced motion preferences and does not enter the downloaded image.
