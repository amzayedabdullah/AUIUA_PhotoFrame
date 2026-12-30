const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const upload = document.getElementById("upload");
const zoomInput = document.getElementById("zoom");
const download = document.getElementById("download");
const status = document.getElementById("status");

const SIZE = canvas.width;
const CENTER = SIZE / 2;

let img = null;
let baseScale = 1;
let userScale = 1;
let offsetX = 0;
let offsetY = 0;
let dragging = false;
let startX, startY;
let activePointerId = null;
let imageObjectUrl = null;

// Frame images are loaded on demand so the browser only decodes frames people select.
const FRAME_SOURCES = {
  1: "PhotoFrame.png",
  2: "PhotoFrame_v2.png",
  3: "PhotoFrame_v3.png",
  4: "PhotoFrame_v4.png"
};
const frameCache = new Map();
let frame = new Image();
let activeFrameId = 1;
let frameRequestId = 0;
frameCache.set(1, frame);
frame.onload = draw;
frame.onerror = () => {
  status.textContent = "PhotoFrame.png could not be loaded. Keep the frame image beside index.html and reload.";
};
frame.src = FRAME_SOURCES[1];

function setFrame(id) {
  id = Number(id);
  if (!FRAME_SOURCES[id]) return;
  const requestId = ++frameRequestId;
  const nextFrame = frameCache.get(id) || new Image();
  frameCache.set(id, nextFrame);

  const select = () => {
    if (requestId !== frameRequestId) return;
    frame = nextFrame;
    activeFrameId = id;
    if (img) {
      baseScale = calculateCoverScale(img);
      clampPhotoOffset();
    }
    document.getElementById("cropMode").textContent = id === 3 ? "Circle crop" : "Square crop";
    document.querySelectorAll(".frame-choice").forEach(button => {
      const isActive = Number(button.dataset.frame) === id;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    status.textContent = "";
    draw();
  };

  if (nextFrame.src && nextFrame.complete && nextFrame.naturalWidth) {
    select();
    return;
  }
  if (nextFrame.src && nextFrame.complete && !nextFrame.naturalWidth) {
    frameCache.delete(id);
    status.textContent = `Frame ${id} failed to load. Check that ${FRAME_SOURCES[id]} is in the project folder.`;
    return;
  }

  status.textContent = `Loading Frame ${id}…`;
  nextFrame.onload = select;
  nextFrame.onerror = () => {
    if (requestId === frameRequestId) status.textContent = `Frame ${id} failed to load. Check that ${FRAME_SOURCES[id]} is in the project folder.`;
    frameCache.delete(id);
  };
  if (!nextFrame.src) nextFrame.src = FRAME_SOURCES[id];
}

document.querySelectorAll(".frame-choice").forEach(button => {
  button.addEventListener("click", () => setFrame(button.dataset.frame));
});

// Mobile detection
const isMobile = "ontouchstart" in window || navigator.maxTouchPoints > 0;
if (isMobile) zoomInput.step = 0.02;

// Draw square photo placeholder
function drawPlaceholder() {
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = "#f7f5f2";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = "#e6ded7";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.strokeRect(22, 22, SIZE - 44, SIZE - 44);
  ctx.setLineDash([]);

  const cx = CENTER;
  const cy = CENTER - 18;
  ctx.strokeStyle = "#e87538";
  ctx.fillStyle = "#fff0e7";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(cx - 62, cy - 42, 124, 88, 16);
    ctx.fill();
    ctx.stroke();
  } else ctx.strokeRect(cx - 62, cy - 42, 124, 88);
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy - 44);
  ctx.lineTo(cx - 14, cy - 58);
  ctx.lineTo(cx + 12, cy - 58);
  ctx.lineTo(cx + 26, cy - 44);
  ctx.stroke();
  ctx.fillStyle = "#292522";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Your photo goes here", CENTER, CENTER + 112);
  ctx.fillStyle = "#7c8980";
  ctx.font = "400 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("Upload an image to get started", CENTER, CENTER + 148);

}

// Cover-scale (Convocation-style)
function calculateCoverScale(image) {
  const cropSize = SIZE * (activeFrameId === 3 ? 0.82 : 1);
  return Math.max(cropSize / image.width, cropSize / image.height);
}

function clampPhotoOffset() {
  if (!img) return;
  const scale = baseScale * userScale;
  const cropSize = SIZE * (activeFrameId === 3 ? 0.82 : 1);
  const maxX = Math.max(0, (img.width * scale - cropSize) / 2);
  const maxY = Math.max(0, (img.height * scale - cropSize) / 2);
  offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
  offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
}

// Draw canvas
function draw() {
  if (!img) {
    drawPlaceholder();
    if (frame && frame.complete && frame.naturalWidth) ctx.drawImage(frame, 0, 0, SIZE, SIZE);
    return;
  }

  ctx.clearRect(0, 0, SIZE, SIZE);

  const scale = baseScale * userScale;
  const drawW = img.width * scale;
  const drawH = img.height * scale;

  ctx.save();
  ctx.beginPath();
  if (activeFrameId === 3) {
    ctx.arc(CENTER, CENTER, SIZE * 0.41, 0, Math.PI * 2);
  } else {
    ctx.rect(0, 0, SIZE, SIZE);
  }
  ctx.clip();

  ctx.drawImage(
    img,
    CENTER + offsetX - drawW / 2,
    CENTER + offsetY - drawH / 2,
    drawW,
    drawH
  );

  ctx.restore();

  if (frame && frame.complete && frame.naturalWidth) ctx.drawImage(frame, 0, 0, SIZE, SIZE);
}

// Smart face centering
async function smartCenterFace(image) {
  if (!("FaceDetector" in window)) return;

  try {
    const detector = new FaceDetector({ fastMode: true });
    const faces = await detector.detect(image);
    if (!faces.length) return;

    const face = faces[0].boundingBox;
    const faceCenterX = face.x + face.width / 2;
    const faceCenterY = face.y + face.height / 2;

    offsetX = -(faceCenterX - image.width / 2) * baseScale;
    offsetY = -(faceCenterY - image.height / 2) * baseScale;
    clampPhotoOffset();
  } catch {}
}

// Upload
upload.addEventListener("change", e => {
  const selectedFile = e.target.files?.[0];
  if (!selectedFile) return;
  status.textContent = "";
  if (!selectedFile.type.startsWith("image/")) {
    status.textContent = "Choose an image file to continue.";
    upload.value = "";
    return;
  }
  if (selectedFile.size > 20 * 1024 * 1024) {
    status.textContent = "That image is over 20 MB. Choose a smaller file.";
    upload.value = "";
    return;
  }

  const nextImage = new Image();
  const nextUrl = URL.createObjectURL(selectedFile);
  document.getElementById("uploadLabel").textContent = selectedFile.name;
  nextImage.onload = async () => {
    if (imageObjectUrl) URL.revokeObjectURL(imageObjectUrl);
    imageObjectUrl = nextUrl;
    img = nextImage;
    baseScale = calculateCoverScale(img);
    userScale = 1;
    zoomInput.value = 1;
    offsetX = 0;
    offsetY = 0;
    await smartCenterFace(img);
    draw();
  };
  nextImage.onerror = () => {
    URL.revokeObjectURL(nextUrl);
    status.textContent = "This image could not be opened. Try another JPG or PNG.";
    document.getElementById("uploadLabel").textContent = "Choose your photo";
    upload.value = "";
  };
  nextImage.src = nextUrl;
});

// Zoom
zoomInput.addEventListener("input", () => {
  userScale = parseFloat(zoomInput.value);
  clampPhotoOffset();
  document.getElementById("zoomValue").textContent = `${Math.round(userScale * 100)}%`;
  draw();
});

// Pointer drag works for mouse, pen, and touch.
canvas.addEventListener("pointerdown", e => {
  if (!img || e.button !== 0) return;
  dragging = true;
  activePointerId = e.pointerId;
  startX = e.clientX;
  startY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
});

canvas.addEventListener("pointerup", e => {
  if (activePointerId !== e.pointerId) return;
  dragging = false;
  activePointerId = null;
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
});

canvas.addEventListener("pointercancel", () => {
  dragging = false;
  activePointerId = null;
});

canvas.addEventListener("pointermove", e => {
  if (!dragging || !img || activePointerId !== e.pointerId) return;
  const bounds = canvas.getBoundingClientRect();
  offsetX += (e.clientX - startX) * (SIZE / bounds.width);
  offsetY += (e.clientY - startY) * (SIZE / bounds.height);
  clampPhotoOffset();
  startX = e.clientX;
  startY = e.clientY;
  draw();
});

// Export (HD / Ultra HD)
download.addEventListener("click", async () => {
  if (!img) {
    status.textContent = "Upload a photo before downloading.";
    return;
  }
  if (!frame.complete || !frame.naturalWidth) {
    status.textContent = "The photo frame is still loading. Try again in a moment.";
    return;
  }

  const originalLabel = download.querySelector("span").textContent;
  download.disabled = true;
  download.querySelector("span").textContent = "Preparing PNG…";
  status.textContent = "";
  try {
    const qualityInput = document.querySelector('input[name="quality"]:checked');
    const size = Number(qualityInput?.value || 1200);
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const octx = out.getContext("2d");
    if (!octx) throw new Error("Your browser could not create the export canvas.");

    const scale = baseScale * userScale * (size / SIZE);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const cropSize = size * (activeFrameId === 3 ? 0.82 : 1);
    octx.save();
    octx.beginPath();
    if (activeFrameId === 3) {
      octx.arc(size / 2, size / 2, cropSize / 2, 0, Math.PI * 2);
    } else {
      octx.rect(0, 0, size, size);
    }
    octx.clip();
    octx.drawImage(
      img,
      size / 2 + offsetX * (size / SIZE) - drawW / 2,
      size / 2 + offsetY * (size / SIZE) - drawH / 2,
      drawW,
      drawH
    );
    octx.restore();
    octx.drawImage(frame, 0, 0, size, size);

    const blob = await new Promise((resolve, reject) => {
      out.toBlob(result => result ? resolve(result) : reject(new Error("PNG encoding failed. Try HD quality.")), "image/png");
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `uiu-alumni-day-2027-frame${activeFrameId}-${size}.png`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    status.textContent = `Your Frame ${activeFrameId} ${size}px square PNG is ready.`;
  } catch (err) {
    console.error("Download error:", err);
    status.textContent = err?.message || "Could not create the PNG. Try a smaller photo or HD quality.";
  } finally {
    download.disabled = false;
    download.querySelector("span").textContent = originalLabel;
  }
});

// Initial draw
draw();
