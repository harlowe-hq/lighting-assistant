# Harlowe Lighting Assistant

Try a lighting setup on a portrait, a tabletop product or a talking-head scene. Move a light, change its output or direction, then use **Compare** to check the original photo against the preview. **Set up my gear** shows placement for the selected light.

This prototype uses published light output and an estimate of scene depth. Use the preview to explore relative changes. Confirm exposure, shadows and reflections on set.

## Review a setup

[Open the demo](https://harlowe-hq.github.io/lighting-assistant/) and choose **Feedback**. You can mark a spot on the photo and describe anything that seems unrealistic, confusing or hard to reproduce. The sample photos are enough for a review.

On the online demo, type your comment and choose **Send feedback**. No sign-in is needed. You can add your name or leave it blank. Harlowe receives the comment, optional name, current lighting setup and any marked position. Your photo and file name stay on your device. A reference appears once the note has been saved.

If the connection drops, retry the same note to confirm delivery. You can also use **Copy feedback** to paste the note into a chat or use **Share** on supported devices. With either option, choose the recipient and send it yourself.

## Run locally

Serve the repository root with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local preview](http://127.0.0.1:8000/). No build step or API key is needed.

Sample depth maps ship with the page. On a personal photo, **Quick preview** estimates the subject from color boundaries and position on the device. You can adjust both light targets immediately. A busy background or a subject at the edge may confuse the estimate.

For more detail, choose **Refine depth** under **Light target**. This downloads about 25 MB once and runs depth estimation in a browser worker. You can keep editing during the download. Later photos in this tab reuse the loaded model. The app does not upload your photos.

## Credits

Harlowe product and scene imagery belongs to its respective rights holders. See [asset credits](assets/credits.txt) for image sources, Tabler Icons and font licenses. The on-demand bundle in `depth.js` includes the Depth Anything V2 Small and ONNX Runtime Web notices.
