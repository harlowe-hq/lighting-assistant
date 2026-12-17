# Harlowe Lighting Assistant

The [main demo](https://harlowe-hq.github.io/lighting-assistant/) opens Lighting Coach 2.0 with a studio portrait and one Mini II 20W Standard Kit. Move the light, change its output or direction, then choose **Compare** to see the original photo alongside the preview. **Studio** shows where to place each light.

Choose **Scenes** to try a tabletop product, a talking head or one of five jewelry studies. The [gold band study](https://harlowe-hq.github.io/lighting-assistant/?scene=gold&lang=en) uses Blade 5 lights. Previous `coach-2/` links keep their scene, language, variant and reviewer settings. The [earlier assistant](classic.html) remains available.

This prototype uses published light output and an estimate of scene depth. Use the preview to explore relative changes. Confirm exposure, shadows and reflections on set.

## Review a setup

[Open the demo](https://harlowe-hq.github.io/lighting-assistant/) and choose **Feedback**. You can mark a spot on the photo and describe anything that seems unrealistic, confusing or hard to reproduce. The sample photos are enough for a review.

On the online demo, type your comment and choose **Send feedback**. No sign-in is needed. You can add your name or leave it blank. Harlowe receives the comment, optional name, current lighting setup and any marked position. Your photo and file name stay on your device. A reference appears once the note has been saved.

If the connection drops, retry the same note to confirm delivery. You can also use **Copy feedback** to paste the note into a chat or use **Share** on supported devices. With either option, choose the recipient and send it yourself.

## Run locally

Serve the repository root with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local preview](http://127.0.0.1:8000/). No build step or API key is needed.

Sample depth maps ship with the page. For your own shot, choose **Open photo**, select the subject and setup, then choose **Inspect photo**. Switch to **Preview** to adjust the lights immediately. A first estimate uses color boundaries and position. A busy background or a subject at the edge may confuse it.

The first personal photo starts a background download of about 25 MB for more detailed depth estimation. Later photos in this tab reuse the model. The app processes photos on your device.

## Credits

Harlowe product and scene imagery belongs to its respective rights holders. See [asset credits](assets/credits.txt) for image sources, Tabler Icons and font licenses. The on-demand bundle in `depth.js` includes the Depth Anything V2 Small and ONNX Runtime Web notices.
