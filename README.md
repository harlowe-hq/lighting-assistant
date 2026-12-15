# Harlowe Lighting Assistant

Try a lighting setup on a portrait, a tabletop product or a talking-head scene. Move a light, change its output or direction, then use **Compare** to check the original photo against the preview. **Set up my gear** shows placement for the selected light.

This prototype uses published light output and an estimate of scene depth. Use the preview to explore relative changes. Confirm exposure, shadows and reflections on set.

## Review a setup

[Open the demo](https://harlowe-hq.github.io/lighting-assistant/) and choose **Feedback**. You can mark a spot on the photo and describe anything that seems unrealistic, confusing or hard to reproduce. The sample photos are enough for a review.

**Copy feedback** creates a text note with your comment, the marked position and the current setup. Paste it into your preferred chat. Supported mobile browsers also offer a share sheet. The note leaves out the photo and file name.

To report an issue publicly, use **Open draft on GitHub**. This passes the note to GitHub and requires an account. Review the draft before submitting it. Keep private information out of public issues.

## Run locally

Serve the repository root with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local preview](http://127.0.0.1:8000/). No build step or API key is needed.

Sample depth maps ship with the page. Selecting a local image loads the depth model from this site and processes the image in a browser worker. The app does not upload the image.

## Credits

Harlowe product and scene imagery belongs to its respective rights holders. See [asset credits](assets/credits.txt) for image sources, Tabler Icons and font licenses. The on-demand bundle in `depth.js` includes the Depth Anything V2 Small and ONNX Runtime Web notices.
